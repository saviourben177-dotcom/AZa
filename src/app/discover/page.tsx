"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useSupabaseUser } from "@/hooks/use-supabase-user";
import { mapDbOpportunityToPrototype } from "@/lib/aza/mappers";
import { FEATURED_OPPORTUNITIES } from "@/lib/aza/featured-opportunities";
import type { Opportunity } from "@/lib/aza-data";
import type { ApplicationStatus } from "@/lib/types";
import { AppShell } from "@/components/aza/app-shell";
import DiscoverClient from "./discover-client";

export default function DiscoverPage() {
  const { user, loading: userLoading } = useSupabaseUser();
  const [initialOpportunities, setInitialOpportunities] = useState<Opportunity[]>([]);
  const [featuredStatusMap, setFeaturedStatusMap] = useState<Record<string, ApplicationStatus>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (userLoading) return;
    const supabase = createClient();
    (async () => {
      try {
        const [{ data: dbOpps }, { data: featuredStatusRows }] = await Promise.all([
          supabase
            .from("opportunities")
            .select("*")
            .order("deadline", { ascending: true, nullsFirst: false })
            .limit(50),
          user
            ? supabase.from("featured_opportunity_status").select("featured_id, status").eq("user_id", user.id)
            : Promise.resolve({ data: null }),
        ]);

        setInitialOpportunities((dbOpps ?? []).map((o) => mapDbOpportunityToPrototype(o)));

        const map: Record<string, ApplicationStatus> = {};
        for (const row of featuredStatusRows ?? []) {
          map[row.featured_id] = row.status;
        }
        setFeaturedStatusMap(map);
      } finally {
        setLoading(false);
      }
    })();
  }, [user, userLoading]);

  if (userLoading || loading) {
    return (
      <AppShell>
        <div className="p-8 text-sm text-muted-foreground">Loading…</div>
      </AppShell>
    );
  }

  return (
    <DiscoverClient
      initialOpportunities={initialOpportunities}
      featured={FEATURED_OPPORTUNITIES}
      featuredStatusMap={featuredStatusMap}
      signedIn={!!user}
    />
  );
}
