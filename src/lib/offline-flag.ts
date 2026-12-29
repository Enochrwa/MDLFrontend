/**
 * The smallest part of offline reading (Sprint 23, ADR 0027), kept apart so that signing out never waits for a
 * download. One key says "this browser holds saved lessons". Its value changes with every wipe, so work that
 * was already running cannot write old data back.
 */
export const OFFLINE_FLAG = "mdl.offline";
export const OFFLINE_DB = "mdl-offline";

export function offlineMark(): string | null {
  try {
    return localStorage.getItem(OFFLINE_FLAG);
  } catch {
    return null;
  }
}

export function markOffline(): void {
  try {
    if (localStorage.getItem(OFFLINE_FLAG) === null)
      localStorage.setItem(OFFLINE_FLAG, crypto.randomUUID());
  } catch {
    // Storage blocked: IndexedDB is then blocked too, and nothing is saved.
  }
}

/** Removes every saved lesson and unsent mark from this browser. Safe to call when there is nothing. */
export function wipeOffline(): void {
  if (offlineMark() === null) return;
  try {
    localStorage.removeItem(OFFLINE_FLAG);
    indexedDB.deleteDatabase(OFFLINE_DB);
  } catch {
    // Nothing more can be done from here; saved copies also expire by themselves.
  }
}

/** Who saved a copy, without keeping their address on the device. A changed email simply removes the copies. */
export async function ownerTag(email: string): Promise<string> {
  const bytes = new TextEncoder().encode(email.trim().toLowerCase());
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}
