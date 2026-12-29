import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Lesson } from "./academy";
import { canSaveOffline, lessonKey, saveLesson, syncOffline } from "./offline";
import type { OfflineApi, OfflineStore, QueuedMark, SavedLesson, StoreName } from "./offline";
import { OFFLINE_DB, OFFLINE_FLAG, offlineMark, ownerTag, wipeOffline } from "./offline-flag";
import { offlineEnabled } from "./offline-worker";
import { searchGuides } from "./site-search";

const lesson = (over: Partial<Lesson> = {}): Lesson =>
  ({
    slug: "intro",
    title: "Intro",
    summary: "s",
    kind: "reading",
    body: [{ type: "paragraph", text: "Text." }],
    canTrackProgress: true,
    course: { slug: "c", title: "Course" },
    ...over,
  }) as Lesson;

function memoryStore() {
  const data = { lessons: new Map(), queue: new Map() } as Record<
    StoreName,
    Map<string, SavedLesson | QueuedMark>
  >;
  const store: OfflineStore = {
    all: async <T>(name: StoreName) => [...data[name].values()] as T[],
    put: async (name, row) => void data[name].set(row.key, row),
    delete: async (name, key) => void data[name].delete(key),
  };
  return { data, store };
}

const HOUR = 60 * 60_000;
const later = () => Date.now() + 2 * HOUR;
const mark: QueuedMark = { key: "c/intro", owner: "me", course: "c", lesson: "intro" };

const api = (over: Partial<OfflineApi> = {}): OfflineApi => ({
  lesson: async () => ({ ok: true, data: { lesson: lesson() } }),
  saveProgress: async () => ({ ok: true, data: {} }),
  ...over,
});

const deleteDatabase = vi.fn();
beforeEach(() => {
  localStorage.clear();
  deleteDatabase.mockClear();
  vi.stubGlobal("indexedDB", { deleteDatabase });
});

describe("offline copies (R2)", () => {
  it("offers only readable lessons to people taking the course", () => {
    expect(canSaveOffline(lesson())).toBe(true);
    expect(canSaveOffline(lesson({ kind: "quiz" }))).toBe(false);
    expect(canSaveOffline(lesson({ canTrackProgress: false }))).toBe(false);
    expect(canSaveOffline(lesson({ kind: "video", body: [] }))).toBe(false);
  });

  it("keeps no video, address or account data", async () => {
    const { data, store } = memoryStore();
    const video = { provider: "youtube", videoId: "abcdefghijk", durationSec: 5 } as const;
    await saveLesson("me", "c", lesson({ kind: "video", video }), store);
    expect(JSON.stringify([...data.lessons.values()])).not.toContain("abcdefghijk");
    expect(await ownerTag("A@x.rw ")).toBe(await ownerTag("a@x.rw"));
    expect(await ownerTag("a@x.rw")).not.toContain("@");
  });

  it("wipes on demand, only when there is something to wipe", async () => {
    wipeOffline();
    expect(deleteDatabase).not.toHaveBeenCalled();
    await saveLesson("me", "c", lesson(), memoryStore().store);
    wipeOffline();
    expect(deleteDatabase).toHaveBeenCalledWith(OFFLINE_DB);
    expect(offlineMark()).toBeNull();
  });

  it("removes everything when the copies belong to someone else", async () => {
    const { store } = memoryStore();
    await saveLesson("them", "c", lesson(), store);
    await store.put("queue", { ...mark, owner: "them" });
    const saveProgress = vi.fn();
    await syncOffline("me", api({ saveProgress }), store);
    expect(deleteDatabase).toHaveBeenCalled();
    expect(saveProgress).not.toHaveBeenCalled();
  });

  it("sends waiting marks, and keeps them while the network fails", async () => {
    const { data, store } = memoryStore();
    await saveLesson("me", "c", lesson(), store);
    await store.put("queue", mark);
    const offline = api({ saveProgress: async () => ({ ok: false, reason: "network" }) });
    expect(await syncOffline("me", offline, store)).toBe(0);
    expect(data.queue.size).toBe(1);
    expect(await syncOffline("me", api(), store)).toBe(1);
    expect(data.queue.size).toBe(0);
  });

  it.each([
    ["locked", { ok: false, reason: "forbidden" }],
    ["gone", { ok: false, reason: "rejected", status: 404, code: "NOT_FOUND", problems: [] }],
    ["withdrawn preview", { ok: true, data: { lesson: lesson({ canTrackProgress: false }) } }],
  ] as const)("removes a lesson the learner can no longer open (%s)", async (_name, answer) => {
    const { data, store } = memoryStore();
    await saveLesson("me", "c", lesson(), store);
    await syncOffline("me", api({ lesson: async () => answer as never }), store, later);
    expect(data.lessons.size).toBe(0);
  });

  it("keeps a copy through network trouble, but not for more than 30 days", async () => {
    const { data, store } = memoryStore();
    await saveLesson("me", "c", lesson(), store);
    const down = api({ lesson: async () => ({ ok: false, reason: "network" }) });
    await syncOffline("me", down, store, later);
    expect(data.lessons.has(lessonKey("c", "intro"))).toBe(true);
    await syncOffline("me", down, store, () => Date.now() + 31 * 24 * HOUR);
    expect(data.lessons.size).toBe(0);
  });

  it("does not write a copy back after a sign-out happened during a check", async () => {
    const { data, store } = memoryStore();
    await saveLesson("me", "c", lesson(), store);
    const signOutMidway = api({
      lesson: async () => {
        wipeOffline();
        data.lessons.clear();
        return { ok: true, data: { lesson: lesson() } };
      },
    });
    await syncOffline("me", signOutMidway, store, later);
    expect(data.lessons.size).toBe(0);
  });

  it("uses the same names as the offline reader and caches nothing personal", () => {
    const read = (f: string) => readFileSync(resolve(__dirname, "../../public", f), "utf8");
    const reader = read("offline.js");
    expect(reader).toContain(`"${OFFLINE_DB}"`);
    expect(reader).toContain(`"${OFFLINE_FLAG}"`);
    expect(reader).not.toMatch(/innerHTML|insertAdjacentHTML|document\.write/);
    const worker = read("sw.js");
    expect(worker).not.toContain("/api");
    expect(JSON.parse(read("offline-config.json"))).toEqual({ enabled: true });
  });

  it("reads the off switch, and changes nothing when it cannot", async () => {
    const answer = (body: string, status = 200) =>
      vi.fn().mockResolvedValue(new Response(body, { status })) as unknown as typeof fetch;
    expect(await offlineEnabled(answer('{"enabled":false}'))).toBe(false);
    expect(await offlineEnabled(answer('{"enabled":true}'))).toBe(true);
    expect(await offlineEnabled(answer("nope", 404))).toBeUndefined();
    expect(await offlineEnabled(vi.fn().mockRejectedValue(new Error("offline")) as never)).toBe(
      undefined,
    );
  });
});

describe("guide search (R1)", () => {
  it("needs every word and treats symbols as text", () => {
    expect(searchGuides("email").length).toBeGreaterThan(0);
    expect(searchGuides("email zzzz")).toEqual([]);
    expect(searchGuides(".*")).toEqual([]);
  });
});
