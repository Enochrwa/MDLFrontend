import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { offlineMark, ownerTag } from "@/lib/offline-flag";
import { useSession } from "@/lib/session";

/** Sends waiting marks and re-checks saved lessons when a signed-in person has a connection. Draws nothing. */
export function OfflineSync() {
  const session = useSession();
  const client = useQueryClient();
  const owner = session.status === "authenticated" ? session.user.email : undefined;

  useEffect(() => {
    void import("@/lib/offline-worker").then((m) => m.setUpOfflineWorker());
  }, []);

  useEffect(() => {
    if (owner === undefined) return;
    let running = false;
    const sync = async () => {
      if (running || offlineMark() === null) return;
      running = true;
      try {
        const [{ syncOffline }, { academyApi }] = await Promise.all([
          import("@/lib/offline"),
          import("@/lib/academy"),
        ]);
        const sent = await syncOffline(await ownerTag(owner), academyApi);
        // A page opened just now was drawn before the marks arrived: fetch it again.
        if (sent > 0)
          for (const key of ["lesson", "enrolment", "learning"])
            void client.invalidateQueries({ queryKey: [key] });
      } catch {
        // Storage trouble must never break a page; the next visit tries again.
      } finally {
        running = false;
      }
    };
    const run = () => void sync();
    run();
    window.addEventListener("online", run);
    return () => window.removeEventListener("online", run);
  }, [owner, client]);

  return null;
}
