/** Selection round helpers (Sprint 22). Saved views stay in this browser: they are a convenience, not a record. */

export interface SavedView {
  name: string;
  filters: Record<string, string>;
}

const KEY = "mdl.application-views";
/** The search box is left out on purpose: it holds applicants' names and addresses. */
export const VIEW_KEYS = ["status", "postingId", "sort", "awaiting", "reviewer", "tag"] as const;
const MAX_VIEWS = 12;

export function viewFilters(all: Record<string, string>): Record<string, string> {
  return Object.fromEntries(VIEW_KEYS.map((k) => [k, all[k] ?? ""]));
}

export function loadViews(): SavedView[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return (raw as SavedView[]).filter(
      (v) => typeof v?.name === "string" && typeof v.filters === "object" && v.filters !== null,
    );
  } catch {
    return [];
  }
}

export function storeViews(views: SavedView[]): SavedView[] {
  const kept = views.slice(-MAX_VIEWS);
  try {
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    // Storage blocked: the views last until the page is left.
  }
  return kept;
}

export const saveView = (views: SavedView[], name: string, filters: Record<string, string>) =>
  storeViews([...views.filter((v) => v.name !== name), { name, filters: viewFilters(filters) }]);

/** One criterion per line. A line that is unchanged keeps its id, so existing scores still count. */
export function criteriaFrom(
  text: string,
  existing: { id: string; label: string }[],
): { id: string; label: string }[] {
  const labels = [...new Set(text.split("\n").map((l) => l.trim()))]
    .filter((l) => l.length >= 2)
    .slice(0, 8);
  const used = new Set<string>();
  return labels.map((label) => {
    const same = existing.find((c) => c.label === label && !used.has(c.id));
    const id = same?.id ?? `c_${Math.random().toString(36).slice(2, 10)}`;
    used.add(id);
    return { id, label };
  });
}
