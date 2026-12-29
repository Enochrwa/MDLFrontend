import { useState } from "react";
import { Button } from "@/components/ui/button";
import { adminApi, useAdminAction } from "@/lib/admin";
import type { AdminApplication, Interview } from "@/lib/internships";
import { useUnsavedChanges } from "@/lib/unsaved";
import { Field, inputCls, selectCls } from "./ui";

/** "2026-12-30T09:00" in the reviewer's own time zone, as a datetime-local input wants it. */
const local = (iso?: string) =>
  iso
    ? new Date(Date.parse(iso) - new Date(iso).getTimezoneOffset() * 60_000)
        .toISOString()
        .slice(0, 16)
    : "";

/** Invites to interview with a time and place, or changes them. The applicant is told either way. */
export function InterviewSection({
  application: a,
  onDirty,
}: {
  application: AdminApplication;
  onDirty: (dirty: boolean) => void;
}) {
  const { run, busy } = useAdminAction();
  const saved = [
    local(a.interview?.at),
    a.interview?.mode ?? "online",
    a.interview?.where ?? "",
    a.interview?.note ?? "",
  ];
  const [draft, setDraft] = useState(saved);
  const [at = "", mode = "online", where = "", note = ""] = draft;
  const set = (i: number, v: string) => {
    const next = draft.map((x, n) => (n === i ? v : x));
    setDraft(next);
    onDirty(next.join() !== saved.join());
  };
  useUnsavedChanges(draft.join() !== saved.join());
  const invite = a.status === "shortlisted";

  const send = async () => {
    const interview = {
      at: new Date(at).toISOString(),
      mode: mode as Interview["mode"],
      where: where.trim(),
      ...(note.trim() ? { note: note.trim() } : {}),
    };
    const base = `/internships/applications/${a.id}`;
    const result = await run(
      () =>
        invite
          ? adminApi.post(`${base}/transition`, { to: "interview", interview })
          : adminApi.put(`${base}/interview`, interview),
      { success: "Interview saved. The applicant has been told.", refresh: ["/internships"] },
    );
    if (!result.ok) return;
    // What was sent is trimmed, so the fields should be too, or they would still look unsaved.
    setDraft([at, mode, where.trim(), note.trim()]);
    onDirty(false);
  };

  return (
    <section className="rounded-md border border-border p-3" aria-label="Interview">
      <h3 className="font-semibold">Interview</h3>
      <div className="mt-2 grid gap-3 sm:grid-cols-2">
        <Field label="Date and time">
          <input
            type="datetime-local"
            className={inputCls}
            value={at}
            onChange={(e) => set(0, e.target.value)}
          />
        </Field>
        <Field label="How">
          <select className={selectCls} value={mode} onChange={(e) => set(1, e.target.value)}>
            <option value="online">Online</option>
            <option value="onsite">On site</option>
            <option value="phone">Phone</option>
          </select>
        </Field>
        <Field label="Link, address or number">
          <input
            className={inputCls}
            value={where}
            maxLength={200}
            onChange={(e) => set(2, e.target.value)}
          />
        </Field>
        <Field label="Note to the applicant (optional)">
          <input
            className={inputCls}
            value={note}
            maxLength={300}
            onChange={(e) => set(3, e.target.value)}
          />
        </Field>
      </div>
      <Button
        size="sm"
        className="mt-3"
        disabled={busy || !at || !where.trim()}
        onClick={() => void send()}
      >
        {invite ? "Invite with these details" : "Save interview"}
      </Button>
    </section>
  );
}
