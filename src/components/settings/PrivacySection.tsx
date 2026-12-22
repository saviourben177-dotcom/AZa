"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { setAccountPublic } from "@/lib/actions/privacy";

export default function PrivacySection({ initialIsPublic }: { initialIsPublic: boolean }) {
  const [isPublic, setIsPublic] = useState(initialIsPublic);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // Previously this updated the UI instantly and only spoke up if the save
  // failed — on success it said nothing at all. That reads as "did my tap
  // even register?" on a slow connection, and gives no confirmation once it
  // finally does land. Keep the instant visual update (still feels
  // responsive) but now also show a brief "Saving..." state while the
  // request is in flight, and a toast either way once it resolves, so the
  // user always gets a clear answer instead of having to guess from
  // silence.
  function choose(next: boolean) {
    if (next === isPublic || isPending) return;
    const previous = isPublic;
    setIsPublic(next);
    setError(null);
    startTransition(async () => {
      try {
        await setAccountPublic(next);
        toast.success(next ? "Profile set to public" : "Profile set to private");
      } catch (err) {
        setIsPublic(previous);
        const message = err instanceof Error ? err.message : "Something went wrong. Please try again.";
        setError(message);
        toast.error(message);
      }
    });
  }

  const options = [
    {
      value: true,
      title: "Public",
      description: "Other users can view your profile, follow you, and message you.",
    },
    {
      value: false,
      title: "Private",
      description: "Your profile is hidden from other users. They can't view it, follow you, or start a message.",
    },
  ];

  return (
    <div className="space-y-2.5">
      {options.map((opt) => {
        const selected = isPublic === opt.value;
        return (
          <button
            key={opt.title}
            type="button"
            onClick={() => choose(opt.value)}
            disabled={isPending}
            aria-pressed={selected}
            className={`flex w-full items-start gap-3 rounded-card border px-4 py-3.5 text-left transition-colors disabled:opacity-60 ${
              selected ? "border-aza bg-surface shadow-card" : "border-line bg-surface"
            }`}
          >
            <span
              className={`mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border-2 ${
                selected ? "border-aza" : "border-line-strong"
              }`}
            >
              {selected && <span className="h-2 w-2 rounded-full bg-aza" />}
            </span>
            <span>
              <span className="block text-[14px] font-semibold text-ink">{opt.title}</span>
              <span className="mt-0.5 block text-[12.5px] leading-relaxed text-ink/60">
                {opt.description}
              </span>
            </span>
          </button>
        );
      })}
      {isPending && <p className="text-[12.5px] font-medium text-ink/50">Saving…</p>}
      {error && <p className="text-[12.5px] font-medium text-danger">{error}</p>}
    </div>
  );
}
