"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PenLine } from "lucide-react";
import { AppShell } from "@/components/aza/app-shell";
import { BackLink, Empty } from "@/components/aza/kit";
import { SkeletonListRow } from "@/components/skeleton/skeleton-card";
import { IdeaCard } from "@/components/aza/idea-card";
import { PageHeader } from "@/components/aza/ui";
import { createClient } from "@/lib/supabase/client";
import { useSupabaseUser } from "@/hooks/use-supabase-user";
import { mapDbIdeaToPrototype } from "@/lib/aza/mappers";
import type { Idea } from "@/lib/aza-data";

export default function MyIdeasPage() {
  const router = useRouter();
  const { user, loading: userLoading } = useSupabaseUser();
  const [list, setList] = useState<Idea[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (userLoading) return;
    if (!user) {
      router.replace("/login?next=/growth/my-ideas");
      return;
    }
    const supabase = createClient();
    (async () => {
      try {
        // Do not embed profiles here: this is an ownership query and it must still
        // work when a profile is private or its public-profile policy changes.
        const [{ data: dbIdeas, error: ideasError }, { data: profile }] = await Promise.all([
          supabase
            .from("ideas")
            .select("*")
            .eq("user_id", user.id)
            .order("created_at", { ascending: false }),
          // This is the signed-in user's own profile, so it remains available even
          // when their public profile is hidden.
          supabase.from("profiles").select("full_name, avatar_url").eq("id", user.id).maybeSingle(),
        ]);

        if (ideasError) throw new Error(`Could not load your ideas: ${ideasError.message}`);

        const authorName = profile?.full_name || user.email?.split("@")[0] || "Member";
        setList(
          (dbIdeas ?? []).map((i) =>
            mapDbIdeaToPrototype({
              ...i,
              author_name: authorName,
              author_avatar_url: profile?.avatar_url ?? null,
            })
          )
        );
      } catch (e) {
        setError(e instanceof Error ? e.message : "Something went wrong loading this page.");
      } finally {
        setLoading(false);
      }
    })();
  }, [user, userLoading, router]);

  if (userLoading || loading || !user) {
    return (
      <AppShell>
        <div className="space-y-3">
          <SkeletonListRow />
          <SkeletonListRow />
          <SkeletonListRow />
        </div>
      </AppShell>
    );
  }

  if (error) {
    return (
      <AppShell>
        <div className="p-8 text-sm text-muted-foreground">{error}</div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <BackLink to="/growth/ideas" label="Ideas" />
      <PageHeader
        title="My ideas"
        sub="Ideas you posted to the community"
        action={
          <Link
            href="/growth/ideas/new"
            className="inline-flex h-11 items-center gap-2 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
          >
            <PenLine className="size-4" /> Share new idea
          </Link>
        }
      />
      {list.length === 0 ? (
        <Empty
          title="No ideas posted yet"
          sub="Share a problem you are solving, get feedback, and find collaborators."
          action={
            <Link
              href="/growth/ideas/new"
              className="inline-flex h-11 items-center justify-center rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
            >
              Post your first idea
            </Link>
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {list.map((i) => (
            <IdeaCard key={i.id} idea={i} currentUserId={user.id} />
          ))}
        </div>
      )}
    </AppShell>
  );
}
