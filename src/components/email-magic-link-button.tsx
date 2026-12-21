"use client";

// Replaces GoogleSignInButton as the single "fast path" sign-in option.
// Works for brand-new users AND for anyone who originally signed up via
// Google — Supabase matches by email, so entering the same Gmail address
// here signs them straight into their existing account. No password, no
// "recovery" framing: this is just offered as a normal sign-in choice to
// everyone, old and new alike.
//
// Styled with Google's own brand colors (the four-color underline) so
// former Google Sign-In users recognize at a glance that this is "their"
// option, even though the mechanism underneath is now email OTP/magic
// link, not Google OAuth.

import { useState } from "react";
import { api } from "@/lib/aza/api";

export default function EmailMagicLinkButton() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSend() {
    if (!email) {
      setError("Enter your email first");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await api.signInWithEmailLink({ email });
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't send the link. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (sent) {
    return (
      <div className="rounded-xl border border-line-strong bg-surface px-4 py-3.5 text-center">
        <p className="text-[14.5px] font-bold text-ink">Check your email</p>
        <p className="mt-1 text-[12.5px] text-ink/60">
          We sent a sign-in link to <span className="font-semibold">{email}</span>. Tap it to
          continue — used Gmail or Google before? Same email gets you right back into your
          account.
        </p>
        <p className="mt-2 text-[12px] font-medium text-ink/45">
          Don&apos;t see it? Check your spam or junk folder — it can land there the first time.
        </p>
        <button
          type="button"
          onClick={() => setSent(false)}
          className="mt-2 text-[12.5px] font-semibold text-primary-strong hover:underline"
        >
          Use a different email
        </button>
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="relative">
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@gmail.com"
          className="w-full rounded-pill border border-line-strong bg-surface px-4 py-3.5 pr-[132px] text-[14.5px] text-ink outline-none focus:border-primary-strong"
        />
        <button
          type="button"
          onClick={handleSend}
          disabled={loading}
          className="absolute right-1.5 top-1.5 bottom-1.5 flex items-center gap-1.5 rounded-pill px-3 text-[13px] font-bold text-white shadow-card transition active:scale-[0.97] disabled:opacity-60"
          style={{
            background:
              "linear-gradient(90deg, #4285F4 0%, #EA4335 33%, #FBBC05 66%, #34A853 100%)",
          }}
        >
          {loading ? "Sending…" : "Send link"}
        </button>
      </div>
      <p className="mt-2 text-center text-[12px] font-medium text-ink/50">
        Sign in with a magic link — the same fast option as before, now by email
      </p>
      {error && (
        <p role="alert" className="mt-2 text-center text-[12.5px] font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
