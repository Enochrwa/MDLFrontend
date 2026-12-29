import { EmptyState, ErrorState, PageSkeleton } from "@/components/admin/ui";
import { formatDate, useAdminQuery } from "@/lib/admin";

interface LessonFeedbackSummary {
  lessonId: string;
  title: string;
  yes: number;
  no: number;
  stuck: number;
  notes: { answer: "no" | "stuck"; note: string; at: string }[];
}

/** What learners said about each lesson (Sprint 23). No names, by design (ADR 0027). */
export function CourseFeedbackPanel({ courseId }: { courseId: string }) {
  const query = useAdminQuery<{ lessons: LessonFeedbackSummary[] }>(
    `/courses/${courseId}/lesson-feedback`,
  );
  if (query.isPending) return <PageSkeleton rows={3} />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (query.data.lessons.length === 0)
    return <EmptyState title="No answers yet" text="Learners answer at the end of each lesson." />;
  return (
    <ul className="space-y-3 text-sm">
      {query.data.lessons.map((l) => (
        <li key={l.lessonId} className="rounded-md border border-border p-3">
          <h3 className="font-semibold">{l.title}</h3>
          <p className="text-muted-foreground">
            Helpful: {l.yes} · Not helpful: {l.no} · Stuck: {l.stuck}
          </p>
          {l.notes.length > 0 && (
            <ul className="mt-2 list-disc pl-5">
              {l.notes.map((n, i) => (
                <li key={`${n.at}-${String(i)}`} className="break-words">
                  {n.note}{" "}
                  <span className="text-muted-foreground">
                    ({n.answer === "stuck" ? "stuck" : "not helpful"}, {formatDate(n.at)})
                  </span>
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}
