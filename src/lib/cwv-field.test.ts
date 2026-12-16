/** The monthly field-data helper (docs/25, Sprint 15, P4): reads Google's figures, never invents any. */
import { describe, expect, it } from "vitest";
import { formatLine, report, summarize } from "../../scripts/cwv-field.mjs";

const good = {
  metrics: {
    LARGEST_CONTENTFUL_PAINT_MS: { percentile: 2100, category: "FAST" },
    INTERACTION_TO_NEXT_PAINT: { percentile: 90, category: "FAST" },
    CUMULATIVE_LAYOUT_SHIFT_SCORE: { percentile: 2, category: "FAST" },
  },
};

describe("summarize", () => {
  it("reads the three vitals and converts the CLS that the API reports times one hundred", () => {
    const rows = summarize(good);
    expect(rows?.map((r) => r.text)).toEqual(["LCP 2.1 s", "INP 90 ms", "CLS 0.02"]);
    expect(rows?.every((r) => r.ok)).toBe(true);
  });

  it("flags a metric over the guide's limit and keeps the ones that pass", () => {
    const rows = summarize({
      metrics: { ...good.metrics, LARGEST_CONTENTFUL_PAINT_MS: { percentile: 3400 } },
    });
    expect(rows?.filter((r) => !r.ok).map((r) => r.label)).toEqual(["LCP"]);
  });

  it("treats exactly the limit as good (the guide says 2.5 s or less)", () => {
    const rows = summarize({ metrics: { LARGEST_CONTENTFUL_PAINT_MS: { percentile: 2500 } } });
    expect(rows?.[0]?.ok).toBe(true);
  });

  it("returns null, not zeros, when Google has no field data", () => {
    expect(summarize(undefined)).toBeNull();
    expect(summarize({})).toBeNull();
    expect(summarize({ metrics: {} })).toBeNull();
    expect(summarize({ metrics: { LARGEST_CONTENTFUL_PAINT_MS: {} } })).toBeNull();
  });
});

describe("formatLine", () => {
  it("states the verdict", () => {
    expect(formatLine("site", summarize(good))).toBe(
      "site: LCP 2.1 s, INP 90 ms, CLS 0.02 (all good)",
    );
    const slow = summarize({ metrics: { INTERACTION_TO_NEXT_PAINT: { percentile: 350 } } });
    expect(formatLine("/about", slow)).toBe("/about: INP 350 ms (failing: INP)");
  });

  it("says plainly when there is nothing to report", () => {
    expect(formatLine("/about", null)).toMatch(/no field data yet/);
  });
});

describe("report", () => {
  it("asks for mobile, once per address, and reports the site once", async () => {
    const asked: string[] = [];
    const fetchImpl = (async (input: string) => {
      asked.push(input);
      return {
        ok: true,
        json: async () => ({ originLoadingExperience: good, loadingExperience: {} }),
      };
    }) as unknown as typeof fetch;
    const lines = await report(["https://x.rw/", "https://x.rw/about"], { fetchImpl });
    expect(asked).toHaveLength(2);
    expect(asked.every((u) => u.includes("strategy=mobile"))).toBe(true);
    expect(lines).toEqual([
      "whole site (origin): LCP 2.1 s, INP 90 ms, CLS 0.02 (all good)",
      expect.stringMatching(/^\/: no field data/),
      expect.stringMatching(/^\/about: no field data/),
    ]);
  });

  it("fails loudly on a bad answer instead of reporting nothing", async () => {
    const fetchImpl = (async () => ({ ok: false, status: 429 })) as unknown as typeof fetch;
    await expect(report(["https://x.rw/"], { fetchImpl })).rejects.toThrow(/429/);
  });
});
