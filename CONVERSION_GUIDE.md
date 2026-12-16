# Page conversion guide (static export migration)

Convert each assigned file from a server component (using `@/lib/supabase/server`) to a client component (using `@/lib/supabase/client`). Follow this pattern exactly.

## Pattern

1. Add `"use client";` as the very first line of the file.
2. Remove `export const dynamic = "force-dynamic";` entirely.
3. Remove `import { createClient } from "@/lib/supabase/server";` and add `import { createClient } from "@/lib/supabase/client";`.
4. The page/layout function is no longer `async`. Move all the `await supabase...` data-fetching logic that was in the function body into a `useEffect` hook. Store each piece of fetched data in `useState`. Add a `loading` state (default `true`), set it `false` once fetching completes (in a `finally` or at the end of both success/catch paths). Render a loading UI while `loading` is true (reuse any existing skeleton/spinner component in the codebase if one exists for that page's area; otherwise a minimal centered loading state is fine — don't invent new design language).
5. Replace `const { data: { user } } = await supabase.auth.getUser()` with the shared hook:
   ```ts
   import { useSupabaseUser } from "@/hooks/use-supabase-user";
   // in component:
   const { user, loading: userLoading } = useSupabaseUser();
   ```
   Combine `userLoading` with your own data-loading state as appropriate (e.g. don't fire the data fetch until `userLoading` is false, since many queries depend on `user`).
6. For dynamic routes (folders like `[id]`, `[conversationId]`, `[requestId]`, `[fieldSlug]`): the page function currently receives `{ params }: { params: Promise<{ id: string }> }` and does `const { id } = await params;`. Replace this with:
   ```ts
   import { useParams } from "next/navigation";
   // in component:
   const params = useParams<{ id: string }>();
   const id = params.id;
   ```
   Remove the `params` prop from the function signature entirely — it becomes a plain no-arg component.
7. Replace `redirect(...)` from `"next/navigation"` (server-side redirect) with client-side navigation. Import `useRouter` from `"next/navigation"`, and in a `useEffect` (after data is available) call `router.replace(...)` instead of calling `redirect()` directly in the render path. While waiting to know whether to redirect, show the loading state (don't flash the real content).
8. **Metadata**: If the file has `export async function generateMetadata(...)` that queries Supabase — **delete it entirely**. Dynamic per-record metadata isn't supported in a client-exported static page. If the file has a plain static `export const metadata = {...}` object with no Supabase/async involved, you may need to remove it too IF the file also needs `"use client"` — client component files cannot export `metadata`. In that case, delete the `metadata` export from the page file. (This is an accepted, expected loss of per-page `<title>` tags for the small number of affected pages — note it in your summary, don't attempt workarounds like moving it to a parent layout unless a parent layout already is static/server and conversion wasn't otherwise required there.)
9. Preserve every page's JSX, styling, props, and behavior exactly otherwise. Only the data-fetching mechanism, param access, and redirect mechanism change.
10. If the file does a single query with no interdependency, a single `useEffect` with one async function inside is fine. If there are several sequential/parallel queries (e.g. `Promise.all([...])` depending on `user`), preserve that exact sequencing and parallelism inside the effect.
11. Handle fetch errors: wrap the async logic in `try { ... } catch (e) { ... } finally { setLoading(false); }`. If the original code had no explicit error handling (most don't, since Next.js would just error-boundary it), add a minimal `error` state that shows a simple inline message ("Something went wrong loading this page.") only if you deem it useful — but don't over-engineer; many of these pages only need the loading/loaded distinction, since Supabase calls rarely error for a logged-out read with RLS allowing public select.
12. Do not touch any file that already has `"use client"` or already uses `@/lib/supabase/client` and does NOT import `@/lib/supabase/server` — those aren't in scope for this task.
13. Keep imports sorted/grouped reasonably but don't do large unrelated reformatting — minimize the diff outside of what's required.

## Example transformation

Before:
```tsx
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function MyPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data } = await supabase.from("things").select("*");
  return <div>{data?.map(...)}</div>;
}
```

After:
```tsx
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useSupabaseUser } from "@/hooks/use-supabase-user";

export default function MyPage() {
  const router = useRouter();
  const { user, loading: userLoading } = useSupabaseUser();
  const [data, setData] = useState<any[] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (userLoading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    const supabase = createClient();
    (async () => {
      try {
        const { data } = await supabase.from("things").select("*");
        setData(data);
      } finally {
        setLoading(false);
      }
    })();
  }, [user, userLoading, router]);

  if (userLoading || loading) return <div>Loading…</div>;

  return <div>{data?.map(...)}</div>;
}
```

## When done with your batch

Run `cd ~/work/AZa && npx tsc --noEmit 2>&1 | grep -E "$(echo YOUR_FILES | tr ' ' '|')"` (filter to just your files) to sanity check for obvious type errors in your files specifically — the whole repo won't typecheck cleanly until ALL batches are done, so ignore errors outside your assigned files.

Report back: list of files converted, any file where you had to deviate from the pattern (and why), and any `generateMetadata`/`metadata` exports you removed.
