import { useEffect, useRef, useState } from "react";
import { TriangleAlert } from "lucide-react";
import type { LessonVideo } from "@/lib/academy";
import { SAVE_EVERY_SEC, resumeAt } from "@/lib/resume";
import { YouTubeFacade } from "./YouTubeFacade";

type Props = {
  video: LessonVideo;
  title: string;
  onEnded?: (() => void) | undefined;
  /** Where the learner stopped last time, in seconds. Uploaded videos only. */
  startAt?: number | undefined;
  hasTranscript?: boolean | undefined;
  /** Called while an uploaded video plays. `leaving` is true when the page is being hidden or closed. */
  onPosition?: ((positionSec: number, leaving: boolean) => void) | undefined;
};

/**
 * Plays whichever kind of video a lesson has. YouTube stays click-to-load (ADR-0005). An uploaded file uses the
 * browser's own player with a short-lived link; when the learner watches to the end, `onEnded` lets the page mark
 * the lesson complete for them.
 */
export function LessonPlayer({ video, title, onEnded, startAt, onPosition, hasTranscript }: Props) {
  if (video.provider === "youtube")
    return <YouTubeFacade videoId={video.videoId} title={title} hasTranscript={hasTranscript} />;
  return (
    <UploadedPlayer
      video={video}
      title={title}
      onEnded={onEnded}
      startAt={startAt}
      onPosition={onPosition}
    />
  );
}

function UploadedPlayer({
  video,
  title,
  onEnded,
  startAt,
  onPosition,
}: Omit<Props, "video"> & { video: Extract<LessonVideo, { provider: "upload" }> }) {
  const [failed, setFailed] = useState(false);
  // Every reload of the lesson signs a new link. Keeping the first one stops the video restarting mid-watch.
  const [source] = useState(() => ({ url: video.url, contentType: video.contentType }));
  const ref = useRef<HTMLVideoElement>(null);
  const sought = useRef(false);
  const played = useRef(false);
  const lastSaved = useRef<number | undefined>(undefined);
  const report = useRef(onPosition);
  report.current = onPosition;

  const save = useRef((leaving: boolean, el = ref.current) => {
    // Nothing is written for a video that was only opened, or before the saved place has been restored: the
    // position then is still the very start, and saving it would throw the old one away.
    if (!el || !played.current || !sought.current) return;
    const at = Math.floor(el.currentTime);
    if (at === lastSaved.current) return;
    lastSaved.current = at;
    report.current?.(at, leaving);
  }).current;

  const seek = useRef((saved: number | undefined) => {
    const el = ref.current;
    if (!el || sought.current || el.readyState < 1) return;
    sought.current = true;
    const at = resumeAt(saved, el.duration);
    if (at > 0) el.currentTime = at;
  }).current;

  // The metadata can arrive before React attaches its listeners on a server-rendered page.
  useEffect(() => seek(startAt), [seek, startAt]);

  useEffect(() => {
    const element = ref.current;
    const hidden = () => {
      if (document.visibilityState === "hidden") save(true);
    };
    const leaving = () => save(true);
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("pagehide", leaving);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("pagehide", leaving);
      // Moving to another lesson inside the site fires neither event.
      // React has already cleared the ref by now, so the element is the one read above.
      save(false, element);
    };
  }, [save]);

  return (
    <div>
      <div className="overflow-hidden rounded-2xl bg-black shadow-lg ring-1 ring-black/10">
        {/* The link only works for a few hours and for this one file. */}
        <video
          ref={ref}
          className="aspect-video w-full"
          controls
          playsInline
          preload="metadata"
          controlsList="nodownload"
          aria-label={title}
          onLoadedMetadata={() => seek(startAt)}
          onPlay={() => {
            played.current = true;
            // Once the length is known the place has been restored, or the learner has chosen their own. Before
            // that (play pressed on a slow link) the seek still has to happen.
            if (ref.current && ref.current.readyState >= 1) sought.current = true;
          }}
          onTimeUpdate={(e) => {
            const el = e.currentTarget;
            const from = lastSaved.current ?? resumeAt(startAt, el.duration);
            if (!el.paused && Math.abs(el.currentTime - from) >= SAVE_EVERY_SEC) save(false);
          }}
          onPause={() => save(false)}
          onEnded={() => {
            save(false);
            onEnded?.();
          }}
          onError={() => setFailed(true)}
        >
          <source src={source.url} type={source.contentType} />
          Your browser cannot play this video.
        </video>
      </div>
      {failed && (
        <p role="alert" className="mt-2 flex items-start gap-2 text-sm text-destructive">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          The video could not load. Refresh the page to get a fresh link.
        </p>
      )}
    </div>
  );
}
