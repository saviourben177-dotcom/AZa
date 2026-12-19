import { createClient } from "@/lib/supabase/client";

export async function createIdea(formData: FormData) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  // skills_needed is not currently a field in the idea form.
  // Keep tags empty unless the form explicitly supplies them.
  const skillsNeeded = formData.get("skills_needed");
  const tags =
    typeof skillsNeeded === "string"
      ? skillsNeeded
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean)
      : [];

  const visibility = formData.get("visibility") === "private" ? "private" : "public";
  const lookingForCollaborators = formData.get("looking_for_collaborators") === "on";

  const imageFile = formData.get("image") as File | null;
  let imageUrl: string | null = null;
  if (imageFile && imageFile.size > 0) {
    const ext = imageFile.name.split(".").pop();
    const path = `${user.id}/${Date.now()}.${ext}`;
    const { error: uploadError } = await supabase.storage.from("idea-images").upload(path, imageFile);
    if (uploadError) throw new Error(`Image upload failed: ${uploadError.message}`);
    const { data: publicUrlData } = supabase.storage.from("idea-images").getPublicUrl(path);
    imageUrl = publicUrlData.publicUrl;
  }

  const rawLinkUrl = (formData.get("link_url") as string)?.trim();
  const linkUrl = rawLinkUrl ? (/^https?:\/\//i.test(rawLinkUrl) ? rawLinkUrl : `https://${rawLinkUrl}`) : null;

  const { data, error } = await supabase
    .from("ideas")
    .insert({
      user_id: user.id,
      title: formData.get("title") as string,
      description: formData.get("description") as string,
      category: (formData.get("category") as string) || null,
      tags,
      visibility,
      looking_for_collaborators: lookingForCollaborators,
      image_url: imageUrl,
      link_url: linkUrl,
    })
    .select()
    .single();

  if (error) throw new Error(error.message);

  if (lookingForCollaborators) {
    const roleNames = formData.getAll("role_name[]") as string[];
    const slotsNeeded = formData.getAll("slots_needed[]") as string[];

    const roles = roleNames
      .map((name, i) => ({
        idea_id: data.id,
        role_name: name.trim(),
        slots_needed: Math.max(1, Math.min(20, parseInt(slotsNeeded[i], 10) || 1)),
      }))
      .filter((r) => r.role_name.length > 0);

    if (roles.length > 0) {
      await supabase.from("idea_roles").insert(roles);
    }
  }

  // Caller is responsible for refetching/updating its own local state after this,
  // and for navigating to `lookingForCollaborators ? /growth/ideas/posted?id=${data.id} : /growth/ideas/${data.id}`.
  return data;
}

export async function toggleUpvote(ideaId: string, currentlyUpvoted: boolean) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  if (currentlyUpvoted) {
    const { error } = await supabase.from("idea_upvotes").delete().eq("user_id", user.id).eq("idea_id", ideaId);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase.from("idea_upvotes").upsert({ user_id: user.id, idea_id: ideaId });
    if (error) throw new Error(error.message);
  }

  // Caller is responsible for refetching/updating its own local state after this.
}

export async function updateIdeaStage(ideaId: string, stage: string) {
  const supabase = createClient();
  const { error } = await supabase.from("ideas").update({ stage, updated_at: new Date().toISOString() }).eq("id", ideaId);
  if (error) throw new Error(error.message);
  // Caller is responsible for refetching/updating its own local state after this.
}

export async function deleteIdea(ideaId: string, redirectTo: string = "/growth/ideas") {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  // Only the idea's own author may delete it. Scoping the delete with
  // .eq("user_id", user.id) means the query matches zero rows for anyone
  // else, rather than deleting someone else's post — but that also means
  // a blocked/missing delete looks identical to a successful one unless we
  // check the error and the affected row count below.
  const { error, count } = await supabase
    .from("ideas")
    .delete({ count: "exact" })
    .eq("id", ideaId)
    .eq("user_id", user.id);
  if (error) throw new Error(error.message);
  if (!count) throw new Error("Could not delete this idea — it may not belong to you");
  // Caller is responsible for refetching/updating its own local state after this,
  // and for navigating to `redirectTo` on success.
  return redirectTo;
}

export async function toggleSaveIdea(ideaId: string, currentlySaved: boolean) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  if (currentlySaved) {
    const { error } = await supabase.from("saved_ideas").delete().eq("user_id", user.id).eq("idea_id", ideaId);
    if (error) throw new Error(error.message);
  } else {
    const { error } = await supabase.from("saved_ideas").upsert({ user_id: user.id, idea_id: ideaId });
    if (error) throw new Error(error.message);
  }

  // Caller is responsible for refetching/updating its own local state after this.
}
