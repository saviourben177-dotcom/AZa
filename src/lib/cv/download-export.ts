"use client";

import { createClient } from "@/lib/supabase/client";

/**
 * Downloads the user's CV (base, or tailored for a specific opportunity)
 * as a .docx, by calling the cv-export Edge Function directly (not via
 * supabase.functions.invoke, since we want the raw binary response and its
 * Content-Disposition filename, not a JSON-wrapped result).
 *
 * Replaces the old plain `<a href="/api/cv/export">` download link — that
 * worked because the Next.js route read the session from a cookie. The
 * Edge Function instead requires an explicit Authorization header, which a
 * plain anchor tag can't send, so this fetches the file as a blob and
 * triggers the browser's save dialog manually.
 */
export async function downloadCvExport(opportunityId?: string): Promise<void> {
  const supabase = createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    throw new Error("Not authenticated");
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseUrl) {
    throw new Error("Supabase URL is not configured");
  }

  const url = new URL(`${supabaseUrl}/functions/v1/cv-export`);
  if (opportunityId) {
    url.searchParams.set("opportunityId", opportunityId);
  }

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${session.access_token}` },
  });

  if (!res.ok) {
    let message = "Could not generate the .docx file";
    try {
      const body = await res.json();
      if (body?.error) message = body.error;
    } catch {
      // response wasn't JSON — keep the default message
    }
    throw new Error(message);
  }

  const blob = await res.blob();
  const disposition = res.headers.get("Content-Disposition") ?? "";
  const match = /filename="([^"]+)"/.exec(disposition);
  const filename = match?.[1] ?? "Aza-CV.docx";

  const blobUrl = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(blobUrl);
}
