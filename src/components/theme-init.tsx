"use client";

import { useEffect } from "react";
import { getStoredTheme, isValidTheme, THEME_KEY } from "@/lib/theme/storage";

// Keeps <html data-theme> in sync with localStorage after hydration.
// The inline <script> in <head> (see layout.tsx) already sets the
// attribute synchronously before paint to avoid a flash; this just
// keeps it current if another tab/window changes the theme.
export default function ThemeInit() {
  useEffect(() => {
    const current = document.documentElement.getAttribute("data-theme");
    const stored = getStoredTheme();
    if (current !== stored) {
      document.documentElement.setAttribute("data-theme", stored);
    }

    function onStorage(e: StorageEvent) {
      if (e.key !== THEME_KEY) return;
      const next = isValidTheme(e.newValue) ? e.newValue : "light";
      document.documentElement.setAttribute("data-theme", next);
    }

    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  return null;
}
