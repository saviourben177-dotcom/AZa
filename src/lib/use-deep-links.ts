"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Capacitor } from "@capacitor/core";
import { App as CapacitorApp } from "@capacitor/app";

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

      // A code (PKCE flow, query string) or an access_token (implicit flow,
      // URL fragment) are both possible depending on the Supabase client's
      // configured flow type — read whichever is present.
      const hashParams = new URLSearchParams(parsed.hash.replace(/^#/, ""));
      const type = parsed.searchParams.get("type") ?? hashParams.get("type");
      const query = parsed.search || (parsed.hash ? `?${hashParams.toString()}` : "");

      if (type === "recovery") {
        router.push(`/reset-password${query}`);
        return;
      }

      // Magic-link / OTP sign-in (type=magiclink or =email, depending on
      // Supabase client version) — the session is already established by
      // the time this fires, so send them straight into the app instead
      // of back to /login.
      if (type === "magiclink" || type === "email") {
        toast.success("Signed in");
        router.push("/");
        router.refresh();
        return;
      }

      // Signup confirmation (or any other auth email type) — nothing else
      // in the app currently reads this link, so just let them know and
      // send them to log in.
      toast.success("Email confirmed — you can log in now");
      router.push("/login");
    });

    return () => {
      void listenerPromise.then((handle) => handle.remove());
    };
  }, [router]);
}
