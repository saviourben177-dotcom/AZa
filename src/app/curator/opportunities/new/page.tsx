"use client";

import { useRouter } from "next/navigation";
import OpportunityForm from "@/components/curator/opportunity-form";
import { createOpportunity } from "@/lib/actions/opportunities";

export default function NewOpportunityPage() {
  const router = useRouter();

  async function handleCreate(formData: FormData) {
    await createOpportunity(formData);
    // createOpportunity no longer redirects itself (static export has no
    // server to do that from) — navigate here instead, same destination
    // the old server-side redirect("/curator") used.
    router.push("/curator");
  }

  return (
    <div>
      <h2 className="mb-4 font-display text-[16px] font-bold text-ink">
        New opportunity
      </h2>
      <OpportunityForm action={handleCreate} />
    </div>
  );
}
