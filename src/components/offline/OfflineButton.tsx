import { useEffect, useState } from "react";
import { Download, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ownerTag } from "@/lib/offline-flag";
import type { Lesson } from "@/lib/academy";
import { canSaveOffline, isSaved, lessonKey, removeLesson, saveLesson } from "@/lib/offline";
import { offlineEnabled } from "@/lib/offline-worker";
import { useSession } from "@/lib/session";

/** "Save for offline" on a lesson. Only for signed-in learners, on lessons that can be read without video. */
export function OfflineButton({ course, lesson }: { course: string; lesson: Lesson }) {
  const session = useSession();
  const [state, setState] = useState<"hidden" | "no" | "yes" | "failed">("hidden");
  const key = lessonKey(course, lesson.slug);
  const possible =
    session.status === "authenticated" && canSaveOffline(lesson) && "indexedDB" in globalThis;

  useEffect(() => {
    if (!possible) return;
    let live = true;
    void (async () => {
      if ((await offlineEnabled()) === false) return;
      const saved = await isSaved(key).catch(() => false);
      if (live) setState(saved ? "yes" : "no");
    })();
    return () => {
      live = false;
    };
  }, [key, possible]);

  if (!possible || state === "hidden" || session.status !== "authenticated") return null;
  const toggle = async () => {
    try {
      if (state === "yes") await removeLesson(key);
      else await saveLesson(await ownerTag(session.user.email), course, lesson);
      setState(state === "yes" ? "no" : "yes");
    } catch {
      setState("failed");
    }
  };

  return (
    <div className="mt-4 flex flex-wrap items-center gap-3 text-sm">
      <Button size="sm" variant="outline" onClick={() => void toggle()}>
        {state === "yes" ? <Trash2 aria-hidden /> : <Download aria-hidden />}
        {state === "yes" ? "Remove offline copy" : "Save for offline"}
      </Button>
      <p role="status" className="text-muted-foreground">
        {state === "yes" && (
          <>
            Saved on this device (text only).{" "}
            <a className="underline" href="/offline.html">
              Saved lessons
            </a>
          </>
        )}
        {state === "failed" && "This browser could not save the lesson."}
      </p>
    </div>
  );
}
