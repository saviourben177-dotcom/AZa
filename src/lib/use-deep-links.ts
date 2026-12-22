"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Capacitor } from "@capacitor/core";
import { App as CapacitorApp } from "@capacitor/app";
import { createClient } from "@/lib/supabase/client";

/**
 * Handles the app opening via the custom `aza://auth-callback` URL scheme
 * (AndroidManifest.xml has the matching intent filter on MainActivity).
 * Supabase sends this as the `emailRedirectTo` for both signup confirmation
 * and password-reset emails (see AUTH_DEEP_LINK in src/lib/aza/api.ts).
 *
 * Two distinct cases, both of which must be handled:
 *
 * 1. App already running (warm): Capacitor's App plugin fires "appUrlOpen"
 *    with the full URL once MainActivity's onNewIntent() runs.
 * 2. App not running (cold): tapping the magic-link email normally launches
 *    the app fresh via that URL. Android/Capacitor does NOT fire
 *    "appUrlOpen" for the URL that launched the app — that's the one case
 *    getLaunchUrl() exists for. Without checking it too, every sign-in
 *    attempted from a closed app (the overwhelmingly common case — nobody
 *    has the app already open when they go tap a sign-in email) silently
 *    does nothing: Supabase's own logs show the magic-link verification
 *    succeeding server-side, but the client never read the returned code
 *    because the listener below never fired for it.
 */
export function useDeepLinks() {
  const router = useRouter();

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    function handleUrl(url: string) {
      let parsed: URL;
      try {
        parsed = new URL(url);
      } catch {
        return;
      }

      if (parsed.host !== "auth-callback") return;

      // The Supabase browser client (createBrowserClient from @supabase/ssr)
      // defaults to PKCE flow, not the older implicit flow. That means every
      // auth email link — magic-link sign-in, signup confirmation, and
      // password reset alike — comes back as a `?code=...` query param, not
      // as a `type=magiclink`/`type=recovery` marker with an access_token in
      // the URL fragment. A `type` param can still be present (Supabase adds
      // it for recovery links specifically) but checking for it alone misses
      // the `code` exchange entirely.
      const hashParams = new URLSearchParams(parsed.hash.replace(/^#/, ""));
      const type = parsed.searchParams.get("type") ?? hashParams.get("type");
      const code = parsed.searchParams.get("code");
      const query = parsed.search || (parsed.hash ? `?${hashParams.toString()}` : "");

      if (code) {
        const supabase = createClient();
        void supabase.auth.exchangeCodeForSession(code).then(({ error }) => {
          if (error) {
            // "bad_code_verifier" / "invalid flow state" lands here when the
            // code is exchanged from a different app instance/storage than
            // the one that requested the link (e.g. the link was opened a
            // second time after already being used, or the request and the
            // tap happened in different app installs). Nothing to recover
            // client-side — send them back to request a fresh link.
            toast.error("That link didn't work — please request a new one.");
            router.push("/login");
            return;
          }

          if (type === "recovery") {
            router.push("/reset-password");
            return;
          }

          toast.success("Signed in");
          router.push("/");
          router.refresh();
        });
        return;
      }

      // No `code` param — either an older/implicit-flow link or a provider
      // that only ever sent an access_token in the hash. Keep the previous
      // behavior as a fallback so an unusual link still goes somewhere
      // sensible instead of silently doing nothing.
      if (type === "recovery") {
        router.push(`/reset-password${query}`);
        return;
      }

      if (type === "magiclink" || type === "email") {
        toast.success("Signed in");
        router.push("/");
        router.refresh();
        return;
      }

      toast.success("Email confirmed — you can log in now");
      router.push("/login");
    }

    // Cold start: the app may have just been launched BY this very link
    // (tapping the email when Aza wasn't already running). Check once on
    // mount in addition to the live listener below.
    void CapacitorApp.getLaunchUrl().then((launch) => {
      if (launch?.url) handleUrl(launch.url);
    });

    const listenerPromise = CapacitorApp.addListener("appUrlOpen", ({ url }) => handleUrl(url));

    return () => {
      void listenerPromise.then((handle) => handle.remove());
    };
  }, [router]);
}
