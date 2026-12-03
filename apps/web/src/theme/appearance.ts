import type { Settings } from "../people/schema.ts";

type Appearance = Pick<Settings, "theme" | "accent">;

/** Read by public/theme-boot.js before the app loads, so the first paint already has the right colours. */
export const APPEARANCE_KEY = "birthday-reminders:appearance";

export function resolveTheme(theme: Settings["theme"]): "light" | "dark" {
  if (theme !== "system") return theme;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function applyAppearance({ theme, accent }: Appearance) {
  const root = document.documentElement;
  root.dataset["theme"] = resolveTheme(theme);
  root.dataset["accent"] = accent;
  // Storage can be blocked (private mode); the colours still apply for this visit.
  try {
    window.localStorage.setItem(APPEARANCE_KEY, JSON.stringify({ theme, accent }));
  } catch {
    return;
  }
}
