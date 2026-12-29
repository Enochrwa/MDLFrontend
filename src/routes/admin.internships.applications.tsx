import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { InterviewSection } from "@/components/admin/InterviewSection";
import { ApplicationThread } from "@/components/internships/ApplicationThread";
import { SelectionPanel } from "@/components/admin/SelectionPanel";
import type { Reviewer } from "@/components/admin/SelectionPanel";
import { BulkOrganise, PostingFunnel, SavedViews } from "@/components/admin/SelectionTools";
import { InternshipsTabs } from "@/components/admin/InternshipsTabs";
import { useCan } from "@/components/admin/meta";
import {
  ConfirmDialog,
  DataTable,
  EmptyState,
  ErrorState,
  Field,
  FilterBar,
  Notice,
  PageHeader,
  Pagination,
  PageSkeleton,
  SearchInput,
  SelectFilter,
  StatusBadge,
  inputCls,
  selectCls,
} from "@/components/admin/ui";
import {
  adminApi,
  formatDate,
  internshipExportUrl,
  useAdminAction,
  useAdminQuery,
} from "@/lib/admin";
import type { Page } from "@/lib/admin";
import {
  APPLICATION_STATUSES,
  EDUCATION_LABEL,
  STAFF_ACTION_LABEL,
  STAFF_NEXT,
} from "@/lib/internships";
import { useUnsavedChanges } from "@/lib/unsaved";
import { useUrlFilters } from "@/lib/url-filters";
import type { AdminApplication, AdminPlacement, AdminPosting } from "@/lib/internships";

export const Route = createFileRoute("/admin/internships/applications")({
  component: ApplicationsPage,
});

type Detail = {
  application: AdminApplication;
  staffNames: Record<string, string>;
  placement: AdminPlacement | null;
};

function ReviewDialog({
  id,
  onClose,
  onStep,
  ids,
}: {
  id: string;
  onClose: () => void;
  onStep: (id: string) => void;
  /** The rows on screen, in order, for moving to the next or previous one. */
  ids: string[];
}) {
  const canReview = useCan("internships:review");
  const canPlace = useCan("internships:place");
  const { run, busy } = useAdminAction();
  const detail = useAdminQuery<Detail>(`/internships/applications/${id}`);
  const a = detail.data?.application;
  const posting = useAdminQuery<{ posting: AdminPosting }>(
    `/internships/postings/${a?.postingId ?? "none"}`,
    undefined,
    a !== undefined,
  );

  const [message, setMessage] = useState("");
  const [note, setNote] = useState("");
  const [noteText, setNoteText] = useState("");
  const [score, setScore] = useState("");
  const [supervisorId, setSupervisorId] = useState("");
  const [interviewDirty, setInterviewDirty] = useState(false);
  const [replyDirty, setReplyDirty] = useState(false);
  const [selectionDirty, setSelectionDirty] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const typed = (message + note + noteText).trim() !== "";
  useUnsavedChanges(typed || selectionDirty);
  const close = () =>
    typed || interviewDirty || replyDirty || selectionDirty ? setDiscarding(true) : onClose();
  const [startsOn, setStartsOn] = useState("");
  const [endsOn, setEndsOn] = useState("");

  const at = ids.indexOf(id);
  const dirty = typed || interviewDirty || replyDirty || selectionDirty;
  const base = `/internships/applications/${id}`;
  const refresh = ["/internships"];

  const move = async (to: string) => {
    const result = await run(
      () =>
        adminApi.post(`${base}/transition`, {
          to,
          ...(message.trim() === "" ? {} : { message: message.trim() }),
          ...(note.trim() === "" ? {} : { note: note.trim() }),
        }),
      { success: "Status updated. The applicant has been emailed.", refresh },
    );
    if (result.ok) {
      setMessage("");
      setNote("");
    }
  };

  const addNote = async () => {
    const result = await run(
      () =>
        adminApi.post(`${base}/notes`, {
          text: noteText.trim(),
          ...(score === "" ? {} : { score: Number(score) }),
        }),
      { success: "Note saved (staff only).", refresh },
    );
    if (result.ok) {
      setNoteText("");
      setScore("");
    }
  };

  const verifyGuardian = () =>
    run(() => adminApi.post(`${base}/verify-guardian`), {
      success: "Guardian recorded as verified.",
      refresh,
    });

  const place = async () => {
    if (supervisorId === "" || startsOn === "" || endsOn === "") {
      toast.error("Choose a supervisor and both dates.");
      return;
    }
    await run(() => adminApi.post(`${base}/place`, { supervisorId, startsOn, endsOn }), {
      success: "Intern placed. They have been emailed.",
      refresh,
    });
  };

  const allowedSupervisors = posting.data?.posting.supervisors ?? [];

  return (
    <Dialog open onOpenChange={(o) => !busy && !o && close()}>
      <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{a?.applicant?.displayName ?? "Application"}</DialogTitle>
          <DialogDescription>{a?.postingTitle}</DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-2 text-sm">
          {[
            { label: "Previous", to: ids[at - 1] },
            { label: "Next", to: at < 0 ? undefined : ids[at + 1] },
          ].map((s) => (
            <Button
              key={s.label}
              size="sm"
              variant="outline"
              disabled={s.to === undefined || dirty || busy}
              onClick={() => s.to !== undefined && onStep(s.to)}
            >
              {s.label}
            </Button>
          ))}
          {dirty && (
            <span className="text-muted-foreground">Save or clear your text to move on.</span>
          )}
        </div>

        {detail.isPending && <PageSkeleton rows={4} />}
        {detail.isError && (
          <ErrorState error={detail.error} onRetry={() => void detail.refetch()} />
        )}

        {a && (
          <div className="space-y-6 text-sm">
            <div className="flex flex-wrap items-center gap-3">
              <StatusBadge value={a.status} />
              {a.averageScore !== undefined && <span>Average score {a.averageScore} / 5</span>}
              {a.applicant && (
                <span className="text-muted-foreground">
                  {a.applicant.email}
                  {a.applicant.phone ? ` · ${a.applicant.phone}` : ""}
                </span>
              )}
            </div>

            <section>
              <h3 className="font-semibold">Statement</h3>
              <p className="mt-1 whitespace-pre-line rounded-md border border-border bg-muted p-3">
                {a.statement}
              </p>
              {a.links.length > 0 && (
                <ul className="mt-2 list-disc pl-5">
                  {a.links.map((l) => (
                    <li key={l}>
                      <a
                        href={l}
                        target="_blank"
                        rel="noopener noreferrer nofollow"
                        className="break-all underline"
                      >
                        {l}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
              {a.availableFrom && (
                <p className="mt-2 text-muted-foreground">
                  Can start from {formatDate(a.availableFrom)}
                </p>
              )}
            </section>

            {a.answers && a.answers.length > 0 && (
              <section>
                <h3 className="font-semibold">Answers to your questions</h3>
                <dl className="mt-1 space-y-2">
                  {a.answers.map((x) => (
                    <div key={x.questionId}>
                      <dt className="text-muted-foreground">{x.question}</dt>
                      <dd className="whitespace-pre-line">{x.answer}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            {a.profile && (
              <section className="rounded-md border border-border p-3">
                <h3 className="font-semibold">Profile when they applied</h3>
                <p className="mt-1">{a.profile.headline}</p>
                <p className="text-muted-foreground">
                  {[
                    EDUCATION_LABEL[a.profile.educationLevel],
                    a.profile.institution,
                    a.profile.field,
                  ]
                    .filter((x) => x !== "")
                    .join(" · ")}
                </p>
                {a.profile.skills.length > 0 && (
                  <p className="mt-1">Skills: {a.profile.skills.join(", ")}</p>
                )}
                {a.matchPercent !== undefined && (
                  <p className="mt-1">Skills match: {String(a.matchPercent)}%</p>
                )}
                {a.profile.about !== "" && (
                  <p className="mt-2 whitespace-pre-line">{a.profile.about}</p>
                )}
              </section>
            )}

            {a.under18 && a.guardian && (
              <section className="rounded-md border border-border p-3">
                <h3 className="font-semibold">Under 18: parent or guardian</h3>
                <p className="mt-1">
                  {a.guardian.name} ({a.guardian.relationship}) · {a.guardian.contact}
                </p>
                {a.guardian.verifiedAt ? (
                  <p className="mt-1 text-success">Verified {formatDate(a.guardian.verifiedAt)}</p>
                ) : (
                  <div className="mt-2">
                    <p className="text-muted-foreground">
                      Speak to the guardian before placing this applicant.
                    </p>
                    {canPlace && (
                      <Button
                        size="sm"
                        className="mt-2"
                        onClick={() => void verifyGuardian()}
                        disabled={busy}
                      >
                        I have verified the guardian
                      </Button>
                    )}
                  </div>
                )}
              </section>
            )}

            <SelectionPanel application={a} canReview={canReview} onDirty={setSelectionDirty} />

            {canReview && STAFF_NEXT[a.status].length > 0 && (
              <section className="rounded-md border border-border p-3">
                <h3 className="font-semibold">Move this application</h3>
                <div className="mt-2 grid gap-3 sm:grid-cols-2">
                  <Field
                    label="Message to the applicant (optional)"
                    hint="Shown to them. Keep it kind and short."
                  >
                    <textarea
                      className={`${inputCls} min-h-16`}
                      value={message}
                      maxLength={500}
                      onChange={(e) => setMessage(e.target.value)}
                    />
                  </Field>
                  <Field
                    label="Private note (optional)"
                    hint="Staff only. Never shown to the applicant."
                  >
                    <textarea
                      className={`${inputCls} min-h-16`}
                      value={note}
                      maxLength={1000}
                      onChange={(e) => setNote(e.target.value)}
                    />
                  </Field>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {STAFF_NEXT[a.status].map((to) => (
                    <Button
                      key={to}
                      size="sm"
                      variant={to === "rejected" ? "outline" : "default"}
                      disabled={busy}
                      onClick={() => void move(to)}
                    >
                      {STAFF_ACTION_LABEL[to]}
                    </Button>
                  ))}
                </div>
              </section>
            )}

            {canReview && (a.status === "shortlisted" || a.status === "interview") && (
              <InterviewSection application={a} onDirty={setInterviewDirty} />
            )}

            <section aria-label="Messages and CV">
              <h3 className="font-semibold">Messages and CV</h3>
              {a.under18 && <p className="text-muted-foreground">No messages for under-18s.</p>}
              <ApplicationThread id={a.id} staff onDirty={setReplyDirty} />
            </section>

            {a.status === "accepted" && canPlace && (
              <section className="rounded-md border border-accent p-3">
                <h3 className="font-semibold">Place this intern</h3>
                <p className="text-muted-foreground">
                  Agreement accepted {formatDate(a.agreementAcceptedAt)} (version{" "}
                  {a.agreementVersion}).
                </p>
                {allowedSupervisors.length === 0 ? (
                  <Notice kind="error">
                    This posting has no supervisors, so nobody can be placed.
                  </Notice>
                ) : (
                  <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    <Field label="Supervisor">
                      <select
                        className={selectCls}
                        value={supervisorId}
                        onChange={(e) => setSupervisorId(e.target.value)}
                      >
                        <option value="">Choose…</option>
                        {allowedSupervisors.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Starts">
                      <input
                        type="date"
                        className={inputCls}
                        value={startsOn}
                        onChange={(e) => setStartsOn(e.target.value)}
                      />
                    </Field>
                    <Field label="Ends">
                      <input
                        type="date"
                        className={inputCls}
                        value={endsOn}
                        onChange={(e) => setEndsOn(e.target.value)}
                      />
                    </Field>
                  </div>
                )}
                <Button
                  size="sm"
                  className="mt-3"
                  disabled={busy || allowedSupervisors.length === 0}
                  onClick={() => void place()}
                >
                  Confirm placement
                </Button>
              </section>
            )}

            {detail.data?.placement && (
              <section className="rounded-md border border-border p-3">
                <h3 className="font-semibold">Placement</h3>
                <p>
                  {detail.data.placement.supervisor.displayName} ·{" "}
                  {formatDate(detail.data.placement.startsOn)} to{" "}
                  {formatDate(detail.data.placement.endsOn)} ·{" "}
                  <StatusBadge value={detail.data.placement.status} />
                </p>
              </section>
            )}

            <section>
              <h3 className="font-semibold">Review notes (staff only)</h3>
              {a.notes.length === 0 ? (
                <p className="mt-1 text-muted-foreground">No notes yet.</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {a.notes.map((n, i) => (
                    <li
                      key={`${n.at}-${String(i)}`}
                      className="rounded-md border border-border p-2"
                    >
                      <p>{n.text}</p>
                      <p className="text-xs text-muted-foreground">
                        {detail.data?.staffNames[n.by] ?? "Staff"} · {formatDate(n.at, true)}
                        {n.score !== undefined && ` · ${String(n.score)} / 5`}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
              {canReview && (
                <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_8rem_auto] sm:items-end">
                  <Field label="Add a note">
                    <input
                      className={inputCls}
                      value={noteText}
                      maxLength={1000}
                      onChange={(e) => setNoteText(e.target.value)}
                    />
                  </Field>
                  <Field label="Score">
                    <select
                      className={selectCls}
                      value={score}
                      onChange={(e) => setScore(e.target.value)}
                    >
                      <option value="">None</option>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>
                          {n} / 5
                        </option>
                      ))}
                    </select>
                  </Field>
                  <Button
                    size="sm"
                    disabled={busy || noteText.trim().length < 2}
                    onClick={() => void addNote()}
                  >
                    Save note
                  </Button>
                </div>
              )}
            </section>

            <section>
              <h3 className="font-semibold">History</h3>
              <ol className="mt-2 space-y-1 border-l-2 border-border pl-4">
                {a.timeline.map((t, i) => (
                  <li key={`${t.at}-${String(i)}`}>
                    {t.from ? `${t.from} → ` : ""}
                    <span className="font-medium">{t.to}</span>{" "}
                    <span className="text-muted-foreground">
                      {formatDate(t.at, true)} ·{" "}
                      {t.by === "system"
                        ? "system"
                        : (detail.data?.staffNames[t.by] ??
                          (t.by === a.applicant?.id ? "applicant" : "staff"))}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          </div>
        )}
        <ConfirmDialog
          open={discarding}
          onOpenChange={setDiscarding}
          title="Discard what you typed?"
          description="It has not been saved or sent."
          confirmLabel="Discard"
          destructive
          onConfirm={onClose}
        />
      </DialogContent>
    </Dialog>
  );
}

const BULK = [
  { value: "shortlisted", label: "Shortlist" },
  { value: "rejected", label: "Do not offer a place" },
];

function ApplicationsPage() {
  const canExport = useCan("export:data");
  const canReview = useCan("internships:review");
  const { get, set, page, setPage } = useUrlFilters();
  const q = get("q");
  const status = get("status", APPLICATION_STATUSES);
  const postingId = get("postingId");
  const sort = get("sort", ["oldest", "match", "score"]);
  const reviewer = get("reviewer");
  const tag = get("tag");
  const awaiting = get("awaiting", ["true"]);
  const filters = {
    q: q || undefined,
    status: status || undefined,
    postingId: postingId || undefined,
    sort: sort || undefined,
    awaiting: awaiting || undefined,
    reviewer: reviewer || undefined,
    tag: tag || undefined,
  };
  const people = useAdminQuery<{ items: Reviewer[] }>("/internships/reviewers");
  const [open, setOpen] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [to, setTo] = useState("");
  const [confirming, setConfirming] = useState(false);
  const { run, busy } = useAdminAction();

  const postings = useAdminQuery<Page<AdminPosting>>("/internships/postings", { pageSize: 100 });
  const query = useAdminQuery<Page<AdminApplication>>("/internships/applications", {
    ...filters,
    page,
    pageSize: 25,
  });
  // Only rows on screen can be moved, so a choice never outlives the filter that showed it.
  const chosen = (query.data?.items ?? []).filter((a) => picked.includes(a.id)).map((a) => a.id);

  const bulk = async () => {
    const result = await run(
      () =>
        adminApi.post<{ results: { ok: boolean }[] }>("/internships/applications/bulk-transition", {
          ids: chosen,
          to,
        }),
      { refresh: ["/internships"] },
    );
    if (!result.ok) return;
    const moved = result.data.results.filter((r) => r.ok).length;
    const left = result.data.results.length - moved;
    toast[left ? "warning" : "success"](
      `${String(moved)} moved.${left ? ` ${String(left)} could not: their status does not allow it.` : ""}`,
    );
    setPicked([]);
  };

  const download = async () => {
    setExporting(true);
    try {
      const response = await fetch(internshipExportUrl(filters), { credentials: "include" });
      if (!response.ok) {
        toast.error(
          response.status === 403
            ? "You are not allowed to export this data."
            : "The export failed. Please try again.",
        );
        return;
      }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = "mdl-internship-applications.csv";
      link.click();
      URL.revokeObjectURL(url);
      toast.success("Export downloaded. This action is recorded in the audit log.");
    } catch {
      toast.error("We could not reach the server.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Applications"
        description="Review each application fairly: the applicant sees only the status and the message you choose to send."
        actions={
          canExport && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => void download()}
              disabled={exporting}
            >
              <Download aria-hidden /> {exporting ? "Preparing…" : "Export CSV"}
            </Button>
          )
        }
      />
      <InternshipsTabs />

      <FilterBar
        onReset={() =>
          set({
            q: "",
            status: "",
            postingId: "",
            sort: "",
            awaiting: "",
            reviewer: "",
            tag: "",
          })
        }
        active={q + status + postingId + sort + awaiting + reviewer + tag !== ""}
      >
        <SearchInput value={q} label="Applicant starts with" onSearch={(v) => set({ q: v })} />
        <SelectFilter
          label="Status"
          value={status}
          onChange={(v) => set({ status: v })}
          options={APPLICATION_STATUSES}
        />
        <SelectFilter
          label="Posting"
          value={postingId}
          onChange={(v) => set({ postingId: v })}
          options={(postings.data?.items ?? []).map((p) => ({ value: p.id, label: p.title }))}
        />
        <SelectFilter
          label="Messages"
          value={awaiting}
          onChange={(v) => set({ awaiting: v })}
          options={[{ value: "true", label: "Waiting for a reply" }]}
        />
        <SelectFilter
          label="Order"
          value={sort}
          onChange={(v) => set({ sort: v })}
          allLabel="Newest first"
          options={[
            { value: "oldest", label: "Longest waiting" },
            { value: "match", label: "Best skills match" },
            { value: "score", label: "Highest score" },
          ]}
        />
        <SelectFilter
          label="Reviewer"
          value={reviewer}
          onChange={(v) => set({ reviewer: v })}
          options={[
            { value: "me", label: "Assigned to me" },
            { value: "none", label: "Nobody assigned" },
            ...(people.data?.items ?? []).map((p) => ({ value: p.id, label: p.displayName })),
          ]}
        />
        <SearchInput value={tag} label="Tag" onSearch={(v) => set({ tag: v })} />
      </FilterBar>

      <SavedViews
        current={{ status, postingId, sort, awaiting, reviewer, tag }}
        onPick={(f) => set({ q: "", ...f })}
      />
      {postingId !== "" && <PostingFunnel postingId={postingId} />}

      {chosen.length > 0 && (
        <div className="mb-3 flex flex-wrap items-end gap-3">
          <SelectFilter
            label={`${String(chosen.length)} selected`}
            value={to}
            onChange={setTo}
            allLabel="Choose…"
            options={BULK}
          />
          <Button size="sm" disabled={!to || busy} onClick={() => setConfirming(true)}>
            Apply
          </Button>
          <BulkOrganise ids={chosen} onDone={() => setPicked([])} />
        </div>
      )}
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Move ${String(chosen.length)} applications?`}
        description="Each applicant is told. This cannot be undone from here."
        confirmLabel="Move"
        destructive={to === "rejected"}
        onConfirm={() => void bulk()}
      />

      {query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <>
          <DataTable
            caption="Internship applications"
            loading={query.isPending}
            rows={query.data?.items}
            rowKey={(a) => a.id}
            empty={
              <EmptyState
                title="No applications match"
                text="Applications appear here as soon as people apply."
              />
            }
            columns={[
              ...(canReview
                ? [
                    {
                      key: "pick",
                      header: "Select",
                      cell: (a: AdminApplication) => (
                        <input
                          type="checkbox"
                          className="h-4 w-4"
                          aria-label={`Select ${a.applicant?.displayName ?? "removed account"}`}
                          checked={picked.includes(a.id)}
                          onChange={(e) =>
                            setPicked(
                              e.target.checked
                                ? [...picked, a.id]
                                : picked.filter((x) => x !== a.id),
                            )
                          }
                        />
                      ),
                    },
                  ]
                : []),
              {
                key: "who",
                header: "Applicant",
                cell: (a) => (
                  <>
                    <span className="font-medium">
                      {a.applicant?.displayName ?? "Removed account"}
                    </span>
                    {a.awaitingReply && (
                      <span className="ml-2 text-xs font-semibold text-primary">new message</span>
                    )}
                    {a.under18 && (
                      <span className="ml-2 text-xs text-muted-foreground">under 18</span>
                    )}
                  </>
                ),
              },
              { key: "posting", header: "Posting", cell: (a) => a.postingTitle ?? "-" },
              { key: "status", header: "Status", cell: (a) => <StatusBadge value={a.status} /> },
              {
                key: "score",
                header: "Score",
                cell: (a) =>
                  a.scoring.hidden ? "Yours first" : (a.scoring.average ?? a.averageScore ?? "-"),
              },
              { key: "tags", header: "Tags", cell: (a) => a.tags.join(", ") || "-" },
              { key: "applied", header: "Applied", cell: (a) => formatDate(a.createdAt) },
              {
                key: "open",
                header: "",
                cell: (a) => (
                  <Button size="sm" variant="outline" onClick={() => setOpen(a.id)}>
                    Review
                  </Button>
                ),
              },
            ]}
          />
          {query.data && (
            <Pagination
              page={query.data.page}
              pageSize={query.data.pageSize}
              total={query.data.total}
              onPage={setPage}
            />
          )}
        </>
      )}

      {open !== null && (
        <ReviewDialog
          key={open}
          id={open}
          ids={(query.data?.items ?? []).map((a) => a.id)}
          onStep={setOpen}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}
