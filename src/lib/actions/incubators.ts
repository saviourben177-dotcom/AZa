import { createClient } from "@/lib/supabase/client";

export async function createIncubator(formData: FormData) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { error } = await supabase.from("incubators").insert({
    name: formData.get("name") as string,
    description: (formData.get("description") as string) || null,
    focus_area: (formData.get("focus_area") as string) || null,
    location: (formData.get("location") as string) || null,
    remote: formData.get("remote") === "on",
    application_url: (formData.get("application_url") as string) || null,
    deadline: (formData.get("deadline") as string) || null,
    curator_verified: formData.get("curator_verified") === "on",
    logo_url: (formData.get("logo_url") as string) || null,
    created_by: user.id,
  });

  if (error) throw new Error(error.message);
  // Caller is responsible for refetching/updating its own local state after this.
}

export async function deleteIncubator(id: string) {
  const supabase = createClient();
  const { error } = await supabase.from("incubators").delete().eq("id", id);
  if (error) throw new Error(error.message);
  // Caller is responsible for refetching/updating its own local state after this.
}
