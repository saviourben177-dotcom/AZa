"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, GraduationCap, Briefcase, Trophy, Search, Wallet } from "lucide-react";
import { AppShell } from "@/components/aza/app-shell";
import { IdeaCard } from "@/components/aza/idea-card";
import { Empty } from "@/components/aza/kit";
import { Skeleton } from "@/components/skeleton/skeleton";
import { SkeletonOpportunityCard } from "@/components/skeleton/skeleton-card";
import { OpportunityCard, Deadline, Tag } from "@/components/aza/ui";
import { recordHref } from "@/lib/aza/record-routes";
import GettingStartedCard from "@/components/aza/getting-started-card";
import CoreStreakBadge from "@/components/aza/core-streak-badge";
import AppGuideGate from "@/components/app-guide/app-guide-gate";
import { createClient } from "@/lib/supabase/client";
import { useSupabaseUser } from "@/hooks/use-supabase-user";
import { hasSeenIntro } from "@/lib/intro/storage";
import { mapDbOpportunityToPrototype, mapDbIdeaToPrototype } from "@/lib/aza/mappers";
import { getGettingStartedState, type GettingStartedState } from "@/lib/aza/getting-started";

// Categories shown on the homepage. If your /discover page filters by
// different category values, update the `category` strings below to match
// exactly what /discover expects.
//
// Jobs is listed first deliberately: job_gig is by far the largest category
// in the database (190 rows vs. a handful each for the others) and is the
// category we most want users to find, so it gets the lead position rather
// than being buried only in the full Discover grid.
// Hackathon deliberately left off this row — it's still a full category in
// Discover, just dropped from this shortcut row because 5 tiles read as
// crowded on a phone screen. Jobs stays first (same reasoning as above).
const CATEGORIES = [
  { label: "Jobs", category: "job_gig", icon: Wallet },
  { label: "Scholarships", category: "scholarship", icon: GraduationCap },
  { label: "Internships", category: "internship", icon: Briefcase },
  { label: "Competitions", category: "competition", icon: Trophy },
];

type Streak = { currentStreakDays: number; lastActivityKind: string | null; atRisk: boolean };

export default function HomePage() {
  const router = useRouter();
  const { user, loading: userLoading } = useSupabaseUser();

  const [loading, setLoading] = useState(true);
  const [redirecting, setRedirecting] = useState(false);
  const [showAppGuide, setShowAppGuide] = useState(false);
  const [oppList, setOppList] = useState<any[]>([]);
  const [displayClosing, setDisplayClosing] = useState<any[]>([]);
  const [ideaList, setIdeaList] = useState<any[]>([]);
  const [gettingStarted, setGettingStarted] = useState<GettingStartedState | null>(null);
  const [streak, setStreak] = useState<Streak | null>(null);

  useEffect(() => {
    if (userLoading) return;

    if (!user) {
      if (!hasSeenIntro()) {
        setRedirecting(true);
        router.replace("/welcome");
        return;
      }
    }

    const supabase = createClient();

    (async () => {
      try {
        // Real gate: only a signed-in user whose own profile row says they
        // haven't seen the guide gets it. Guests (no profile row yet) never
        // see it here — it's shown after they actually have an account.
        let appGuide = false;
        if (user) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("has_seen_app_guide")
            .eq("id", user.id)
            .maybeSingle();
          appGuide = profile?.has_seen_app_guide === false;
        }
        setShowAppGuide(appGuide);

        // public_profiles is a view with no declared foreign key back to
        // ideas.user_id, so PostgREST can't resolve it as an embed — embedding
        // it (public_profiles(...)) fails the whole query. Fetch separately.
        //
        // job_gig listings are fetched as their own guaranteed slice rather
        // than left to the general query. Jobs are ongoing/rolling postings
        // with no deadline (every job_gig row has deadline = null), so
        // sorting the general query by deadline ascending pushes every job
        // to the very end — with only a 20-row limit and several other
        // categories that do have near-term deadlines, jobs (190 rows, the
        // largest category by far) were getting squeezed out of the home
        // feed almost entirely. Fetching them separately and merging
        // guarantees jobs are always represented here regardless of how
        // many deadline-bearing opportunities exist in other categories.
        const [{ data: dbOppsGeneral }, { data: dbJobs }, { data: dbIdeas }] = await Promise.all([
          supabase
            .from("opportunities")
            .select("*")
            .neq("category", "job_gig")
            .order("deadline", { ascending: true, nullsFirst: false })
            .limit(14),
          supabase
            .from("opportunities")
            .select("*")
            .eq("category", "job_gig")
            .order("created_at", { ascending: false })
            .limit(6),
          supabase
            .from("ideas")
            .select("*")
            .order("created_at", { ascending: false })
            .limit(6),
        ]);

        // Interleave rather than append, so jobs show up throughout the
        // "Latest opportunities" list instead of all landing at the end.
        const general = dbOppsGeneral ?? [];
        const jobs = dbJobs ?? [];
        const dbOpps: any[] = [];
        let gi = 0;
        let ji = 0;
        while (gi < general.length || ji < jobs.length) {
          if (gi < general.length) dbOpps.push(general[gi++]);
          if (ji < jobs.length) dbOpps.push(jobs[ji++]);
        }

        const ideaIds = (dbIdeas ?? []).map((i: any) => i.id);
        const ideaAuthorIds = Array.from(new Set((dbIdeas ?? []).map((i: any) => i.user_id).filter(Boolean)));
        let ideaProfileMap = new Map<string, { full_name: string | null; avatar_url: string | null }>();
        if (ideaAuthorIds.length > 0) {
          const { data: profiles } = await supabase
            .from("public_profiles")
            .select("id, full_name, avatar_url")
            .in("id", ideaAuthorIds as string[]);
          ideaProfileMap = new Map(
            (profiles ?? []).map((p: any) => [p.id as string, { full_name: p.full_name, avatar_url: p.avatar_url }])
          );
        }

        const [upvotesResult, ideaSavesResult, opportunitySavesResult] = await Promise.all([
          user && ideaIds.length > 0
            ? supabase.from("idea_upvotes").select("idea_id").eq("user_id", user.id).in("idea_id", ideaIds)
            : Promise.resolve({ data: null }),
          user && ideaIds.length > 0
            ? supabase.from("saved_ideas").select("idea_id").eq("user_id", user.id).in("idea_id", ideaIds)
            : Promise.resolve({ data: null }),
          user && (dbOpps ?? []).length > 0
            ? supabase
                .from("saved_opportunities")
                .select("opportunity_id")
                .eq("user_id", user.id)
                .in("opportunity_id", (dbOpps ?? []).map((o: any) => o.id))
            : Promise.resolve({ data: null }),
        ]);
        const upvotedIdeaIds = new Set((upvotesResult.data ?? []).map((row: any) => row.idea_id));
        const savedIdeaIds = new Set((ideaSavesResult.data ?? []).map((row: any) => row.idea_id));
        const savedOpportunityIds = new Set(
          (opportunitySavesResult.data ?? []).map((row: any) => row.opportunity_id)
        );

        // No mock fallback: an empty real result is a genuine "nothing here
        // yet" state, not a reason to show unrelated demo content as if it
        // were real.
        const mappedOpps = (dbOpps ?? []).map((o: any) => mapDbOpportunityToPrototype(o, savedOpportunityIds.has(o.id)));
        const closing = mappedOpps.filter((o: any) => o.daysLeft !== null && o.daysLeft <= 10);

        // Jobs have no deadline (daysLeft is always null for them), so they
        // can never qualify as "closing soon" on their own merits — that's
        // correct, a rolling job posting genuinely isn't closing. But jobs
        // are the category we most want seen, so guarantee at least a
        // couple of job listings always appear in this section too, not
        // only when there happen to be zero genuinely-closing opportunities.
        const closingJobs = mappedOpps.filter((o: any) => o.category === "job_gig").slice(0, 2);
        const closingNonJobs = closing.filter((o: any) => o.category !== "job_gig");
        const mixedClosing = [...closingJobs, ...closingNonJobs];
        setOppList(mappedOpps);
        setDisplayClosing(mixedClosing.length > 0 ? mixedClosing : mappedOpps.slice(0, 6));

        const mappedIdeas = (dbIdeas ?? []).map((i: any) =>
          mapDbIdeaToPrototype({
            ...i,
            public_profiles: ideaProfileMap.get(i.user_id),
            is_upvoted: upvotedIdeaIds.has(i.id),
            is_saved: savedIdeaIds.has(i.id),
          })
        );
        setIdeaList(mappedIdeas);

        if (user) {
          const gs = await getGettingStartedState(supabase, user.id);
          setGettingStarted(gs);

          const { data: streakRow } = await supabase
            .from("user_core_streaks")
            .select("current_streak_days, streak_last_counted_date, last_activity_kind")
            .eq("user_id", user.id)
            .maybeSingle();
          if (streakRow) {
            // UTC "today" vs the row's last counted day — mirrors the at-risk
            // window send_skill_streak_risk_notifications checks server-side:
            // last counted yesterday, nothing yet today, so it lapses at UTC
            // midnight unless a qualifying action happens today.
            const todayUtc = new Date().toISOString().slice(0, 10);
            const yesterdayUtc = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
            const atRisk =
              streakRow.streak_last_counted_date === yesterdayUtc &&
              streakRow.streak_last_counted_date !== todayUtc;
            setStreak({
              currentStreakDays: streakRow.current_streak_days,
              lastActivityKind: streakRow.last_activity_kind,
              atRisk,
            });
          }
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [user, userLoading, router]);

  if (userLoading || redirecting || loading) {
    return (
      <AppShell>
        <section className="mb-8 rounded-lg border border-primary/20 bg-primary-soft p-5 shadow-[var(--shadow-card)] md:p-6">
          <Skeleton className="h-3 w-20 bg-primary/20" />
          <Skeleton className="mt-2 h-7 w-[80%] bg-primary/20" />
          <Skeleton className="mt-2 h-3.5 w-[60%] bg-primary/20" />
        </section>

        <div className="mb-3 flex items-center justify-between">
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-4 w-14" />
        </div>
        <div className="mb-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <SkeletonOpportunityCard />
          <SkeletonOpportunityCard />
          <SkeletonOpportunityCard />
        </div>

        <div className="mb-3 flex items-center justify-between">
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-4 w-14" />
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          <Skeleton className="h-32 w-full rounded-lg" />
          <Skeleton className="h-32 w-full rounded-lg" />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      {showAppGuide && <AppGuideGate shouldShow />}
      <h1 className="text-2xl md:text-3xl font-display font-extrabold text-foreground">
        Find your next opportunity
      </h1>

      <Link
        href="/search"
        className="mt-5 mb-4 flex items-center gap-3 rounded-lg border border-input bg-card px-4 py-3.5 text-sm text-muted-foreground shadow-sm hover:border-primary/40"
      >
        <Search className="size-4 shrink-0" />
        Search scholarships, grants, fellowships...
      </Link>

      {streak && (
        <CoreStreakBadge
          currentStreakDays={streak.currentStreakDays}
          lastActivityKind={streak.lastActivityKind}
          streakAtRiskToday={streak.atRisk}
        />
      )}

      {gettingStarted && <GettingStartedCard state={gettingStarted} />}

      <div className="mt-7">
        <SectionHead title="Closing soon" to="/discover" />
        {displayClosing.length === 0 ? (
          <div className="mb-10">
            <Empty title="No opportunities yet" sub="Check back soon for new listings." />
          </div>
        ) : (
          <div className="-mx-4 mb-10 flex snap-x gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-2 md:gap-3 md:overflow-visible md:px-0 lg:grid-cols-3">
            {displayClosing.map((o: any) => (
              <Link
                key={o.id}
                href={recordHref("opportunity", o.id)}
                className={`card-lift relative flex w-[72%] shrink-0 snap-start flex-col gap-3 overflow-hidden rounded-lg border-t-4 bg-card p-4 pt-5 md:w-auto ${
                  o.daysLeft !== null && o.daysLeft <= 7 ? "border-urgent" : "border-primary"
                }`}
              >
                <span className="emboss grid size-10 shrink-0 place-items-center rounded-md border font-display text-sm font-bold">
                  {o.orgMark}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold uppercase tracking-wide text-primary-strong">{o.category}</p>
                  <h3 className="mt-1 text-base leading-snug">{o.title}</h3>
                </div>
                <div className="mt-auto flex flex-wrap items-center gap-1.5">
                  {o.amount && <Tag tone="primary">{o.amount}</Tag>}
                  <Deadline days={o.daysLeft} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="mb-7">
        <h2 className="mb-3 text-lg font-display font-bold text-foreground">Browse by category</h2>
        <div className="grid grid-cols-4 gap-2">
          {CATEGORIES.map(({ label, category, icon: Icon }) => (
            <Link
              key={category}
              href={`/discover?category=${category}`}
              className="group flex flex-col items-center gap-2"
            >
              <span className="grid size-14 place-items-center rounded-2xl border bg-card text-primary transition-colors group-hover:bg-primary-soft">
                <Icon className="size-5" />
              </span>
              <span className="text-xs text-muted-foreground">{label}</span>
            </Link>
          ))}
        </div>
      </div>

      <SectionHead title="Latest opportunities" to="/discover" />
      {oppList.length === 0 ? (
        <div className="mb-10">
          <Empty title="No opportunities yet" sub="Check back soon for new listings." />
        </div>
      ) : (
        <div className="mb-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {oppList.slice(0, 3).map((o: any) => (
            <OpportunityCard key={o.id} o={o} />
          ))}
        </div>
      )}

      <SectionHead title="From the community" to="/growth" />
      {ideaList.length === 0 ? (
        <Empty title="No ideas posted yet" />
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {ideaList.slice(0, 3).map((i: any) => (
            <IdeaCard key={i.id} idea={i} currentUserId={user?.id} />
          ))}
        </div>
      )}
    </AppShell>
  );
}

function SectionHead({ title, to }: { title: string; to: "/discover" | "/growth" }) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <h2 className="text-lg font-display font-bold text-foreground">{title}</h2>
      <Link
        href={to}
        className="inline-flex h-11 items-center gap-1 rounded-md px-2 text-sm font-bold text-primary-strong hover:bg-primary-soft"
      >
        See all <ArrowRight className="size-4" />
      </Link>
    </div>
  );
}
