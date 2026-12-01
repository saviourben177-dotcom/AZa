// Server-only Groq client. Never import this from a "use client" file —
// it reads GROQ_API_KEY directly and must not reach the browser bundle.
//
// Vision model: handles passport/credential image OCR.
// Text model: handles CV prose generation and per-opportunity tailoring.
// Both are called via Groq's OpenAI-compatible chat completions endpoint.

import { captureAiGeneration, type AiGenerationContext } from "@/lib/posthog-ai";

const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
// meta-llama/llama-4-scout-17b-16e-instruct was decommissioned 2026-07-17.
// llama-3.3-70b-versatile was decommissioned 2026-08-16.
// Both replaced with Groq's recommended production model per
// https://console.groq.com/docs/deprecations
const VISION_MODEL = "openai/gpt-oss-120b";
const TEXT_MODEL = "openai/gpt-oss-120b";

function requireApiKey(): string {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new Error("GROQ_API_KEY is not configured");
  return key;
}

type GroqChatResponse = {
  choices?: { message?: { content?: string } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
};

async function groqChat(
  params: {
    model: string;
    messages: unknown[];
    temperature?: number;
    max_completion_tokens?: number;
    response_format?: { type: "json_object" };
  },
  observability: AiGenerationContext = {}
): Promise<string> {
  const startedAt = Date.now();
  const res = await fetch(GROQ_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${requireApiKey()}`,
    },
    body: JSON.stringify({
      model: params.model,
      messages: params.messages,
      temperature: params.temperature ?? 0.4,
      max_completion_tokens: params.max_completion_tokens ?? 1500,
      ...(params.response_format ? { response_format: params.response_format } : {}),
    }),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Groq API error (${res.status}): ${body.slice(0, 300)}`);
  }

  const data = (await res.json()) as GroqChatResponse;
  const content = data.choices?.[0]?.message?.content;
  if (typeof content !== "string") throw new Error("Groq API returned no content");

  await captureAiGeneration(observability, {
    model: params.model,
    provider: "groq",
    input: params.messages,
    output: content,
    inputTokens: data.usage?.prompt_tokens,
    outputTokens: data.usage?.completion_tokens,
    latencySeconds: (Date.now() - startedAt) / 1000,
    temperature: params.temperature ?? 0.4,
    maxTokens: params.max_completion_tokens ?? 1500,
    requestUrl: GROQ_API_URL,
  });

  return content;
}

/**
 * Runs OCR + structured extraction on a single credential/passport image.
 * Image must already be a base64 data URL (image/jpeg, image/png, or image/webp) —
 * PDFs must be rasterized to an image before calling this.
 */
export async function extractCredentialFromImage(
  imageDataUrl: string,
  docType: "credential" | "passport",
  observability: AiGenerationContext = {}
): Promise<{
  document_kind: string | null;
  institution: string | null;
  qualification: string | null;
  field_of_study: string | null;
  year: string | null;
  grade: string | null;
  raw_text_snippet: string | null;
}> {
  const instructions =
    docType === "passport"
      ? `This is a passport or government ID photo page. Extract only the full name as it appears, if clearly legible. Do not extract or repeat any ID/passport number, date of birth, or other sensitive identifiers. Respond with JSON only: {"document_kind": "passport", "institution": null, "qualification": null, "field_of_study": null, "year": null, "grade": null, "raw_text_snippet": "<full name only, or null if illegible>"}`
      : `This is an academic or professional credential document (certificate, transcript, diploma, etc.). Extract: the type of document, issuing institution, qualification/degree name, field of study if present, year of completion/issue, and grade/result if present. Respond with JSON only, matching this exact shape: {"document_kind": string|null, "institution": string|null, "qualification": string|null, "field_of_study": string|null, "year": string|null, "grade": string|null, "raw_text_snippet": string|null}. raw_text_snippet should be a short (under 200 char) excerpt of the most identifying line of text, for the user to visually verify the OCR against the original. If a field is not visible or not applicable, use null. Do not guess or invent values.`;

  const content = await groqChat({
    model: VISION_MODEL,
    temperature: 0.1,
    response_format: { type: "json_object" },
    messages: [
      {
        role: "user",
        content: [
          { type: "text", text: instructions },
          { type: "image_url", image_url: { url: imageDataUrl } },
        ],
      },
    ],
  }, observability);

  try {
    return JSON.parse(content);
  } catch {
    return {
      document_kind: null,
      institution: null,
      qualification: null,
      field_of_study: null,
      year: null,
      grade: null,
      raw_text_snippet: null,
    };
  }
}

interface CvInputData {
  fullName: string | null;
  fieldOfInterest: string | null;
  highestQualification: string | null;
  region: string | null;
  summary: string | null;
  education: unknown[];
  experience: unknown[];
  certifications: unknown[];
  skills: string[];
}

/**
 * Generates the base CV body (markdown) from structured profile + CV data.
 */
export async function generateBaseCv(
  input: CvInputData,
  observability: AiGenerationContext = {}
): Promise<string> {
  const prompt = `You are writing a professional CV/résumé for a job/opportunity-seeking platform user. Use only the information provided below (including their region, if it's natural to mention) — never invent employers, dates, qualifications, or achievements not present in the data. If a section has no data, omit it entirely rather than padding it.

Output clean Markdown with these sections where data exists: a 2-3 sentence professional summary at the top (write or lightly polish from the provided summary), Education, Experience, Certifications, Skills. Use standard CV tone: concise, achievement-oriented, no first-person pronouns in bullet points.

User data:
${JSON.stringify(input, null, 2)}`;

  return groqChat({
    model: TEXT_MODEL,
    temperature: 0.5,
    max_completion_tokens: 1800,
    messages: [{ role: "user", content: prompt }],
  }, observability);
}

/**
 * Growth Hub's "Ask me anything" assistant. This is retrieval-grounded, not a raw chat: we
 * search real opportunities/skill_resources/ideas for the query first, then ask the model to
 * answer using ONLY that retrieved context. This deliberately avoids letting the model invent
 * opportunities, deadlines, or resources that don't exist in AZA's own data — a raw ungrounded
 * chat would eventually hallucinate a scholarship or deadline that sounds plausible but isn't
 * real, which is a serious trust problem for a platform whose whole purpose is real listings.
 */
export async function askGrowthAssistant(
  question: string,
  context: {
    opportunities: { id: string; title: string; org: string; category: string; deadline: string | null }[];
    resources: { id: string; title: string; provider: string | null; skill: string }[];
    ideas: { id: string; title: string; description: string }[];
    /** User's profile region (Nigerian zone or Global country name), if known. */
    region?: string | null;
  },
  observability: AiGenerationContext = {}
): Promise<{ answer: string; hasResults: boolean }> {
  const hasResults =
    context.opportunities.length > 0 || context.resources.length > 0 || context.ideas.length > 0;

  if (!hasResults) {
    // Nothing relevant found in AZA's own data — say so honestly rather than asking the
    // model to answer from general knowledge, which would break the grounding guarantee.
    return {
      answer:
        "I couldn't find anything in AZA matching that right now. Try browsing Discover or Skills directly, or rephrase your question.",
      hasResults: false,
    };
  }

  const contextBlock = [
    context.opportunities.length > 0
      ? `Opportunities:\n${context.opportunities
          .map((o) => `- [${o.id}] "${o.title}" at ${o.org} (${o.category})${o.deadline ? `, deadline ${o.deadline}` : ""}`)
          .join("\n")}`
      : "",
    context.resources.length > 0
      ? `Skill resources:\n${context.resources
          .map((r) => `- [${r.id}] "${r.title}" (${r.skill})${r.provider ? ` by ${r.provider}` : ""}`)
          .join("\n")}`
      : "",
    context.ideas.length > 0
      ? `Ideas:\n${context.ideas.map((i) => `- [${i.id}] "${i.title}": ${i.description.slice(0, 120)}`).join("\n")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  const regionLine = context.region ? ` The user is based in ${context.region}.` : "";
  const prompt = `You are AZA's Growth Hub assistant, helping a youth user find opportunities, skills resources, and ideas within the AZA app.${regionLine} Answer the user's question using ONLY the items listed below — these are real items that exist in AZA right now. Do not mention or invent anything not in this list. If nothing below actually answers the question, say so honestly instead of stretching an unrelated item to fit. Keep the answer short (2-4 sentences), warm, and direct. Refer to items by name, not by their [id].

User's question: ${question}

Available AZA items:
${contextBlock}`;

  const answer = await groqChat({
    model: TEXT_MODEL,
    temperature: 0.3,
    max_completion_tokens: 400,
    messages: [{ role: "user", content: prompt }],
  }, observability);

  return { answer, hasResults: true };
}

/**
 * Standalone job-fit gap analysis: scores how well a base CV matches an
 * opportunity and lists specific matched/missing requirements — WITHOUT
 * rewriting the CV. This is the fast, cheap "should I bother applying"
 * check (see tailorCvForOpportunity above for the heavier CV-rewrite +
 * bundled-score call, which this intentionally does not duplicate or call
 * into — a standalone analysis should not pay the cost of a full CV
 * rewrite just to get a score and gap list).
 *
 * Same honesty standard as tailorCvForOpportunity: the score must reflect
 * genuine overlap between what's actually in the CV and what the
 * opportunity asks for. Never inflate it, and never invent a requirement
 * that isn't actually implied by the opportunity's description/eligibility.
 */
export async function analyzeOpportunityMatch(
  baseCvMarkdown: string,
  opportunity: { title: string; org: string; description: string; eligibility: string | null },
  observability: AiGenerationContext = {}
): Promise<{
  matchScore: number;
  matchedRequirements: string[];
  missingRequirements: string[];
  summary: string;
}> {
  const prompt = `You are assessing how well a candidate's CV matches a specific opportunity's requirements. You are NOT rewriting the CV — only analyzing fit.

Read the opportunity's description and eligibility criteria and identify its concrete requirements (skills, experience level, qualifications, age/status restrictions, specific tools or domains mentioned, etc.). Then compare each requirement against what is actually present in the CV.

Score strictly on genuine overlap — do not round up, do not give credit for "could probably learn it," and do not penalize for things the opportunity doesn't actually ask for. If eligibility is not specified, judge based on the description alone. If the opportunity's requirements are too vague to assess specific items, keep matched/missing lists short and general rather than inventing specifics.

Opportunity:
Title: ${opportunity.title}
Organization: ${opportunity.org}
Description: ${opportunity.description}
Eligibility: ${opportunity.eligibility ?? "Not specified"}

Candidate's CV (Markdown):
${baseCvMarkdown}

Respond with JSON only, in this exact shape:
{"match_score": <integer 0-100>, "matched_requirements": ["<short phrase per requirement the CV does satisfy>"], "missing_requirements": ["<short phrase per requirement the CV does NOT currently satisfy>"], "summary": "<one short sentence, plain and honest, on overall fit>"}

Keep each requirement phrase under 12 words. Omit the "could not assess" caveat from the lists themselves — put any such caveat in summary instead if needed. Use at most 6 items per list, the most decision-relevant ones first.`;

  const raw = await groqChat({
    model: TEXT_MODEL,
    temperature: 0.3,
    max_completion_tokens: 700,
    response_format: { type: "json_object" },
    messages: [{ role: "user", content: prompt }],
  }, observability);

  try {
    const parsed = JSON.parse(raw);
    const scoreRaw = parsed.match_score;
    const matchScore =
      typeof scoreRaw === "number" && Number.isFinite(scoreRaw)
        ? Math.max(0, Math.min(100, Math.round(scoreRaw)))
        : 0;
    const matchedRequirements = Array.isArray(parsed.matched_requirements)
      ? parsed.matched_requirements.filter((x: unknown): x is string => typeof x === "string").slice(0, 6)
      : [];
    const missingRequirements = Array.isArray(parsed.missing_requirements)
      ? parsed.missing_requirements.filter((x: unknown): x is string => typeof x === "string").slice(0, 6)
      : [];
    const summary = typeof parsed.summary === "string" ? parsed.summary : "";
    return { matchScore, matchedRequirements, missingRequirements, summary };
  } catch {
    // Model didn't return valid JSON. Don't fabricate a score — surface this
    // as a genuine failure to the caller rather than silently showing 0%,
    // which would look like a real (and alarming) assessment.
    throw new Error("Could not parse match analysis response");
  }
}

/**
 * Tailors an existing base CV toward a specific opportunity's eligibility/description,
 * re-ordering and re-emphasizing content. Does not fabricate new facts.
 * Also produces a 0-100 match score in the same call (single API cost, single round trip).
 */
export async function tailorCvForOpportunity(
  baseCvMarkdown: string,
  opportunity: { title: string; org: string; description: string; eligibility: string | null },
  observability: AiGenerationContext = {}
): Promise<{ content: string; matchScore: number | null }> {
  const prompt = `You are tailoring an existing CV for a specific opportunity application. Re-order and re-emphasize existing content so the most relevant skills/experience/education appear first and are framed in language that matches the opportunity's eligibility criteria and description. You may rephrase bullet points for relevance and tone. You must NOT invent new facts, employers, dates, or qualifications that are not in the original CV.

Also assess how well the ORIGINAL (untailored) CV's actual experience/education/skills match this opportunity's stated eligibility and description, as a 0-100 integer. Base this strictly on genuine overlap between what's in the CV and what the opportunity asks for — do not inflate it just because you rephrased the CV. If eligibility is not specified, judge based on the description alone.

Opportunity:
Title: ${opportunity.title}
Organization: ${opportunity.org}
Description: ${opportunity.description}
Eligibility: ${opportunity.eligibility ?? "Not specified"}

Original CV (Markdown):
${baseCvMarkdown}

Respond with JSON only, in this exact shape:
{"content": "<the tailored CV as clean Markdown, same overall structure as the original>", "match_score": <integer 0-100>}`;

  const raw = await groqChat({
    model: TEXT_MODEL,
    temperature: 0.4,
    max_completion_tokens: 2200,
    response_format: { type: "json_object" },
    messages: [{ role: "user", content: prompt }],
  }, observability);

  try {
    const parsed = JSON.parse(raw);
    const content = typeof parsed.content === "string" ? parsed.content : raw;
    const scoreRaw = parsed.match_score;
    const matchScore =
      typeof scoreRaw === "number" && Number.isFinite(scoreRaw)
        ? Math.max(0, Math.min(100, Math.round(scoreRaw)))
        : null;
    return { content, matchScore };
  } catch {
    // Model didn't return valid JSON — fall back to treating the whole response as
    // the CV content with no score, rather than losing the tailoring output entirely.
    return { content: raw, matchScore: null };
  }
}

/**
 * Evaluates a user's checkpoint submission against the checkpoint's stated
 * criteria. This is the core honesty-critical AI call for the Skills feature:
 * it must never report "passed" unless the submission genuinely meets the
 * criteria, and feedback on a fail must give specific, actionable reasons —
 * never a vague "good effort" that hides whether the user actually passed.
 */
export async function evaluateCheckpointSubmission(
  input: {
    checkpointTitle: string;
    checkpointDescription: string | null;
    learningPoints: string[];
    evaluationCriteria: string | null;
    submissionText: string | null;
    submissionUrl: string | null;
  },
  observability: AiGenerationContext = {}
): Promise<{
  passed: boolean;
  feedback: string;
  strengths: string[];
  gaps: string[];
}> {
  const prompt = `You are grading a learner's submission for a skill-building checkpoint. Be honest and specific — never say a submission passed unless it genuinely meets the criteria below, and never give generic praise. If it fails, explain exactly what's missing or wrong so the learner can fix it and resubmit.

Checkpoint: "${input.checkpointTitle}"
${input.checkpointDescription ? `Description: ${input.checkpointDescription}\n` : ""}What this checkpoint teaches: ${input.learningPoints.join("; ") || "not specified"}

Evaluation criteria: ${input.evaluationCriteria || "Use your judgment based on the checkpoint description and learning points above."}

Learner's submission:
${input.submissionText ? `Text: ${input.submissionText}\n` : ""}${input.submissionUrl ? `Link: ${input.submissionUrl}\n` : ""}
${!input.submissionText && !input.submissionUrl ? "(No content was submitted.)" : ""}

Respond with JSON only, in this exact shape:
{"passed": boolean, "feedback": "2-4 sentences of direct, honest feedback explaining the decision", "strengths": ["short phrase", ...up to 3], "gaps": ["short phrase", ...up to 3, empty array if passed with nothing to flag"]}

If no real content was submitted (empty, a placeholder, or clearly not an attempt at this checkpoint), passed must be false and feedback should say so plainly.`;

  const content = await groqChat({
    model: TEXT_MODEL,
    temperature: 0.2,
    response_format: { type: "json_object" },
    max_completion_tokens: 600,
    messages: [{ role: "user", content: prompt }],
  }, observability);

  try {
    const parsed = JSON.parse(content);
    return {
      passed: Boolean(parsed.passed),
      feedback: typeof parsed.feedback === "string" ? parsed.feedback : "Unable to generate feedback — please try resubmitting.",
      strengths: Array.isArray(parsed.strengths) ? parsed.strengths.filter((s: unknown) => typeof s === "string").slice(0, 3) : [],
      gaps: Array.isArray(parsed.gaps) ? parsed.gaps.filter((s: unknown) => typeof s === "string").slice(0, 3) : [],
    };
  } catch {
    // Parsing failed — fail safe rather than silently marking a pass we can't verify.
    return {
      passed: false,
      feedback: "We couldn't evaluate this submission automatically. Please try resubmitting, or try again shortly.",
      strengths: [],
      gaps: [],
    };
  }
}
