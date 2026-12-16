export type Theme = "light" | "dark";

const THEME_KEY = "aza-theme";

export function isValidTheme(value: string | null | undefined): value is Theme {
  return value === "light" || value === "dark";
}

export function getStoredTheme(): Theme {
  if (typeof window === "undefined") return "light";
  try {
    const raw = window.localStorage.getItem(THEME_KEY);
    return isValidTheme(raw) ? raw : "light";
  } catch {
    return "light";
  }
}

export function setStoredTheme(theme: Theme) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore (private browsing, storage disabled, etc.)
  }
}

export { THEME_KEY };
