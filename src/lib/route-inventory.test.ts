/**
 * The route inventory the SEO guide asks for (docs/25, Sprint 11): every route file has an indexability decision,
 * and the decision cannot drift. A new page that is neither listed as public nor marked noindex fails here, so a
 * private screen can never reach the sitemap and a public page can never be forgotten.
 */
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { DYNAMIC_ROUTES, STATIC_PUBLIC_PAGES } from "./sitemap";

const DIR = resolve(__dirname, "../routes");
const INFRASTRUCTURE = new Set(["__root", "sitemap[.]xml", "robots[.]txt", "indexnow-key[.]txt"]);

const files = readdirSync(DIR)
  .filter((f) => f.endsWith(".tsx"))
  .map((f) => f.replace(/\.tsx$/, ""));

const source = (name: string): string => readFileSync(resolve(DIR, `${name}.tsx`), "utf8");
const isPrivate = (name: string): boolean =>
  // A record page is public by declaration, although it marks some records (closed, unknown) noindex.
  !(DYNAMIC_ROUTES as readonly string[]).includes(name) &&
  (name === "admin" ||
    name.startsWith("admin.") || // the admin layout route (admin.tsx) marks the whole console noindex
    /authHead\(|noindex/.test(source(name)));

/** `courses.index` -> `/courses`, `about` -> `/about`, `index` -> `/`. Dynamic routes keep their `$` segments. */
function pathOf(name: string): string {
  const parts = name.split(".").filter((p, i, all) => !(p === "index" && i === all.length - 1));
  return `/${parts.join("/")}`.replace(/_(?=\/|$)/g, "");
}

const publicFiles = files.filter((f) => !INFRASTRUCTURE.has(f) && !isPrivate(f));

describe("route inventory", () => {
  it("finds the route files", () => {
    expect(files.length).toBeGreaterThan(40);
  });

  it("the admin console is noindex through its layout route", () => {
    expect(source("admin")).toMatch(/authHead\(/);
  });

  it("every indexable route is either a listed public page or a dynamic public route", () => {
    const listed = new Set<string>(STATIC_PUBLIC_PAGES);
    const dynamic = new Set<string>(DYNAMIC_ROUTES);
    const unexplained = publicFiles.filter((f) => !listed.has(pathOf(f)) && !dynamic.has(f));
    expect(unexplained).toEqual([]);
  });

  it("every listed public page has a route that is not noindex", () => {
    const real = new Set(publicFiles.map(pathOf));
    const missing = STATIC_PUBLIC_PAGES.filter((p) => !real.has(p));
    expect(missing).toEqual([]);
  });

  it("every indexable route sets its canonical address", () => {
    const without = publicFiles.filter((f) => !source(f).includes("canonicalLinks("));
    expect(without).toEqual([]);
  });

  it("every indexable route sets a title and a description of its own", () => {
    const weak = publicFiles.filter((f) => {
      const text = source(f);
      return (
        !/title:|\{ title \}/.test(text) ||
        !/name: "description"|description:|portfolioCopy/.test(text)
      );
    });
    expect(weak).toEqual([]);
  });

  it("no page that needs a person signed in is in the sitemap", () => {
    const privatePaths = new Set(files.filter(isPrivate).map(pathOf));
    const leaked = STATIC_PUBLIC_PAGES.filter((p) => privatePaths.has(p));
    expect(leaked).toEqual([]);
  });
});
