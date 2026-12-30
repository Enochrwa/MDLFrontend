/**
 * What search engines are told about the site: sitemap.xml and robots.txt (docs/25, Sprint 11).
 *
 * Rules, from the SEO implementation guide:
 *  - only canonical, public, successful addresses go in the sitemap; a published record is not indexed just
 *    because it exists;
 *  - no invented `lastmod` (the public API does not send update times, so none is written);
 *  - a missing site address means no sitemap at all, never one full of wrong hosts;
 *  - a failing API must not turn the sitemap into a 500: the fixed pages are still listed.
 */
import { GUIDE_PATHS } from "./guides";
import { absoluteUrl } from "./seo";

/**
 * Pages anyone may open and that are worth finding. Every route file is either listed here, is a dynamic public
 * page (`DYNAMIC_ROUTES`), or must be noindex: `route-inventory.test.ts` fails the build otherwise.
 */
export const STATIC_PUBLIC_PAGES = [
  "/",
  "/about",
  "/services",
  "/sectors",
  "/portfolio",
  "/corporate",
  "/partners",
  "/careers",
  "/contact",
  "/academy",
  "/courses",
  "/guides",
  "/impact",
  "/internships",
  "/support",
  "/status",
  "/privacy",
  "/terms",
] as const;

/** Route files whose address comes from a record. Their addresses are read from the API below. */
export const DYNAMIC_ROUTES = [
  "courses.$slug.index",
  "internships.$slug",
  "guides.$slug",
  "portfolio.$slug",
] as const;

export interface SitemapEntry {
  path: string;
}

/** The guides are part of the site's own code, so they are listed without asking the API (and cannot go missing with it). */
export const guideEntries = (): SitemapEntry[] => GUIDE_PATHS.map((path) => ({ path }));

/** The help pages are plain files in public/docs (scripts/build-help.mjs), so they have no route file either. */
export const helpEntries = (): SitemapEntry[] =>
  [
    "index",
    "getting-around",
    "account",
    "courses",
    "invites",
    "internships",
    "organisations",
    "services",
  ].map((name) => ({ path: `/docs/${name}.html` }));

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** The sitemap protocol allows 50,000 addresses per file; far above this site, but the limit is enforced. */
export const SITEMAP_LIMIT = 50_000;

export function buildSitemapXml(
  entries: readonly SitemapEntry[],
  site: string,
): string | undefined {
  const seen = new Set<string>();
  const urls: string[] = [];
  for (const entry of entries) {
    const loc = absoluteUrl(entry.path, site);
    if (loc === undefined || seen.has(loc)) continue;
    seen.add(loc);
    urls.push(`  <url>\n    <loc>${escapeXml(loc)}</loc>\n  </url>`);
    if (urls.length === SITEMAP_LIMIT) break;
  }
  if (urls.length === 0) return undefined;
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`;
}

/**
 * robots.txt. Everything public is crawlable. `/api/` is a data interface, not a page. Private pages are not
 * listed here on purpose: they are `noindex`, and a crawler must be able to fetch a page to see that.
 */
export function buildRobotsTxt(site: string): string {
  const lines = ["User-agent: *", "Allow: /", "Disallow: /api/", ""];
  const sitemap = absoluteUrl("/sitemap.xml", site);
  if (sitemap !== undefined) lines.push(`Sitemap: ${sitemap}`, "");
  return lines.join("\n");
}

type Json = Record<string, unknown>;
type Fetcher = (
  url: string,
  init?: { signal?: AbortSignal; headers?: Record<string, string> },
) => Promise<{
  ok: boolean;
  json(): Promise<unknown>;
}>;

const slugOk = (value: unknown): value is string =>
  typeof value === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);

/** Slugs from `GET /courses` (published courses only; the API decides what is public). */
export function courseEntries(body: unknown): SitemapEntry[] {
  const courses = (body as Json | null)?.["courses"];
  if (!Array.isArray(courses)) return [];
  return courses.flatMap((c: unknown) => {
    const slug = (c as Json | null)?.["slug"];
    return slugOk(slug) ? [{ path: `/courses/${slug}` }] : [];
  });
}

/** Slugs from `GET /internships` (open postings only). */
export function internshipEntries(body: unknown): SitemapEntry[] {
  const items = (body as Json | null)?.["items"];
  if (!Array.isArray(items)) return [];
  return items.flatMap((p: unknown) => {
    const slug = (p as Json | null)?.["slug"];
    return slugOk(slug) ? [{ path: `/internships/${slug}` }] : [];
  });
}

/** Slugs from `GET /case-studies` (published, with the client's consent on record). */
export function caseStudyEntries(body: unknown): SitemapEntry[] {
  const items = (body as Json | null)?.["items"];
  if (!Array.isArray(items)) return [];
  return items.flatMap((p: unknown) => {
    const slug = (p as Json | null)?.["slug"];
    return slugOk(slug) ? [{ path: `/portfolio/${slug}` }] : [];
  });
}

async function getJson(fetcher: Fetcher, url: string): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5_000);
  try {
    const res = await fetcher(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    return res.ok ? await res.json() : undefined;
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}

/** The most the public search allows per page (backend `searchQuerySchema`); asking for more is refused. */
export const PUBLIC_PAGE_SIZE = 24;
/** A stop for a wrong `total`, far above any real number of open internships. */
const MAX_PAGES = 200;

async function internshipPages(
  fetcher: Fetcher,
  base: string,
): Promise<{ entries: SitemapEntry[]; complete: boolean }> {
  const entries: SitemapEntry[] = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const body = await getJson(
      fetcher,
      `${base}/internships?pageSize=${PUBLIC_PAGE_SIZE}&page=${page}`,
    );
    if (body === undefined) return { entries, complete: false };
    entries.push(...internshipEntries(body));
    const total = (body as Json | null)?.["total"];
    if (typeof total !== "number" || page * PUBLIC_PAGE_SIZE >= total) break;
  }
  return { entries, complete: true };
}

/**
 * The public records, read from the API. `complete` is false when any read failed, so the caller can keep the
 * answer out of long-lived caches (a half-empty sitemap must not stay for a day).
 */
export async function loadDynamicEntries(
  apiOrigin: string,
  fetcher: Fetcher = fetch as unknown as Fetcher,
): Promise<{ entries: SitemapEntry[]; complete: boolean }> {
  const base = `${apiOrigin.replace(/\/+$/, "")}/api/v1`;
  const [courses, internships, studies] = await Promise.all([
    getJson(fetcher, `${base}/courses`),
    internshipPages(fetcher, base),
    getJson(fetcher, `${base}/case-studies`),
  ]);
  return {
    entries: [...courseEntries(courses), ...internships.entries, ...caseStudyEntries(studies)],
    complete: courses !== undefined && internships.complete && studies !== undefined,
  };
}
