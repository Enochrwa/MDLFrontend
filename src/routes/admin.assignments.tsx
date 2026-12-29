import { useEffect, useState, useRef } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import {
  EmptyState,
  ErrorState,
  Field,
  FilterBar,
  Notice,
  PageHeader,
  PageSkeleton,
  Pagination,
  Panel,
  SearchInput,
  SelectFilter,
  StatusBadge,
  inputCls,
} from "@/components/admin/ui";
import { adminApi, formatDate, useAdminAction, useAdminQuery } from "@/lib/admin";
import { useUrlFilters } from "@/lib/url-filters";
import type { Lockout, Page, ReviewItem } from "@/lib/admin";

export const Route = createFileRoute("/admin/assignments")({ component: AssignmentsPage });

const PAGE_SIZE = 10;

function ReviewCard({ item }: { item: ReviewItem }) {
  const { run, busy } = useAdminAction();
  const [feedback, setFeedback] = useState(item.feedback ?? "");
  const [error, setError] = useState<string | null>(null);
  const decide = async (decision: "accepted" | "needs_revision") => {
    setError(null);
    if (decision === "needs_revision" && feedback.trim() === "") {
      setError("Tell the learner what to change before asking for a revision.");
      return;
    }
    await run(
      () =>
        adminApi.post(`/assignments/${item.id}/review`, {
          decision,
          ...(feedback.trim() === "" ? {} : { feedback: feedback.trim() }),
        }),
      {
        success: decision === "accepted" ? "Accepted." : "Sent back with feedback.",
        refresh: ["/assignments"],
      },
    );
  };
  return (
    <Panel
      title={`${item.learnerName}: ${item.lesson.title}`}
      description={`${item.course.title} · sent ${formatDate(item.submittedAt)} · version ${String(item.revision)}`}
      actions={<StatusBadge value={item.status} />}
    >
      <details className="mb-3 text-sm">
        <summary className="cursor-pointer font-medium">What the learner was asked</summary>
        <p className="mt-2 whitespace-pre-line text-muted-foreground">{item.lesson.instructions}</p>
      </details>
      {item.text ? (
        <pre className="mb-3 max-h-72 overflow-auto whitespace-pre-wrap rounded-lg bg-muted p-3 text-sm">
          {item.text}
        </pre>
      ) : null}
      {item.link ? (
        <p className="mb-3 text-sm">
          Link:{" "}
          <a
            className="break-all text-primary underline"
            href={item.link}
            target="_blank"
            rel="noopener noreferrer"
          >
            {item.link}
          </a>
        </p>
      ) : null}
      {error ? <Notice kind="error">{error}</Notice> : null}
      <Field label="Feedback to the learner (they will see this)">
        <textarea
          className={`${inputCls} min-h-20`}
          maxLength={1000}
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
        />
      </Field>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button disabled={busy} onClick={() => void decide("accepted")}>
          Accept
        </Button>
        <Button variant="outline" disabled={busy} onClick={() => void decide("needs_revision")}>
          Ask for changes
        </Button>
      </div>
    </Panel>
  );
}

function LockoutRow({ item }: { item: Lockout }) {
  const { run, busy } = useAdminAction();
  const [reason, setReason] = useState("");
  const short = reason.trim().length < 3;
  return (
    <li className="border-t border-border py-3 first:border-t-0">
      <p className="font-medium">
        {item.learnerName}: {item.lesson.title}
      </p>
      <p className="text-sm text-muted-foreground">
        {item.course.title} · {item.attemptsUsed} attempts, best {item.bestScorePercent}% · last{" "}
        {formatDate(item.lastAttemptAt)}
      </p>
      <form
        className="mt-2 flex flex-wrap items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (short) return;
          void run(
            () =>
              adminApi.post("/quiz-grants", {
                userId: item.userId,
                lessonId: item.lesson.id,
                reason: reason.trim(),
              }),
            {
              success: "Extra attempt given. It opens in 24 hours.",
              refresh: ["/quiz-lockouts"],
            },
          );
        }}
      >
        <div className="min-w-48 flex-1">
          <Field label={`Why give ${item.learnerName} another try?`}>
            <input
              className={inputCls}
              maxLength={300}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </Field>
        </div>
        <Button type="submit" variant="outline" disabled={busy || short}>
          Give one more attempt
        </Button>
      </form>
    </li>
  );
}

/** Learners who used every quiz attempt without passing. Without an extra try they cannot finish the course. */
function LockedQuizzes() {
  const [page, setPage] = useState(1);
  const query = useAdminQuery<Page<Lockout>>("/quiz-lockouts", { page, pageSize: PAGE_SIZE });
  // The last page stays up while the next one loads, so the panel and its pager do not vanish under the cursor.
  const last = useRef(query.data);
  if (query.data) last.current = query.data;
  const data = query.data ?? last.current;
  // Granting the last try on a page can leave the page number past the end: step back to the new last page.
  useEffect(() => {
    if (data && data.items.length === 0 && data.total > 0 && page > 1)
      setPage(Math.ceil(data.total / PAGE_SIZE));
  }, [data, page]);
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (!data || data.total === 0) return null;
  return (
    <div className="mb-6">
      <Panel
        title={`Out of quiz attempts (${String(data.total)})`}
        description="These learners cannot finish their course without another try."
      >
        <ul>
          {data.items.map((i) => (
            <LockoutRow key={`${i.userId}-${i.lesson.id}`} item={i} />
          ))}
        </ul>
        <Pagination
          label="Locked quiz pages"
          page={page}
          pageSize={PAGE_SIZE}
          total={data.total}
          onPage={setPage}
        />
      </Panel>
    </div>
  );
}

function AssignmentsPage() {
  const { get, set, page, setPage } = useUrlFilters();
  const q = get("q");
  // No value means the waiting work; "all" means everything.
  const chosen = get("status", ["needs_revision", "accepted", "all"]) || "submitted";
  const status = chosen === "all" ? "" : chosen;
  const query = useAdminQuery<Page<ReviewItem>>("/assignments", {
    status,
    q,
    page,
    pageSize: PAGE_SIZE,
  });
  return (
    <>
      <PageHeader
        title="Assignments"
        description="Work learners have sent in, oldest first. Accepting finishes the lesson for the learner."
      />
      <LockedQuizzes />
      <FilterBar
        active={q !== "" || status !== "submitted"}
        onReset={() => set({ q: "", status: "" })}
      >
        <SearchInput value={q} label="Learner starts with" onSearch={(v) => set({ q: v })} />
        <SelectFilter
          label="Show"
          value={status}
          onChange={(v) => set({ status: v === "submitted" ? "" : v || "all" })}
          allLabel="Everything"
          options={["submitted", "needs_revision", "accepted"]}
        />
      </FilterBar>
      {query.isError ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : query.data && query.data.items.length === 0 ? (
        <EmptyState
          title={q ? "No work matches" : "Nothing waiting"}
          text="New submissions appear here."
        />
      ) : query.isPending ? (
        <PageSkeleton />
      ) : (
        <div className="space-y-4">
          {query.data.items.map((i) => (
            <ReviewCard key={`${i.id}-${String(i.revision)}-${i.status}`} item={i} />
          ))}
        </div>
      )}
      {query.data ? (
        <Pagination page={page} pageSize={PAGE_SIZE} total={query.data.total} onPage={setPage} />
      ) : null}
    </>
  );
}
