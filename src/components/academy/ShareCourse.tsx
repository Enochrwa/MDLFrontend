import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ShareKit } from "@/components/site/ShareKit";
import { referralApi } from "@/lib/referrals";
import { useSession } from "@/lib/session";
import { courseShareLink } from "@/lib/share";

/** A quiet "Share" button that opens the share kit. Nothing is read or sent until the person asks. */
export function ShareCourse({
  slug,
  title,
  finished = false,
}: {
  slug: string;
  title: string;
  finished?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const session = useSession();
  const signedIn = session.status === "authenticated";
  const status = useQuery({
    queryKey: ["referral-status"],
    enabled: open && signedIn,
    retry: false,
    queryFn: async () => {
      const r = await referralApi.me();
      if (!r.ok) throw new Error(r.reason);
      return r.data;
    },
  });
  const label = finished ? "Share that you finished" : "Share this course";
  // The message is chosen when the kit appears, so wait to know which link it is.
  const waiting = signedIn && status.isPending;
  const link =
    open && !waiting ? courseShareLink(window.location.origin, slug, status.data) : undefined;

  return (
    <div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <Share2 className="h-4 w-4" aria-hidden />
        <span className="ml-2">{label}</span>
      </Button>
      {open ? (
        <div className="mt-3 rounded-xl border border-border bg-card p-4 text-foreground">
          {link ? (
            <ShareKit
              key={link.url}
              url={link.url}
              subject={{ kind: finished ? "finished" : "course", title, referral: link.referral }}
            />
          ) : (
            <p role="status" className="text-sm text-muted-foreground">
              Loading…
            </p>
          )}
        </div>
      ) : null}
    </div>
  );
}
