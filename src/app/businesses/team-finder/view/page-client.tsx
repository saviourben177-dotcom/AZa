"use client";

import { useEffect, useState } from "react";
import { useRecordParam } from "@/hooks/use-record-param";
import Link from "next/link";
import { AppShell } from "@/components/aza/app-shell";
import { BackLink, btn } from "@/components/aza/kit";
import { AuthorLine, Tag } from "@/components/aza/ui";
import { recordHref } from "@/lib/aza/record-routes";
import { createClient } from "@/lib/supabase/client";
import { useSupabaseUser } from "@/hooks/use-supabase-user";
import DeleteIdeaButton from "@/components/growth/delete-idea-button";

interface IdeaRole {
  id: string;
  role_name: string;
  slots_needed: number;
  slots_filled: number;
}

interface Idea {
  id: string;
  title: string;
  user_id: string;
  category: string | null;
  created_at: string;
  looking_for_collaborators: boolean;
  visibility: string;
}

export default function TeamDetailPage() {
  const id = useRecordParam("id");
  const { user, loading: userLoading } = useSupabaseUser();

  const [idea, setIdea] = useState<Idea | null>(null);
  const [roles, setRoles] = useState<IdeaRole[]>([]);
  const [authorProfile, setAuthorProfile] = useState<{ full_name: string | null; avatar_url: string | null } | null>(null);
  const [notFoundState, setNotFoundState] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (userLoading) return;
    if (!id) {
      setNotFoundState(true);
      setLoading(false);
      return;
    }
    const supabase = createClient();
    (async () => {
      try {
        // Fetch the idea, its roles, and the author's public profile as three
        // separate queries rather than nested embeds. Two reasons:
        // 1. idea_roles has its own RLS policy — if it's stricter than the one
        //    on ideas, a combined query can come back empty even when the
        //    parent idea is genuinely visible, incorrectly 404ing the page.
        // 2. public_profiles is a VIEW with no foreign-key constraint back to
        //    ideas.user_id. PostgREST's embed syntax (profiles(...)) resolves
        //    joins via declared FK relationships, not just matching column
        //    names — embedding a view with no FK makes the whole query fail,
        //    which also 404s the page. Querying it separately sidesteps both
        //    failure modes entirely.
        const { data: idea } = await supabase
          .from("ideas")
          .select("id, title, user_id, category, created_at, looking_for_collaborators, visibility")
          .eq("id", id)
          .maybeSingle();

        const isOwner = !!user && idea?.user_id === user.id;

        if (!idea) {
          setNotFoundState(true);
          return;
        }
        if (!isOwner && (!idea.looking_for_collaborators || idea.visibility !== "public")) {
          setNotFoundState(true);
          return;
        }

        const [{ data: rolesRaw }, { data: authorProfile }] = await Promise.all([
          supabase.from("idea_roles").select("id, role_name, slots_needed, slots_filled").eq("idea_id", id),
          supabase.from("public_profiles").select("full_name, avatar_url").eq("id", idea.user_id).maybeSingle(),
        ]);

        setIdea(idea);
        setRoles((rolesRaw as unknown as IdeaRole[]) ?? []);
        setAuthorProfile(authorProfile);
      } finally {
        setLoading(false);
      }
    })();
  }, [id, user, userLoading]);

  if (notFoundState) {
    return (
      <AppShell>
        <div className="p-8 text-sm text-muted-foreground">Project not found.</div>
      </AppShell>
    );
  }

  if (userLoading || loading || !idea) {
    return (
      <AppShell>
        <div className="p-8 text-sm text-muted-foreground">Loading…</div>
      </AppShell>
    );
  }

  const isOwner = !!user && idea.user_id === user.id;
  const hoursAgo = Math.max(1, Math.round((Date.now() - new Date(idea.created_at).getTime()) / 3600000));

  return (
    <AppShell>
      <BackLink to="/businesses/team-finder" label="Team Finder" />
      <div className="max-w-2xl">
        <div className="flex items-start justify-between gap-3">
          <h1 className="font-display text-2xl font-bold text-foreground md:text-3xl">{idea.title}</h1>
          {isOwner && <DeleteIdeaButton ideaId={idea.id} redirectTo="/businesses/team-finder" />}
        </div>
        <div className="my-4">
          <AuthorLine
            id={idea.user_id}
            hoursAgo={hoursAgo}
            op
            name={authorProfile?.full_name ?? undefined}
            avatarUrl={authorProfile?.avatar_url}
            currentUserId={user?.id}
          />
        </div>
        {idea.category && (
          <div className="mb-6 flex flex-wrap gap-1.5">
            <Tag tone="primary">{idea.category}</Tag>
          </div>
        )}
        <h2 className="mb-2 text-lg font-display font-bold text-foreground">Open roles</h2>
        {roles.length === 0 ? (
          <p className="text-sm text-muted-foreground">No roles listed for this project.</p>
        ) : (
          <ul className="mb-6 divide-y rounded-lg border bg-card shadow-[var(--shadow-card)]">
            {roles.map((r) => {
              const isFull = r.slots_filled >= r.slots_needed;
              return (
                <li key={r.id} className="flex items-center justify-between p-4">
                  <div>
                    <span className="font-medium text-foreground">{r.role_name}</span>
                    <p className="text-xs text-muted-foreground">
                      {isFull ? "Full" : `${r.slots_needed - r.slots_filled} spot${r.slots_needed - r.slots_filled === 1 ? "" : "s"} open`}
                    </p>
                  </div>
                  {isFull ? (
                    <span className="text-sm text-muted-foreground">Full</span>
                  ) : (
                    <Link href={recordHref("teamJoin", id ?? "")} className={btn.primary}>
                      Apply
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </AppShell>
  );
}
