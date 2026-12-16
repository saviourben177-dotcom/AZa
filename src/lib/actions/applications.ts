import { createClient } from "@/lib/supabase/client";
import type { ApplicationStatus } from "@/lib/types";

const VALID_STATUSES: ApplicationStatus[] = ["saved", "applied", "interviewing", "rejected", "accepted"];

export async function updateApplicationStatus(opportunityId: string, status: ApplicationStatus) {
  if (!VALID_STATUSES.includes(status)) throw new Error("Invalid status");

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { error } = await supabase
    .from("saved_opportunities")
    .update({ status })
    .eq("user_id", user.id)
    .eq("opportunity_id", opportunityId);

  if (error) throw new Error(error.message);

  // revalidatePath("/profile"), revalidatePath("/profile") (duplicate), revalidatePath("/growth") removed — caller refetches/updates local state after a successful mutation.
}

export async function markSavedOpportunitiesSeen() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const { error } = await supabase
    .from("saved_opportunities")
    .update({ seen: true })
    .eq("user_id", user.id)
    .eq("seen", false);

  if (error) throw new Error(error.message);
}
