// src/lib/actions/admin/require-admin.ts
//
// Isolated to the admin seeder. Nothing outside src/app/admin and
// src/lib/actions/admin should import from this file. If you're tempted to
// reuse this in a non-admin part of the app, stop — that's exactly the kind
// of coupling that makes this tool hard to remove later. Add a proper
// shared auth helper elsewhere instead.
//
// Client-callable now (static export has no server runtime to do this
// check during render) — callers pass in a browser Supabase client and
// the already-resolved user. RLS on every table this tool touches remains
// the actual enforcement layer; this is a UX gate only.

import type { SupabaseClient, User } from "@supabase/supabase-js";

export type AdminSession = {
  userId: string;
  role: "admin" | "editorial";
};

/**
 * Verifies the given user's profile has role 'admin'. Returns null if the
 * user is not signed in or not an admin — callers are responsible for
 * redirecting (e.g. via router.replace) in those cases, since this no
 * longer runs on the server and can't call next/navigation's redirect().
 */
export async function requireAdmin(
  supabase: SupabaseClient,
  user: User | null
): Promise<AdminSession | null> {
  if (!user) return null;

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (error || !profile || profile.role !== "admin") {
    return null;
  }

  return { userId: user.id, role: profile.role };
}

/**
 * Looks up the @Aza editorial identity's profile id. Used when the admin
 * chooses "post as @Aza" instead of assigning content to their own account.
 * Throws if the editorial profile doesn't exist — fail loudly rather than
 * silently falling back to some other id.
 */
export async function getEditorialProfileId(supabase: SupabaseClient): Promise<string> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id")
    .eq("role", "editorial")
    .single();

  if (error || !data) {
    throw new Error(
      "No profile with role='editorial' found. The @Aza identity is expected to exist — check profiles table."
    );
  }

  return data.id;
}
