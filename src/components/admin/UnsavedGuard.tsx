import { useBlocker } from "@tanstack/react-router";
import { hasUnsavedChanges } from "@/lib/unsaved";
import { ConfirmDialog } from "./ui";

/** One guard for the whole console: an in-page question inside the site, the browser's own on tab close. */
export function UnsavedGuard() {
  const blocker = useBlocker({
    shouldBlockFn: ({ current, next }) => hasUnsavedChanges() && current.pathname !== next.pathname,
    enableBeforeUnload: hasUnsavedChanges,
    withResolver: true,
  });
  return (
    <ConfirmDialog
      open={blocker.status === "blocked"}
      onOpenChange={(open) => !open && blocker.reset?.()}
      title="Leave without saving?"
      description="Your changes on this page will be lost."
      confirmLabel="Leave"
      destructive
      onConfirm={() => blocker.proceed?.()}
    />
  );
}
