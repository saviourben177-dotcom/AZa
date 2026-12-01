"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import posthog from "posthog-js";
import { ArrowLeft, BadgeCheck, Bookmark, ExternalLink, Sparkles } from "lucide-react";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/aza/app-shell";
import { btn } from "@/components/aza/kit";
import { Deadline, Tag } from "@/components/aza/ui";
import { ReportButton } from "@/components/aza/report";
import OpportunityMatchAnalysisCard from "@/components/cv/opportunity-match-analysis";
import OpportunityExitIntent from "./opportunity-exit-intent";
import type { Opportunity } from "@/lib/aza-data";
import { api } from "@/lib/aza/api";
import { cn } from "@/lib/utils";

const statuses = ["Not started", "In progress", "Submitted", "Accepted", "Rejected"];

export default function OpportunityDetailClient({
  o,
  d,
  initialSaved = false,
  similar = [],
}: {
  o: Opportunity;
  d: {
    description: string;
    eligibility: string | null;
    applyUrl: string | null;
  };
  initialSaved?: boolean;
  similar?: Opportunity[];
}) {
  const router = useRouter();
  const [saved, setSaved] = useState(initialSaved);
  const [status, setStatus] = useState(statuses[0]);
  const [isPending, startTransition] = useTransition();

  // Exit-intent: shown once, only if the user tries to leave without
  // having saved the opportunity, and only when there's something to show
  // them instead. savedRef mirrors `saved` for the popstate handler below,
  // which is registered once and would otherwise close over a stale value.
  const [showExitIntent, setShowExitIntent] = useState(false);
  const exitIntentShownRef = useRef(false);
  const savedRef = useRef(saved);
  useEffect(() => {
    savedRef.current = saved;
  }, [saved]);

  const shouldInterceptExit = useCallback(() => {
    return !savedRef.current && similar.length > 0 && !exitIntentShownRef.current;
  }, [similar.length]);

  const BACK_HREF = "/discover";

  const handleBackClick = (e: React.MouseEvent) => {
    if (shouldInterceptExit()) {
      e.preventDefault();
      exitIntentShownRef.current = true;
      setShowExitIntent(true);
    }
  };

  // Browser/gesture back button: push one history entry on mount so the
  // first back press can be caught and swapped for the in-app prompt
  // instead of silently navigating away.
  useEffect(() => {
    if (!shouldInterceptExit()) return;
    window.history.pushState({ azaExitGuard: true }, "", window.location.href);
    const onPopState = () => {
      if (shouldInterceptExit()) {
        exitIntentShownRef.current = true;
        setShowExitIntent(true);
        window.history.pushState({ azaExitGuard: true }, "", window.location.href);
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
    // Intentionally only re-arms when similar/saved state settles, not on
    // every render — re-running this would push extra history entries.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [similar.length, saved]);

  const handleToggleSave = () => {
    startTransition(async () => {
      try {
        await api.saveOpportunity(o.id, !saved);
        posthog.capture("opportunity_saved", {
          action: saved ? "removed" : "saved",
          category: o.category,
        });
        setSaved(!saved);
        toast.success(!saved ? "Saved" : "Removed from saved");
      } catch {
        toast.error("Could not update saved status");
      }
    });
  };

  const handleTailorCv = async () => {
    try {
      const r = await api.tailorCv(o.id);
      posthog.capture("cv_tailoring_generated", { category: o.category });
      toast.success(r.summary);
    } catch {
      toast.error("Could not generate tailored CV");
    }
  };

  const handleStatusChange = async (newStatus: string) => {
    setStatus(newStatus);
    try {
      await api.setApplicationStatus(o.id, newStatus);
      posthog.capture("application_status_updated", {
        application_status: newStatus,
        category: o.category,
      });
      toast.success("Status updated");
    } catch {
      toast.error("Could not update status");
    }
  };

  return (
    <AppShell>
      <div className="mb-4 flex items-center justify-between">
        <Link
          href={BACK_HREF}
          onClick={handleBackClick}
          className="-ml-2 mb-0 inline-flex h-11 items-center gap-1.5 rounded-md px-2 text-sm font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" /> Discover
        </Link>
        <ReportButton target={{ type: "idea", id: o.id, userId: o.id, content: o.title }} />
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_320px]">
        <article>
          <div className="mb-4 flex items-center gap-3">
            <span className="emboss grid size-14 place-items-center rounded-lg border font-display text-lg font-bold">
              {o.orgMark}
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-primary-strong">
                {o.category}
              </p>
              <p className="flex items-center gap-1 text-sm text-muted-foreground">
                {o.org}
                {o.verified && (
                  <BadgeCheck aria-label="Verified" className="size-4 text-primary" />
                )}
              </p>
            </div>
          </div>

          <h1 className="text-2xl md:text-3xl font-display font-extrabold text-foreground">
            {o.title}
          </h1>

          <div className="mt-3 flex flex-wrap gap-1.5">
            <Tag>{o.location}</Tag>
            {o.amount && <Tag tone="primary">{o.amount}</Tag>}
            <Deadline days={o.daysLeft} />
          </div>

          <h2 className="mb-2 mt-8 text-lg font-display font-bold">About</h2>
          <p className="leading-relaxed text-foreground/85">{d.description}</p>

          <h2 className="mb-2 mt-6 text-lg font-display font-bold">Who can apply</h2>
          <p className="leading-relaxed text-foreground/85">
            {d.eligibility ?? "Eligibility details not provided — check the application page."}
          </p>
        </article>

        <aside className="h-fit space-y-3 lg:sticky lg:top-24">
          <OpportunityMatchAnalysisCard opportunityId={o.id} />

          <div className="space-y-3 rounded-lg border bg-card p-5 shadow-[var(--shadow-lift)]">
            {d.applyUrl ? (
              <a
                href={d.applyUrl}
                target="_blank"
                rel="noreferrer"
                className={cn(btn.primary, "w-full justify-center")}
              >
                Apply now <ExternalLink className="size-4" />
              </a>
            ) : (
              <p className="rounded-md border border-dashed p-3 text-center text-sm text-muted-foreground">
                No application link provided yet.
              </p>
            )}

            <button
              className={cn(btn.secondary, "w-full justify-center")}
              aria-pressed={saved}
              disabled={isPending}
              onClick={handleToggleSave}
            >
              <Bookmark className="size-4" fill={saved ? "currentColor" : "none"} />
              {saved ? "Saved" : "Save"}
            </button>

            <button
              className={cn(btn.secondary, "w-full justify-center")}
              onClick={handleTailorCv}
            >
              <Sparkles className="size-4 text-primary" /> Tailor my CV
            </button>

            <label className="block pt-2 text-sm">
              <span className="font-semibold text-foreground">Application status</span>
              <select
                value={status}
                onChange={(e) => handleStatusChange(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-md border border-input bg-background px-3 font-sans text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {statuses.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          </div>
        </aside>
      </div>

      {showExitIntent && (
        <OpportunityExitIntent
          similar={similar}
          onStay={() => setShowExitIntent(false)}
          onLeave={() => {
            setShowExitIntent(false);
            router.push(BACK_HREF);
          }}
        />
      )}
    </AppShell>
  );
}
