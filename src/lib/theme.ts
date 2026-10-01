/**
 * VZ theme — lightweight light/dark control.
 * Applies the designed light palette (`html.light`) without touching
 * the existing dark theme. Persisted in localStorage.
 */

const KEY = "vz-theme";

export type VzTheme = "dark" | "light";

export function getStoredTheme(): VzTheme {
  try {
    const v = window.localStorage.getItem(KEY);
    return v === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

export function applyTheme(theme: VzTheme) {
  try {
    const root = document.documentElement;
    root.classList.toggle("light", theme === "light");
    root.classList.toggle("dark", theme === "dark");
    window.localStorage.setItem(KEY, theme);
  } catch {
    /* SSR / private mode — ignore */
  }
}

export function toggleTheme(): VzTheme {
  const next: VzTheme = getStoredTheme() === "light" ? "dark" : "light";
  applyTheme(next);
  return next;
}

/** Apply on boot (client only) so first paint matches the stored choice. */
export function initTheme() {
  if (typeof window === "undefined") return;
  applyTheme(getStoredTheme());
}
