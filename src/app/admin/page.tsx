"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { AppShell } from "@/components/aza/app-shell";
import { PageHeader } from "@/components/aza/ui";
import { Stat } from "@/components/aza/kit";
import { ReportsQueue } from "@/components/aza/reports-queue";

type AdminLogEntry = {
  action: string;
  table_name: string;
  summary: string | null;
  created_at: string;
};

export default function AdminPage() {
  const [businessCount, setBusinessCount] = useState<number | null>(null);
  const [ideaLibraryCount, setIdeaLibraryCount] = useState<number | null>(null);
  const [teamCount, setTeamCount] = useState<number | null>(null);
  const [courseCount, setCourseCount] = useState<number | null>(null);
  const [recentLog, setRecentLog] = useState<AdminLogEntry[] | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = createClient();
    (async () => {
      try {
        const [
          { count: businessCountRes },
          { count: ideaLibraryCountRes },
          { count: teamCountRes },
          { count: courseCountRes },
        ] = await Promise.all([
          supabase.from("businesses").select("*", { count: "exact", head: true }),
          supabase.from("idea_library").select("*", { count: "exact", head: true }),
          supabase
            .from("ideas")
            .select("*", { count: "exact", head: true })
            .eq("looking_for_collaborators", true),
          // Replaces the retired skill_paths count (guided Skills paths feature
          // dropped — see the courses_prep_coins_schema migration). There is no
          // dedicated /admin/courses moderation page yet, so this stat links
          // through to the live /growth/courses list for now.
          supabase.from("courses").select("*", { count: "exact", head: true }),
        ]);
        setBusinessCount(businessCountRes);
        setIdeaLibraryCount(ideaLibraryCountRes);
        setTeamCount(teamCountRes);
        setCourseCount(courseCountRes);

        const { data: recentLogData } = await supabase
          .from("admin_content_log")
          .select("action, table_name, summary, created_at")
          .order("created_at", { ascending: false })
          .limit(20);
        setRecentLog(recentLogData);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return (
      <AppShell>
        <PageHeader title="Admin" sub="Moderate content and manage the platform." />
        <div className="p-8 text-sm text-muted-foreground">Loading…</div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <PageHeader title="Admin" sub="Moderate content and manage the platform." />

      <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Link href="/admin/businesses">
          <Stat label="Businesses" value={businessCount ?? 0} />
        </Link>
        <Link href="/admin/idea-library">
          <Stat label="Idea Library" value={ideaLibraryCount ?? 0} />
        </Link>
        <Link href="/admin/teams">
          <Stat label="Open Teams" value={teamCount ?? 0} />
        </Link>
        <Link href="/growth/courses">
          <Stat label="Courses" value={courseCount ?? 0} />
        </Link>
      </div>

      <section>
        <h2 className="mb-2 text-sm font-medium text-muted-foreground">Recent admin actions</h2>
        <div className="rounded-lg border bg-card">
          {recentLog && recentLog.length > 0 ? (
            <ul className="divide-y">
              {recentLog.map((entry, i) => (
                <li key={i} className="flex justify-between px-4 py-2 text-sm">
                  <span>{entry.summary}</span>
                  <span className="text-muted-foreground">
                    {new Date(entry.created_at).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="p-4 text-sm text-muted-foreground">No admin actions yet.</p>
          )}
        </div>
      </section>

      <div className="mt-8">
        <ReportsQueue />
      </div>
    </AppShell>
  );
}
