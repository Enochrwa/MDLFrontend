import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  OG_CARDS,
  absoluteUrl,
  canonicalLinks,
  courseCard,
  jsonLd,
  organizationJsonLd,
  previewMeta,
} from "./seo";
import manifest from "./og-cards.json";
import { socialLinks } from "./company";

const input = { title: "T", description: "D", card: "default", path: "/x" } as const;
const has = (meta: ReturnType<typeof previewMeta>, key: string): boolean =>
  meta.some((m) => ("property" in m && m.property === key) || ("name" in m && m.name === key));

describe("previewMeta", () => {
  it("writes no image tags without a site address", () => {
    const meta = previewMeta(input, "");
    expect(has(meta, "og:image")).toBe(false);
    expect(has(meta, "twitter:image")).toBe(false);
    expect(has(meta, "og:title")).toBe(true);
  });

  it("writes absolute image and page addresses with one", () => {
    const meta = previewMeta(input, "https://mdl.example");
    expect(meta).toContainEqual({
      property: "og:image",
      content: "https://mdl.example/og/default.png",
    });
    expect(meta).toContainEqual({ property: "og:url", content: "https://mdl.example/x" });
    expect(meta).toContainEqual({ property: "og:image:width", content: "1200" });
  });
});

describe("courseCard", () => {
  it("uses a course's own card, and the general one otherwise", () => {
    expect(courseCard("internet-and-email")).toBe("course-internet-and-email");
    expect(courseCard("brand-new-course")).toBe("default");
    expect(courseCard("../../etc/passwd")).toBe("default");
  });
});

/** The same digest as scripts/make-og-cards.py. */
const cardDigest = (title: string, summary: string): string =>
  createHash("sha256").update(`${title}\n${summary}`).digest("hex").slice(0, 16);

describe("course cards", () => {
  const { courses } = JSON.parse(
    readFileSync(resolve(__dirname, "../../../backend/content/academy.json"), "utf8"),
  ) as { courses: { slug: string; title: string; summary: string; status: string }[] };

  it.each(courses.filter((c) => c.status === "published"))(
    "$slug has a card drawn from its current title and summary",
    (course) => {
      // Failing? Run: python3 scripts/make-og-cards.py
      expect(manifest).toHaveProperty(
        `course-${course.slug}`,
        cardDigest(course.title, course.summary),
      );
    },
  );
});

describe("the card files", () => {
  it.each(OG_CARDS)("%s.png exists and is a 1200 x 630 PNG", (name) => {
    const file = readFileSync(resolve(__dirname, `../../public/og/${name}.png`));
    expect(file.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
    expect(file.readUInt32BE(16)).toBe(1200);
    expect(file.readUInt32BE(20)).toBe(630);
    expect(file.length).toBeLessThan(300 * 1024);
  });
});

describe("own profiles", () => {
  it("names a profile only once it exists, and only an https one", () => {
    expect(socialLinks({})).toEqual([]);
    expect(
      socialLinks({ youtube: " https://youtube.com/@mdl ", x: "javascript:alert(1)" }),
    ).toEqual([{ label: "YouTube", url: "https://youtube.com/@mdl" }]);
    const org = { name: "MDL", description: "d", location: "Kigali, Rwanda" };
    const graph = (sameAs: string[]) =>
      JSON.stringify(organizationJsonLd({ ...org, sameAs }, "https://x.rw"));
    expect(graph([])).not.toContain("sameAs");
    expect(graph(["https://youtube.com/@mdl"])).toContain('"sameAs":["https://youtube.com/@mdl"]');
  });
});

describe("canonical addresses", () => {
  it("writes one spelling per page, without query strings or a trailing slash", () => {
    expect(absoluteUrl("/", "https://x.rw")).toBe("https://x.rw/");
    expect(absoluteUrl("/courses/", "https://x.rw")).toBe("https://x.rw/courses");
    expect(absoluteUrl("/courses?level=1#a", "https://x.rw")).toBe("https://x.rw/courses");
    expect(absoluteUrl("about", "https://x.rw")).toBe("https://x.rw/about");
  });

  it("writes nothing without a site address", () => {
    expect(absoluteUrl("/about", "")).toBeUndefined();
    expect(canonicalLinks("/about", "")).toEqual([]);
    expect(canonicalLinks("/about", "https://x.rw")).toEqual([
      { rel: "canonical", href: "https://x.rw/about" },
    ]);
  });
});

describe("jsonLd and organizationJsonLd", () => {
  const org = { name: "MDL", description: "d", location: "Kigali, Rwanda" };

  it("cannot be closed early by a string inside the data", () => {
    const block = jsonLd({ name: "</script><script>alert(1)</script>" });
    expect(block.type).toBe("application/ld+json");
    expect(block.children).not.toContain("<");
    expect(JSON.parse(block.children)).toEqual({ name: "</script><script>alert(1)</script>" });
  });

  it("has no block without a site address", () => {
    expect(organizationJsonLd(org, "")).toBeUndefined();
  });

  it("states only what is set: no telephone, rating or address line is invented", () => {
    const text = JSON.stringify(organizationJsonLd({ ...org, email: "info@x.rw" }, "https://x.rw"));
    expect(text).toContain("info@x.rw");
    expect(text).not.toMatch(/telephone|aggregateRating|streetAddress|review/);
    expect(text).toContain('"@type":"Organization"');
    expect(text).toContain('"@type":"WebSite"');
    expect(text).not.toContain("SearchAction");
  });
});
