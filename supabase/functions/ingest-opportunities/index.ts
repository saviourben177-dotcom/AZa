// Supabase Edge Function: ingest-opportunities
//
// Deno port of the opportunities ingest pipeline that otherwise lives in
// src/lib/ingest/sources.ts + src/lib/ingest/run.ts (Next.js route handlers
// at src/app/api/cron/ingest-opportunities and src/app/api/ingest/opportunities).
// Those Next.js routes and src/lib/ingest/ are the source of truth for this
// logic and are NOT modified by this file — this is an independent,
// self-contained copy so the same ingest can also be triggered as a
// Supabase Edge Function (e.g. from `supabase functions schedule` / pg_cron,
// or any caller that can hit a Supabase Functions URL) without depending on
// the Next.js deployment being up.
//
// Seven real, free, no-auth sources — four for jobs, one each for
// hackathons, scholarships, and grants/fellowships. See sources.ts in the
// Next.js app for the full per-source attribution/usage notes (Himalayas,
// Jobicy, Devpost mirror, Scholars4Dev, The Grant Desk, Remotive,
// Arbeitnow) — kept identical here, just not re-typed verbatim.
//
// Required secrets (set with `supabase secrets set`):
//   SUPABASE_URL              - auto-provided in the Edge Function runtime
//   SUPABASE_SERVICE_ROLE_KEY - auto-provided in the Edge Function runtime
//   INGEST_SECRET             - shared secret checked against the
//                                `x-ingest-secret` header (same secret used
//                                by the Next.js manual-trigger route), OR
//   CRON_SECRET               - shared secret checked against
//                                `Authorization: Bearer <CRON_SECRET>` (same
//                                convention Vercel Cron uses for the
//                                Next.js cron route)
// At least one of INGEST_SECRET or CRON_SECRET must be set and match for a
// request to be accepted — see authorize() below.

import { createClient } from "jsr:@supabase/supabase-js@2";

// The editorial identity (@Aza) that owns all curated/ingested content —
// same profile used for manually-added opportunities and by the Next.js
// ingest (see EDITORIAL_PROFILE_ID in src/lib/ingest/run.ts). profiles
// table, role='editorial'.
const EDITORIAL_PROFILE_ID = "1915a93c-0c87-4d35-b4d0-917dcf16f6cc";

type IngestCategory =
  | "scholarship"
  | "grant"
  | "hackathon"
  | "fellowship"
  | "internship"
  | "competition"
  | "job_gig";

interface IngestRow {
  source_ref: string;
  title: string;
  org: string;
  category: IngestCategory;
  description: string;
  eligibility: string | null;
  deadline: string | null; // ISO date, real user-facing deadline only
  expires_at: string | null; // ISO date, internal housekeeping only
  apply_url: string;
  location: string | null;
  remote: boolean;
  tags: string[];
  job_type: string | null;
  paid: boolean | null;
  salary_range: string | null;
}

const toISO = (d: Date) => d.toISOString().slice(0, 10);
const in92Days = () => new Date(Date.now() + 92 * 86_400_000);

function stripHtml(s: string): string {
  return s
    .replace(/<[^>]+>/g, "")
    .replace(/&#8217;/g, "'")
    .replace(/&amp;/g, "&")
    .trim();
}

function parseRssItems(xml: string, max: number): string[] {
  return Array.from(xml.matchAll(/<item>([\s\S]*?)<\/item>/g))
    .slice(0, max)
    .map((m) => m[1]);
}

function rssField(block: string, tag: string): string {
  const m = block.match(new RegExp(`<${tag}>(?:<!\\[CDATA\\[)?(.*?)(?:\\]\\]>)?<\\/${tag}>`, "s"));
  return m ? m[1] : "";
}

// Deno-safe base64url of a short string, used for a stable per-RSS-item
// source_ref (the Next.js version uses Node's Buffer.from(...).toString
// ("base64url") — Buffer isn't available by default in the Edge Function
// runtime, so this reimplements the same encoding without that dependency.
function base64url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function safeFetch(url: string, init?: RequestInit): Promise<Response | null> {
  try {
    const res = await fetch(url, {
      ...init,
      headers: {
        // Some sources (WordPress sites especially) reject requests with
        // no or generic User-Agent headers. Identify honestly rather than
        // spoofing a browser.
        "User-Agent": "AzaOpportunityFinder/1.0 (+https://a-za.vercel.app)",
        ...(init?.headers ?? {}),
      },
    });
    if (!res.ok) {
      console.error(`[ingest] fetch failed: ${url} -> HTTP ${res.status} ${res.statusText}`);
      return null;
    }
    return res;
  } catch (err) {
    console.error(`[ingest] fetch threw: ${url} ->`, err instanceof Error ? err.message : err);
    return null;
  }
}

// ---- 1. Himalayas — remote jobs ----
interface HimalayasJob {
  guid: string;
  title?: string;
  companyName?: string;
  categories?: string[];
  excerpt?: string;
  expiryDate?: string;
  applicationLink?: string;
  minSalary?: number;
  maxSalary?: number;
  currency?: string;
  salaryPeriod?: string;
}

async function fetchHimalayas(): Promise<IngestRow[]> {
  const res = await safeFetch("https://himalayas.app/jobs/api?limit=20");
  if (!res) return [];
  const data = (await res.json()) as { jobs?: HimalayasJob[] };
  const jobs = data?.jobs ?? [];
  return jobs.map((j) => {
    const tags: string[] = (j.categories ?? []).slice(0, 5);
    const funding = j.minSalary
      ? `${j.currency ?? "USD"} ${j.minSalary}-${j.maxSalary ?? j.minSalary} (${j.salaryPeriod ?? "annual"})`
      : null;
    return {
      source_ref: `himalayas-${j.guid}`,
      title: String(j.title ?? "Remote role").slice(0, 200),
      org: String(j.companyName ?? "Unknown company").slice(0, 200),
      category: "job_gig" as const,
      description: `${stripHtml(j.excerpt ?? "").slice(0, 450)} (Sourced via Himalayas — himalayas.app)`.slice(
        0,
        5000
      ),
      eligibility: null,
      deadline: j.expiryDate ? toISO(new Date(j.expiryDate)) : null,
      expires_at: j.expiryDate ? null : toISO(in92Days()),
      apply_url: j.applicationLink || "https://himalayas.app",
      location: null,
      remote: true,
      tags,
      job_type: "full_time",
      paid: funding ? true : null,
      salary_range: funding,
    };
  });
}

// ---- 2. Jobicy — remote jobs ----
interface JobicyJob {
  id: string | number;
  jobTitle?: string;
  companyName?: string;
  jobExcerpt?: string;
  jobIndustry?: string | string[];
  jobGeo?: string;
  url?: string;
  annualSalaryMin?: number;
  annualSalaryMax?: number;
  salaryCurrency?: string;
}

async function fetchJobicy(): Promise<IngestRow[]> {
  const res = await safeFetch("https://jobicy.com/api/v2/remote-jobs?count=20");
  if (!res) return [];
  const data = (await res.json()) as { jobs?: JobicyJob[] };
  const jobs = data?.jobs ?? [];
  return jobs.map((j) => {
    // jobIndustry has been observed as both a string and an array from
    // this API — always normalize to an array before use.
    const industries: string[] = (Array.isArray(j.jobIndustry) ? j.jobIndustry : [j.jobIndustry]).filter(
      (v): v is string => typeof v === "string" && v.length > 0
    );
    const funding = j.annualSalaryMin
      ? `${j.salaryCurrency ?? "USD"} ${j.annualSalaryMin}-${j.annualSalaryMax ?? j.annualSalaryMin}/yr`
      : null;
    return {
      source_ref: `jobicy-${j.id}`,
      title: String(j.jobTitle ?? "Remote role").slice(0, 200),
      org: String(j.companyName ?? "Unknown company").slice(0, 200),
      category: "job_gig" as const,
      description: `${stripHtml(j.jobExcerpt ?? "").slice(0, 450)} (Sourced via Jobicy — jobicy.com)`.slice(0, 5000),
      eligibility: null,
      deadline: null, // Jobicy's API doesn't return a per-listing deadline.
      expires_at: toISO(in92Days()),
      apply_url: j.url || "https://jobicy.com",
      location: j.jobGeo && j.jobGeo !== "Worldwide" ? String(j.jobGeo) : null,
      remote: true,
      tags: industries,
      job_type: "full_time",
      paid: funding ? true : null,
      salary_range: funding,
    };
  });
}

// ---- 3. Devpost — hackathons (via community-maintained JSON mirror; no official API exists) ----
interface DevpostHackathon {
  id: string | number;
  title?: string;
  organization_name?: string;
  submission_period_dates?: string;
  url?: string;
  displayed_location?: string;
  isOpen?: string;
  prizeText?: string;
  themes?: { name: string }[];
}

async function fetchDevpost(): Promise<IngestRow[]> {
  const res = await safeFetch("https://webdevharsha.github.io/open-hackathons-api/data.json");
  if (!res) return [];
  const data = (await res.json()) as { hackathons?: DevpostHackathon[] };
  const hackathons = data?.hackathons ?? [];
  return hackathons
    .filter((h) => h.isOpen === "open")
    .slice(0, 20)
    .map((h) => {
      const themes: string[] = (h.themes ?? []).map((t) => t.name).slice(0, 5);
      return {
        source_ref: `devpost-${h.id}`,
        title: String(h.title ?? "Hackathon").trim().slice(0, 200),
        org: String(h.organization_name ?? "Unknown organizer").slice(0, 200),
        category: "hackathon" as const,
        description: `${h.submission_period_dates ?? ""}. Themes: ${themes.join(", ")}. (Listed via Devpost)`.slice(
          0,
          5000
        ),
        eligibility: null,
        // The mirror's submission_period_dates is a free-text display
        // string, not a parseable field — no real structured deadline here.
        deadline: null,
        expires_at: toISO(in92Days()),
        apply_url: h.url || "https://devpost.com/hackathons",
        location: h.displayed_location === "Online" ? null : String(h.displayed_location ?? "") || null,
        remote: h.displayed_location === "Online",
        tags: themes,
        job_type: null,
        paid: null,
        salary_range: h.prizeText ? stripHtml(h.prizeText).slice(0, 200) : null,
      };
    });
}

// ---- 4. Scholars4Dev — scholarships (RSS) ----
async function fetchScholars4Dev(): Promise<IngestRow[]> {
  const res = await safeFetch("https://www.scholars4dev.com/feed/");
  if (!res) return [];
  const xml = await res.text();
  const items = parseRssItems(xml, 15);
  return items.map((block, i) => {
    const title = stripHtml(rssField(block, "title")) || "Scholarship opportunity";
    const link = rssField(block, "link").trim() || "https://www.scholars4dev.com";
    return {
      source_ref: `scholars4dev-${base64url(link).slice(0, 24)}-${i}`,
      title: title.slice(0, 200),
      org: "Various — see listing",
      category: "scholarship" as const,
      description:
        "Scholarship listing curated by Scholars4Dev. See the original listing for full eligibility and deadline details.",
      eligibility: "See original listing for eligibility details.",
      // Scholars4Dev's RSS only reliably structures title/link/description
      // — the real deadline lives on the source page, not in the feed.
      deadline: null,
      expires_at: toISO(in92Days()),
      apply_url: link,
      location: null,
      remote: true,
      tags: ["scholarship", "international"],
      job_type: null,
      paid: null,
      salary_range: null,
    };
  });
}

// ---- 5. Opportunity Desk — grants + fellowships (RSS) ----
// Previously sourced from The Grant Desk
// (artificialnouveau.com/smalltools/grants/feed-worldwide.xml), which now
// 404s and has been retired as a source. Opportunity Desk is a free,
// no-auth, worldwide-scope grants/fellowships RSS feed (standard WordPress
// /feed/ endpoint, same convention as the Scholars4Dev feed above) and
// covers a similar scope (global grants, fellowships, and funding calls).
async function fetchGrantDesk(): Promise<IngestRow[]> {
  const res = await safeFetch("https://opportunitydesk.org/feed/");
  if (!res) return [];
  const xml = await res.text();
  const items = parseRssItems(xml, 15);
  return items.map((block, i) => {
    const title = stripHtml(rssField(block, "title")) || "Grant/fellowship opportunity";
    const link = rssField(block, "link").trim() || "https://www.artificialnouveau.com/smalltools/grants/";
    const desc = stripHtml(rssField(block, "description"));
    const deadlineMatch = desc.match(/Deadline:\s*(\d{1,2}\s\w{3}\s\d{4})/);
    let deadline: string | null = null;
    if (deadlineMatch) {
      const parsed = new Date(deadlineMatch[1]);
      if (!isNaN(parsed.getTime())) deadline = toISO(parsed);
    }
    // Only fall back to the housekeeping TTL when no real deadline could be
    // parsed out of the RSS description.
    const expiresAt = deadline ? null : toISO(in92Days());
    const isFellowship = /fellowship|residenc/i.test(title);
    return {
      source_ref: `grantdesk-${base64url(link).slice(0, 24)}-${i}`,
      title: title.slice(0, 200),
      org: "Various — see listing",
      category: (isFellowship ? "fellowship" : "grant") as IngestCategory,
      description: (desc || "See original listing for full details.").slice(0, 5000),
      eligibility: "See original listing for eligibility details.",
      deadline,
      expires_at: expiresAt,
      apply_url: link,
      location: null,
      remote: true,
      tags: ["funding", "international"],
      job_type: null,
      paid: null,
      salary_range: null,
    };
  });
}

// ---- 6. Remotive — remote jobs (worldwide, not region-specific) ----
interface RemotiveJob {
  id: number;
  title?: string;
  company_name?: string;
  category?: string;
  job_type?: string;
  candidate_required_location?: string;
  salary?: string;
  url?: string;
  description?: string;
}

async function fetchRemotive(): Promise<IngestRow[]> {
  const res = await safeFetch("https://remotive.com/api/remote-jobs?limit=25");
  if (!res) return [];
  const data = (await res.json()) as { jobs?: RemotiveJob[] };
  const jobs = data?.jobs ?? [];
  return jobs.map((j) => {
    const loc = j.candidate_required_location?.trim() || null;
    return {
      source_ref: `remotive-${j.id}`,
      title: String(j.title ?? "Remote role").slice(0, 200),
      org: String(j.company_name ?? "Unknown company").slice(0, 200),
      category: "job_gig" as const,
      description: `${stripHtml(j.description ?? "").slice(0, 450)} (Sourced via Remotive — remotive.com)`.slice(
        0,
        5000
      ),
      eligibility: loc && loc.toLowerCase() !== "worldwide" ? `Candidate location: ${loc}` : null,
      deadline: null, // Remotive's API doesn't return a per-listing deadline.
      expires_at: toISO(in92Days()),
      apply_url: j.url || "https://remotive.com",
      location: loc && loc.toLowerCase() !== "worldwide" ? loc : null,
      remote: true,
      tags: j.category ? [j.category] : [],
      job_type: j.job_type || "full_time",
      paid: j.salary ? true : null,
      salary_range: j.salary || null,
    };
  });
}

// ---- 7. Arbeitnow — jobs (mostly Europe-based, free no-auth source) ----
interface ArbeitnowJob {
  slug: string;
  title?: string;
  company_name?: string;
  description?: string;
  remote?: boolean;
  url?: string;
  tags?: string[];
  job_types?: string[];
  location?: string;
}

async function fetchArbeitnow(): Promise<IngestRow[]> {
  const res = await safeFetch("https://www.arbeitnow.com/api/job-board-api");
  if (!res) return [];
  const data = (await res.json()) as { data?: ArbeitnowJob[] };
  const jobs = (data?.data ?? []).filter((j) => j.remote).slice(0, 25);
  return jobs.map((j) => ({
    source_ref: `arbeitnow-${j.slug}`,
    title: String(j.title ?? "Remote role").slice(0, 200),
    org: String(j.company_name ?? "Unknown company").slice(0, 200),
    category: "job_gig" as const,
    description: `${stripHtml(j.description ?? "").slice(0, 450)} (Sourced via Arbeitnow — arbeitnow.com)`.slice(
      0,
      5000
    ),
    eligibility: null,
    deadline: null, // Arbeitnow's API doesn't return a per-listing deadline.
    expires_at: toISO(in92Days()),
    apply_url: j.url || "https://www.arbeitnow.com",
    location: j.location || null,
    remote: true,
    tags: (j.tags ?? []).slice(0, 5),
    job_type: (j.job_types ?? [])[0] ?? "full_time",
    paid: null,
    salary_range: null,
  }));
}

// Must mirror the DB's opportunities_job_type_check constraint exactly.
// An ingested row with any other job_type value (a source sending its own
// vocabulary — "temporary", "contractor", "gig", etc.) previously threw a
// single check-constraint violation that aborted the ENTIRE upsert batch,
// discarding every valid row from every other source in the same run. This
// is what silently killed ingestion for 38+ days: the trigger function
// fires-and-forgets an HTTP call and always reports cron "success" even
// when the edge function itself returns a 500.
const VALID_JOB_TYPES = new Set([
  "full_time",
  "part_time",
  "internship",
  "contract",
  "freelance",
  "volunteer",
]);

function normalizeJobType(value: string | null): string | null {
  if (!value) return null;
  const v = value.trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (VALID_JOB_TYPES.has(v)) return v;
  // Common synonyms seen from upstream APIs that don't share our enum.
  if (v === "temporary" || v === "temp" || v === "gig" || v === "contractor") return "contract";
  if (v === "parttime") return "part_time";
  if (v === "fulltime") return "full_time";
  // Unrecognized — drop to null rather than let it violate the DB
  // constraint and take the whole batch down with it.
  return null;
}

// Loose signal only — a hint for the UI, never a filter.
const RESTRICTIVE_PATTERNS =
  /\b(us\s*only|usa\s*only|u\.s\.\s*only|united states only|must be (?:based|located) in the (?:us|u\.s\.|united states)|eu\s*only|europe\s*only|european union only|must be (?:eu|europe)[- ]based|uk\s*only|united kingdom only|work authorization required|must be authorized to work in)\b/i;

function flagsRestrictiveEligibility(text: string | null): boolean {
  if (!text) return false;
  return RESTRICTIVE_PATTERNS.test(text);
}

interface IngestSummary {
  himalayas: number;
  jobicy: number;
  devpost: number;
  scholars4dev: number;
  grantdesk: number;
  remotive: number;
  arbeitnow: number;
  total: number;
}

// A single source throwing (bad JSON, unexpected shape, a parse error) must
// never take down the other six — each fetch is isolated and a failure
// degrades to an empty list for that source only, logged for visibility.
async function fetchSourceSafely(name: string, fn: () => Promise<IngestRow[]>): Promise<IngestRow[]> {
  try {
    return await fn();
  } catch (err) {
    console.error(`[ingest] source "${name}" threw and was skipped:`, err instanceof Error ? err.message : err);
    return [];
  }
}

async function fetchAllLiveOpportunities(): Promise<{ rows: IngestRow[]; summary: IngestSummary }> {
  const [himalayas, jobicy, devpost, scholars4dev, grantdesk, remotive, arbeitnow] = await Promise.all([
    fetchSourceSafely("himalayas", fetchHimalayas),
    fetchSourceSafely("jobicy", fetchJobicy),
    fetchSourceSafely("devpost", fetchDevpost),
    fetchSourceSafely("scholars4dev", fetchScholars4Dev),
    fetchSourceSafely("grantdesk", fetchGrantDesk),
    fetchSourceSafely("remotive", fetchRemotive),
    fetchSourceSafely("arbeitnow", fetchArbeitnow),
  ]);

  const rows = [...himalayas, ...jobicy, ...devpost, ...scholars4dev, ...grantdesk, ...remotive, ...arbeitnow];
  return {
    rows,
    summary: {
      himalayas: himalayas.length,
      jobicy: jobicy.length,
      devpost: devpost.length,
      scholars4dev: scholars4dev.length,
      grantdesk: grantdesk.length,
      remotive: remotive.length,
      arbeitnow: arbeitnow.length,
      total: rows.length,
    },
  };
}

interface IngestRunResult {
  ok: boolean;
  fetched?: IngestSummary;
  upserted: number;
  expiredRemoved: number;
  error?: string;
}

async function runOpportunityIngest(): Promise<IngestRunResult> {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    console.error("[ingest] SUPABASE_SERVICE_ROLE_KEY is not set — cannot run ingest.");
    return { ok: false, upserted: 0, expiredRemoved: 0, error: "Server misconfigured." };
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey);

  const { rows, summary } = await fetchAllLiveOpportunities();

  let upserted = 0;
  let upsertError: string | undefined;

  if (rows.length > 0) {
    const payload = rows.map((r) => ({
      source_ref: r.source_ref,
      title: r.title,
      org: r.org,
      category: r.category,
      description: r.description,
      eligibility: r.eligibility,
      deadline: r.deadline,
      expires_at: r.expires_at,
      apply_url: r.apply_url,
      location: r.location,
      remote: r.remote,
      tags: r.tags,
      // Ingested rows have no fixed geography — without this, they never
      // match Nearby for any user with a region set (see run.ts).
      region: "Worldwide",
      curator_verified: false,
      created_by: EDITORIAL_PROFILE_ID,
      job_type: normalizeJobType(r.job_type),
      paid: r.paid,
      salary_range: r.salary_range,
      eligibility_flag: flagsRestrictiveEligibility(
        [r.description, r.location, r.eligibility].filter(Boolean).join(" ")
      ),
      updated_at: new Date().toISOString(),
    }));

    const { error, count } = await supabase
      .from("opportunities")
      .upsert(payload, { onConflict: "source_ref", count: "exact" });

    if (!error) {
      upserted = count ?? payload.length;
    } else {
      // Bulk upsert failed (e.g. a constraint violation job_type
      // normalization didn't anticipate). Fall back to one upsert per row
      // so a single bad row can't discard every valid row in the batch —
      // the whole point of this fallback is that ingestion keeps making
      // forward progress even when one source sends unexpected data.
      console.error("[ingest] bulk upsert failed, falling back to per-row upserts:", error.message);
      let rowFailures = 0;
      for (const row of payload) {
        const { error: rowError } = await supabase.from("opportunities").upsert(row, { onConflict: "source_ref" });
        if (rowError) {
          rowFailures++;
          console.error(`[ingest] row upsert failed for source_ref=${row.source_ref}:`, rowError.message);
        } else {
          upserted++;
        }
      }
      if (rowFailures > 0) {
        upsertError = `${rowFailures}/${payload.length} rows failed in per-row fallback (see logs)`;
      }
    }
  }

  // Sweep stale ingested rows (source_ref not null) — same two-reason rule
  // as run.ts: real deadline passed, or (for rows with no real deadline)
  // the internal expires_at housekeeping date passed. Hand-curated rows
  // (source_ref IS NULL) are never touched.
  const todayStr = new Date().toISOString().slice(0, 10);
  let expiredRemoved = 0;
  const { error: sweepErr, count: sweepCount } = await supabase
    .from("opportunities")
    .delete({ count: "exact" })
    .not("source_ref", "is", null)
    .or(`deadline.lt.${todayStr},expires_at.lt.${todayStr}`);
  if (sweepErr) {
    console.error("[ingest] expiry sweep failed:", sweepErr.message);
  } else {
    expiredRemoved = sweepCount ?? 0;
  }

  return {
    ok: !upsertError,
    fetched: summary,
    upserted,
    expiredRemoved,
    ...(upsertError ? { error: upsertError } : {}),
  };
}

// Accepts either:
//   - Authorization: Bearer <CRON_SECRET>  (same convention as the Vercel
//     Cron GET route)
//   - x-ingest-secret: <INGEST_SECRET>      (same convention as the manual
//     POST trigger route)
// At least one of the two env secrets must be set and match for the
// request to be let through.
function authorize(req: Request): boolean {
  const cronSecret = Deno.env.get("CRON_SECRET");
  const ingestSecret = Deno.env.get("INGEST_SECRET");

  const authHeader = req.headers.get("authorization");
  if (cronSecret && authHeader === `Bearer ${cronSecret}`) return true;

  const providedIngestSecret = req.headers.get("x-ingest-secret");
  if (ingestSecret && providedIngestSecret === ingestSecret) return true;

  return false;
}

Deno.serve(async (req: Request) => {
  if (!authorize(req)) {
    return new Response(JSON.stringify({ error: "Unauthorized." }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const result = await runOpportunityIngest();
  return new Response(JSON.stringify(result), {
    status: result.ok ? 200 : 500,
    headers: { "Content-Type": "application/json" },
  });
});
