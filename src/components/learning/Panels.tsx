import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { RowsSkeleton } from "@/components/site/Skeletons";
import { academyApi, certificatesApi, suggestStart } from "@/lib/academy";
import type { AttentionItem } from "@/lib/academy";
import type { Enrolled } from "@/lib/learning";
import { KEYS, internshipsApi } from "@/lib/internships";
import type { SkillLevel } from "@/lib/api";

export function ContinueCard({ item }: { item: Enrolled }) {
  const lesson = item.enrolment.continueLesson;
  if (!lesson) return null;
  return (
    <section
      aria-labelledby="continue-title"
      className="rounded-xl border border-accent/50 bg-accent/10 p-6"
    >
      <h2 id="continue-title" className="text-xl font-bold text-primary">
        Carry on learning
      </h2>
      <p className="mt-1 break-words">
        {lesson.title} <span className="text-muted-foreground">in {item.course.title}</span>
      </p>
      <p className="mt-1 text-sm text-muted-foreground">
        {item.enrolment.progress.percent}% of the course done
      </p>
      <Button asChild variant="gold" className="mt-4">
        <Link
          to="/courses/$slug/learn/$lessonSlug"
          params={{ slug: item.course.slug, lessonSlug: lesson.slug }}
        >
          Resume lesson
        </Link>
      </Button>
    </section>
  );
}

function Panel({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="min-h-40 rounded-xl border border-border bg-card p-6">
      <h2 id={id} className="text-lg font-bold text-primary">
        {title}
      </h2>
      <div className="mt-3 text-sm">{children}</div>
    </section>
  );
}

function Failed({ what, retry }: { what: string; retry: () => void }) {
  return (
    <div role="alert">
      <p className="text-destructive">We could not load {what}.</p>
      <Button variant="outline" size="sm" className="mt-2" onClick={retry}>
        Try again
      </Button>
    </div>
  );
}

const ROW = "font-medium text-primary underline";

export function AttentionPanel({
  items,
  loading,
  failed,
  retry,
}: {
  items: readonly AttentionItem[];
  loading: boolean;
  failed: boolean;
  retry: () => void;
}) {
  return (
    <Panel id="attention-title" title="Needs your attention">
      {failed ? (
        <Failed what="this" retry={retry} />
      ) : loading ? (
        <RowsSkeleton label="Loading what needs attention…" rows={2} />
      ) : items.length === 0 ? (
        <p className="text-muted-foreground">Nothing is waiting on you.</p>
      ) : (
        <ul className="space-y-3">
          {items.map((a) => (
            <li key={`${a.course.slug}/${a.lesson.slug}`} className="break-words">
              <Link
                to="/courses/$slug/learn/$lessonSlug"
                params={{ slug: a.course.slug, lessonSlug: a.lesson.slug }}
                className={ROW}
              >
                {a.lesson.title}
              </Link>
              <span className="block text-muted-foreground">
                {a.type === "revision" ? "Changes requested" : "Quiz locked: no attempts left"} ·{" "}
                {a.course.title}
              </span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function CertificatesPanel() {
  const query = useQuery({
    queryKey: ["certificates"],
    queryFn: async () => {
      const r = await certificatesApi.mine();
      if (!r.ok) throw new Error(r.reason);
      return r.data.items;
    },
  });
  // Revoked ones stay listed: the notice about a revocation leads here.
  const earned = query.data ?? [];
  return (
    <Panel id="certificates-title" title="Certificates">
      {query.isError ? (
        <Failed what="your certificates" retry={() => void query.refetch()} />
      ) : query.isPending ? (
        <RowsSkeleton label="Loading certificates…" rows={2} />
      ) : earned.length === 0 ? (
        <p className="text-muted-foreground">Finish a course to earn your first certificate.</p>
      ) : (
        <ul className="space-y-2">
          {earned.map((c) => (
            <li key={c.id}>
              {c.revoked ? (
                <span className="text-muted-foreground">{c.course.title} · no longer valid</span>
              ) : (
                <Link to="/certificate/$id" params={{ id: c.publicId }} className={ROW}>
                  {c.course.title}
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function SavedPanel() {
  const query = useQuery({
    queryKey: KEYS.saved,
    queryFn: async () => {
      const r = await internshipsApi.saved();
      if (!r.ok) throw new Error(r.reason);
      return r.data.items;
    },
  });
  return (
    <Panel id="saved-title" title="Saved internships">
      {query.isError ? (
        <Failed what="your saved internships" retry={() => void query.refetch()} />
      ) : query.isPending ? (
        <RowsSkeleton label="Loading saved internships…" rows={2} />
      ) : query.data.length === 0 ? (
        <p className="text-muted-foreground">
          Nothing saved yet.{" "}
          <Link to="/internships" className={ROW}>
            See internships
          </Link>
        </p>
      ) : (
        <ul className="space-y-2">
          {query.data.map((p) => (
            <li key={p.slug} className="break-words">
              <Link to="/internships/$slug" params={{ slug: p.slug }} className={ROW}>
                {p.title}
              </Link>
              {p.open ? null : <span className="text-muted-foreground"> · closed</span>}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export function SuggestedPanel({
  level,
  started,
  startedFailed,
  retryStarted,
}: {
  level: SkillLevel | null;
  /** Undefined while the learner's courses are still loading. */
  started: ReadonlySet<string> | undefined;
  startedFailed: boolean;
  retryStarted: () => void;
}) {
  const query = useQuery({
    queryKey: ["catalogue", "", ""],
    staleTime: 60_000,
    enabled: level !== null,
    queryFn: async () => {
      const r = await academyApi.catalogue();
      if (!r.ok) throw new Error(r.reason);
      return r.data;
    },
  });
  const next = query.data && started ? suggestStart(query.data.courses, level, started) : undefined;
  return (
    <Panel id="suggested-title" title="Suggested next course">
      {level === null ? (
        <p className="text-muted-foreground">
          <Link to="/account" className={ROW}>
            Say where you are starting from
          </Link>{" "}
          to get a suggestion.
        </p>
      ) : query.isError || startedFailed ? (
        <Failed
          what="a suggestion"
          retry={() => {
            retryStarted();
            void query.refetch();
          }}
        />
      ) : !query.data || !started ? (
        <RowsSkeleton label="Loading a suggestion…" rows={1} />
      ) : next ? (
        <Link to="/courses/$slug" params={{ slug: next.slug }} className={ROW}>
          {next.title}
        </Link>
      ) : (
        <p className="text-muted-foreground">You have started every course.</p>
      )}
    </Panel>
  );
}
