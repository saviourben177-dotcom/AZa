"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/aza/app-shell";
import { IdeaCard } from "@/components/aza/idea-card";
import { BackLink, Empty, Section } from "@/components/aza/kit";
import { SkeletonListRow } from "@/components/skeleton/skeleton-card";
import { OpportunityCard, PageHeader } from "@/components/aza/ui";
import { createClient } from "@/lib/supabase/client";
import { useSupabaseUser } from "@/hooks/use-supabase-user";
import { mapDbIdeaToPrototype, mapDbOpportunityToPrototype } from "@/lib/aza/mappers";

export default function SavedPage() {
  const router = useRouter();
  const { user, loading: userLoading } = useSupabaseUser();
  const [opps, setOpps] = useState<ReturnType<typeof mapDbOpportunityToPrototype>[]>([]);
  const [savedIdeas, setSavedIdeas] = useState<ReturnType<typeof mapDbIdeaToPrototype>[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (userLoading) return;
    if (!user) {
      router.replace("/login?next=/profile/saved");
      return;
    }
    const supabase = createClient();
    (async () => {
      try {
        const [{ data: dbSavedOpps }, { data: dbSavedIdeas }] = await Promise.all([
          supabase.from("saved_opportunities").select("opportunity_id").eq("user_id", user.id),
          supabase.from("saved_ideas").select("idea_id").eq("user_id", user.id),
        ]);

        if (dbSavedOpps && dbSavedOpps.length > 0) {
          const { data: realOpps } = await supabase
            .from("opportunities")
            .select("*")
            .in("id", dbSavedOpps.map((s) => s.opportunity_id));
          setOpps((realOpps ?? []).map((o) => mapDbOpportunityToPrototype(o, true)));
        } else {
          setOpps([]);
        }

        if (dbSavedIdeas && dbSavedIdeas.length > 0) {
          const { data: realIdeas } = await supabase
            .from("ideas")
            .select("*, profiles(full_name, avatar_url)")
            .in("id", dbSavedIdeas.map((s) => s.idea_id));
          setSavedIdeas((realIdeas ?? []).map((i) => mapDbIdeaToPrototype({ ...i, is_saved: true })));
        } else {
          setSavedIdeas([]);
        }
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

  return (
    <AppShell>
      <BackLink to="/profile" label="Profile" />
      <PageHeader title="Saved" />
      <Section title="Opportunities">
        {opps.length === 0 ? (
          <Empty title="No saved opportunities yet" />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {opps.map((o) => (
              <OpportunityCard key={o.id} o={o} />
            ))}
          </div>
        )}
      </Section>
      <Section title="Ideas">
        {savedIdeas.length === 0 ? (
          <Empty title="No saved ideas yet" />
        ) : (
          <div className="grid gap-3 lg:grid-cols-2">
            {savedIdeas.map((i) => (
              <IdeaCard key={i.id} idea={i} currentUserId={user.id} />
            ))}
          </div>
        )}
      </Section>
    </AppShell>
  );
}
