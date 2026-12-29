/** Resume rules for uploaded videos (Sprint 18, U2). Pure, so they are tested without a player. */
export const SAVE_EVERY_SEC = 15;
/** A position this close to the end means the video was watched: it starts again from the beginning. */
export const END_MARGIN_SEC = 10;

export function resumeAt(saved: number | undefined, duration: number): number {
  if (saved === undefined || !Number.isFinite(saved) || saved <= 0) return 0;
  if (Number.isFinite(duration) && duration > 0 && saved >= duration - END_MARGIN_SEC) return 0;
  return Math.floor(saved);
}
