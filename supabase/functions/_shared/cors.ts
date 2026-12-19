// Shared CORS helper.
//
// Scope note: this file is introduced as part of BATCH 2 (CORS on
// ai-assistant, account-delete, cv-export) and is only imported by those
// three functions. It is not wired into any other Edge Function.

export const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

// Returns the standard 204 preflight response for an OPTIONS request, or
// null if the request isn't a preflight (caller should continue as normal).
export function handleCorsPreflight(req: Request): Response | null {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  return null;
}

// Merges CORS headers onto an existing Headers-compatible init, without
// clobbering headers the caller already set (e.g. Content-Type,
// Content-Disposition).
export function withCors(
  headers: HeadersInit | undefined,
  extra: Record<string, string> = {}
): Headers {
  const merged = new Headers(headers);
  for (const [key, value] of Object.entries(CORS_HEADERS)) {
    merged.set(key, value);
  }
  for (const [key, value] of Object.entries(extra)) {
    merged.set(key, value);
  }
  return merged;
}
