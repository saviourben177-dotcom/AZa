"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { useSupabaseUser } from "@/hooks/use-supabase-user";
import { AppShell } from "@/components/aza/app-shell";
import { BackLink, Empty } from "@/components/aza/kit";
import { PageHeader } from "@/components/aza/ui";
import CoinBadge from "@/components/aza/coin-badge";
import CategoryPills from "./category-pills";
import CourseCard from "./course-card";
import { suggestGrowthDefaults } from "@/lib/growth-personalization";
import type { Tables } from "@/lib/supabase/database.types";
import { Skeleton } from "@/components/skeleton/skeleton";
import { SkeletonListRow } from "@/components/skeleton/skeleton-card";

function categoryLabel(c: string): string {
  return c.replace(/_/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export default function CoursesPage() {
  const searchParams = useSearchParams();
  const explicitCategory = searchParams.get("category") ?? undefined;
  const { user, loading: userLoading } = useSupabaseUser();

  const [courses, setCourses] = useState<Tables<"courses">[] | null>(null);
  const [categories, setCategories] = useState<string[]>([]);
  const [suggestedCategory, setSuggestedCategory] = useState<string | null>(null);
  const [progressByCourse, setProgressByCourse] = useState(
    new Map<string, { is_unlocked: boolean; progress_percent: number | null; completed_at: string | null }>(),
  );
  const [coinBalance, setCoinBalance] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (userLoading) return;
    const supabase = createClient();
    (async () => {
      try {
        // Tailoring: when the person hasn't picked a category explicitly (no
        // ?category= in the URL — including never having clicked "All", which
        // sets category=all below), default to the one their onboarding
        // profile suggests. This never hides other categories — it's only
        // which pill starts selected — and a signed-out visitor or a profile
        // with no recognizable field simply sees every category, unfiltered,
        // exactly as before.
        let suggested: string | null = null;
        if (user && !explicitCategory) {
          const { data: profile } = await supabase
            .from("profiles")
            .select("field_of_interest, industry, business_description, freelance_skill, skilled_or_unskilled")
            .eq("id", user.id)
            .maybeSingle();
          suggested = suggestGrowthDefaults(profile).category;
        }
        setSuggestedCategory(suggested);

        // "all" is a real, explicit choice (the "All" pill) distinct from "no
        // choice made yet" — only the latter gets the suggested default.
        const effectiveCategory = explicitCategory === "all" ? null : explicitCategory ?? suggested;

        const coursesQuery = supabase
          .from("courses")
          .select("*")
          .eq("is_published", true)
          .order("created_at", { ascending: false })
          .limit(60);

        const { data: coursesData } = effectiveCategory
          ? await coursesQuery.eq("category", effectiveCategory)
          : await coursesQuery;
        setCourses(coursesData);

        // Category pills are built from the full published set, not the
        // filtered one, so switching categories never hides a pill you'd want
        // to switch back to.
        const { data: allPublished } = await supabase
          .from("courses")
          .select("category")
          .eq("is_published", true);
        setCategories(Array.from(new Set((allPublished ?? []).map((c) => c.category))).sort());

        if (user) {
          const [{ data: progressRows }, { data: coinRow }] = await Promise.all([
            supabase
              .from("course_progress")
              .select("course_id, is_unlocked, progress_percent, completed_at")
              .eq("user_id", user.id),
            supabase.from("user_coins").select("balance").eq("user_id", user.id).maybeSingle(),
          ]);
          setProgressByCourse(new Map((progressRows ?? []).map((p) => [p.course_id, p])));
          setCoinBalance(coinRow?.balance ?? 0);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [user, userLoading, explicitCategory]);

  if (userLoading || loading) {
    return (
      <AppShell>
        <div className="flex items-center gap-3">
        <Skeleton className="h-9 w-9 rounded-full" />
        <Skeleton className="h-6 w-32" />
      </div>
      <div className="mt-4 flex gap-2">
        <Skeleton className="h-8 w-16 rounded-full" />
        <Skeleton className="h-8 w-20 rounded-full" />
        <Skeleton className="h-8 w-14 rounded-full" />
      </div>
      <div className="mt-4 space-y-3">
        <SkeletonListRow />
        <SkeletonListRow />
        <SkeletonListRow />
      </div>
      </AppShell>
    );
  }

  const effectiveCategory = explicitCategory === "all" ? null : explicitCategory ?? suggestedCategory;
  const isShowingSuggestion = !explicitCategory && !!suggestedCategory;

  return (
    <AppShell>
      <BackLink to="/growth" label="Growth" />
      <PageHeader
        title="Courses"
        sub="Free and paid"
        action={user ? <CoinBadge balance={coinBalance} /> : undefined}
      />

      <CategoryPills categories={categories} active={effectiveCategory} labelFn={categoryLabel} />

      {isShowingSuggestion ? (
        <p className="mb-4 text-xs font-medium text-muted-foreground">
          Showing {categoryLabel(suggestedCategory!)} courses based on your profile — tap &quot;All&quot; to see everything.
        </p>
      ) : null}

      {!courses || courses.length === 0 ? (
        <Empty title="No courses yet in this category" sub="Check back soon — new courses are added regularly." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => {
            const progress = progressByCourse.get(course.id);
            const isUnlocked = !course.is_coin_gated || progress?.is_unlocked === true;
            return (
              <CourseCard
                key={course.id}
                course={course}
                isAuthed={!!user}
                isUnlocked={isUnlocked}
                progressPercent={progress?.progress_percent ?? null}
                isCompleted={!!progress?.completed_at}
              />
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
