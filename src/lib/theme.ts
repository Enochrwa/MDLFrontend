/**
 * System / Light / Dark (Sprint 18, U3). The choice is remembered in this browser only and is never sent anywhere.
 * `THEME_SCRIPT` runs in the <head> before the first paint, so a dark page never flashes light; it carries the
 * page's CSP nonce like every inline script (see routes/__root.tsx).
 */
export const THEMES = ["system", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

export const THEME_KEY = "mdl-theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";

export const isTheme = (v: unknown): v is Theme =>
  typeof v === "string" && (THEMES as readonly string[]).includes(v);

export const THEME_SCRIPT = `(function(){var t=null;try{t=localStorage.getItem("${THEME_KEY}")}catch(e){}var d=t==="dark"||(t!=="light"&&!!window.matchMedia&&window.matchMedia("${DARK_QUERY}").matches);document.documentElement.classList.toggle("dark",d)})()`;

export function storedTheme(): Theme {
  try {
    const v = window.localStorage.getItem(THEME_KEY);
    return isTheme(v) ? v : "system";
  } catch {
    return "system";
  }
}

export function applyTheme(theme: Theme): void {
  const dark =
    theme === "dark" || (theme === "system" && window.matchMedia?.(DARK_QUERY).matches === true);
  document.documentElement.classList.toggle("dark", dark);
}

const CHANGED = "mdl-theme-change";
/** The choice for this page when storage refuses to hold it (private windows, blocked storage). */
let unsaved: Theme | undefined;

export function setTheme(theme: Theme): void {
  try {
    window.localStorage.setItem(THEME_KEY, theme);
    unsaved = undefined;
  } catch {
    unsaved = theme;
  }
  applyTheme(theme);
  window.dispatchEvent(new Event(CHANGED));
}

export const currentTheme = (): Theme => unsaved ?? storedTheme();

/** Calls back when the choice changes here or in another tab, or the device switches between light and dark. */
export function watchTheme(onChange: () => void): () => void {
  const media = window.matchMedia?.(DARK_QUERY);
  const update = () => {
    applyTheme(currentTheme());
    onChange();
  };
  window.addEventListener(CHANGED, onChange);
  window.addEventListener("storage", update);
  media?.addEventListener("change", update);
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener("storage", update);
    media?.removeEventListener("change", update);
  };
}
