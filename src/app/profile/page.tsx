"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bookmark, Coins, FileText, Lightbulb, PenLine, Settings, Users } from "lucide-react";
import { Tile, Empty } from "@/components/aza/kit";
import { AppShell } from "@/components/aza/app-shell";
import { IdeaCard } from "@/components/aza/idea-card";
import { Avatar, OpportunityCard } from "@/components/aza/ui";
import { createClient } from "@/lib/supabase/client";
import { useSupabaseUser } from "@/hooks/use-supabase-user";
import { mapDbIdeaToPrototype, mapDbOpportunityToPrototype } from "@/lib/aza/mappers";
import { Skeleton } from "@/components/skeleton/skeleton";
import { SkeletonTile } from "@/components/skeleton/skeleton-card";

function cvCompletionPercent(cv: {
  summary: string | null;
  skills: string[] | null;
  education: unknown;
  experience: unknown;
} | null): number {
  if (!cv) return 0;
  const sections = [
    !!cv.summary?.trim(),
    (cv.skills?.length ?? 0) > 0,
    Array.isArray(cv.education) && cv.education.length > 0,
    Array.isArray(cv.experience) && cv.experience.length > 0,
  ];
  const filled = sections.filter(Boolean).length;
  return Math.round((filled / sections.length) * 100);
}

export default function ProfilePage() {
  const router = useRouter();
  const { user, loading: userLoading } = useSupabaseUser();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [profileData, setProfileData] = useState<{
    id: string;
    name: string;
    role: string;
    location: string;
    avatarUrl: string | null;
  } | null>(null);
  const [myIdeas, setMyIdeas] = useState<ReturnType<typeof mapDbIdeaToPrototype>[]>([]);
  const [savedCount, setSavedCount] = useState(0);
  const [appliedCount, setAppliedCount] = useState(0);
  const [cvPercent, setCvPercent] = useState(0);
  const [coinBalance, setCoinBalance] = useState(0);
  const [savedOpportunities, setSavedOpportunities] = useState<ReturnType<typeof mapDbOpportunityToPrototype>[]>([]);

  useEffect(() => {
    if (userLoading) return;
    if (!user) {
      router.replace("/login?next=/profile");
      return;
    }
    const supabase = createClient();
    (async () => {
      try {
        const [{ data: p }, { data: dbIdeas, error: ideasError }, { data: dbSaved }, { data: dbApps }, { data: cv }, { data: coinRow }] =
          await Promise.all([
            supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
            supabase
              .from("ideas")
              // A user's own ideas do not need a profile embed. Keeping this as a
              // direct ownership query means a restrictive/public-profile policy
              // cannot make the whole list look empty.
              .select("*")
              .eq("user_id", user.id)
              .order("created_at", { ascending: false }),
            supabase.from("saved_opportunities").select("opportunity_id").eq("user_id", user.id),
            supabase.from("saved_opportunities").select("opportunity_id").eq("user_id", user.id).eq("status", "applied"),
            supabase.from("cv_profiles").select("summary, skills, education, experience").eq("user_id", user.id).maybeSingle(),
            supabase.from("user_coins").select("balance").eq("user_id", user.id).maybeSingle(),
          ]);

        if (ideasError) throw new Error(`Could not load your ideas: ${ideasError.message}`);

        const nextProfileData = {
          id: user.id,
          name: p?.full_name || user.email?.split("@")[0] || "User",
          role: p?.job_title || "Founder & Builder",
          location: p?.exact_location || p?.region || "Nigeria",
          avatarUrl: p?.avatar_url ?? null,
        };
        setProfileData(nextProfileData);

        const nextMyIdeas = (dbIdeas ?? []).map((i) =>
          mapDbIdeaToPrototype({
            ...i,
            author_name: nextProfileData.name,
            author_avatar_url: nextProfileData.avatarUrl,
          })
        );
        setMyIdeas(nextMyIdeas);
        setSavedCount(dbSaved?.length ?? 0);
        setAppliedCount(dbApps?.length ?? 0);
        setCvPercent(cvCompletionPercent(cv));
        setCoinBalance(coinRow?.balance ?? 0);

        if (dbSaved && dbSaved.length > 0) {
          const oppIds = dbSaved.map((s) => s.opportunity_id);
          const { data: dbOpps } = await supabase
            .from("opportunities")
            .select("*")
            .in("id", oppIds)
            .limit(3);
          setSavedOpportunities((dbOpps ?? []).map((o) => mapDbOpportunityToPrototype(o)));
        } else {
          setSavedOpportunities([]);
        }
      } catch (e) {
        setError(e instanceof Error ? e.message : "Something went wrong loading this page.");
      } finally {
        setLoading(false);
      }
    })();
  }, [user, userLoading, router]);

  if (userLoading || loading || !user || !profileData) {
    return (
      <AppShell>
        <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Skeleton className="size-16 rounded-full" />
          <div>
            <Skeleton className="h-6 w-32" />
            <Skeleton className="mt-2 h-3.5 w-40" />
          </div>
        </div>
        <div className="flex gap-2">
          <Skeleton className="size-11 rounded-md" />
          <Skeleton className="size-11 rounded-md" />
        </div>
      </div>

      <div className="mb-8 grid grid-cols-3 divide-x rounded-lg border bg-card text-center shadow-[var(--shadow-card)]">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="p-4">
            <Skeleton className="mx-auto h-7 w-8" />
            <Skeleton className="mx-auto mt-2 h-3 w-12" />
          </div>
        ))}
      </div>

      <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-4">
        <SkeletonTile />
        <SkeletonTile />
        <SkeletonTile />
        <SkeletonTile />
      </div>
      </AppShell>
    );
  }

  if (error) {
    return (
      <AppShell>
        <div className="py-16 text-center text-sm text-destructive">{error}</div>
      </AppShell>
    );
  }

  const ideasCount = myIdeas.length;

  return (
    <AppShell>
      <div className="mb-8 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar id={profileData.id} size={64} avatarUrl={profileData.avatarUrl} isRealUser />
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-display font-bold text-foreground">
              {profileData.name}
            </h1>
            <p className="text-sm text-muted-foreground">
              {profileData.role} · {profileData.location}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Link
            href="/profile/following"
            aria-label="Following"
            className="grid size-11 place-items-center rounded-md border border-input bg-background hover:bg-accent text-foreground transition-colors"
          >
            <Users className="size-4" />
          </Link>
          <Link
            href="/profile/settings"
            aria-label="Settings"
            className="grid size-11 place-items-center rounded-md border border-input bg-background hover:bg-accent text-foreground transition-colors"
          >
            <Settings className="size-4" />
          </Link>
        </div>
      </div>

      <div className="mb-8 grid grid-cols-3 divide-x rounded-lg border bg-card text-center shadow-[var(--shadow-card)]">
        {[
          ["Ideas", ideasCount],
          ["Saved", savedCount],
          ["Applied", appliedCount],
        ].map(([l, n]) => (
          <div key={l as string} className="p-4">
            <p className="tabular font-display text-2xl font-extrabold text-foreground">{n}</p>
            <p className="text-sm text-muted-foreground">{l}</p>
          </div>
        ))}
      </div>

      <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tile to="/profile/edit" icon={PenLine} title="Edit profile" sub="Name, role, bio" />
        <Tile to="/profile/cv" icon={FileText} title="CV" sub="View and tailor" />
        <Tile to="/profile/saved" icon={Bookmark} title="Saved" sub="Opportunities, ideas" />
        <Tile to="/growth/my-ideas" icon={Lightbulb} title="My ideas" sub="Manage posts" />
        <Tile to="/growth/courses" icon={Coins} title="Coins" sub={`${coinBalance.toLocaleString()} balance`} />
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <div>
          <h2 className="mb-3 flex items-center gap-2 text-lg font-display font-bold text-foreground">
            <Bookmark className="size-4 text-primary" /> Saved
          </h2>
          {savedOpportunities.length === 0 ? (
            <Empty title="No saved opportunities yet" sub="Bookmark one from Discover to see it here." />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {savedOpportunities.map((o) => (
                <OpportunityCard key={o.id} o={o} />
              ))}
            </div>
          )}

          <h2 className="mb-3 mt-8 text-lg font-display font-bold text-foreground">Your ideas</h2>
          <div className="grid gap-3">
            {myIdeas.length > 0 ? (
              myIdeas.map((i) => <IdeaCard key={i.id} idea={i} currentUserId={user.id} />)
            ) : (
              <p className="text-sm text-muted-foreground">No ideas posted yet.</p>
            )}
          </div>
        </div>

        <aside className="h-fit rounded-lg border bg-card p-5 shadow-[var(--shadow-card)]">
          <FileText className="size-5 text-primary" />
          <h2 className="mt-3 text-base font-display font-bold text-foreground">
            Your CV is {cvPercent}% complete
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {cvPercent < 100
              ? "Add education and experience to tailor applications automatically."
              : "Your CV is ready to tailor applications automatically."}
          </p>
          <div className="mt-4 h-2 rounded-full bg-muted">
            <div className="h-2 rounded-full bg-primary" style={{ width: `${cvPercent}%` }} />
          </div>
          <Link
            href="/profile/cv"
            className="mt-4 inline-flex h-11 items-center text-sm font-bold text-primary-strong hover:underline"
          >
            {cvPercent < 100 ? "Finish CV →" : "View CV →"}
          </Link>
        </aside>
      </div>
    </AppShell>
  );
}
