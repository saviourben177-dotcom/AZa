"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useRecordParam } from "@/hooks/use-record-param";
import { createClient } from "@/lib/supabase/client";
import { useSupabaseUser } from "@/hooks/use-supabase-user";
import { AppShell } from "@/components/aza/app-shell";
import { BackLink, Empty } from "@/components/aza/kit";
import { PageHeader } from "@/components/aza/ui";
import { recordHref } from "@/lib/aza/record-routes";
import JoinRequestForm from "./join-request-form";

interface Role {
  id: string;
  role_name: string;
  slots_needed: number;
  slots_filled: number;
}

export default function RequestToJoinPage() {
  const id = useRecordParam("id");
  const router = useRouter();
  const { user, loading: userLoading } = useSupabaseUser();

  const [idea, setIdea] = useState<{ id: string; title: string; user_id: string } | null>(null);
  const [owner, setOwner] = useState<{ full_name: string | null } | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);
  const [notFoundState, setNotFoundState] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (userLoading) return;
    if (!id) {
      setNotFoundState(true);
      setLoading(false);
      return;
    }
    if (!user) {
      router.replace(`/login?next=${encodeURIComponent(recordHref("teamJoin", id))}`);
      return;
    }
    const supabase = createClient();
    (async () => {
      try {
        const { data: idea, error } = await supabase
          .from("ideas")
          .select("id, title, user_id, idea_roles(*)")
          .eq("id", id)
          .single();

        if (error || !idea) {
          setNotFoundState(true);
          return;
        }

        const { data: owner } = await supabase
          .from("profiles")
          .select("full_name")
          .eq("id", idea.user_id)
          .single();

        setIdea(idea);
        setOwner(owner);
        setRoles((idea.idea_roles ?? []) as unknown as Role[]);
      } finally {
        setLoading(false);
      }
    })();
  }, [id, user, userLoading, router]);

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

  return (
    <AppShell>
      <BackLink to={recordHref("team", id ?? "")} label={idea.title} />
      <PageHeader title="Request to Join" sub={`${idea.title} · by ${owner?.full_name ?? "Aza user"}`} />

      {roles.length === 0 ? (
        <Empty title="No open roles right now" />
      ) : (
        <JoinRequestForm ideaId={id ?? ""} roles={roles} />
      )}
    </AppShell>
  );
}
