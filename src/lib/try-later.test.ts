import { describe, expect, it } from "vitest";
import { TRY_LATER_HEADER, applyTryLater } from "./try-later";

describe("applyTryLater", () => {
  it("turns a marked page into a 503 that asks to be retried, and hides the marker", async () => {
    const out = applyTryLater(new Response("page", { headers: { [TRY_LATER_HEADER]: "1" } }));
    expect(out.status).toBe(503);
    expect(out.headers.get("retry-after")).toBe("120");
    expect(out.headers.get("cache-control")).toBe("no-store");
    expect(out.headers.has(TRY_LATER_HEADER)).toBe(false);
    await expect(out.text()).resolves.toBe("page");
  });

  it("leaves every other response alone", () => {
    const plain = new Response("x");
    expect(applyTryLater(plain)).toBe(plain);
  });
});
