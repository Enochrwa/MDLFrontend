import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import {
  FRESH_MS,
  STALE_MS,
  createServerReader,
  fetchPublic,
  firstOrigin,
  loadPublic,
} from "./public-api";
import type { PublicRead } from "./public-api";

const answer = (status: number, body: unknown) =>
  Promise.resolve({ ok: status < 300, status, json: () => Promise.resolve(body) });

describe("fetchPublic", () => {
  it("sends no cookie or other identity", async () => {
    let sent: RequestInit | undefined;
    await fetchPublic("https://api.example/x", (_url, init) => {
      sent = init;
      return answer(200, {});
    });
    expect(sent?.headers).toEqual({ Accept: "application/json" });
    expect(sent).not.toHaveProperty("credentials");
  });

  it("believes 'no such record' only in the API's own words", async () => {
    const envelope = { error: { code: "NOT_FOUND" } };
    await expect(fetchPublic("u", () => answer(404, envelope))).resolves.toEqual({
      state: "missing",
    });
    // A wrong API address answering 404 must not turn every page into a 404.
    await expect(fetchPublic("u", () => answer(404, "Not Found"))).resolves.toEqual({
      state: "unavailable",
    });
  });

  it("treats errors, rate limits and dropped connections as passing problems", async () => {
    for (const fetcher of [
      () => answer(500, { error: { code: "INTERNAL" } }),
      () => answer(429, { error: { code: "RATE_LIMITED" } }),
      () => Promise.reject(new Error("down")),
    ])
      await expect(fetchPublic("u", fetcher)).resolves.toEqual({ state: "unavailable" });
  });
});

describe("createServerReader", () => {
  it("does nothing without an API address", async () => {
    const read = createServerReader("", () => Promise.reject(new Error("must not be called")));
    await expect(read("/courses")).resolves.toEqual({ state: "skipped" });
  });

  it("caches briefly, stands in during an outage, and forgets a removed record", async () => {
    let time = 0;
    let reply = () => answer(200, { n: 1 });
    let calls = 0;
    const read = createServerReader(
      "https://api.example",
      () => {
        calls += 1;
        return reply();
      },
      () => time,
    );
    await read("/courses/a");
    await read("/courses/a");
    expect(calls).toBe(1);

    time = FRESH_MS + 1;
    reply = () => Promise.reject(new Error("asleep"));
    await expect(read("/courses/a")).resolves.toMatchObject({ state: "ok", fetchedAt: 0 });

    time = STALE_MS + 1;
    await expect(read("/courses/a")).resolves.toEqual({ state: "unavailable" });

    reply = () => answer(404, { error: { code: "NOT_FOUND" } });
    await expect(read("/courses/a")).resolves.toEqual({ state: "missing" });
    reply = () => Promise.reject(new Error("asleep"));
    await expect(read("/courses/a")).resolves.toEqual({ state: "unavailable" });
  });
});

describe("loadPublic", () => {
  const ok = (): Promise<PublicRead> =>
    Promise.resolve({ state: "ok", data: { course: "c" }, fetchedAt: 7 });

  it("stores the shaped answer under the page's own query key", async () => {
    const client = new QueryClient();
    const shape = (body: unknown) => (body as { course: string }).course;
    await expect(loadPublic(client, ["course", "a"], "/x", shape, ok)).resolves.toEqual({
      state: "ok",
      data: "c",
      updatedAt: 7,
    });
    expect(client.getQueryData(["course", "a"])).toBe("c");
  });

  it("leaves no failed entry behind for the page to draw", async () => {
    const client = new QueryClient();
    const result = await loadPublic(
      client,
      ["course", "a"],
      "/x",
      (b) => b,
      () => Promise.resolve({ state: "unavailable" }),
    );
    expect(result).toEqual({ state: "unavailable" });
    expect(client.getQueryState(["course", "a"])).toBeUndefined();
  });
});

describe("firstOrigin", () => {
  it("takes the first real address and drops a trailing slash", () => {
    expect(firstOrigin(undefined, "", "nonsense", "https://api.example/", "https://b")).toBe(
      "https://api.example",
    );
    expect(firstOrigin()).toBe("");
  });
});
