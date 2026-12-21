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
 * Capacitor's App plugin fires "appUrlOpen" with the full URL the OS handed
 * back to the app once MainActivity's onNewIntent() runs (already in place
 * there) — this hook is the listener side of that, deciding which in-app
 * screen the link should land on.
 */
export function useDeepLinks() {
  const router = useRouter();

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    const listenerPromise = CapacitorApp.addListener("appUrlOpen", ({ url }) => {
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
      // it for recovery links specifically) but checking for it alone, as
      // this handler previously did, misses the `code` exchange entirely —
      // the tab/app just lands on a route with no session ever established,
      // which is exactly what was happening: users saw "email confirmed,
      // log in now" after a magic-link tap, still logged out, because
      // nothing had actually traded the code for a session.
      const hashParams = new URLSearchParams(parsed.hash.replace(/^#/, ""));
      const type = parsed.searchParams.get("type") ?? hashParams.get("type");
      const code = parsed.searchParams.get("code");
      const query = parsed.search || (parsed.hash ? `?${hashParams.toString()}` : "");

      if (code) {
        const supabase = createClient();
        void supabase.auth.exchangeCodeForSession(code).then(({ error }) => {
          if (error) {
            toast.error("That link didn't work — please request a new one.");
            router.push("/login");
            return;
          }

          // A recovery link still needs the reset-password screen even
          // though the code exchange already logged the user in (Supabase
          // signs them in as part of validating the recovery code) —
          // otherwise they'd land in the app without ever setting a new
          // password.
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
    });

    return () => {
      void listenerPromise.then((handle) => handle.remove());
    };
  }, [router]);
}
