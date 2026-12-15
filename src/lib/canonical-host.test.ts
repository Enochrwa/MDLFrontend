import { describe, expect, it } from "vitest";
import { canonicalRedirect, robotsTagFor } from "./canonical-host";

const SITE = "https://mindsdigitallegacy.co.rw";
const LEGACY = "mindsdigitallegacy.labsenoch.workers.dev, mindsdigitallegacy-sigma.vercel.app";

describe("canonicalRedirect", () => {
  it("sends an old address to the same page on the custom domain", () => {
    expect(
      canonicalRedirect(
        "https://mindsdigitallegacy.labsenoch.workers.dev/courses?x=1",
        SITE,
        LEGACY,
      ),
    ).toBe("https://mindsdigitallegacy.co.rw/courses?x=1");
    expect(canonicalRedirect("https://mindsdigitallegacy-sigma.vercel.app/", SITE, LEGACY)).toBe(
      "https://mindsdigitallegacy.co.rw/",
    );
  });

  it("always sends www to the bare domain", () => {
    expect(canonicalRedirect("https://www.mindsdigitallegacy.co.rw/login", SITE, undefined)).toBe(
      "https://mindsdigitallegacy.co.rw/login",
    );
  });

  it("leaves the custom domain, preview addresses and localhost alone", () => {
    expect(canonicalRedirect("https://mindsdigitallegacy.co.rw/", SITE, LEGACY)).toBeUndefined();
    expect(
      canonicalRedirect("https://mdl-git-feature-enochrwa.vercel.app/", SITE, LEGACY),
    ).toBeUndefined();
    expect(canonicalRedirect("http://localhost:3000/", SITE, LEGACY)).toBeUndefined();
  });

  it("never redirects the /api forwarder", () => {
    expect(
      canonicalRedirect(
        "https://mindsdigitallegacy.labsenoch.workers.dev/api/v1/health",
        SITE,
        LEGACY,
      ),
    ).toBeUndefined();
  });

  it("does nothing without a valid site address", () => {
    expect(canonicalRedirect("https://www.example.rw/", undefined, LEGACY)).toBeUndefined();
    expect(canonicalRedirect("https://www.example.rw/", "example.rw", LEGACY)).toBeUndefined();
  });
});

describe("robotsTagFor", () => {
  const site = "https://mindsdigitallegacy.co.rw";

  it("sends nothing on the official address", () => {
    expect(robotsTagFor("https://mindsdigitallegacy.co.rw/about", site)).toBeUndefined();
  });

  it("keeps a preview or old address out of search results", () => {
    expect(robotsTagFor("https://mdl-git-feat-x-enochrwa.vercel.app/", site)).toBe(
      "noindex, nofollow",
    );
    expect(robotsTagFor("https://mindsdigitallegacy.labsenoch.workers.dev/", site)).toBe(
      "noindex, nofollow",
    );
  });

  it("never hides local development, or anything when no site address is set", () => {
    expect(robotsTagFor("http://localhost:3000/", site)).toBeUndefined();
    expect(robotsTagFor("http://127.0.0.1:3000/", site)).toBeUndefined();
    expect(robotsTagFor("https://anything.example/", undefined)).toBeUndefined();
    expect(robotsTagFor("https://anything.example/", "http://not-https.example")).toBeUndefined();
  });
});
