/**
 * Self-hosted fonts (docs/25, Sprint 15, P1): the page makes no third-party request for type, the files are real
 * WOFF2 and stay small, the stylesheet and the preload agree, and the licences travel with the files.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { basename, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { FIRST_PAINT_FONTS } from "./fonts";
import { buildCsp } from "./security-headers";

const SRC = resolve(__dirname, "..");
const css = readFileSync(resolve(SRC, "styles.css"), "utf8");
const root = readFileSync(resolve(SRC, "routes/__root.tsx"), "utf8");

/** Family, weight and file of every @font-face that points at a file in src/assets/fonts. */
const faces = [
  ...css.matchAll(
    /@font-face\s*{[^}]*?font-family:\s*"([^"]+)";[^}]*?font-weight:\s*(\d+);[^}]*?src:\s*url\("\.\/assets\/fonts\/([^"]+)"\)/g,
  ),
].map((m) => ({ family: m[1] as string, weight: Number(m[2]), file: m[3] as string }));

describe("self-hosted fonts", () => {
  it("declares two weights of Onest and two of Unbounded, each from a file that exists", () => {
    expect(faces.map((f) => `${f.family} ${String(f.weight)}`).sort()).toEqual([
      "Onest 400",
      "Onest 600",
      "Unbounded 600",
      "Unbounded 700",
    ]);
    for (const face of faces)
      expect(existsSync(resolve(SRC, "assets/fonts", face.file))).toBe(true);
  });

  it("serves real WOFF2 files and keeps the four of them under 90 KB together", () => {
    let total = 0;
    for (const face of faces) {
      const path = resolve(SRC, "assets/fonts", face.file);
      expect(readFileSync(path).subarray(0, 4).toString("latin1")).toBe("wOF2");
      total += statSync(path).size;
    }
    expect(total / 1024).toBeLessThan(90);
  });

  it("swaps in the web font instead of hiding text while it loads", () => {
    const blocks = css.match(/@font-face\s*{[^}]*}/g) ?? [];
    expect(blocks.length).toBeGreaterThanOrEqual(4);
    for (const block of blocks) {
      const family = /font-family:\s*"([^"]+)"/.exec(block)?.[1] ?? "";
      if (/Fallback$/.test(family)) continue;
      expect(block, family).toMatch(/font-display:\s*swap/);
      expect(block, family).toMatch(/unicode-range:/);
    }
  });

  it("sizes a fallback face for each family so the swap does not move the page", () => {
    for (const family of ["Onest Fallback", "Unbounded Fallback"]) {
      const block = (css.match(/@font-face\s*{[^}]*}/g) ?? []).find((b) =>
        b.includes(`"${family}"`),
      );
      expect(block, family).toBeDefined();
      for (const descriptor of ["size-adjust", "ascent-override", "descent-override"])
        expect(block, `${family} ${descriptor}`).toContain(descriptor);
    }
    expect(css).toMatch(/--font-sans:\s*"Onest",\s*"Onest Fallback"/);
    expect(css).toMatch(/--font-display:\s*"Unbounded",\s*"Unbounded Fallback"/);
  });

  it("requests nothing from another site: no remote stylesheet, @import or font address", () => {
    expect(css).not.toMatch(/@import\s+(url\()?["']?https?:/);
    expect(css).not.toMatch(/url\(\s*["']?(https?:)?\/\//);
    expect(root).not.toContain("fonts.googleapis.com");
    expect(root).not.toContain("fonts.gstatic.com");
    expect(root).not.toMatch(/rel:\s*"preconnect"/);
  });

  it("preloads exactly the body face and the heading face, and they are declared in the stylesheet", () => {
    expect(FIRST_PAINT_FONTS).toHaveLength(2);
    const names = FIRST_PAINT_FONTS.map((url) => basename(url.split("?")[0] as string));
    expect(names.map((n) => n.replace(/-[A-Za-z0-9_-]{8}(?=\.woff2$)/, ""))).toEqual([
      "onest-latin-400.woff2",
      "unbounded-latin-600.woff2",
    ]);
    for (const name of names)
      expect(css).toContain(name.replace(/-[A-Za-z0-9_-]{8}\.woff2$/, ".woff2"));
  });

  it("sends the preload in anonymous CORS mode, as fonts are fetched", () => {
    expect(root).toContain('rel: "preload"');
    expect(root).toContain('as: "font"');
    expect(root).toContain('type: "font/woff2"');
    expect(root).toContain('crossOrigin: "anonymous"');
  });

  it("ships the licence of each family next to its files", () => {
    for (const file of ["LICENSE-Onest-OFL.txt", "LICENSE-Unbounded-OFL.txt"]) {
      expect(readFileSync(resolve(SRC, "assets/fonts", file), "utf8")).toContain(
        "SIL OPEN FONT LICENSE Version 1.1",
      );
    }
  });
});

describe("Content Security Policy after self-hosting", () => {
  const csp = buildCsp("https://api.example.rw", "abc");
  const directive = (name: string) => csp.split("; ").find((d) => d.startsWith(`${name} `)) ?? "";

  it("allows fonts and stylesheets from this site only", () => {
    expect(directive("font-src")).toBe("font-src 'self'");
    expect(directive("style-src")).toBe("style-src 'self' 'unsafe-inline'");
    expect(csp).not.toContain("fonts.googleapis.com");
    expect(csp).not.toContain("fonts.gstatic.com");
  });

  it("names no third party outside the two the product needs", () => {
    const hosts = new Set([...csp.matchAll(/https:\/\/([a-z0-9.-]+)/g)].map((m) => m[1] as string));
    // The API, the no-cookie YouTube frame and its thumbnails; nothing else without a decision recorded in an ADR.
    expect([...hosts].sort()).toEqual([
      "api.example.rw",
      "i.ytimg.com",
      "www.youtube-nocookie.com",
    ]);
  });
});
