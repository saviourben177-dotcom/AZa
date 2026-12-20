"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, Lightbulb, MessageSquareText, PenLine, GraduationCap, Sprout } from "lucide-react";
import { AppShell } from "@/components/aza/app-shell";
import { IdeaCard } from "@/components/aza/idea-card";
import { Empty, Progress, Section, Tile } from "@/components/aza/kit";
import { PageHeader } from "@/components/aza/ui";
import { createClient } from "@/lib/supabase/client";
import { useSupabaseUser } from "@/hooks/use-supabase-user";
import { mapDbIdeaToPrototype } from "@/lib/aza/mappers";
import type { Idea } from "@/lib/aza-data";
import { Skeleton } from "@/components/skeleton/skeleton";
import { SkeletonTile } from "@/components/skeleton/skeleton-card";

export default function GrowthHubPage() {
  const { user, loading: userLoading } = useSupabaseUser();
  const [displayedIdeas, setDisplayedIdeas] = useState<Idea[]>([]);
  const [userSkills, setUserSkills] = useState<{ name: string; progress_percent: number }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (userLoading) return;
    const supabase = createClient();
    (async () => {
      try {
        // Fire-and-forget: powers the "Explore the Growth Hub" step of the real
        // getting-started checklist. Idempotent server-side (on conflict do
        // nothing), so no need to await/guard against repeat visits here.
        if (user) {
          void supabase.rpc("record_growth_hub_visit");
        }

        // public_profiles is a view with no declared foreign key back to
        // ideas.user_id, so PostgREST can't resolve it as an embed — embedding
        // it (public_profiles(...)) fails the whole query. Fetch separately.
        const { data: dbIdeas } = await supabase
          .from("ideas")
          .select("*")
          .order("upvotes_count", { ascending: false })
          .limit(4);

        const authorIds = Array.from(new Set((dbIdeas ?? []).map((i) => i.user_id).filter(Boolean)));
        let profileMap = new Map<string, { full_name: string | null; avatar_url: string | null }>();
        if (authorIds.length > 0) {
          const { data: profiles } = await supabase
            .from("public_profiles")
            .select("id, full_name, avatar_url")
            .in("id", authorIds);
          profileMap = new Map((profiles ?? []).map((p) => [p.id as string, { full_name: p.full_name, avatar_url: p.avatar_url }]));
        }

        setDisplayedIdeas(
          (dbIdeas ?? []).map((i) =>
            mapDbIdeaToPrototype({ ...i, public_profiles: profileMap.get(i.user_id) })
          )
        );

        if (user) {
          const { data: skillsRaw } = await supabase
            .from("user_skills")
            .select("progress_percent, skills(name)")
            .eq("user_id", user.id)
            .order("added_at", { ascending: false })
            .limit(5);
          setUserSkills(
            (skillsRaw ?? []).map((s) => ({
              name: (s.skills as unknown as { name: string })?.name ?? "Skill",
              progress_percent: s.progress_percent,
            }))
          );
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [user, userLoading]);

  if (userLoading || loading) {
    return (
      <AppShell>
        <Skeleton className="h-3 w-24" />
      <Skeleton className="mt-2 h-6 w-52" />

      <Skeleton className="mt-5 h-12 w-full rounded-md" />

      <div className="mt-6 grid grid-cols-2 gap-3">
        <SkeletonTile />
        <SkeletonTile />
        <SkeletonTile />
        <SkeletonTile />
      </div>

      <div className="mt-7 flex items-center justify-between">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="h-3.5 w-12" />
      </div>
      <div className="mt-4 space-y-3">
        <Skeleton className="h-20 w-full rounded-lg" />
        <Skeleton className="h-20 w-full rounded-lg" />
      </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <PageHeader title="Growth" sub="Learn, build and get feedback" />
      <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-6">
        <Tile to="/growth/ideas" icon={Lightbulb} title="Ideas" sub="Community feed" />
        <Tile to="/growth/ideas/new" icon={PenLine} title="Share" sub="Post an idea" />
        <Tile to="/growth/skills" icon={Sprout} title="Skills" sub="Your progress" />
        <Tile to="/growth/courses" icon={BookOpen} title="Courses" sub="Free and paid" />
        <Tile to="/growth/prep" icon={GraduationCap} title="Prep" sub="Interview ready" />
        <Tile to="/growth/assistant" icon={MessageSquareText} title="Assistant" sub="Ask anything" />
      </div>
      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <Section title="Trending ideas">
          {displayedIdeas.length === 0 ? (
            <Empty title="No ideas yet" sub="Be the first to share what you're building." />
          ) : (
            <div className="grid gap-3">
              {displayedIdeas.map((i) => (
                <IdeaCard key={i.id} idea={i} currentUserId={user?.id} />
              ))}
            </div>
          )}
        </Section>
        <Section title="Your skills">
          {userSkills.length === 0 ? (
            <Empty title="No skills tracked yet" />
          ) : (
            <Link
              href="/growth/skills"
              className="card-lift block space-y-4 rounded-lg border bg-card p-5 shadow-[var(--shadow-card)]"
            >
              {userSkills.map((s) => (
                <div key={s.name}>
                  <div className="mb-1.5 flex justify-between text-sm">
                    <span className="font-semibold text-foreground">{s.name}</span>
                    <span className="tabular font-bold text-primary-strong">{s.progress_percent}%</span>
                  </div>
                  <Progress value={s.progress_percent} />
                </div>
              ))}
            </Link>
          )}
        </Section>
      </div>
    </AppShell>
  );
}
