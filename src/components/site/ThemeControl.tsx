import { useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { currentTheme, isTheme, setTheme, watchTheme } from "@/lib/theme";
import type { Theme } from "@/lib/theme";

const LABEL: Record<Theme, string> = { system: "System", light: "Light", dark: "Dark" };
const ICON = { system: Monitor, light: Sun, dark: Moon };

/**
 * A native list box, so it works with a keyboard, a screen reader and a phone without extra code. `compact` shows
 * only an icon (the header); otherwise the label and the choice are visible (the mobile menu).
 */
export function ThemeControl({ compact = false }: { compact?: boolean }) {
  // The server cannot know the choice, so the first render is always "system" and matches.
  const theme = useSyncExternalStore(watchTheme, currentTheme, (): Theme => "system");
  const Icon = ICON[theme];
  const options = (Object.keys(LABEL) as Theme[]).map((t) => (
    <option key={t} value={t}>
      {LABEL[t]}
    </option>
  ));
  const change = (v: string) => {
    if (isTheme(v)) setTheme(v);
  };
  if (compact)
    return (
      <span className="relative inline-flex h-9 w-9 items-center justify-center rounded-md focus-within:outline-2 focus-within:outline-ring hover:bg-muted">
        <Icon className="h-4 w-4" aria-hidden />
        <select
          aria-label="Colour theme"
          title={`Colour theme: ${LABEL[theme]}`}
          className="absolute inset-0 cursor-pointer bg-popover text-popover-foreground opacity-0"
          value={theme}
          onChange={(e) => change(e.target.value)}
        >
          {options}
        </select>
      </span>
    );
  return (
    <label className="flex items-center gap-3 px-3 py-2 font-medium">
      <Icon className="h-4 w-4" aria-hidden />
      Colour theme
      <select
        className="ml-auto rounded-md border border-input bg-background px-3 py-1.5 text-sm"
        value={theme}
        onChange={(e) => change(e.target.value)}
      >
        {options}
      </select>
    </label>
  );
}
