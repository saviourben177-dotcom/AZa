"use client";

import { useEffect } from "react";
import { Capacitor } from "@capacitor/core";

// Registers the static-asset cache + offline-fallback service worker
// (see public/sw.js) — but ONLY in a real browser. Inside the Capacitor
// native app, pages are served instantly from the local bundle with no
// network involved; there is nothing for this SW to usefully cache. Worse,
// its fetch-intercepting navigation handler (sw.js's fetchWithRetry) issues
// its own fetch() against the same https://localhost/... URL Capacitor's
// WebView just loaded, and that second, SW-mediated fetch is not always
// resolved the same way by Capacitor's local asset handler as the original
// navigation was. That mismatch is what caused the intermittent
// "localhost ERR_CONNECTION_REFUSED" failures after the previous fixes —
// some navigations happened to resolve, others didn't, essentially at
// random. Registering the SW only on the real web (never on native) removes
// that race entirely for the app.
export default function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator)) return;

    if (Capacitor.isNativePlatform()) {
      // A device that already installed an earlier release has the old SW
      // active regardless of what this build registers going forward.
      // Actively unregister it so the fix takes effect without requiring a
      // fresh app install.
      navigator.serviceWorker.getRegistrations().then((regs) => {
        regs.forEach((reg) => reg.unregister());
      });
      return;
    }

    navigator.serviceWorker.register("/sw.js").catch((err) => {
      console.error("Service worker registration failed:", err);
    });
  }, []);

  return null;
}
