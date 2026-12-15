/**
 * Internal links (docs/25, Sprint 13, C4): every indexable page is at most three clicks from the home page, and no
 * image is left without an `alt` (C7).
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { nav } from "./content";
import { GUIDES } from "./guides";
import { STATIC_PUBLIC_PAGES } from "./sitemap";

const SRC = resolve(__dirname, "..");
const read = (rel: string) => readFileSync(join(SRC, rel), "utf8");
const linksIn = (source: string) =>
  new Set(
    [...source.matchAll(/\bto="(\/[a-z-]*)"/g)].map((m) => (m[1] === "" ? "/" : (m[1] as string))),
  );

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : /\.tsx$/.test(p) ? [p] : [];
  });
}

describe("internal links", () => {
  // Header and footer appear on every page, so each of their links is one click from anywhere.
  const layout = new Set<string>([
    ...nav.map((n) => n.to as string),
    ...linksIn(read("components/site/Layout.tsx")),
  ]);
  // Hubs that list records: one more click reaches every record.
  const hubs: Record<string, string[]> = {
    "/courses": ["course records"],
    "/internships": ["internship records"],
    "/guides": GUIDES.map((g) => `/guides/${g.slug}`),
  };

  it("puts every indexable page within three clicks of home", () => {
    const distance = new Map<string, number>([["/", 0]]);
    for (const p of layout) distance.set(p, 1);
    for (const [hub, targets] of Object.entries(hubs)) {
      const d = distance.get(hub);
      expect(d, `${hub} must be linked from the header or footer`).toBeDefined();
      for (const t of targets) distance.set(t, Math.min(distance.get(t) ?? 99, (d ?? 99) + 1));
    }
    for (const page of [...STATIC_PUBLIC_PAGES, ...GUIDES.map((g) => `/guides/${g.slug}`)]) {
      expect(distance.get(page), `${page} is not reachable`).toBeLessThanOrEqual(3);
    }
    // Records (courses, internships) sit under hubs that are one click from home.
    for (const hub of ["/courses", "/internships"]) expect(layout.has(hub)).toBe(true);
  });

  it("links the guides from the footer, home page and academy", () => {
    expect(layout.has("/guides")).toBe(true);
    expect(read("routes/index.tsx")).toContain('to="/guides"');
    expect(read("routes/academy.tsx")).toContain('to="/guides"');
    expect(read("routes/courses.index.tsx")).toContain('to="/guides"');
  });

  it("gives every image an alt attribute (empty for decoration)", () => {
    const missing = walk(SRC).flatMap((file) => {
      const tags = readFileSync(file, "utf8").match(/<img\b[^>]*>/gs) ?? [];
      return tags.filter((t) => !/\balt=/.test(t) && !/\{\.\.\./.test(t)).map(() => file);
    });
    expect(missing).toEqual([]);
  });
});
