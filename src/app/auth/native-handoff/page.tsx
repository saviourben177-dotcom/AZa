"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// Reached only from the system browser after a native-app sign-in
// (see google-signin-button.tsx's handleNativeSignIn + handleCredential).
// signInWithIdToken already ran in this same browser tab, so a session
// exists here. Package its tokens into the app's custom-scheme deep
// link — MainActivity.java picks this up and calls setSession() with
// them directly, no code exchange, no PKCE verifier involved.
function NativeHandoff() {
  const searchParams = useSearchParams();
  const next = searchParams.get("next") ?? "/";
  const [state, setState] = useState<"working" | "done" | "stuck" | "error">("working");

  useEffect(() => {
    (async () => {
      const supabase = createClient();
      const { data, error } = await supabase.auth.getSession();

      if (error || !data.session) {
        console.error("No session found for native handoff:", error);
        setState("error");
        return;
      }

      const { access_token, refresh_token } = data.session;
      const params = new URLSearchParams({
        access_token,
        refresh_token,
        next,
      });

      setState("done");
      window.location.href = `com.azatechnologies.aza://auth-callback?${params.toString()}`;

      // On most phones, firing that custom-scheme redirect immediately
      // hands control back to the app and this tab is gone before the
      // user reads anything else here. But some browsers (older Chrome,
      // some OEM builds) delay or silently drop custom-scheme redirects,
      // leaving the user stuck looking at this tab wondering if sign-in
      // actually worked. If we're still here after a few seconds, switch
      // to a calmer "this is normal, hang on" message instead of leaving
      // the first spinner up indefinitely.
      const stuckTimer = window.setTimeout(() => setState("stuck"), 4000);
      return () => window.clearTimeout(stuckTimer);
    })();
  }, [next]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
      {state !== "error" && (
        <span className="mb-1 h-7 w-7 animate-spin rounded-full border-2 border-ink/15 border-t-ink/60" aria-hidden="true" />
      )}
      {state === "stuck" && (
        <span className="mb-1 text-3xl" aria-hidden="true">
          ✨
        </span>
      )}
      <h1 className="font-display text-[18px] font-bold text-ink">
        {state === "error"
          ? "Something went wrong"
          : state === "stuck"
            ? "Almost there!"
            : "Signing you in…"}
      </h1>
      <p className="text-[13.5px] text-ink/55">
        {state === "error"
          ? "Please go back to the app and try again."
          : state === "stuck"
            ? "You're signed in and nothing is wrong — we're just sending you back to Aza. This can take a few extra seconds, so hang tight."
            : "You can return to the Aza app now."}
      </p>
    </div>
  );
}

export default function NativeHandoffPage() {
  return (
    <Suspense>
      <NativeHandoff />
    </Suspense>
  );
}
