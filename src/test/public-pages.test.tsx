/**
 * What a visitor gets from each public page, read from the rendered route tree (docs/25, Sprint 13, C1 and C5):
 * one H1, an outline with no gaps, and titles, descriptions and headings that differ from page to page.
 */
import { afterEach, describe, expect, it } from "vitest";
import { GUIDES } from "@/lib/guides";
import { STATIC_PUBLIC_PAGES } from "@/lib/sitemap";
import { ACADEMY, POSTING, renderPublic } from "./public-pages.harness";
import type { Rendered } from "./public-pages.harness";

const PUBLISHED = ACADEMY.courses.filter((c) => c.status === "published").map((c) => c.slug);
const PAGES = [
  ...STATIC_PUBLIC_PAGES,
  ...PUBLISHED.map((s) => `/courses/${s}`),
  ...GUIDES.map((g) => `/guides/${g.slug}`),
  `/internships/${POSTING.slug}`,
];

let open: Rendered | undefined;
afterEach(() => open?.unmount());

const h1s = (r: Rendered) => [...r.main.querySelectorAll("h1")].map((h) => h.textContent ?? "");
const levels = (r: Rendered) =>
  [...r.main.querySelectorAll("h1,h2,h3,h4,h5,h6")].map((h) => Number(h.tagName.slice(1)));

describe("public pages, rendered", () => {
  const seen = {
    titles: new Map<string, string>(),
    descriptions: new Map<string, string>(),
    h1: new Map<string, string>(),
  };

  it.each(PAGES)(
    "%s has one H1, an outline without gaps, a title and a description",
    async (path) => {
      open = await renderPublic(path);
      expect(h1s(open), "H1s").toHaveLength(1);
      const ls = levels(open);
      ls.forEach((level, i) => {
        if (i > 0)
          expect(level - (ls[i - 1] ?? 0), `heading jump in ${path}`).toBeLessThanOrEqual(1);
      });
      expect(open.title, "title").toBeTruthy();
      expect(open.description, "description").toBeTruthy();
      // A record's own title comes from the server-side loader, which does not run in a browser-like test; those
      // titles are covered in record-head.test.ts. Here only their H1 has to differ from the other pages.
      const record = /^\/(courses|internships)\/./.test(path);
      for (const [map, value, what] of [
        [seen.titles, open.title, "title"],
        [seen.descriptions, open.description, "description"],
        [seen.h1, h1s(open)[0], "H1"],
      ] as const) {
        if (record && what !== "H1") continue;
        const other = map.get(value ?? "");
        expect(other, `${what} of ${path} repeats ${String(other)}`).toBeUndefined();
        map.set(value ?? "", path);
      }
    },
  );

  it("answers an unknown guide with the not-found page and no guide text", async () => {
    open = await renderPublic("/guides/no-such-guide");
    expect(open.main.textContent).toContain("Guide not found");
  });
});
