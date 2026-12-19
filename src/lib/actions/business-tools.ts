import { createClient } from "@/lib/supabase/client";

export async function createBusinessTool(formData: FormData) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { error } = await supabase.from("business_tools").insert({
    title: formData.get("title") as string,
    description: (formData.get("description") as string) || null,
    tool_type: (formData.get("tool_type") as string) || "guide",
    url: formData.get("url") as string,
    category: (formData.get("category") as string) || null,
    created_by: user.id,
  });

  if (error) throw new Error(error.message);
  // revalidatePath("/businesses/tools"), revalidatePath("/curator/tools") removed — caller refetches/updates local state after a successful mutation.
}

export async function deleteBusinessTool(id: string) {
  const supabase = createClient();
  const { error } = await supabase.from("business_tools").delete().eq("id", id);
  if (error) throw new Error(error.message);
  // revalidatePath("/businesses/tools"), revalidatePath("/curator/tools") removed — caller refetches/updates local state after a successful mutation.
}
