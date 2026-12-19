"use client";

import { useSearchParams } from "next/navigation";

/**
 * Drop-in replacement for `useParams<{ key: string }>().key` on a
 * record-detail route that has moved from a dynamic filesystem segment
 * (`/opportunities/[id]`) to a static path with the id in the query string
 * (`/opportunities/view/?id=...`). See src/lib/aza/record-routes.ts for why.
 *
 * Returns the raw string, or null if the param is missing (e.g. the page was
 * opened with no id at all) so callers can keep their existing
 * not-found/loading handling.
 */
export function useRecordParam(key: string): string | null {
  const searchParams = useSearchParams();
  return searchParams.get(key);
}
