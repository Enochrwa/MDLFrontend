import { describe, expect, it } from "vitest";
import { breadcrumbJsonLd, courseJsonLd, jobPostingJsonLd } from "./seo";

const SITE = "https://mdl.example";
const posting = {
  title: "Web intern",
  description: "Build pages.",
  location: "Kigali",
  mode: "hybrid" as const,
  publishedAt: "2026-11-01T00:00:00.000Z",
  closesAt: "2027-01-31T00:00:00.000Z",
};

describe("record structured data", () => {
  it("describes a course with the organisation as provider", () => {
    expect(
      courseJsonLd({ slug: "a", title: "A", summary: "S", language: "en" }, "MDL", SITE),
    ).toMatchObject({
      "@type": "Course",
      name: "A",
      description: "S",
      url: `${SITE}/courses/a`,
      provider: { "@id": `${SITE}/#organization`, name: "MDL" },
    });
  });

  it("numbers the breadcrumb and uses absolute addresses", () => {
    expect(breadcrumbJsonLd([{ name: "Home", path: "/" }], SITE)).toMatchObject({
      itemListElement: [{ position: 1, name: "Home", item: `${SITE}/` }],
    });
  });

  it("describes a posting from its own fields and invents no salary", () => {
    const data = jobPostingJsonLd(posting, "MDL", SITE);
    expect(data).toMatchObject({
      "@type": "JobPosting",
      datePosted: posting.publishedAt,
      validThrough: posting.closesAt,
      employmentType: "INTERN",
    });
    expect(data).not.toHaveProperty("baseSalary");
    expect(data).not.toHaveProperty("jobLocationType");
    expect(jobPostingJsonLd({ ...posting, mode: "remote" }, "MDL", SITE)).toHaveProperty(
      "jobLocationType",
      "TELECOMMUTE",
    );
  });

  it("writes nothing without a publication date or a site address", () => {
    expect(jobPostingJsonLd({ ...posting, publishedAt: undefined }, "MDL", SITE)).toBeUndefined();
    expect(jobPostingJsonLd(posting, "MDL", "")).toBeUndefined();
    expect(breadcrumbJsonLd([], "")).toBeUndefined();
  });
});

describe("course data, enriched (Sprint 13)", () => {
  it("states level, audience, outcomes and time only when the page has them", async () => {
    const { courseJsonLd, isoDuration, articleJsonLd } = await import("./seo");
    expect(isoDuration(5400)).toBe("PT1H30M");
    expect(isoDuration(1800)).toBe("PT30M");
    expect(isoDuration(7200)).toBe("PT2H");
    expect(isoDuration(0)).toBeUndefined();
    const full = courseJsonLd(
      {
        slug: "x",
        title: "X",
        summary: "S",
        language: "en",
        level: "beginner",
        audience: "New learners",
        outcomes: ["Do a thing"],
        stats: { totalDurationSec: 3600 },
      },
      "MDL",
      "https://example.org",
    );
    expect(full).toMatchObject({
      educationalLevel: "Beginner",
      audience: { audienceType: "New learners" },
      teaches: ["Do a thing"],
      timeRequired: "PT1H",
    });
    const bare = courseJsonLd(
      { slug: "x", title: "X", summary: "S", language: "en" },
      "MDL",
      "https://example.org",
    );
    expect(Object.keys(bare ?? {})).not.toContain("timeRequired");
    expect(Object.keys(bare ?? {})).not.toContain("teaches");
    const article = articleJsonLd(
      { path: "/guides/g", title: "T", description: "D", published: "2026-12-13" },
      "MDL",
      "https://example.org",
    );
    expect(article).toMatchObject({
      "@type": "Article",
      datePublished: "2026-12-13",
      url: "https://example.org/guides/g",
    });
    expect(Object.keys(article ?? {})).not.toContain("dateModified");
    expect(
      articleJsonLd(
        { path: "/guides/g", title: "T", description: "D", published: "2026-12-13" },
        "MDL",
        "",
      ),
    ).toBeUndefined();
  });
});

describe("related courses", () => {
  it("puts the same topic first and never the course itself", async () => {
    const { relatedCourses } = await import("./academy");
    const c = (slug: string, cat: string) => ({ slug, category: { slug: cat } }) as never;
    const out = relatedCourses([c("a", "x"), c("b", "y"), c("c", "x"), c("d", "z"), c("e", "y")], {
      slug: "a",
      category: { slug: "x" },
    });
    expect(out.map((o: { slug: string }) => o.slug)).toEqual(["c", "b", "d"]);
  });
});
