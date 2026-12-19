"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useRecordParam } from "@/hooks/use-record-param";
import { createClient } from "@/lib/supabase/client";
import OpportunityForm from "@/components/curator/opportunity-form";
import { updateOpportunity } from "@/lib/actions/opportunities";

export default function EditOpportunityPage() {
  const id = useRecordParam("id");
  const router = useRouter();
  const [opportunity, setOpportunity] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!id) {
      setNotFound(true);
      setLoading(false);
      return;
    }
    const supabase = createClient();
    (async () => {
      try {
        const { data, error } = await supabase
          .from("opportunities")
          .select("*")
          .eq("id", id)
          .single();

        if (error || !data) {
          setNotFound(true);
          return;
        }

        setOpportunity(data);
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  if (loading) {
    return (
      <div className="flex justify-center py-10">
        <p className="text-[13px] text-ink/50">Loading…</p>
      </div>
    );
  }

  if (notFound || !opportunity) {
    return (
      <div className="flex justify-center py-10">
        <p className="text-[13px] text-ink/50">Opportunity not found.</p>
      </div>
    );
  }

  async function handleUpdate(formData: FormData) {
    // id can't be null here: we already returned above when !id or !opportunity.
    await updateOpportunity(id as string, formData);
    // updateOpportunity no longer redirects itself (static export has no
    // server to do that from) — navigate here instead, same destination
    // the old server-side redirect("/curator") used.
    router.push("/curator");
  }

  return (
    <div>
      <h2 className="mb-4 font-display text-[16px] font-bold text-ink">
        Edit opportunity
      </h2>
      <OpportunityForm opportunity={opportunity} action={handleUpdate} />
    </div>
  );
}
