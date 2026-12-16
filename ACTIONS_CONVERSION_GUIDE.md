# Server Action conversion guide (static export migration)

Convert each assigned file in `src/lib/actions/` from a Next.js Server Action module to a plain client-callable module. These files currently start with `"use server"` and use `@/lib/supabase/server`. The app is becoming a fully static export with no Next.js server at runtime, so these can no longer be real Server Actions (RPC to a server) — they become ordinary async functions that run directly in the browser against Supabase (RLS enforces access control either way).

## Pattern

1. Remove the `"use server"` directive at the top of the file.
2. Replace `import { createClient } from "@/lib/supabase/server";` with `import { createClient } from "@/lib/supabase/client";`.
3. Every function that did `const supabase = await createClient();` becomes `const supabase = createClient();` (no `await` — the browser client factory is synchronous).
4. Remove any `import { revalidatePath } from "next/cache";` and delete every `revalidatePath(...)` call. There's no server cache to revalidate. Add a one-line comment where a call was removed if it clarifies that the caller is now responsible for refetching/updating its own local state after a successful mutation (don't implement the refetch yourself in this file — that's the calling component's job, and out of scope for this conversion pass unless the calling component is also in your assigned list).
5. If a function does `const { data: { user } } = await supabase.auth.getUser();` as its first step to check auth, keep that pattern as-is (it still works fine client-side) — do NOT refactor these to use `useSupabaseUser()`, since that's a React hook and these are plain functions that may be called from anywhere, including non-component code. Only page/layout components use the hook.
6. If a function calls `redirect(...)` from `"next/navigation"` — this is rare in action files but check — it can't work the same way in a plain async function (no request/response cycle). Remove the `redirect()` call and the `next/navigation` import; instead, throw an `Error` with a clear message, or return a sentinel value, matching whatever the function's existing error-handling convention is (look at how other functions in the same file signal failure — follow that convention). Flag this specific change in your report since it is a real behavior change the caller may need to handle.
7. Function signatures, parameter types, return types, and all business logic stay exactly the same. This is a mechanical conversion of the Supabase client source and directive — not a logic rewrite.
8. Keep every file's exports named exactly as before — these are called directly from client components via `onClick`/`onSubmit` handlers (already, in most cases, since Next.js Server Actions bound this way already behave like plain async calls from the caller's perspective — you do NOT need to find and update every call site, just make the action file itself correct. A few call sites use `<form action={...}>` binding; if you happen to notice one while reading a file, mention it in your report but don't go hunting for them across the whole codebase — that's handled separately).
9. Do not touch files outside your assigned list, including files in `src/lib/actions/admin/` unless explicitly assigned.
10. If a file imports a helper from another action file that is NOT in your assigned list and NOT yet converted (still has `@/lib/supabase/server`), just change your file's own usage consistently (e.g. if you import a type, that's fine either way) — but if you import and CALL a function that passes around a server Supabase client instance in a way that'll break, note this as a cross-file dependency in your report rather than trying to fix the other file yourself.

## Example

Before:
```ts
"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

export async function followUser(targetId: string) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { error } = await supabase.from("follows").insert({ follower_id: user.id, following_id: targetId });
  if (error) throw new Error(error.message);

  revalidatePath(`/u/${targetId}`);
}
```

After:
```ts
import { createClient } from "@/lib/supabase/client";

export async function followUser(targetId: string) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { error } = await supabase.from("follows").insert({ follower_id: user.id, following_id: targetId });
  if (error) throw new Error(error.message);
}
```

## When done

Report: list of files converted, every `revalidatePath` call removed (file + what path), every `redirect()` call you had to convert to a thrown error (file + what it did), and any cross-file dependency concerns per step 10.
