import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { GUIDES, GUIDE_PATHS, guideBySlug, guideDateText, guidesForCourse } from "./guides";
import { guideBody, guideWords, readingMinutesFor } from "./guides-content";

interface Course {
  slug: string;
  title: string;
  status: string;
  unlockPolicy: { type?: string; mode?: string };
}
const academy = JSON.parse(
  readFileSync(resolve(__dirname, "../../../backend/content/academy.json"), "utf8"),
) as { courses: Course[] };

describe("guides", () => {
  it("have unique kebab-case slugs, titles and descriptions", () => {
    for (const key of ["slug", "title", "description", "metaTitle"] as const) {
      expect(new Set(GUIDES.map((g) => g[key])).size, key).toBe(GUIDES.length);
    }
    for (const g of GUIDES) expect(g.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(GUIDE_PATHS).toEqual(GUIDES.map((g) => `/guides/${g.slug}`));
  });

  it("fit the length search results show", () => {
    for (const g of GUIDES) {
      expect(g.description.length, g.slug).toBeLessThanOrEqual(160);
      expect(g.description.length, g.slug).toBeGreaterThanOrEqual(70);
      expect(`${g.metaTitle} | MDL`.length, g.slug).toBeLessThanOrEqual(70);
    }
  });

  it.each(GUIDES.map((g) => g.slug))("%s teaches a real, published, free course", (slug) => {
    const g = guideBySlug(slug);
    const course = academy.courses.find((c) => c.slug === g?.course.slug);
    expect(course, "course exists").toBeDefined();
    expect(course?.status).toBe("published");
    expect(course?.title).toBe(g?.course.title);
    // The page says "free course", so the course must really be open to everyone.
    expect(JSON.stringify(course?.unlockPolicy)).toMatch(/open/i);
  });

  it.each(GUIDES.map((g) => g.slug))("%s has a body worth reading", (slug) => {
    const g = guideBySlug(slug);
    const body = guideBody(slug);
    expect(body[0]?.type).toBe("paragraph");
    expect(body.filter((b) => b.type === "heading").length).toBeGreaterThanOrEqual(3);
    expect(guideWords(slug)).toBeGreaterThanOrEqual(250);
    expect(readingMinutesFor(slug)).toBe(g?.minutes);
    expect(g?.related.length).toBeGreaterThan(0);
    for (const r of g?.related ?? []) {
      expect(r).not.toBe(slug);
      expect(guideBySlug(r), `related ${r}`).toBeDefined();
    }
  });

  it("make no promise the site cannot keep", () => {
    const text = GUIDES.flatMap((g) => JSON.stringify(guideBody(g.slug)).toLowerCase());
    for (const banned of [
      "guarantee",
      "certificate",
      "100%",
      "best in",
      "number one",
      "thousands of",
    ]) {
      for (const t of text) expect(t).not.toContain(banned);
    }
  });

  it("use real dates and find the guides of a course", () => {
    for (const g of GUIDES) expect(g.published).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(guideDateText("2026-12-13")).toBe("13 December 2026");
    expect(guidesForCourse("internet-and-email")).toHaveLength(2);
    expect(guidesForCourse("nothing")).toEqual([]);
  });
});
