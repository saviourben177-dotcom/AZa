"use client";

import { useEffect, useState } from "react";
import { useRecordParam } from "@/hooks/use-record-param";
import { createClient } from "@/lib/supabase/client";
import { useSupabaseUser } from "@/hooks/use-supabase-user";
import { opportunities as mockOpportunities, opportunityDetails as mockDetails } from "@/lib/aza-data";
import { mapDbOpportunityToPrototype } from "@/lib/aza/mappers";
import OpportunityDetailClient from "./opportunity-detail-client";

type MappedOpportunity = ReturnType<typeof mapDbOpportunityToPrototype>;
type Details = { description: string; eligibility: string | null; applyUrl: string | null };

export default function OpportunityDetailPage() {
  const id = useRecordParam("id");
  const { user, loading: userLoading } = useSupabaseUser();

  const [loading, setLoading] = useState(true);
  const [notFoundState, setNotFoundState] = useState(false);
  const [opportunity, setOpportunity] = useState<MappedOpportunity | null>(null);
  const [details, setDetails] = useState<Details | null>(null);
  const [isSaved, setIsSaved] = useState(false);
  const [similar, setSimilar] = useState<MappedOpportunity[]>([]);
  const [useMock, setUseMock] = useState(false);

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
        // Try DB first
        const { data: dbOpp } = await supabase
          .from("opportunities")
          .select("*")
          .eq("id", id)
          .maybeSingle();

        let saved = false;
        if (user && dbOpp) {
          const { data: savedRecord } = await supabase
            .from("saved_opportunities")
            .select("opportunity_id")
            .eq("user_id", user.id)
            .eq("opportunity_id", id)
            .maybeSingle();
          saved = !!savedRecord;
        }

        if (dbOpp) {
          const o = mapDbOpportunityToPrototype(dbOpp, saved);
          const d = {
            description: dbOpp.description || "Full details available at official application portal.",
            eligibility: dbOpp.eligibility || null,
            applyUrl: dbOpp.apply_url || null,
          };

          // Exit-intent candidates: same category, not this opportunity. Only
          // needed when not yet saved — fetched regardless of isSaved since it's
          // cheap and keeps the client component's prop shape simple; the client
          // only shows the exit-intent prompt when !saved.
          let similarMapped: MappedOpportunity[] = [];
          if (dbOpp.category) {
            const { data: similarRows } = await supabase
              .from("opportunities")
              .select("*")
              .eq("category", dbOpp.category)
              .neq("id", id)
              .order("deadline", { ascending: true, nullsFirst: false })
              .limit(3);
            similarMapped = (similarRows ?? []).map((row) => mapDbOpportunityToPrototype(row));
          }

          setOpportunity(o);
          setDetails(d);
          setIsSaved(saved);
          setSimilar(similarMapped);
          return;
        }

        // Try mock data fallback — only reached when the id was never a real
        // row to begin with (a stale link to prototype demo content).
        const mock = mockOpportunities.find((x) => x.id === id);
        const mockD = mockDetails[id];

        if (!mock || !mockD) {
          setNotFoundState(true);
          return;
        }

        setUseMock(true);
        setOpportunity(mock);
        setDetails({
          description: mockD.description,
          eligibility: mockD.eligibility,
          applyUrl: mockD.applyUrl,
        });
        setIsSaved(false);
        setSimilar([]);
      } finally {
        setLoading(false);
      }
    })();
  }, [id, user, userLoading]);

  if (userLoading || loading) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <p className="text-sm text-muted-foreground">Loading…</p>
      </div>
    );
  }

  if (notFoundState || !opportunity || !details) {
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <p className="text-sm text-muted-foreground">Opportunity not found.</p>
      </div>
    );
  }

  return (
    <OpportunityDetailClient
      o={opportunity}
      d={details}
      initialSaved={useMock ? false : isSaved}
      similar={similar}
    />
  );
}
