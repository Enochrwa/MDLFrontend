/**
 * Images (docs/25, Sprint 15, P2): every image reserves its space, defers itself unless it is on screen at the
 * first paint, and the logos are sent in the size and format that fits.
 */
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LOGOS } from "./logos";
import { ResponsiveLogo } from "./ResponsiveLogo";

const SRC = resolve(__dirname, "../..");

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory()
      ? walk(p)
      : /\.tsx$/.test(p) && !/\.test\.tsx$/.test(p)
        ? [p]
        : [];
  });
}

describe("every image in the app", () => {
  const tags = walk(SRC).flatMap((file) =>
    (readFileSync(file, "utf8").match(new RegExp("<" + "img\\b[^>]*>", "gs")) ?? []).map((tag) => ({
      file: file.slice(SRC.length + 1),
      tag,
    })),
  );

  it("finds the images this test is about", () => {
    expect(tags.length).toBeGreaterThanOrEqual(6);
  });

  it("has width and height, so the browser reserves the space (no layout shift)", () => {
    const missing = tags.filter(({ tag }) => !/\bwidth=/.test(tag) || !/\bheight=/.test(tag));
    expect(missing.map((m) => m.file)).toEqual([]);
  });

  it("decodes off the main thread and says whether it loads now or later", () => {
    const missing = tags.filter(
      ({ tag }) => !/\bdecoding="async"/.test(tag) || !/\bloading=/.test(tag),
    );
    expect(missing.map((m) => m.file)).toEqual([]);
  });

  it("is never lazy and high priority at once (the browser would ignore the priority)", () => {
    expect(
      tags.filter(({ tag }) => /loading="lazy"/.test(tag) && /fetchPriority/.test(tag)),
    ).toEqual([]);
  });
});

describe("ResponsiveLogo", () => {
  it("offers AVIF, then WebP, then the PNG, with the two widths of each", () => {
    const { container } = render(<ResponsiveLogo logo="wordmark" alt="MDL" sizes="102px" />);
    const sources = [...container.querySelectorAll("source")];
    expect(sources.map((s) => s.getAttribute("type"))).toEqual(["image/avif", "image/webp"]);
    for (const s of sources) {
      expect(s.getAttribute("sizes")).toBe("102px");
      expect(s.getAttribute("srcset")?.match(/ \d+w/g)).toEqual([" 204w", " 408w"]);
    }
    const img = container.querySelector("img");
    expect(img?.getAttribute("src")).toMatch(/mdl-wordmark\.png/);
    expect(img?.getAttribute("alt")).toBe("MDL");
    expect(img?.getAttribute("width")).toBe("640");
    expect(img?.getAttribute("height")).toBe("227");
  });

  it("fetches a logo at once, and first, only when told it is on screen at the first paint", () => {
    const eager = render(<ResponsiveLogo logo="wordmark" alt="MDL" sizes="102px" priority />);
    const img = eager.container.querySelector("img");
    expect(img?.getAttribute("loading")).toBe("eager");
    expect(img?.getAttribute("fetchpriority")).toBe("high");
    eager.unmount();
    const lazy = render(<ResponsiveLogo logo="full" alt="x" sizes="134px" />);
    const later = lazy.container.querySelector("img");
    expect(later?.getAttribute("loading")).toBe("lazy");
    expect(later?.hasAttribute("fetchpriority")).toBe(false);
    expect(later?.getAttribute("decoding")).toBe("async");
  });

  it("points at files that exist, and each file's name says its width", () => {
    for (const logo of Object.values(LOGOS)) {
      for (const [url, width] of [...logo.avif, ...logo.webp]) {
        const name = basename(url.split("?")[0] as string);
        expect(name).toContain(`-${String(width)}.`);
        expect(existsSync(resolve(SRC, "assets/brand", name)), name).toBe(true);
      }
    }
  });

  it("never offers a width larger than the original, so nothing is enlarged", () => {
    for (const logo of Object.values(LOGOS)) {
      for (const [, width] of [...logo.avif, ...logo.webp])
        expect(width).toBeLessThanOrEqual(logo.width);
    }
  });

  it("keeps the small copies small: each is a fraction of the original PNG", () => {
    for (const [name, logo] of [
      ["mdl-wordmark.png", LOGOS.wordmark],
      ["mdl-logo-full.png", LOGOS.full],
    ] as const) {
      const original = statSync(resolve(SRC, "assets", name)).size;
      const smallest = Math.min(
        ...[...logo.avif, ...logo.webp].map(
          ([url]) =>
            statSync(resolve(SRC, "assets/brand", basename(url.split("?")[0] as string))).size,
        ),
      );
      expect(smallest).toBeLessThan(original / 2);
    }
  });
});
