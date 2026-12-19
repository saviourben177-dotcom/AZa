"use client";

import { useEffect, useState } from "react";
import { useRecordParam } from "@/hooks/use-record-param";
import { createClient } from "@/lib/supabase/client";
import { useSupabaseUser } from "@/hooks/use-supabase-user";
import { AppShell } from "@/components/aza/app-shell";
import { BackLink } from "@/components/aza/kit";
import CourseDetailClient from "./course-detail-client";

export default function CourseDetailPage() {
  const id = useRecordParam("id");
  const { user, loading: userLoading } = useSupabaseUser();
  const [course, setCourse] = useState<any | null>(null);
  const [progress, setProgress] = useState<{
    is_unlocked: boolean;
    progress_percent: number | null;
    completed_at: string | null;
  } | null>(null);
  const [coinBalance, setCoinBalance] = useState(0);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (userLoading) return;
    if (!id) {
      setNotFound(true);
      setLoading(false);
      return;
    }
    const supabase = createClient();
    (async () => {
      try {
        const { data: courseRow } = await supabase
          .from("courses")
          .select("*")
          .eq("id", id)
          .eq("is_published", true)
          .maybeSingle();

        if (!courseRow) {
          setNotFound(true);
          return;
        }
        setCourse(courseRow);

        if (user) {
          const [{ data: progressRow }, { data: coinRow }] = await Promise.all([
            supabase
              .from("course_progress")
              .select("is_unlocked, progress_percent, completed_at")
              .eq("user_id", user.id)
              .eq("course_id", courseRow.id)
              .maybeSingle(),
            supabase.from("user_coins").select("balance").eq("user_id", user.id).maybeSingle(),
          ]);
          setProgress(progressRow);
          setCoinBalance(coinRow?.balance ?? 0);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [id, user, userLoading]);

  if (userLoading || loading) {
    return (
      <AppShell>
        <div className="p-8 text-sm text-muted-foreground">Loading…</div>
      </AppShell>
    );
  }

  if (notFound || !course) {
    return (
      <AppShell>
        <BackLink to="/growth/courses" label="Courses" />
        <div className="p-8 text-sm text-muted-foreground">Course not found.</div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <BackLink to="/growth/courses" label="Courses" />
      <CourseDetailClient
        course={course}
        isAuthed={!!user}
        initialIsUnlocked={!course.is_coin_gated || progress?.is_unlocked === true}
        initialCoinBalance={coinBalance}
        initialProgressPercent={progress?.progress_percent ?? null}
        initialIsCompleted={!!progress?.completed_at}
      />
    </AppShell>
  );
}
