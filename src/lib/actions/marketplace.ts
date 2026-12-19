import { createClient } from "@/lib/supabase/client";
import type { MarketplaceListingType } from "@/lib/types";
import { COMMON_CODES } from "@/lib/currencies";

export async function createListing(formData: FormData) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  const priceAmount = formData.get("price_amount") as string;
  const priceKobo = priceAmount ? Math.round(parseFloat(priceAmount) * 100) : null;
  const rawCurrency = (formData.get("currency") as string)?.toLowerCase();
  const currency = COMMON_CODES.includes(rawCurrency) ? rawCurrency : "ngn";

  const imageFile = formData.get("image") as File | null;
  let imageUrl: string | null = null;
  if (imageFile && imageFile.size > 0) {
    const ext = imageFile.name.split(".").pop();
    const path = `${user.id}/${Date.now()}.${ext}`;
    const { error: uploadError } = await supabase.storage.from("marketplace-images").upload(path, imageFile);
    if (uploadError) throw new Error(`Image upload failed: ${uploadError.message}`);
    const { data } = supabase.storage.from("marketplace-images").getPublicUrl(path);
    imageUrl = data.publicUrl;
  }

  const { error } = await supabase.from("marketplace_listings").insert({
    user_id: user.id,
    title: formData.get("title") as string,
    description: formData.get("description") as string,
    listing_type: formData.get("listing_type") as MarketplaceListingType,
    category: (formData.get("category") as string) || null,
    price_kobo: priceKobo,
    currency,
    image_url: imageUrl,
    location: (formData.get("location") as string) || null,
    contact_phone: (formData.get("contact_phone") as string) || null,
    contact_whatsapp: (formData.get("contact_whatsapp") as string) || null,
  });

  if (error) throw new Error(error.message);
  // Caller is responsible for refetching/updating its own local state after this,
  // and for navigating to /businesses/marketplace on success.
}

export async function updateListingStatus(id: string, status: "active" | "sold" | "closed") {
  const supabase = createClient();
  const { error } = await supabase
    .from("marketplace_listings")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(error.message);
  // Caller is responsible for refetching/updating its own local state after this.
}

export async function deleteListing(id: string) {
  const supabase = createClient();
  const { error } = await supabase.from("marketplace_listings").delete().eq("id", id);
  if (error) throw new Error(error.message);
  // Caller is responsible for refetching/updating its own local state after this.
}
