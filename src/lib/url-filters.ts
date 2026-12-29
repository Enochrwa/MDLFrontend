import { useNavigate, useSearch } from "@tanstack/react-router";

/** List filters kept in the address, so they survive a reload, the back button and a shared link. */
export function useUrlFilters() {
  const search: Record<string, unknown> = useSearch({ strict: false });
  const navigate = useNavigate();
  const get = (key: string, allowed?: readonly string[]): string => {
    const raw = search[key];
    // The router reads ?waiting=true and ?q=123 as a boolean and a number.
    const v = /^(string|number|boolean)$/.test(typeof raw) ? String(raw).slice(0, 100) : "";
    return !allowed || allowed.includes(v) ? v : "";
  };
  /** Empty values leave the address. Changing a filter goes back to the first page. */
  const set = (patch: Record<string, string | number>) =>
    void navigate({
      to: ".",
      replace: true,
      resetScroll: false,
      search: ((old: Record<string, unknown>) =>
        Object.fromEntries(
          Object.entries({ ...old, page: "", ...patch }).filter(([, v]) => v !== ""),
        )) as never,
    });
  const page = Math.max(1, Math.floor(Number(get("page"))) || 1);
  return { get, set, page, setPage: (n: number) => set({ page: n > 1 ? n : "" }) };
}
