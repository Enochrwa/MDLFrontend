import { QueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { continueWith } from "./learning";
import type { Enrolled } from "./learning";
import { noticePath, noticeText } from "./notices";
import { loadProviders } from "./providers-loader";
import { resumeAt } from "./resume";
import { THEME_KEY, THEME_SCRIPT, currentTheme, setTheme, watchTheme } from "./theme";

const prefersDark = (dark: boolean) =>
  vi.stubGlobal(
    "matchMedia",
    vi.fn(() => ({ matches: dark, addEventListener() {}, removeEventListener() {} })),
  );

afterEach(() => {
  window.localStorage.clear();
  document.documentElement.classList.remove("dark");
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("U1 carry on learning", () => {
  const item = (
    slug: string,
    status: "active" | "completed",
    lesson: boolean,
    state: "locked" | "unlocked" = "unlocked",
  ) =>
    ({
      course: { slug },
      enrolment: {
        status,
        access: { state },
        ...(lesson ? { continueLesson: { slug: "l", title: "L" } } : {}),
      },
    }) as Enrolled;

  it("takes the first unfinished course that has a next lesson", () => {
    const items = [
      item("done", "completed", true),
      item("empty", "active", false),
      item("locked", "active", true, "locked"),
      item("go", "active", true),
    ];
    expect(continueWith(items)?.course.slug).toBe("go");
    expect(continueWith([item("done", "completed", true)])).toBeUndefined();
  });
});

describe("U2 resume position", () => {
  it("resumes a saved position and ignores the last ten seconds", () => {
    expect(resumeAt(95.7, 600)).toBe(95);
    expect(resumeAt(590, 600)).toBe(0);
    expect(resumeAt(589, 600)).toBe(589);
  });
  it("starts at the beginning when nothing sensible is saved", () => {
    for (const saved of [undefined, 0, -3, Number.NaN]) expect(resumeAt(saved, 600)).toBe(0);
  });
});

describe("U3 theme", () => {
  // The same text the browser runs from <head>.
  const boot = () => new Function(THEME_SCRIPT)() as unknown;
  const isDark = () => document.documentElement.classList.contains("dark");

  it.each([
    [null, false, false],
    [null, true, true],
    ["light", true, false],
    ["dark", false, true],
    ["rubbish", true, true],
  ])("saved %s on a dark device %s paints dark %s", (saved, device, dark) => {
    prefersDark(device);
    if (saved) window.localStorage.setItem(THEME_KEY, saved);
    boot();
    expect(isDark()).toBe(dark);
  });

  it("still paints when storage is blocked", () => {
    prefersDark(true);
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    boot();
    expect(isDark()).toBe(true);
  });

  it("applies and remembers a choice, and tells the control", () => {
    prefersDark(false);
    const changed = vi.fn();
    const stop = watchTheme(changed);
    setTheme("dark");
    expect([isDark(), currentTheme(), changed.mock.calls.length]).toEqual([true, "dark", 1]);
    setTheme("system");
    expect(isDark()).toBe(false);
    stop();
  });
});

describe("U4 notices", () => {
  it("only follows paths on this site", () => {
    expect(noticePath("/courses/a/learn/b")).toBe("/courses/a/learn/b");
    for (const bad of ["//evil.example", "https://evil.example", "/\\evil.example", ""])
      expect(noticePath(bad)).toBe("/learning");
  });
  it("words an unknown kind without failing", () => {
    expect(noticeText("certificate_issued")).toBe("Your certificate is ready");
    expect(noticeText("toString")).toBe("You have an update");
  });
});

describe("U5 providers before first paint", () => {
  const providers = [{ id: "google" }];

  it("returns what the server read", async () => {
    const load = vi.fn(async () => ({ state: "ok" as const, data: providers, updatedAt: 1 }));
    await expect(loadProviders(new QueryClient(), 1000, load as never)).resolves.toBe(providers);
  });
  it("does not hold the page back for a sleeping API", async () => {
    const load = vi.fn(() => new Promise<never>(() => {}));
    await expect(loadProviders(new QueryClient(), 10, load)).resolves.toBeUndefined();
  });
  it("leaves it to the browser when the read fails", async () => {
    const load = vi.fn(async () => ({ state: "unavailable" as const }));
    await expect(loadProviders(new QueryClient(), 1000, load)).resolves.toBeUndefined();
  });
});
