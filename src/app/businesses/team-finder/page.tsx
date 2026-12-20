"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Users } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { AppShell } from "@/components/aza/app-shell";
import { BackLink, btn, Empty } from "@/components/aza/kit";
import { PageHeader, Tag } from "@/components/aza/ui";
import { recordHref } from "@/lib/aza/record-routes";
import { Skeleton } from "@/components/skeleton/skeleton";
import { SkeletonListRow } from "@/components/skeleton/skeleton-card";

const ROLE_FILTERS = ["All", "Developer", "Designer", "Marketing", "AI/ML", "Finance"];

interface IdeaRole {
  role_name: string;
  slots_needed: number;
  slots_filled: number;
}

interface Idea {
  id: string;
  title: string;
  category: string | null;
  created_at: string;
  idea_roles: IdeaRole[];
}

export default function TeamFinderPage() {
  const searchParams = useSearchParams();
  const role = searchParams.get("role") ?? undefined;
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = createClient();
    (async () => {
      try {
        const { data: ideasRaw } = await supabase
          .from("ideas")
          .select("id, title, category, created_at, idea_roles(role_name, slots_needed, slots_filled)")
          .eq("looking_for_collaborators", true)
          .eq("visibility", "public")
          .order("created_at", { ascending: false })
          .limit(50);

        let filtered = (ideasRaw ?? []) as unknown as Idea[];
        if (role && role !== "All") {
          filtered = filtered.filter((idea) =>
            (idea.idea_roles ?? []).some((r) =>
              r.role_name.toLowerCase().includes(role.toLowerCase())
            )
          );
        }
        setIdeas(filtered);
      } finally {
        setLoading(false);
      }
    })();
  }, [role]);

  if (loading) {
    return (
      <AppShell>
        <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Skeleton className="h-8 w-8 rounded-full" />
          <Skeleton className="h-6 w-32" />
        </div>
        <Skeleton className="h-9 w-20 rounded-full" />
      </div>
      <Skeleton className="mt-2 h-3.5 w-56" />

      <Skeleton className="mt-6 h-12 w-full rounded-full" />

      <div className="mt-4 flex gap-2">
        <Skeleton className="h-9 w-14 rounded-full" />
        <Skeleton className="h-9 w-24 rounded-full" />
        <Skeleton className="h-9 w-22 rounded-full" />
        <Skeleton className="h-9 w-26 rounded-full" />
      </div>

      <div className="mt-5 space-y-3">
        <SkeletonListRow />
        <SkeletonListRow />
        <SkeletonListRow />
      </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <BackLink to="/businesses" label="Business" />
      <PageHeader
        title="Team Finder"
        sub="Teams looking for people like you"
        action={
          <div className="flex gap-2">
            <Link href="/growth/ideas/new?team=1" className={btn.primary}>
              Post project
            </Link>
            <Link href="/businesses/team-finder/my-requests" className={btn.secondary}>
              My requests
            </Link>
          </div>
        }
      />

      <div className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0">
        {ROLE_FILTERS.map((r) => (
          <Link
            key={r}
            href={r === "All" ? "/businesses/team-finder" : `/businesses/team-finder?role=${r}`}
            className={`h-11 shrink-0 rounded-md border px-3.5 text-sm font-medium flex items-center ${
              (role ?? "All") === r
                ? "border-primary bg-primary-soft font-semibold text-primary-strong"
                : "bg-background text-muted-foreground hover:text-foreground"
            }`}
          >
            {r}
          </Link>
        ))}
      </div>

      {ideas.length === 0 ? (
        <Empty
          title="No open teams right now"
          sub="Check back soon, or post your own project to find collaborators."
          action={
            <Link href="/growth/ideas/new?team=1" className={btn.primary}>
              Post a project
            </Link>
          }
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {ideas.map((idea) => {
            const roles = idea.idea_roles ?? [];
            const openRoles = roles.filter((r) => r.slots_filled < r.slots_needed);
            const totalMembersNeeded = roles.reduce((sum, r) => sum + r.slots_needed, 0);
            return (
              <Link
                key={idea.id}
                href={recordHref("team", idea.id)}
                className="card-lift flex flex-col gap-2 rounded-lg border bg-card p-4 transition-colors hover:border-border-strong"
              >
                <p className="text-xs font-bold uppercase tracking-wide text-primary-strong">
                  {openRoles.length > 0
                    ? `Needs ${openRoles.map((r) => r.role_name).join(", ")}`
                    : "Team full"}
                </p>
                <h3 className="text-base font-semibold text-foreground">{idea.title}</h3>
                <div className="mt-auto flex flex-wrap gap-1.5 pt-1">
                  {idea.category && <Tag>{idea.category}</Tag>}
                  <Tag icon={<Users className="size-3.5" />}>
                    {totalMembersNeeded} {totalMembersNeeded === 1 ? "spot" : "spots"}
                  </Tag>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
