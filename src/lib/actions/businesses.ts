import { createClient } from "@/lib/supabase/client";
import { NIGERIA_STATE_NAMES, zoneForState } from "@/lib/nigeria-locations";
import { COUNTRY_NAMES } from "@/lib/countries";

export async function createBusiness(formData: FormData) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const logoFile = formData.get("logo") as File | null;
  let logoUrl: string | null = null;

  if (logoFile && logoFile.size > 0) {
    const ext = logoFile.name.split(".").pop();
    const path = `${user.id}/${Date.now()}.${ext}`;
    const { error: uploadError } = await supabase.storage
      .from("business-logos")
      .upload(path, logoFile);

    if (!uploadError) {
      const { data } = supabase.storage.from("business-logos").getPublicUrl(path);
      logoUrl = data.publicUrl;
    }
  }

  // Same "never trust arbitrary client text in a shared matching column"
  // principle as onboarding.ts — scope decides whether we validate
  // against Nigerian states or countries, and region is derived the
  // same way in both places (zone for Nigeria, country name for Global).
  const rawScope = formData.get("scope") as string | null;
  const scope: "nigeria" | "global" = rawScope === "global" ? "global" : "nigeria";

  let state: string | null = null;
  let region: string | null = null;
  if (scope === "global") {
    const rawCountry = formData.get("country") as string | null;
    region = rawCountry && COUNTRY_NAMES.includes(rawCountry) ? rawCountry : null;
  } else {
    const rawState = formData.get("state") as string | null;
    state = rawState && NIGERIA_STATE_NAMES.includes(rawState) ? rawState : null;
    region = state ? (zoneForState(state) ?? null) : null;
  }

  const { error } = await supabase.from("businesses").insert({
    name: formData.get("name") as string,
    description: (formData.get("description") as string) || null,
    category: formData.get("category") as string,
    phone: (formData.get("phone") as string) || null,
    whatsapp: (formData.get("whatsapp") as string) || null,
    email: (formData.get("email") as string) || null,
    location: (formData.get("location") as string) || null,
    state,
    region,
    logo_url: logoUrl,
    created_by: user.id,
    curator_verified: false,
  });

  if (error) throw new Error(error.message);

  // revalidatePath("/businesses"), revalidatePath("/curator/businesses") removed — caller refetches/updates local state after a successful mutation.
}

export async function deleteBusiness(id: string) {
  const supabase = createClient();
  const { error } = await supabase.from("businesses").delete().eq("id", id);
  if (error) throw new Error(error.message);
  // revalidatePath("/businesses"), revalidatePath("/curator/businesses") removed — caller refetches/updates local state after a successful mutation.
}

export async function submitBusinessRating(businessId: string, stars: number, comment: string) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  if (stars < 1 || stars > 5) throw new Error("Rating must be between 1 and 5 stars");

  const { error } = await supabase.from("business_ratings").upsert(
    {
      business_id: businessId,
      user_id: user.id,
      stars,
      comment: comment.trim() || null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "business_id,user_id" }
  );

  if (error) throw new Error(error.message);

  // revalidatePath(`/businesses/directory/${businessId}`) removed — caller refetches/updates local state after a successful mutation.
}

export async function deleteBusinessRating(businessId: string) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const { error } = await supabase
    .from("business_ratings")
    .delete()
    .eq("business_id", businessId)
    .eq("user_id", user.id);

  if (error) throw new Error(error.message);

  // revalidatePath(`/businesses/directory/${businessId}`) removed — caller refetches/updates local state after a successful mutation.
}
