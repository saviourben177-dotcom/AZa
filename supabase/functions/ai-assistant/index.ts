// Supabase Edge Function: ai-assistant
//
// Deno port of every Groq-backed AI call that previously lived in
// src/lib/groq.ts (server-only, GROQ_API_KEY) and src/lib/aza/ai.functions.ts
// ("use server" Server Actions). As part of the static-export migration
// (no Next.js server at runtime), any logic that needs GROQ_API_KEY must
// live here instead. This is a single multi-action function rather than
// eight separate Edge Functions: all eight calls share the same Groq
// client/model/error-handling plumbing and the same caller-auth check, so
// one function with an `action` dispatch avoids duplicating that plumbing
// eight times and keeps deploy/secrets management to one function. Every
// prompt, parsing/validation step, and error-handling behavior below is
// ported verbatim from the original source files — see the comment above
// each handler for exactly which original export it replaces.
//
// Request contract:
//   POST /functions/v1/ai-assistant
//   Headers: Authorization: Bearer <user JWT>  (sent automatically by
//            supabase.functions.invoke() for a logged-in user — this
//            function rejects with 401 if it doesn't identify a real user)
//   Body: { "action": "<actionName>", "payload": { ...action-specific } }
//
// Supported actions (payload shape -> response shape), see each handler
// below for full detail:
//   - extractCredentialFromImage  { imageDataUrl, docType } -> ExtractedCredentialData
//   - generateBaseCv              { input: CvInputData } -> { content: string }
//   - askGrowthAssistant          { question, context } -> { answer, hasResults }
//   - analyzeOpportunityMatch     { baseCvMarkdown, opportunity } -> { matchScore, matchedRequirements, missingRequirements, summary }
//   - tailorCvForOpportunity      { baseCvMarkdown, opportunity } -> { content, matchScore }
//   - evaluateCheckpointSubmission { input } -> { passed, feedback, strengths, gaps }
//   - askGrowthAssistantChat      { question } -> { answer, hasResults }   (ex ai.functions.ts askGrowthAssistant)
//   - generateBusinessPlan        { name, industry, problem, customers, budget } -> { plan }
//
// Required secret (set with `supabase secrets set`):
//   GROQ_API_KEY

import { createClient } from "jsr:@supabase/supabase-js@2";
import { handleCorsPreflight, withCors } from "../_shared/cors.ts";

const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
// Same model names/comment as the original src/lib/groq.ts — kept in sync.
// meta-llama/llama-4-scout-17b-16e-instruct was decommissioned 2026-07-17.
// llama-3.3-70b-versatile was decommissioned 2026-08-16.
// Both replaced with Groq's recommended production model per
// https://console.groq.com/docs/deprecations
const VISION_MODEL = "openai/gpt-oss-120b";
const TEXT_MODEL = "openai/gpt-oss-120b";

function requireApiKey(): string {
  const key = Deno.env.get("GROQ_API_KEY");
  if (!key) throw new Error("GROQ_API_KEY is not configured");
  return key;
}

async function groqChat(params: {
  model: string;
  messages: unknown[];
  temperature?: number;
  max_completion_tokens?: number;
  response_format?: { type: "json_object" };
}): Promise<string> {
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

  const data = await res.json();
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== "string") throw new Error("Groq API returned no content");
  return content;
}

// ---------------------------------------------------------------------
// Port of src/lib/groq.ts: extractCredentialFromImage
// ---------------------------------------------------------------------
interface ExtractedCredentialData {
  document_kind: string | null;
  institution: string | null;
  qualification: string | null;
  field_of_study: string | null;
  year: string | null;
  grade: string | null;
  raw_text_snippet: string | null;
}

async function extractCredentialFromImage(
  imageDataUrl: string,
  docType: "credential" | "passport"
): Promise<ExtractedCredentialData> {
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
  });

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

// ---------------------------------------------------------------------
// Port of src/lib/groq.ts: generateBaseCv
// ---------------------------------------------------------------------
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

async function generateBaseCv(input: CvInputData): Promise<string> {
  const prompt = `You are writing a professional CV/résumé for a job/opportunity-seeking platform user. Use only the information provided below (including their region, if it's natural to mention) — never invent employers, dates, qualifications, or achievements not present in the data. If a section has no data, omit it entirely rather than padding it.

Output clean Markdown with these sections where data exists: a 2-3 sentence professional summary at the top (write or lightly polish from the provided summary), Education, Experience, Certifications, Skills. Use standard CV tone: concise, achievement-oriented, no first-person pronouns in bullet points.

User data:
${JSON.stringify(input, null, 2)}`;

  return groqChat({
    model: TEXT_MODEL,
    temperature: 0.5,
    max_completion_tokens: 1800,
    messages: [{ role: "user", content: prompt }],
  });
}

// ---------------------------------------------------------------------
// Port of src/lib/groq.ts: askGrowthAssistant
// ---------------------------------------------------------------------
interface GrowthAssistantContext {
  opportunities: { id: string; title: string; org: string; category: string; deadline: string | null }[];
  resources: { id: string; title: string; provider: string | null; skill: string }[];
  ideas: { id: string; title: string; description: string }[];
  region?: string | null;
}

async function askGrowthAssistant(
  question: string,
  context: GrowthAssistantContext
): Promise<{ answer: string; hasResults: boolean }> {
  const hasResults =
    context.opportunities.length > 0 || context.resources.length > 0 || context.ideas.length > 0;

  if (!hasResults) {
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
  });

  return { answer, hasResults: true };
}

// ---------------------------------------------------------------------
// Port of src/lib/groq.ts: analyzeOpportunityMatch
// ---------------------------------------------------------------------
interface OpportunityLite {
  title: string;
  org: string;
  description: string;
  eligibility: string | null;
}

async function analyzeOpportunityMatch(
  baseCvMarkdown: string,
  opportunity: OpportunityLite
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
  });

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

// ---------------------------------------------------------------------
// Port of src/lib/groq.ts: tailorCvForOpportunity
// ---------------------------------------------------------------------
async function tailorCvForOpportunity(
  baseCvMarkdown: string,
  opportunity: OpportunityLite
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
  });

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

// ---------------------------------------------------------------------
// Port of src/lib/groq.ts: evaluateCheckpointSubmission
// ---------------------------------------------------------------------
interface CheckpointSubmissionInput {
  checkpointTitle: string;
  checkpointDescription: string | null;
  learningPoints: string[];
  evaluationCriteria: string | null;
  submissionText: string | null;
  submissionUrl: string | null;
}

async function evaluateCheckpointSubmission(input: CheckpointSubmissionInput): Promise<{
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
  });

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

// ---------------------------------------------------------------------
// Port of src/lib/aza/ai.functions.ts: askGrowthAssistant (renamed here to
// askGrowthAssistantChat to avoid colliding with the retrieval-grounded
// groq.ts version above — same prompt/behavior as the original, including
// its own small local groq() helper's status-429/empty-answer handling,
// which differs slightly from groqChat() above (kept faithful, not merged).
// ---------------------------------------------------------------------
async function groqChatSimple(system: string, user: string): Promise<string> {
  const key = Deno.env.get("GROQ_API_KEY");
  if (!key) throw new Error("AI is not configured yet.");
  const res = await fetch(GROQ_API_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: TEXT_MODEL,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });
  if (res.status === 429) throw new Error("The assistant is busy right now. Try again in a minute.");
  if (!res.ok) {
    console.error("Groq error", res.status, await res.text());
    throw new Error("The assistant couldn't answer right now.");
  }
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const text = data.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error("The assistant returned an empty answer.");
  return text;
}

async function askGrowthAssistantChat(question: unknown): Promise<{ answer: string; hasResults: boolean }> {
  const q = String(question ?? "").trim();
  if (!q) throw new Error("Question cannot be empty");
  if (q.length > 300) throw new Error("Question is too long");

  const answer = await groqChatSimple(
    "You are Aza's Growth Assistant for young people and founders in Africa. Give practical, concise advice (under 180 words) on skills, free courses, career opportunities and small-business ideas. Prefer free, locally accessible options. Plain text, short paragraphs or simple dashes.",
    q
  );
  return { answer, hasResults: true };
}

// ---------------------------------------------------------------------
// Port of src/lib/aza/ai.functions.ts: generateBusinessPlan
// ---------------------------------------------------------------------
async function generateBusinessPlan(d: {
  name: string;
  industry: string;
  problem: string;
  customers: string;
  budget: string;
}): Promise<{ plan: string }> {
  const s = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
  const name = s(d?.name, 100);
  const industry = s(d?.industry, 50);
  const problem = s(d?.problem, 1000);
  const customers = s(d?.customers, 600);
  const budget = s(d?.budget, 50);

  if (!name || !problem) throw new Error("Business name and problem are required");

  const plan = await groqChatSimple(
    "You write clear, realistic one-page business plans for small businesses in Africa (Nigeria by default, Naira). Use these headings on their own lines: Summary, Problem, Solution, Customers, Revenue model, Startup costs, First 90 days, Risks. Under each, 2-4 short dash bullet points. Plain text only, no markdown symbols other than dashes.",
    `Business: ${name}\nIndustry: ${industry}\nProblem: ${problem}\nCustomers: ${customers || "not given"}\nStartup budget: ${budget || "not given"}`
  );
  return { plan };
}

// ---------------------------------------------------------------------
// Caller auth: verify the incoming JWT (forwarded automatically by
// supabase.functions.invoke() for a logged-in user) identifies a real
// authenticated user. Mirrors what the original Server Actions/groq.ts
// callers did implicitly via Next.js's session handling (requireUser()).
// ---------------------------------------------------------------------
async function getAuthedUser(req: Request) {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!supabaseUrl || !anonKey) {
    throw new Error("Server misconfigured: SUPABASE_URL/SUPABASE_ANON_KEY not set");
  }

  const authHeader = req.headers.get("Authorization") ?? req.headers.get("authorization");
  if (!authHeader) return { user: null, supabase: null };

  const supabase = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { user: user ?? null, supabase };
}

// ---------------------------------------------------------------------
// Batch 6, step 5: rate limiting + payload size validation.
//
// Every action here requires a logged-in user already (see the 401 check
// below), so rate limiting is per-user only — there's no anonymous caller
// to also cap by IP. The actual counting happens in Postgres
// (check_ai_assistant_rate_limit, added in
// 20261219201900_ai_assistant_rate_limit.sql) so it's correct across
// concurrent Edge Function instances; an in-memory counter here would
// reset per-instance and under-count.
//
// Payload size: reject oversized bodies before they're JSON.parse'd or
// handed to Groq. extractCredentialFromImage legitimately carries a
// base64 image data URL, so it gets a larger ceiling; every other action
// is plain JSON strings and gets a much smaller one.
const MAX_BODY_BYTES = 8 * 1024 * 1024; // hard ceiling for any request (covers a base64 image)
const MAX_NON_IMAGE_BODY_BYTES = 50 * 1024; // ceiling for actions that don't carry an image

async function checkRateLimit(supabase: ReturnType<typeof createClient>): Promise<boolean> {
  const { data, error } = await supabase.rpc("check_ai_assistant_rate_limit", {
    p_max_requests: 20,
    p_window_seconds: 60,
  });
  if (error) {
    // Fail closed: if we can't confirm the caller is under the limit,
    // don't let the request through to the (costly, external) Groq call.
    console.error("[ai-assistant] rate limit check failed:", error.message);
    return false;
  }
  return data === true;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: withCors({ "Content-Type": "application/json" }),
  });
}

Deno.serve(async (req: Request) => {
  const preflight = handleCorsPreflight(req);
  if (preflight) return preflight;

  if (req.method !== "POST") {
    return json({ error: "Method not allowed" }, 405);
  }

  let user, supabase;
  try {
    ({ user, supabase } = await getAuthedUser(req));
  } catch (err) {
    console.error("[ai-assistant] auth check failed:", err instanceof Error ? err.message : err);
    return json({ error: "Server misconfigured" }, 500);
  }

  if (!user || !supabase) {
    return json({ error: "Unauthorized" }, 401);
  }

  // Payload size validation — before JSON.parse, so an oversized body
  // never reaches parsing or any downstream Groq call.
  const rawBody = await req.text();
  const bodyBytes = new TextEncoder().encode(rawBody).length;
  if (bodyBytes > MAX_BODY_BYTES) {
    return json({ error: "Request body too large" }, 413);
  }

  let body: { action?: string; payload?: unknown };
  try {
    body = JSON.parse(rawBody);
  } catch {
    return json({ error: "Invalid JSON body" }, 400);
  }

  const { action, payload } = body;

  if (action !== "extractCredentialFromImage" && bodyBytes > MAX_NON_IMAGE_BODY_BYTES) {
    return json({ error: "Request body too large for this action" }, 413);
  }

  const underLimit = await checkRateLimit(supabase);
  if (!underLimit) {
    return json({ error: "Too many requests — please slow down and try again shortly." }, 429);
  }

  try {
    switch (action) {
      case "extractCredentialFromImage": {
        const p = payload as { imageDataUrl: string; docType: "credential" | "passport" };
        const result = await extractCredentialFromImage(p.imageDataUrl, p.docType);
        return json(result);
      }
      case "generateBaseCv": {
        const p = payload as { input: CvInputData };
        const content = await generateBaseCv(p.input);
        return json({ content });
      }
      case "askGrowthAssistant": {
        const p = payload as { question: string; context: GrowthAssistantContext };
        const result = await askGrowthAssistant(p.question, p.context);
        return json(result);
      }
      case "analyzeOpportunityMatch": {
        const p = payload as { baseCvMarkdown: string; opportunity: OpportunityLite };
        const result = await analyzeOpportunityMatch(p.baseCvMarkdown, p.opportunity);
        return json(result);
      }
      case "tailorCvForOpportunity": {
        const p = payload as { baseCvMarkdown: string; opportunity: OpportunityLite };
        const result = await tailorCvForOpportunity(p.baseCvMarkdown, p.opportunity);
        return json(result);
      }
      case "evaluateCheckpointSubmission": {
        const p = payload as { input: CheckpointSubmissionInput };
        const result = await evaluateCheckpointSubmission(p.input);
        return json(result);
      }
      case "askGrowthAssistantChat": {
        const p = payload as { question: string };
        const result = await askGrowthAssistantChat(p.question);
        return json(result);
      }
      case "generateBusinessPlan": {
        const p = payload as { name: string; industry: string; problem: string; customers: string; budget: string };
        const result = await generateBusinessPlan(p);
        return json(result);
      }
      default:
        return json({ error: `Unknown action: ${String(action)}` }, 400);
    }
  } catch (err) {
    console.error(`[ai-assistant] action "${action}" failed:`, err instanceof Error ? err.message : err);
    return json({ error: err instanceof Error ? err.message : "Internal error" }, 500);
  }
});
