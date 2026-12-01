import { NextRequest, NextResponse } from "next/server";
import { runOpportunityIngest } from "@/lib/ingest/run";
import { emitIngestLog, flushPostHogLogs } from "@/instrumentation";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * GET /api/cron/ingest-opportunities
 *
 * Vercel Cron entry point (see vercel.json — runs daily at 05:00 UTC).
 * Vercel Cron always calls with GET and its own automatic
 * `Authorization: Bearer $CRON_SECRET` header — set CRON_SECRET in the
 * project's environment variables (Vercel sets/validates this
 * automatically when a crons config is present; see
 * https://vercel.com/docs/cron-jobs/manage-cron-jobs).
 *
 * For a manually-triggered run (e.g. a curator "Refresh opportunities"
 * button), use POST /api/ingest/opportunities instead.
 */
export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const result = await runOpportunityIngest();
  emitIngestLog("opportunity ingest completed", {
    event: "opportunity_ingest_completed",
    trigger: "cron",
    outcome: result.ok ? "succeeded" : "failed",
    upserted_count: result.upserted,
    expired_removed_count: result.expiredRemoved,
  });
  await flushPostHogLogs();

  return NextResponse.json(result, { status: result.ok ? 200 : 500 });
}
