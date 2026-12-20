"use client";

// Tells people still on an old Android build (one shipped before this
// change) to update, since they won't otherwise see any in-app message —
// an old build has no way to know a newer one exists.
//
// How it works: reads the running app's versionCode via Capacitor's App
// plugin, and compares it against public.app_config.min_android_version_code
// in Supabase. That row defaults to the CURRENT versionCode at the time
// this banner shipped (36), so it shows nothing until you deliberately
// raise it for a future release — at which point every build older than
// that number shows this banner. No new app release is needed to turn it
// on or change the threshold; just update that one row's value.
//
// Web/Vercel visitors (Capacitor.isNativePlatform() === false) never see
// this — there's no "build version" concept for a website, and nothing
// to update there.
import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { App as CapacitorApp } from "@capacitor/app";
import { createClient } from "@/lib/supabase/client";

const PLAY_STORE_URL =
  "https://play.google.com/store/apps/details?id=com.azatechnologies.aza";

export default function UpdateRequiredBanner() {
  const [outdated, setOutdated] = useState(false);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    (async () => {
      try {
        const info = await CapacitorApp.getInfo();
        const currentCode = Number(info.build);
        if (!Number.isFinite(currentCode)) return;

        const supabase = createClient();
        const { data, error } = await supabase
          .from("app_config")
          .select("value")
          .eq("key", "min_android_version_code")
          .maybeSingle();
        if (error || !data) return;

        const minCode = Number(data.value);
        if (Number.isFinite(minCode) && currentCode < minCode) {
          setOutdated(true);
        }
      } catch {
        // If the check itself fails, don't block the app over it.
      }
    })();
  }, []);

  if (!outdated) return null;

  return (
    <div className="fixed inset-x-0 top-0 z-50 flex items-center justify-between gap-3 bg-ink px-4 py-3 text-white shadow-card">
      <p className="text-[13px] font-semibold leading-snug">
        A new version of Aza is available. Please update to keep using the app.
      </p>
      <a
        href={PLAY_STORE_URL}
        target="_blank"
        rel="noreferrer"
        className="shrink-0 rounded-pill bg-white px-3.5 py-2 text-[12.5px] font-bold text-ink"
      >
        Update
      </a>
    </div>
  );
}
