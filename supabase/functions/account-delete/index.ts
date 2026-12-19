// Supabase Edge Function: account-delete
//
// Deno port of src/app/api/account/delete/route.ts. Genuinely needs the
// service-role key — deleting an auth user via supabase.auth.admin.deleteUser
// is a privileged operation no anon/RLS-scoped client can perform, so unlike
// cv-export this one cannot just "move" without the service role.
//
// Request contract:
//   POST /functions/v1/account-delete
//   Headers: Authorization: Bearer <user JWT> (sent automatically by
//            supabase.functions.invoke() for a logged-in user)
//   Body: none required
//
// Required secret (auto-provided by the Edge Function runtime, nothing to
// set manually): SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_ANON_KEY

import { createClient } from "jsr:@supabase/supabase-js@2";
import { handleCorsPreflight, withCors } from "../_shared/cors.ts";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: withCors({ "Content-Type": "application/json" }),
  });
}

Deno.serve(async (req: Request) => {
  const preflight = handleCorsPreflight(req);
  if (preflight) return preflight;

  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return json({ error: "Server misconfigured" }, 500);
  }

  const authHeader = req.headers.get("Authorization") ?? req.headers.get("authorization");
  if (!authHeader) return json({ error: "Not authenticated" }, 401);

  // Identify the caller using their own JWT (anon-key client, RLS-scoped) —
  // mirrors the original route's `supabase.auth.getUser()` via session cookie.
  const callerClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const {
    data: { user },
  } = await callerClient.auth.getUser();
  if (!user) return json({ error: "Not authenticated" }, 401);

  // Run the data-deletion function AS THE USER (RLS-safe, no service role
  // needed for this part) — this was silently dropped in an earlier version
  // of this function and MUST run before the auth user is removed, or every
  // one of the user's CV documents, ideas, upvotes, saved/dismissed
  // opportunities, marketplace listings, and created_by references across
  // the schema is permanently orphaned once their auth.users row is gone.
  const { error: rpcError } = await callerClient.rpc("delete_own_account");
  if (rpcError) {
    console.error("[account-delete] delete_own_account RPC failed:", rpcError.message);
    return json(
      { error: "Failed to delete account data. Please try again or contact support." },
      500
    );
  }

  // Only the service-role client can delete an auth user.
  const adminClient = createClient(supabaseUrl, serviceRoleKey);

  const { error } = await adminClient.auth.admin.deleteUser(user.id);
  if (error) {
    console.error("[account-delete] deleteUser failed:", error.message);
    return json(
      { error: "Your data was deleted, but we couldn't fully remove your account. Please contact support." },
      500
    );
  }

  return json({ ok: true });
});
