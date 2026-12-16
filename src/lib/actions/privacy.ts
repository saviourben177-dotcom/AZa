import { createClient } from "@/lib/supabase/client";

export async function setAccountPublic(isPublic: boolean) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { error } = await supabase
    .from("profiles")
    .update({ is_public: isPublic })
    .eq("id", user.id);

  if (error) throw new Error(error.message);

  // Caller is now responsible for refetching/updating local state after a successful mutation.
}
