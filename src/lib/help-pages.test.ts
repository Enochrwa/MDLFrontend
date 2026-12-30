import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { PAGES, SITE, renderHelp, slug } from "../../scripts/build-help.mjs";
import { helpEntries, STATIC_PUBLIC_PAGES } from "./sitemap";

const file = (name: string) => resolve(__dirname, "../../public", name);
const pages = renderHelp();
/** Live addresses the help pages may use beyond the sitemap: signed-in pages and forms, each with a route file. */
const ALSO_REAL: Record<string, string> = {
  "/register": "register.tsx",
  "/login": "login.tsx",
  "/forgot-password": "forgot-password.tsx",
  "/resend-verification": "resend-verification.tsx",
  "/account": "account.tsx",
  "/account/internships": "account_.internships.tsx",
  "/account/organisations": "account_.organisations.tsx",
  "/organisation": "organisation.tsx",
  "/learning": "learning.tsx",
  "/notices": "notices.tsx",
  "/invite": "invite.tsx",
  "/members": "members.index.tsx",
  "/search": "search.tsx",
  "/supervisor": "supervisor.tsx",
};

describe("help pages", () => {
  it("are up to date with docs/help (run: node scripts/build-help.mjs)", () => {
    for (const [name, html] of pages) {
      expect(readFileSync(file(`docs/${name}`), "utf8"), name).toBe(html);
    }
  });

  it("link only to pages, sections and pictures that exist", () => {
    for (const [name, html] of pages) {
      for (const [, url = ""] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
        const [path = "", anchor] = url.split("#");
        if (url.startsWith(SITE)) {
          const route = new URL(url).pathname;
          if (route.startsWith("/docs/") || route === "/offline.html") {
            expect(existsSync(file(route.slice(1))) || pages.has(route.slice(6)), url).toBe(true);
          } else if (ALSO_REAL[route]) {
            expect(existsSync(resolve(__dirname, "../routes", ALSO_REAL[route])), url).toBe(true);
          } else {
            const guide = route.startsWith("/guides/");
            expect(guide || (STATIC_PUBLIC_PAGES as readonly string[]).includes(route), url).toBe(
              true,
            );
          }
          continue;
        }
        const local = path.startsWith("/") ? path.slice(1) : `docs/${path || name}`;
        expect(existsSync(file(local)), `${name}: ${url}`).toBe(true);
        if (anchor) {
          const target = pages.get(path || name) ?? "";
          expect(target, `${name}: ${url}`).toContain(`id="${slug(anchor)}"`);
        }
      }
    }
  });

  it("are all listed in the sitemap", () => {
    expect(helpEntries().map((e) => e.path)).toEqual(PAGES.map((p) => `/docs/${p}.html`));
  });
});
