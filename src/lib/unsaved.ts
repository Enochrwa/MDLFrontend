import { useEffect } from "react";

const dirty = new Set<symbol>();
export const hasUnsavedChanges = () => dirty.size > 0;

/** Marks this editor as holding edits, so <UnsavedGuard> asks before the person leaves the page. */
export function useUnsavedChanges(isDirty: boolean) {
  useEffect(() => {
    if (!isDirty) return;
    const mine = Symbol();
    dirty.add(mine);
    return () => void dirty.delete(mine);
  }, [isDirty]);
}
