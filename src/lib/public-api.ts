/**
 * Anonymous reads of public records for route loaders, so course and internship pages carry their own title, text
 * and data in the first HTML (docs/25, Sprint 12; ADR 0018 point 5).
 *
 * Rules:
 *  - **never a cookie**: the server sends only `Accept`, and the browser asks with `credentials: "omit"`, so a
 *    loader can never put one person's data into a page or a shared cache;
 *  - a failed read is not an error page: the loader reports it and the page fetches in the browser as before;
 *  - "this record does not exist" is only believed when the API itself says so (its JSON error envelope), so a
 *    wrong API address cannot turn every course into a 404.
 */
import type { QueryClient, QueryKey } from "@tanstack/react-query";
import { createIsomorphicFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { TRY_LATER_HEADER } from "./try-later";

export type PublicRead =
  | { state: "ok"; data: unknown; fetchedAt: number }
  | { state: "missing" }
  | { state: "unavailable" }
  /** The server has no API address to ask, so it does not try. */
  | { state: "skipped" };

export const READ_TIMEOUT_MS = 5_000;
/** Matches the API's own `max-age=60` on the catalogue. */
export const FRESH_MS = 60_000;
/** How long a last good answer may stand in while the API is asleep or restarting. */
export const STALE_MS = 60 * 60_000;
export const CACHE_LIMIT = 200;

type Fetcher = (
  url: string,
  init: RequestInit,
) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

/** The first configured API address, or "" when there is none. */
export function firstOrigin(...candidates: (string | undefined)[]): string {
  for (const candidate of candidates) {
    const origin = (candidate ?? "").trim().replace(/\/+$/, "");
    if (/^https?:\/\/[^/\s]+$/i.test(origin)) return origin;
  }
  return "";
}

/** The API says a record is absent: 400 (not a possible slug), 401 (a reserved word) or 404, in its own envelope. */
const saysMissing = (status: number, body: unknown): boolean =>
  (status === 400 || status === 401 || status === 404) &&
  typeof (body as { error?: { code?: unknown } } | null)?.error?.code === "string";

export async function fetchPublic(
  url: string,
  fetcher: Fetcher,
  init: RequestInit = {},
  now: () => number = Date.now,
): Promise<PublicRead> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), READ_TIMEOUT_MS);
  try {
    const res = await fetcher(url, {
      ...init,
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    const body = await res.json().catch(() => undefined);
    if (res.ok && typeof body === "object" && body !== null)
      return { state: "ok", data: body, fetchedAt: now() };
    return saysMissing(res.status, body) ? { state: "missing" } : { state: "unavailable" };
  } catch {
    return { state: "unavailable" };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * The server's reader. The small cache is shared between requests, which is safe only because every answer in it
 * is what an anonymous visitor gets. It keeps a crawl from using up the API's per-address rate limit.
 */
export function createServerReader(
  origin: string,
  fetcher: Fetcher,
  now: () => number = Date.now,
): (path: string) => Promise<PublicRead> {
  const cache = new Map<string, { data: unknown; fetchedAt: number }>();
  return async (path) => {
    if (origin === "") return { state: "skipped" };
    const hit = cache.get(path);
    if (hit && now() - hit.fetchedAt < FRESH_MS) return { state: "ok", ...hit };
    const read = await fetchPublic(`${origin}/api/v1${path}`, fetcher, {}, now);
    if (read.state === "ok") {
      cache.delete(path);
      cache.set(path, { data: read.data, fetchedAt: read.fetchedAt });
      const oldest = cache.keys().next().value;
      if (cache.size > CACHE_LIMIT && oldest !== undefined) cache.delete(oldest);
    } else if (read.state === "missing") {
      cache.delete(path);
    } else if (hit && now() - hit.fetchedAt < STALE_MS) {
      return { state: "ok", ...hit };
    }
    return read;
  };
}

/**
 * Where the server reads from: the address set for the sitemap, else the address `/api` is forwarded to, else the
 * address the browser uses. Never the page's own address: a Cloudflare Worker calling itself can loop.
 */
export function serverApiOrigin(): string {
  return firstOrigin(
    import.meta.env["VITE_SITEMAP_API_ORIGIN"] as string | undefined,
    import.meta.env["SSR_API_PROXY_TARGET"] as string | undefined,
    import.meta.env["VITE_API_BASE_URL"] as string | undefined,
  );
}

let reader: ((path: string) => Promise<PublicRead>) | undefined;

const readPublic = createIsomorphicFn()
  .server((path: string): Promise<PublicRead> => {
    reader ??= createServerReader(serverApiOrigin(), (url, init) => fetch(url, init));
    return reader(path);
  })
  .client((path: string): Promise<PublicRead> => {
    const base = (import.meta.env["VITE_API_BASE_URL"] as string | undefined) ?? "";
    return fetchPublic(`${base}/api/v1${path}`, (url, init) => fetch(url, init), {
      credentials: "omit",
    });
  });

/**
 * The server could not read a record it has never seen: the page still loads (the browser fetches it), but a
 * search engine is told to come back later instead of indexing an empty page.
 */
export const answerTryLater = createIsomorphicFn()
  .server((): void => {
    setResponseHeader(TRY_LATER_HEADER, "1");
  })
  .client((): void => {});

export type Loaded<T> =
  { state: "ok"; data: T; updatedAt: number } | { state: "missing" | "unavailable" | "skipped" };

class NotRead extends Error {
  constructor(readonly state: "missing" | "unavailable" | "skipped") {
    super(state);
  }
}

/**
 * Puts a public record into the query cache under the **same key the page uses**, and returns it for `head()` and
 * for the browser to start from. `shape` turns the API's answer into what that query holds.
 */
export async function loadPublic<T>(
  client: QueryClient,
  queryKey: QueryKey,
  path: string,
  shape: (body: unknown) => T,
  read: (path: string) => Promise<PublicRead> = readPublic,
): Promise<Loaded<T>> {
  let fetchedAt: number | undefined;
  try {
    const data = await client.ensureQueryData({
      queryKey,
      queryFn: async () => {
        const result = await read(path);
        if (result.state !== "ok") throw new NotRead(result.state);
        fetchedAt = result.fetchedAt;
        return shape(result.data);
      },
    });
    const updatedAt = fetchedAt ?? client.getQueryState(queryKey)?.dataUpdatedAt ?? Date.now();
    return { state: "ok", data, updatedAt };
  } catch (error) {
    // A failed entry left behind would make the server draw an error that the browser does not have.
    client.removeQueries({ queryKey, exact: true });
    return { state: error instanceof NotRead ? error.state : "unavailable" };
  }
}
