"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useSupabaseUser } from "@/hooks/use-supabase-user";
import { mapDbOpportunityToPrototype } from "@/lib/aza/mappers";
import { FEATURED_OPPORTUNITIES } from "@/lib/aza/featured-opportunities";
import type { Opportunity } from "@/lib/aza-data";
import type { ApplicationStatus } from "@/lib/types";
import { Skeleton } from "@/components/skeleton/skeleton";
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
        // job_gig listings are fetched as their own guaranteed slice, same
        // fix as the home feed needed. Every job_gig row has deadline =
        // null (they're rolling/ongoing postings), so sorting by deadline
        // ascending with a hard limit(50) pushed all of them to the very
        // end and off the fetched page entirely — Discover's "Job" filter
        // had nothing to show even though ~190 job listings exist. Fetching
        // jobs separately and concatenating guarantees they're actually in
        // the dataset regardless of how many deadline-bearing opportunities
        // exist in other categories.
        const [{ data: dbOppsGeneral }, { data: dbJobs }, { data: featuredStatusRows }] = await Promise.all([
          supabase
            .from("opportunities")
            .select("*")
            .neq("category", "job_gig")
            .order("deadline", { ascending: true, nullsFirst: false })
            .limit(50),
          supabase
            .from("opportunities")
            .select("*")
            .eq("category", "job_gig")
            .order("created_at", { ascending: false })
            .limit(200),
          user
            ? supabase.from("featured_opportunity_status").select("featured_id, status").eq("user_id", user.id)
            : Promise.resolve({ data: null }),
        ]);

        const dbOpps = [...(dbOppsGeneral ?? []), ...(dbJobs ?? [])];
        setInitialOpportunities(dbOpps.map((o) => mapDbOpportunityToPrototype(o)));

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
      <div className="px-5 pt-7">
        <Skeleton className="h-6 w-28" />
        <div className="mt-4 flex gap-2">
          <Skeleton className="h-8 w-16 rounded-full" />
          <Skeleton className="h-8 w-20 rounded-full" />
          <Skeleton className="h-8 w-14 rounded-full" />
          <Skeleton className="h-8 w-18 rounded-full" />
        </div>

        <div className="mt-6 overflow-hidden rounded-lg border bg-card shadow-[var(--shadow-card)]">
          <Skeleton className="h-64 w-full rounded-none" />
          <div className="px-4 pb-5 pt-6">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="mt-2 h-5 w-[85%]" />
            <Skeleton className="mt-2 h-5 w-[55%]" />
            <Skeleton className="mt-4 h-3.5 w-full" />
            <Skeleton className="mt-1.5 h-3.5 w-[70%]" />
          </div>
        </div>

        <div className="mt-6 flex items-center justify-center gap-6">
          <Skeleton className="h-14 w-14 rounded-full" />
          <Skeleton className="h-14 w-14 rounded-full" />
        </div>
      </div>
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
