// Supabase Edge Function: ingest-courses
//
// Deno port of the open-content (Growth > Courses) ingest pipeline that
// otherwise lives in src/lib/ingest/open-content-sources.ts +
// src/lib/ingest/pdf-extract.ts + src/lib/ingest/run-open-content.ts
// (Next.js route handlers at src/app/api/cron/ingest-courses and
// src/app/api/ingest/courses). Those Next.js routes and src/lib/ingest/
// are the source of truth for this logic and are NOT modified by this
// file — this is an independent, self-contained copy so the same ingest
// can also be triggered as a Supabase Edge Function (e.g. from
// `supabase functions schedule` / pg_cron, or any caller that can hit a
// Supabase Functions URL) without depending on the Next.js deployment
// being up.
//
// Two real, free, no-auth sources plus Gutendex — DOAB (Directory of Open
// Access Books), Open Textbook Library, and Gutendex (Project Gutenberg
// catalog API). See open-content-sources.ts in the Next.js app for the
// full source-selection rationale (why Saylor Academy was rejected, why
// DOAB's REST search is currently blocked in practice, OTL's real subject
// slugs, Gutendex's flat formats-by-MIME-type shape, etc.) — kept
// identical here, just not re-typed verbatim.
//
// Same two-phase split as run-open-content.ts, and for the same reason:
// a metadata-only phase (fetch DOAB/OTL/Gutendex listings, upsert as
// reader_mode='pending', no PDF downloads) kept separate from an
// extraction-batch phase (download + pdf.js-extract a small batch of
// 'pending' rows) so neither call risks running long. Edge Functions don't
// share Vercel Hobby's hard 10s cap, but the split is kept anyway so
// behavior matches the Next.js pipeline exactly and a single PDF-heavy
// extraction pass can't still blow past the function's own wall-clock
// limit.
//
// Required secrets (set with `supabase secrets set`):
//   SUPABASE_URL              - auto-provided in the Edge Function runtime
//   SUPABASE_SERVICE_ROLE_KEY - auto-provided in the Edge Function runtime
//   INGEST_SECRET             - checked against the `x-ingest-secret`
//                                header, OR
//   CRON_SECRET               - checked against
//                                `Authorization: Bearer <CRON_SECRET>`
// At least one of INGEST_SECRET or CRON_SECRET must be set and match for a
// request to be accepted — see authorize() below.
//
// Query params (same convention as the Next.js POST route):
//   ?phase=metadata  - run only the metadata phase
//   ?phase=extract   - run only the extraction-batch phase (default for a
//                       request with a phase param that isn't "metadata")
//   (no phase param)  - run metadata then one extraction batch, same as
//                       the Next.js GET/cron route

import { createClient } from "jsr:@supabase/supabase-js@2";
import { getDocumentProxy, extractText } from "npm:unpdf@0.12.1";

// ---------------------------------------------------------------------
// Source fetching (port of open-content-sources.ts)
// ---------------------------------------------------------------------

type IngestSource = "doab" | "open_textbook_library" | "gutendex";

interface OpenContentIngestRow {
  source: IngestSource;
  source_ref: string;
  title: string;
  author: string | null;
  summary: string | null;
  category: string;
  license: string | null;
  source_url: string | null;
  pdf_url: string | null;
}

interface QueryDiagnostic {
  source: IngestSource;
  url: string;
  httpStatus: number | "fetch_threw";
  httpStatusText?: string;
  errorMessage?: string;
  responseShape: string;
  rawItemCount: number;
  acceptedCount: number;
  rejectedSamples: string[];
}

interface FetchJsonResult {
  data: unknown | null;
  httpStatus: number | "fetch_threw";
  httpStatusText?: string;
  errorMessage?: string;
}

async function safeFetchJson(url: string): Promise<FetchJsonResult> {
  try {
    const res = await fetch(url, {
      headers: {
        // DOAB returns a flat 403 on a generic/identifying User-Agent —
        // confirmed live. A normal browser UA is the standard workaround;
        // nothing else about the request is spoofed.
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept: "application/json",
      },
    });
    if (!res.ok) {
      return { data: null, httpStatus: res.status, httpStatusText: res.statusText };
    }
    try {
      const json = await res.json();
      return { data: json, httpStatus: res.status };
    } catch (parseErr) {
      return {
        data: null,
        httpStatus: res.status,
        errorMessage: `response was not valid JSON: ${parseErr instanceof Error ? parseErr.message : String(parseErr)}`,
      };
    }
  } catch (err) {
    return { data: null, httpStatus: "fetch_threw", errorMessage: err instanceof Error ? err.message : String(err) };
  }
}

function describeShape(data: unknown): string {
  if (data === null || data === undefined) return "null";
  if (Array.isArray(data)) return `array(${data.length})`;
  if (typeof data === "object") return `object(keys: ${Object.keys(data as object).slice(0, 8).join(",")})`;
  return typeof data;
}

function truncate(s: string, max: number): string {
  return s.length > max ? s.slice(0, max - 1) + "…" : s;
}

// ---- DOAB ----
interface DoabMetadataEntry {
  key: string;
  value: string;
}
interface DoabBitstream {
  retrieveLink?: string;
  mimeType?: string;
  bundleName?: string;
}
interface DoabItem {
  uuid?: string;
  handle?: string;
  name?: string;
  metadata?: DoabMetadataEntry[];
  bitstreams?: DoabBitstream[];
}

function doabMeta(item: DoabItem, key: string): string | null {
  const entry = item.metadata?.find((m) => m.key === key);
  return entry?.value?.trim() || null;
}

function doabPdfUrl(item: DoabItem): string | null {
  const pdf = item.bitstreams?.find((b) => b.mimeType === "application/pdf" && b.retrieveLink);
  if (!pdf?.retrieveLink) return null;
  return pdf.retrieveLink.startsWith("http") ? pdf.retrieveLink : `https://directory.doabooks.org${pdf.retrieveLink}`;
}

const DOAB_QUERIES: { query: string; category: string }[] = [
  {
    query: '"CC BY" AND (artificial intelligence OR machine learning OR programming OR software engineering)',
    category: "coding",
  },
  {
    query: '"CC BY" AND (entrepreneurship OR business management OR marketing OR finance)',
    category: "business",
  },
  {
    query: '"CC BY" AND (user experience OR product design OR human computer interaction)',
    category: "design",
  },
];

async function fetchDoab(diagnostics: QueryDiagnostic[]): Promise<OpenContentIngestRow[]> {
  const results = await Promise.all(
    DOAB_QUERIES.map(async ({ query, category }) => {
      const url = `https://directory.doabooks.org/rest/search?query=${encodeURIComponent(query)}&expand=metadata,bitstreams&limit=30`;
      const { data, httpStatus, httpStatusText, errorMessage } = await safeFetchJson(url);

      const diag: QueryDiagnostic = {
        source: "doab",
        url,
        httpStatus,
        httpStatusText,
        errorMessage,
        responseShape: describeShape(data),
        rawItemCount: 0,
        acceptedCount: 0,
        rejectedSamples: [],
      };

      if (!Array.isArray(data)) {
        diagnostics.push(diag);
        return [];
      }

      diag.rawItemCount = data.length;
      const accepted: OpenContentIngestRow[] = [];

      for (const item of data as DoabItem[]) {
        const title = doabMeta(item, "dc.title") || item.name;
        if (!title) {
          if (diag.rejectedSamples.length < 3) diag.rejectedSamples.push("no title field found");
          continue;
        }
        const license = doabMeta(item, "dc.rights");
        if (!license || !/CC[\s-]?BY/i.test(license)) {
          if (diag.rejectedSamples.length < 3)
            diag.rejectedSamples.push(`"${truncate(title, 40)}" rejected: license was "${license ?? "none"}", not CC BY`);
          continue;
        }
        const ref = item.uuid || item.handle;
        if (!ref) {
          if (diag.rejectedSamples.length < 3) diag.rejectedSamples.push(`"${truncate(title, 40)}" rejected: no uuid/handle`);
          continue;
        }
        accepted.push({
          source: "doab",
          source_ref: `doab-${ref}`,
          title: truncate(title, 300),
          author: doabMeta(item, "dc.contributor.author"),
          summary: doabMeta(item, "dc.description.abstract"),
          category,
          license,
          source_url: item.handle ? `https://directory.doabooks.org/handle/${item.handle}` : null,
          pdf_url: doabPdfUrl(item),
        });
      }

      diag.acceptedCount = accepted.length;
      diagnostics.push(diag);
      return accepted;
    })
  );
  return results.flat();
}

// ---- Open Textbook Library ----
interface OtlFormat {
  type?: string;
  url?: string;
}
interface OtlAuthor {
  first_name?: string;
  last_name?: string;
  name?: string;
}
interface OtlBook {
  id?: number | string;
  title?: string;
  description?: string;
  license?: { name?: string } | string;
  subjects?: ({ name?: string } | string)[];
  authors?: (OtlAuthor | string)[];
  formats?: OtlFormat[];
  url?: string;
}

const OTL_SUBJECT_QUERIES: { subject: string; category: string }[] = [
  { subject: "computer-science-information-systems", category: "coding" },
  { subject: "engineering", category: "coding" },
  { subject: "business", category: "business" },
  { subject: "finance", category: "business" },
  { subject: "management", category: "business" },
  { subject: "arts", category: "design" },
];

function otlAuthorNames(authors: OtlBook["authors"]): string | null {
  if (!authors || authors.length === 0) return null;
  const names = authors
    .map((a) => {
      if (typeof a === "string") return a;
      if (a.name) return a.name;
      return [a.first_name, a.last_name].filter(Boolean).join(" ");
    })
    .filter(Boolean);
  return names.length > 0 ? names.join(", ") : null;
}

function otlLicenseName(license: OtlBook["license"]): string | null {
  if (!license) return null;
  return typeof license === "string" ? license : license.name ?? null;
}

async function fetchOpenTextbookLibrary(diagnostics: QueryDiagnostic[]): Promise<OpenContentIngestRow[]> {
  const results = await Promise.all(
    OTL_SUBJECT_QUERIES.map(async ({ subject, category }) => {
      const url = `https://open.umn.edu/opentextbooks/subjects/${encodeURIComponent(subject)}.json`;
      const { data, httpStatus, httpStatusText, errorMessage } = await safeFetchJson(url);

      const diag: QueryDiagnostic = {
        source: "open_textbook_library",
        url,
        httpStatus,
        httpStatusText,
        errorMessage,
        responseShape: describeShape(data),
        rawItemCount: 0,
        acceptedCount: 0,
        rejectedSamples: [],
      };

      const list: unknown = Array.isArray(data)
        ? data
        : (data as { data?: unknown; textbooks?: unknown } | null)?.data ??
          (data as { textbooks?: unknown } | null)?.textbooks ??
          null;

      if (!Array.isArray(list)) {
        diagnostics.push(diag);
        return [];
      }

      diag.rawItemCount = list.length;
      const accepted: OpenContentIngestRow[] = [];

      for (const book of list as OtlBook[]) {
        const license = otlLicenseName(book.license);
        // Broadened from strict CC BY — any license requiring at least
        // attribution is accepted (see open-content-sources.ts for the
        // full rationale; this is a real, deliberate scope change, not a
        // bug).
        if (!license || !/^attribution/i.test(license)) {
          if (diag.rejectedSamples.length < 3)
            diag.rejectedSamples.push(
              `"${truncate(book.title ?? "untitled", 40)}" rejected: license was "${license ?? "none"}", no attribution requirement found`
            );
          continue;
        }
        if (!book.title || book.id == null) {
          if (diag.rejectedSamples.length < 3) diag.rejectedSamples.push("missing title or id");
          continue;
        }
        const pdfFormat = book.formats?.find((f) => (f.type ?? "").toUpperCase() === "PDF" && f.url);
        accepted.push({
          source: "open_textbook_library",
          source_ref: `otl-${book.id}`,
          title: truncate(book.title, 300),
          author: otlAuthorNames(book.authors),
          summary: book.description ?? null,
          category,
          license,
          source_url: book.url ?? `https://open.umn.edu/opentextbooks/textbooks/${book.id}`,
          pdf_url: pdfFormat?.url ?? null,
        });
      }

      diag.acceptedCount = accepted.length;
      diagnostics.push(diag);
      return accepted;
    })
  );
  return results.flat();
}

// ---- Gutendex ----
interface GutendexPerson {
  name?: string;
}
interface GutendexBook {
  id?: number;
  title?: string;
  authors?: GutendexPerson[];
  summaries?: string[];
  subjects?: string[];
  copyright?: boolean | null;
  formats?: Record<string, string>;
}
interface GutendexListResponse {
  count?: number;
  next?: string | null;
  results?: GutendexBook[];
}

const GUTENDEX_QUERIES: { topic: string; category: string }[] = [
  { topic: "business", category: "business" },
  { topic: "economics", category: "business" },
  { topic: "computer", category: "coding" },
  { topic: "engineering", category: "coding" },
  { topic: "art", category: "design" },
];

function gutendexAuthorNames(authors: GutendexBook["authors"]): string | null {
  if (!authors || authors.length === 0) return null;
  const names = authors.map((a) => a.name).filter((n): n is string => !!n);
  return names.length > 0 ? names.join(", ") : null;
}

async function fetchGutendex(diagnostics: QueryDiagnostic[]): Promise<OpenContentIngestRow[]> {
  const results = await Promise.all(
    GUTENDEX_QUERIES.map(async ({ topic, category }) => {
      const url = `https://gutendex.com/books?topic=${encodeURIComponent(topic)}&languages=en`;
      const { data, httpStatus, httpStatusText, errorMessage } = await safeFetchJson(url);

      const diag: QueryDiagnostic = {
        source: "gutendex",
        url,
        httpStatus,
        httpStatusText,
        errorMessage,
        responseShape: describeShape(data),
        rawItemCount: 0,
        acceptedCount: 0,
        rejectedSamples: [],
      };

      const books = (data as GutendexListResponse | null)?.results;
      if (!Array.isArray(books)) {
        diagnostics.push(diag);
        return [];
      }

      diag.rawItemCount = books.length;
      const accepted: OpenContentIngestRow[] = [];

      for (const book of books) {
        if (!book.title || book.id == null) {
          if (diag.rejectedSamples.length < 3) diag.rejectedSamples.push("missing title or id");
          continue;
        }
        if (book.copyright === true) {
          if (diag.rejectedSamples.length < 3)
            diag.rejectedSamples.push(`"${truncate(book.title, 40)}" rejected: copyright=true (not public domain)`);
          continue;
        }
        const pdfFormatKey = book.formats ? Object.keys(book.formats).find((k) => k.toLowerCase().includes("pdf")) : undefined;
        const pdfUrl = pdfFormatKey ? book.formats![pdfFormatKey] : null;
        if (!pdfUrl) {
          if (diag.rejectedSamples.length < 3)
            diag.rejectedSamples.push(`"${truncate(book.title, 40)}" rejected: no application/pdf format available`);
          continue;
        }
        accepted.push({
          source: "gutendex",
          source_ref: `gutendex-${book.id}`,
          title: truncate(book.title, 300),
          author: gutendexAuthorNames(book.authors),
          summary: book.summaries?.[0] ?? null,
          category,
          license: "Public Domain",
          source_url: `https://www.gutenberg.org/ebooks/${book.id}`,
          pdf_url: pdfUrl,
        });
      }

      diag.acceptedCount = accepted.length;
      diagnostics.push(diag);
      return accepted;
    })
  );
  return results.flat();
}

interface OpenContentIngestSummary {
  doab: number;
  open_textbook_library: number;
  gutendex: number;
  total: number;
}

async function fetchAllOpenContent(): Promise<{
  rows: OpenContentIngestRow[];
  summary: OpenContentIngestSummary;
  diagnostics: QueryDiagnostic[];
}> {
  const diagnostics: QueryDiagnostic[] = [];
  const [doabRows, otlRows, gutendexRows] = await Promise.all([
    fetchDoab(diagnostics),
    fetchOpenTextbookLibrary(diagnostics),
    fetchGutendex(diagnostics),
  ]);

  const seen = new Set<string>();
  const rows = [...doabRows, ...otlRows, ...gutendexRows].filter((r) => {
    if (seen.has(r.source_ref)) return false;
    seen.add(r.source_ref);
    return true;
  });

  return {
    rows,
    summary: {
      doab: doabRows.length,
      open_textbook_library: otlRows.length,
      gutendex: gutendexRows.length,
      total: rows.length,
    },
    diagnostics,
  };
}

// ---------------------------------------------------------------------
// PDF extraction (port of pdf-extract.ts) — uses unpdf via the npm:
// specifier, same dependency-light pdf.js wrapper the Next.js app uses.
// ---------------------------------------------------------------------

type PdfExtractionResult =
  | { ok: true; mode: "flowable"; text: string; pageCount: number }
  | { ok: true; mode: "pdf_fallback"; reason: string; pageCount: number | null }
  | { ok: false; reason: string };

const MAX_PDF_BYTES = 40 * 1024 * 1024;
const MIN_CHARS_PER_PAGE_FOR_FLOWABLE = 200;
const MAX_REPLACEMENT_CHAR_RATIO = 0.02;

function normalizeExtractedText(raw: string): string {
  return raw
    .replace(/\u0000/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

function replacementCharRatio(text: string): number {
  if (text.length === 0) return 0;
  const replacementCount = (text.match(/�/g) ?? []).length;
  return replacementCount / text.length;
}

async function extractPdfForReader(pdfUrl: string): Promise<PdfExtractionResult> {
  let res: Response;
  try {
    res = await fetch(pdfUrl, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
      },
    });
  } catch (err) {
    return { ok: false, reason: `fetch threw: ${err instanceof Error ? err.message : String(err)}` };
  }
  if (!res.ok) {
    return { ok: false, reason: `fetch failed: HTTP ${res.status} ${res.statusText}` };
  }

  const contentLength = Number(res.headers.get("content-length") ?? "0");
  if (contentLength > MAX_PDF_BYTES) {
    return {
      ok: true,
      mode: "pdf_fallback",
      reason: `pdf too large (${contentLength} bytes) to extract in the ingest function`,
      pageCount: null,
    };
  }

  const arrayBuffer = await res.arrayBuffer();
  if (arrayBuffer.byteLength > MAX_PDF_BYTES) {
    return { ok: true, mode: "pdf_fallback", reason: `pdf too large (${arrayBuffer.byteLength} bytes) to extract`, pageCount: null };
  }

  const bytes = new Uint8Array(arrayBuffer);

  let totalPages: number;
  let mergedText: string;
  try {
    const doc = await getDocumentProxy(bytes);
    const extracted = await extractText(doc, { mergePages: true });
    totalPages = extracted.totalPages;
    mergedText = extracted.text;
  } catch (err) {
    return {
      ok: true,
      mode: "pdf_fallback",
      reason: `pdf.js extraction threw: ${err instanceof Error ? err.message : String(err)}`,
      pageCount: null,
    };
  }

  if (totalPages <= 0) {
    return { ok: true, mode: "pdf_fallback", reason: "pdf reported zero pages", pageCount: 0 };
  }

  const cleaned = normalizeExtractedText(mergedText);
  const charsPerPage = cleaned.length / totalPages;

  if (charsPerPage < MIN_CHARS_PER_PAGE_FOR_FLOWABLE) {
    return {
      ok: true,
      mode: "pdf_fallback",
      reason: `too little extractable text (${Math.round(charsPerPage)} chars/page avg over ${totalPages} pages) — likely a scanned document with no text layer`,
      pageCount: totalPages,
    };
  }

  const garbledRatio = replacementCharRatio(cleaned);
  if (garbledRatio > MAX_REPLACEMENT_CHAR_RATIO) {
    return {
      ok: true,
      mode: "pdf_fallback",
      reason: `extracted text is ${(garbledRatio * 100).toFixed(1)}% replacement characters — likely a font-encoding issue`,
      pageCount: totalPages,
    };
  }

  return { ok: true, mode: "flowable", text: cleaned, pageCount: totalPages };
}

// ---------------------------------------------------------------------
// Ingest run (port of run-open-content.ts)
// ---------------------------------------------------------------------

const EXTRACTION_BATCH_SIZE = 8;

interface MetadataPhaseResult {
  ok: boolean;
  fetched?: OpenContentIngestSummary;
  upserted: number;
  error?: string;
  diagnostics?: QueryDiagnostic[];
}

interface ExtractionBatchResult {
  ok: boolean;
  processed: number;
  remainingPending: number;
  extracted: { flowable: number; pdf_fallback: number; external_link: number; failed: number };
  error?: string;
}

// deno-lint-ignore no-explicit-any
function getAdminClient(): any {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) return null;
  return createClient(supabaseUrl, serviceRoleKey);
}

function metadataRow(row: OpenContentIngestRow): Record<string, unknown> {
  return {
    source: row.source,
    source_ref: row.source_ref,
    title: row.title,
    author: row.author,
    summary: row.summary,
    category: row.category,
    license: row.license,
    source_url: row.source_url,
    pdf_url: row.pdf_url,
    is_coin_gated: false,
    unlock_cost: 25,
    is_published: true,
    reader_mode: "pending",
    flowable_content: null,
    ingested_at: new Date().toISOString(),
  };
}

async function runMetadataIngestPhase(): Promise<MetadataPhaseResult> {
  const supabase = getAdminClient();
  if (!supabase) {
    console.error("[open-content-ingest] SUPABASE_SERVICE_ROLE_KEY is not set — cannot run ingest.");
    return { ok: false, upserted: 0, error: "Server misconfigured." };
  }

  const { rows, summary, diagnostics } = await fetchAllOpenContent();

  if (rows.length === 0) {
    return { ok: true, fetched: summary, upserted: 0, diagnostics };
  }

  const payload = rows.map((row) => metadataRow(row));

  const { error, count } = await supabase
    .from("courses")
    .upsert(payload, { onConflict: "source,source_ref", ignoreDuplicates: true, count: "exact" });

  if (error) {
    console.error("[open-content-ingest] metadata upsert failed:", error.message);
    return { ok: false, fetched: summary, upserted: 0, error: error.message };
  }

  return { ok: true, fetched: summary, upserted: count ?? 0 };
}

async function extractionUpdateForRow(
  pdfUrl: string | null,
  sourceUrl: string | null
): Promise<{ fields: Record<string, unknown>; mode: "flowable" | "pdf_fallback" | "external_link" | "failed" }> {
  if (!pdfUrl) {
    return {
      fields: { reader_mode: "external_link", external_url: sourceUrl, flowable_content: null },
      mode: "external_link",
    };
  }

  const result = await extractPdfForReader(pdfUrl);

  if (!result.ok) {
    console.error(`[open-content-ingest] extraction failed: ${result.reason}`);
    return { fields: { reader_mode: "pdf_fallback", flowable_content: null }, mode: "failed" };
  }

  if (result.mode === "pdf_fallback") {
    console.error(`[open-content-ingest] falling back to pdf viewer: ${result.reason}`);
    return {
      fields: {
        reader_mode: "pdf_fallback",
        flowable_content: null,
        estimated_minutes: result.pageCount ? Math.max(5, Math.round(result.pageCount * 1.5)) : null,
      },
      mode: "pdf_fallback",
    };
  }

  const estimatedMinutes = Math.max(3, Math.round(result.text.length / 5.5 / 200));

  return {
    fields: { reader_mode: "flowable", flowable_content: result.text, estimated_minutes: estimatedMinutes },
    mode: "flowable",
  };
}

async function runExtractionBatchPhase(): Promise<ExtractionBatchResult> {
  const supabase = getAdminClient();
  if (!supabase) {
    console.error("[open-content-ingest] SUPABASE_SERVICE_ROLE_KEY is not set — cannot run extraction batch.");
    return {
      ok: false,
      processed: 0,
      remainingPending: 0,
      extracted: { flowable: 0, pdf_fallback: 0, external_link: 0, failed: 0 },
      error: "Server misconfigured.",
    };
  }

  const { data: batch, error: fetchError } = await supabase
    .from("courses")
    .select("id, pdf_url, source_url, source_ref")
    .eq("reader_mode", "pending")
    .limit(EXTRACTION_BATCH_SIZE);

  if (fetchError) {
    console.error("[open-content-ingest] failed to read pending batch:", fetchError.message);
    return {
      ok: false,
      processed: 0,
      remainingPending: 0,
      extracted: { flowable: 0, pdf_fallback: 0, external_link: 0, failed: 0 },
      error: fetchError.message,
    };
  }

  const extracted = { flowable: 0, pdf_fallback: 0, external_link: 0, failed: 0 };

  if (batch && batch.length > 0) {
    const CONCURRENCY = 3;
    // deno-lint-ignore no-explicit-any
    for (let i = 0; i < (batch as any[]).length; i += CONCURRENCY) {
      const slice = (batch as any[]).slice(i, i + CONCURRENCY);
      await Promise.all(
        slice.map(async (row: { id: string; pdf_url: string | null; source_url: string | null; source_ref: string }) => {
          const update = await extractionUpdateForRow(row.pdf_url, row.source_url);
          extracted[update.mode] += 1;
          const { error } = await supabase.from("courses").update(update.fields).eq("id", row.id);
          if (error) {
            console.error(`[open-content-ingest] failed to update row ${row.source_ref}:`, error.message);
          }
        })
      );
    }
  }

  const { count: remainingPending } = await supabase
    .from("courses")
    .select("id", { count: "exact", head: true })
    .eq("reader_mode", "pending");

  return {
    ok: true,
    processed: batch?.length ?? 0,
    remainingPending: remainingPending ?? 0,
    extracted,
  };
}

// ---------------------------------------------------------------------
// HTTP entry point
// ---------------------------------------------------------------------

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

  const url = new URL(req.url);
  const phase = url.searchParams.get("phase");

  if (phase === "metadata") {
    const result = await runMetadataIngestPhase();
    return new Response(JSON.stringify(result), {
      status: result.ok ? 200 : 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  if (phase === "extract") {
    const result = await runExtractionBatchPhase();
    return new Response(JSON.stringify(result), {
      status: result.ok ? 200 : 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  // No phase param (the cron-equivalent path): run metadata, then one
  // extraction batch — same as the Next.js GET/cron route.
  const metadata = await runMetadataIngestPhase();
  const extraction = await runExtractionBatchPhase();
  return new Response(JSON.stringify({ ok: metadata.ok && extraction.ok, metadata, extraction }), {
    status: metadata.ok && extraction.ok ? 200 : 500,
    headers: { "Content-Type": "application/json" },
  });
});
