import { createClient } from "@/lib/supabase/client";
import type { Profile, Opportunity } from "@/lib/types";
import { asJsonEntryArray } from "@/lib/cv-types";

async function requireUser() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");
  return { supabase, user };
}

/**
 * Generates (or regenerates) the user's base CV from their profile + cv_profiles data.
 * Safe to call repeatedly — always overwrites generated_content with a fresh pass
 * over the latest structured data.
 */
export async function generateMyBaseCv() {
  const { supabase, user } = await requireUser();

  const [{ data: profile }, { data: cv }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    supabase.from("cv_profiles").select("*").eq("user_id", user.id).single(),
  ]);

  if (!cv) throw new Error("CV profile not found — visit the CV builder first");

  const p = profile as Profile;

  const cvEducation = asJsonEntryArray<unknown>(cv.education);
  const cvExperience = asJsonEntryArray<unknown>(cv.experience);
  const cvCertifications = asJsonEntryArray<unknown>(cv.certifications);

  const hasAnyContent =
    cvEducation.length > 0 ||
    cvExperience.length > 0 ||
    cvCertifications.length > 0 ||
    (cv.skills?.length ?? 0) > 0 ||
    !!cv.summary;

  if (!hasAnyContent) {
    throw new Error("Add at least one education, experience, skill, or certification entry before generating");
  }

  const { data: fnData, error: fnError } = await supabase.functions.invoke("ai-assistant", {
    body: {
      action: "generateBaseCv",
      payload: {
        input: {
          fullName: p?.full_name ?? null,
          fieldOfInterest: p?.field_of_interest ?? null,
          highestQualification: p?.highest_qualification ?? null,
          region: p?.region ?? null,
          summary: cv.summary,
          education: cvEducation,
          experience: cvExperience,
          certifications: cvCertifications,
          skills: cv.skills ?? [],
        },
      },
    },
  });
  if (fnError) throw new Error(fnError.message);
  const generated = (fnData as { content: string }).content;

  const { error } = await supabase
    .from("cv_profiles")
    .update({ generated_content: generated, generated_at: new Date().toISOString() })
    .eq("user_id", user.id);
  if (error) throw new Error(error.message);

  // revalidatePath("/profile/cv") removed — no server cache in a static export.
  // Caller is responsible for refetching/updating its own local state after this resolves.
  return generated;
}

/**
 * Produces a tailored version of the base CV for a specific opportunity.
 * Requires a base CV to already exist (generateMyBaseCv must run first).
 *
 * Returns a typed result instead of throwing for the "no base CV yet"
 * case specifically: Next.js strips thrown Server Action error messages
 * in production builds (replaced with a generic digest string, by
 * design, so server internals never leak to the client) — so a plain
 * throw here would only ever show the user a useless generic error
 * instead of the actual, harmless, expected reason. Genuinely
 * unexpected failures (bad opportunityId, Supabase/Groq errors) still
 * throw as before, since those don't need a specific client-facing
 * message anyway.
 */
export async function tailorCvForOpportunityId(
  opportunityId: string
): Promise<{ ok: true; content: string } | { ok: false; reason: "no-base-cv" }> {
  const { supabase, user } = await requireUser();

  const [{ data: cv }, { data: opportunity }] = await Promise.all([
    supabase.from("cv_profiles").select("generated_content").eq("user_id", user.id).single(),
    supabase.from("opportunities").select("*").eq("id", opportunityId).single(),
  ]);

  if (!cv?.generated_content) {
    return { ok: false, reason: "no-base-cv" };
  }
  if (!opportunity) throw new Error("Opportunity not found");

  const opp = opportunity as Opportunity;
  const { data: fnData, error: fnError } = await supabase.functions.invoke("ai-assistant", {
    body: {
      action: "tailorCvForOpportunity",
      payload: {
        baseCvMarkdown: cv.generated_content,
        opportunity: {
          title: opp.title,
          org: opp.org,
          description: opp.description,
          eligibility: opp.eligibility,
        },
      },
    },
  });
  if (fnError) throw new Error(fnError.message);
  const { content: tailored, matchScore } = fnData as { content: string; matchScore: number | null };

  const { error } = await supabase
    .from("cv_tailorings")
    .upsert(
      { user_id: user.id, opportunity_id: opportunityId, content: tailored, match_score: matchScore },
      { onConflict: "user_id,opportunity_id" }
    );
  if (error) throw new Error(error.message);

  // revalidatePath(`/opportunities/${opportunityId}`) and revalidatePath("/profile/cv")
  // removed — no server cache in a static export. Caller refetches as needed.
  return { ok: true, content: tailored };
}

export async function getTailoredCv(opportunityId: string) {
  const { supabase, user } = await requireUser();
  const { data } = await supabase
    .from("cv_tailorings")
    .select("*")
    .eq("user_id", user.id)
    .eq("opportunity_id", opportunityId)
    .maybeSingle();
  return data;
}

export async function deleteTailoredCv(opportunityId: string) {
  const { supabase, user } = await requireUser();
  await supabase
    .from("cv_tailorings")
    .delete()
    .eq("user_id", user.id)
    .eq("opportunity_id", opportunityId);
  // revalidatePath(`/opportunities/${opportunityId}`) and revalidatePath("/profile/cv")
  // removed — no server cache in a static export. Caller refetches as needed.
}
