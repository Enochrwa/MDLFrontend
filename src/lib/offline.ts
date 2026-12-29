/**
 * Lessons the learner chose to keep for reading without a connection (Sprint 23, R2, ADR 0027).
 * Text and transcript only: no video, no quiz, no account data. public/offline.js reads the same database, so
 * the names and field names here are a contract with it.
 */
import type { Lesson } from "./academy";
import type { ApiResult } from "./api";
import { OFFLINE_DB, markOffline, offlineMark, wipeOffline } from "./offline-flag";

/** A copy not confirmed against the server for this long is deleted, so lost access cannot last for ever. */
export const MAX_AGE_MS = 30 * 24 * 60 * 60_000;
const RECHECK_MS = 60 * 60_000;

export type StoreName = "lessons" | "queue";

export interface SavedLesson {
  key: string;
  owner: string;
  course: string;
  courseTitle: string;
  lesson: string;
  title: string;
  summary: string;
  body: Lesson["body"];
  transcript: string[];
  done: boolean;
  savedAt: number;
  checkedAt: number;
}

/** A "completed" mark made offline, waiting to be sent. */
export interface QueuedMark {
  key: string;
  owner: string;
  course: string;
  lesson: string;
}

export interface OfflineStore {
  all<T>(store: StoreName): Promise<T[]>;
  put(store: StoreName, row: SavedLesson | QueuedMark): Promise<void>;
  delete(store: StoreName, key: string): Promise<void>;
}

export interface OfflineApi {
  lesson(course: string, lesson: string): Promise<ApiResult<{ lesson: Lesson }>>;
  saveProgress(
    course: string,
    lesson: string,
    body: { completed: boolean },
  ): Promise<ApiResult<unknown>>;
}

const done = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("storage"));
  });

function open(): Promise<IDBDatabase> {
  const request = indexedDB.open(OFFLINE_DB, 1);
  request.onupgradeneeded = () => {
    request.result.createObjectStore("lessons", { keyPath: "key" });
    request.result.createObjectStore("queue", { keyPath: "key" });
  };
  return done(request);
}

/** Opens and closes around every operation, so a wipe (deleting the database) is never blocked. */
async function withStore<T>(
  name: StoreName,
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await open();
  try {
    const tx = db.transaction(name, mode);
    const finished = new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = tx.onabort = () => reject(tx.error ?? new Error("storage"));
    });
    const [value] = await Promise.all([done(work(tx.objectStore(name))), finished]);
    return value;
  } finally {
    db.close();
  }
}

export const browserStore: OfflineStore = {
  all: <T>(name: StoreName) => withStore(name, "readonly", (s) => s.getAll() as IDBRequest<T[]>),
  put: async (name, row) => void (await withStore(name, "readwrite", (s) => s.put(row))),
  delete: async (name, key) => void (await withStore(name, "readwrite", (s) => s.delete(key))),
};

export const lessonKey = (course: string, lesson: string): string => `${course}/${lesson}`;

/** Only what can be read offline: videos and reading lessons with some text. */
export const canSaveOffline = (l: Lesson): boolean =>
  l.canTrackProgress &&
  (l.kind === "video" || l.kind === "reading") &&
  (l.body.length > 0 || (l.transcript?.paragraphs.length ?? 0) > 0);

function toSaved(owner: string, course: string, l: Lesson, now: number): SavedLesson {
  return {
    key: lessonKey(course, l.slug),
    owner,
    course,
    courseTitle: l.course.title,
    lesson: l.slug,
    title: l.title,
    summary: l.summary,
    body: l.body,
    transcript: l.transcript?.paragraphs ?? [],
    done: l.progress?.status === "completed",
    savedAt: now,
    checkedAt: now,
  };
}

export async function saveLesson(
  owner: string,
  course: string,
  lesson: Lesson,
  store: OfflineStore = browserStore,
): Promise<void> {
  markOffline();
  await store.put("lessons", toSaved(owner, course, lesson, Date.now()));
}

export const removeLesson = (key: string, store: OfflineStore = browserStore): Promise<void> =>
  store.delete("lessons", key);

export async function isSaved(key: string, store: OfflineStore = browserStore): Promise<boolean> {
  if (offlineMark() === null) return false;
  return (await store.all<SavedLesson>("lessons")).some((l) => l.key === key);
}

/**
 * Run when a signed-in person is online: drops anything that is not theirs, sends waiting marks, and checks
 * each copy against the server so that a lesson they can no longer open is removed.
 * Returns how many marks were sent.
 */
export async function syncOffline(
  owner: string,
  api: OfflineApi,
  store: OfflineStore = browserStore,
  now: () => number = Date.now,
): Promise<number> {
  const mark = offlineMark();
  if (mark === null) return 0;
  const [lessons, queue] = await Promise.all([
    store.all<SavedLesson>("lessons"),
    store.all<QueuedMark>("queue"),
  ]);
  if ([...lessons, ...queue].some((row) => row.owner !== owner)) {
    // Someone else's copies (their session ran out without signing out): remove everything.
    wipeOffline();
    return 0;
  }
  /** False once a wipe happened while we were waiting for the network. */
  const still = () => offlineMark() === mark;

  let sent = 0;
  for (const item of queue) {
    const result = await api.saveProgress(item.course, item.lesson, { completed: true });
    if (!still()) return sent;
    const keep =
      !result.ok &&
      ["network", "unavailable", "rate_limited", "unauthenticated"].includes(result.reason);
    if (!keep) await store.delete("queue", item.key);
    if (result.ok) sent += 1;
  }
  const waiting = new Set((await store.all<QueuedMark>("queue")).map((q) => q.key));

  for (const saved of lessons) {
    if (now() - saved.checkedAt < RECHECK_MS) continue;
    const result = await api.lesson(saved.course, saved.lesson);
    if (!still()) return sent;
    if (result.ok && result.data.lesson.canTrackProgress) {
      const fresh = toSaved(owner, saved.course, result.data.lesson, now());
      await store.put("lessons", {
        ...fresh,
        savedAt: saved.savedAt,
        done: fresh.done || waiting.has(saved.key),
      });
      continue;
    }
    const lost =
      result.ok ||
      result.reason === "forbidden" ||
      (result.reason === "rejected" && result.status === 404);
    if (lost || now() - saved.checkedAt > MAX_AGE_MS) await store.delete("lessons", saved.key);
  }
  return sent;
}
