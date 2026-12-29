import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { BASE_URL, request } from "@/lib/api";
import { dateText } from "@/lib/internships";
import { useUnsavedChanges } from "@/lib/unsaved";

interface Thread {
  messages: { id: string; fromStaff: boolean; text: string; at: string }[];
  cv: { size: number; uploadedAt: string } | null;
  canReply: boolean;
  canUpload: boolean;
  canAskToMove: boolean;
}

const MAX_CV = 2 * 1024 * 1024;
const FAILED = "That did not work. Reload and try again.";

/** Messages and the CV on one application, for the applicant and (with `staff`) the reviewer. */
export function ApplicationThread({
  id,
  staff = false,
  onDirty,
}: {
  id: string;
  staff?: boolean;
  onDirty?: (dirty: boolean) => void;
}) {
  const base = `${staff ? "/admin" : ""}/internships/applications/${id}`;
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  useUnsavedChanges(text.trim() !== "");
  const thread = useQuery({
    queryKey: ["thread", base],
    queryFn: async () => {
      const r = await request<Thread>("GET", `${base}/thread`);
      if (!r.ok) throw new Error(r.reason);
      return r.data;
    },
  });

  const type = (value: string) => {
    setText(value);
    onDirty?.(value.trim() !== "");
  };
  /** Runs one change, then shows what the server now holds. */
  const act = async (change: () => Promise<boolean>) => {
    setBusy(true);
    setProblem("");
    const ok = await change().catch(() => false);
    if (!ok) setProblem(FAILED);
    await thread.refetch();
    setBusy(false);
  };
  const post = (path: string) =>
    act(async () => {
      const r = await request("POST", `${base}/${path}`, { text: text.trim() });
      if (r.ok) type("");
      return r.ok;
    });
  const upload = (file: File) => {
    if (file.size > MAX_CV || file.type !== "application/pdf") {
      setProblem("Choose a PDF of 2 MB or less.");
      return;
    }
    void act(async () => {
      const r = await fetch(`${BASE_URL}/api/v1${base}/cv`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": file.type, "X-Requested-With": "mdl-web" },
        body: file,
      });
      return r.ok;
    });
  };

  if (thread.isPending) return <p role="status">Loading…</p>;
  if (thread.isError)
    return (
      <p role="alert">
        {FAILED}{" "}
        <button type="button" className="underline" onClick={() => void thread.refetch()}>
          Try again
        </button>
      </p>
    );
  const t = thread.data;
  const writes = t.canReply || t.canAskToMove;

  return (
    <div className="mt-2 space-y-3 text-sm">
      {t.messages.length === 0 && <p className="text-muted-foreground">No messages yet.</p>}
      <ul className="space-y-2">
        {t.messages.map((m) => (
          <li key={m.id} className="rounded-md border border-border p-2">
            <p className="whitespace-pre-line break-words">{m.text}</p>
            <p className="text-xs text-muted-foreground">
              {m.fromStaff ? (staff ? "Staff" : "MDL team") : staff ? "Applicant" : "You"} ·{" "}
              {dateText(m.at)}
            </p>
          </li>
        ))}
      </ul>
      {writes && (
        <>
          {t.canReply && (
            <textarea
              aria-label="Your message"
              className="min-h-20 w-full rounded-md border border-input bg-background p-2"
              value={text}
              maxLength={t.canAskToMove ? 500 : 1000}
              onChange={(e) => type(e.target.value)}
            />
          )}
          <div className="flex flex-wrap gap-2">
            {t.canReply && (
              <Button
                size="sm"
                disabled={busy || !text.trim()}
                onClick={() => void post("messages")}
              >
                Send message
              </Button>
            )}
            {t.canAskToMove && (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => void post("reschedule")}
              >
                Ask to move the interview
              </Button>
            )}
          </div>
        </>
      )}
      <div className="flex flex-wrap items-center gap-3">
        {t.cv ? (
          <a className="underline" href={`${BASE_URL}/api/v1${base}/cv`} download>
            Download CV ({Math.ceil(t.cv.size / 1024)} KB)
          </a>
        ) : (
          <span className="text-muted-foreground">No CV attached.</span>
        )}
        {!staff && t.cv && (
          <button
            type="button"
            className="underline"
            disabled={busy}
            onClick={() => void act(async () => (await request("DELETE", `${base}/cv`)).ok)}
          >
            Remove CV
          </button>
        )}
      </div>
      {t.canUpload && (
        <label className="block">
          {t.cv ? "Replace CV" : "Attach CV"} (PDF, up to 2 MB)
          <input
            type="file"
            accept="application/pdf"
            className="mt-1 block w-full"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) upload(file);
            }}
          />
        </label>
      )}
      {problem && (
        <p role="alert" className="text-destructive">
          {problem}
        </p>
      )}
    </div>
  );
}
