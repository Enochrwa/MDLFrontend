import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  PUBLIC_PAGE_SIZE,
  SITEMAP_LIMIT,
  buildRobotsTxt,
  buildSitemapXml,
  courseEntries,
  escapeXml,
  internshipEntries,
  loadDynamicEntries,
} from "./sitemap";

const SITE = "https://mindsdigitallegacy.co.rw";

describe("buildSitemapXml", () => {
  it("lists absolute addresses on the site host, once each, with the home page as the bare host", () => {
    const xml = buildSitemapXml([{ path: "/" }, { path: "/about" }, { path: "/about/" }], SITE);
    expect(xml).toContain("<loc>https://mindsdigitallegacy.co.rw/</loc>");
    expect(xml?.match(/<loc>https:\/\/mindsdigitallegacy\.co\.rw\/about<\/loc>/g)).toHaveLength(1);
    expect(xml).toContain('xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"');
  });

  it("writes no lastmod (the API sends no update times, and none are invented)", () => {
    expect(buildSitemapXml([{ path: "/" }], SITE)).not.toContain("lastmod");
  });

  it("is absent without a site address", () => {
    expect(buildSitemapXml([{ path: "/" }], "")).toBeUndefined();
  });

  it("strips query strings and fragments", () => {
    const xml = buildSitemapXml([{ path: "/courses?level=beginner#top" }], SITE);
    expect(xml).toContain("<loc>https://mindsdigitallegacy.co.rw/courses</loc>");
  });

  it("stops at the protocol limit", () => {
    const many = Array.from({ length: SITEMAP_LIMIT + 5 }, (_, i) => ({ path: `/p${i}` }));
    expect(buildSitemapXml(many, SITE)?.match(/<url>/g)).toHaveLength(SITEMAP_LIMIT);
  });
});

describe("escapeXml", () => {
  it("escapes the five XML characters", () => {
    expect(escapeXml(`a&b<c>"d"'e'`)).toBe("a&amp;b&lt;c&gt;&quot;d&quot;&apos;e&apos;");
  });
});

describe("buildRobotsTxt", () => {
  it("allows the site, keeps crawlers out of the API and names the sitemap", () => {
    const txt = buildRobotsTxt(SITE);
    expect(txt).toContain("User-agent: *\nAllow: /\nDisallow: /api/");
    expect(txt).toContain(`Sitemap: ${SITE}/sitemap.xml`);
  });

  it("does not block private pages (a crawler must fetch them to read noindex)", () => {
    expect(buildRobotsTxt(SITE)).not.toMatch(/Disallow: \/(admin|account|login|learning)/);
  });

  it("names no sitemap without a site address", () => {
    expect(buildRobotsTxt("")).not.toContain("Sitemap");
  });
});

describe("record readers", () => {
  it("take well-formed slugs and drop everything else", () => {
    expect(
      courseEntries({ courses: [{ slug: "internet-and-email" }, { slug: "../x" }, {}, null] }),
    ).toEqual([{ path: "/courses/internet-and-email" }]);
    expect(internshipEntries({ items: [{ slug: "web-intern-2026" }, { slug: "A B" }] })).toEqual([
      { path: "/internships/web-intern-2026" },
    ]);
    expect(courseEntries("nonsense")).toEqual([]);
    expect(internshipEntries(undefined)).toEqual([]);
  });
});

describe("loadDynamicEntries", () => {
  const ok = (body: unknown) => Promise.resolve({ ok: true, json: () => Promise.resolve(body) });

  it("reads courses and open internships from the API", async () => {
    const seen: string[] = [];
    const result = await loadDynamicEntries("https://api.example/", (url) => {
      seen.push(url);
      if (url.includes("/courses")) return ok({ courses: [{ slug: "a-course" }] });
      if (url.includes("/case-studies")) return ok({ items: [{ slug: "a-study" }] });
      return ok({ items: [{ slug: "an-internship" }] });
    });
    expect(seen).toEqual([
      "https://api.example/api/v1/courses",
      "https://api.example/api/v1/internships?pageSize=24&page=1",
      "https://api.example/api/v1/case-studies",
    ]);
    expect(result.complete).toBe(true);
    expect(result.entries.map((e) => e.path)).toEqual([
      "/courses/a-course",
      "/internships/an-internship",
      "/portfolio/a-study",
    ]);
  });

  it("reads every page of open internships", async () => {
    const result = await loadDynamicEntries("https://api.example", (url) => {
      if (url.includes("/courses")) return ok({ courses: [] });
      const page = new URL(url).searchParams.get("page") ?? "";
      return ok({ total: PUBLIC_PAGE_SIZE + 1, items: [{ slug: `posting-${page}` }] });
    });
    expect(result.entries.map((e) => e.path)).toEqual([
      "/internships/posting-1",
      "/internships/posting-2",
    ]);
  });

  // The API refuses a larger page with a 400, which once left every internship out of the sitemap.
  it("never asks for more per page than the API allows", () => {
    const schema = readFileSync(
      resolve(__dirname, "../../../backend/src/modules/internships/internships.schema.ts"),
      "utf8",
    );
    const search = schema.slice(schema.indexOf("export const searchQuerySchema"));
    const max = /pageSize: [^\n]*\.max\((\d+)\)/.exec(search)?.[1];
    expect(PUBLIC_PAGE_SIZE).toBeLessThanOrEqual(Number(max));
  });

  it("survives a failing API: no entries, marked incomplete, no throw", async () => {
    const result = await loadDynamicEntries("https://api.example", () =>
      Promise.reject(new Error("down")),
    );
    expect(result).toEqual({ entries: [], complete: false });
  });

  it("keeps what it got when only one read fails", async () => {
    const result = await loadDynamicEntries("https://api.example", (url) =>
      url.includes("/courses")
        ? ok({ courses: [{ slug: "a-course" }] })
        : Promise.resolve({ ok: false, json: () => Promise.resolve({}) }),
    );
    expect(result.entries).toEqual([{ path: "/courses/a-course" }]);
    expect(result.complete).toBe(false);
  });
});

describe("guides in the sitemap", () => {
  it("lists every guide and the guides page", async () => {
    const { guideEntries, STATIC_PUBLIC_PAGES } = await import("./sitemap");
    const { GUIDES } = await import("./guides");
    expect(guideEntries().map((e) => e.path)).toEqual(GUIDES.map((g) => `/guides/${g.slug}`));
    expect(STATIC_PUBLIC_PAGES).toContain("/guides");
  });
});
