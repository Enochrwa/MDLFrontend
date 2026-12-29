import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Field, inputCls, selectCls } from "@/components/admin/ui";
import { adminApi, useAdminAction, useAdminQuery } from "@/lib/admin";
import type { AdminApplication } from "@/lib/internships";

export type Reviewer = { id: string; displayName: string };

/** Reviewers, tags and the shared scorecard for one application. Staff only. */
export function SelectionPanel({
  application: a,
  canReview,
  onDirty,
}: {
  application: AdminApplication;
  canReview: boolean;
  /** Tells the dialog there is something unsaved, so it is not dropped by closing or moving on. */
  onDirty: (dirty: boolean) => void;
}) {
  const { run, busy } = useAdminAction();
  const people = useAdminQuery<{ items: Reviewer[] }>("/internships/reviewers");
  const names = new Map((people.data?.items ?? []).map((p) => [p.id, p.displayName]));
  const [tag, setTag] = useState("");
  const [draft, setDraft] = useState<Record<string, number>>(() =>
    Object.fromEntries((a.scoring.mine?.scores ?? []).map((s) => [s.criterionId, s.score])),
  );
  const base = `/internships/applications/${a.id}`;
  const refresh = ["/internships"];
  const put = (path: string, body: object, success: string) =>
    run(() => adminApi.put(`${base}/${path}`, body), { success, refresh });
  const setReviewers = (reviewerIds: string[]) =>
    put("reviewers", { reviewerIds }, "Reviewers saved.");
  const { criteria, others, hidden, average, count } = a.scoring;
  const complete = criteria.every((c) => draft[c.id] !== undefined);
  const saved = new Map((a.scoring.mine?.scores ?? []).map((s) => [s.criterionId, s.score]));
  const unsaved = tag.trim() !== "" || criteria.some((c) => draft[c.id] !== saved.get(c.id));
  useEffect(() => onDirty(unsaved), [unsaved, onDirty]);

  return (
    <section aria-label="Selection" className="space-y-3 rounded-md border border-border p-3">
      <h3 className="font-semibold">Selection (staff only)</h3>

      <div className="flex flex-wrap items-center gap-2">
        <span>Reviewers:</span>
        {a.reviewerIds.length === 0 && <span className="text-muted-foreground">nobody yet</span>}
        {a.reviewerIds.map((id) => (
          <span key={id} className="rounded-full bg-muted px-2 py-1">
            {names.get(id) ?? "Former reviewer"}
            {canReview && (
              <button
                type="button"
                className="ml-2"
                aria-label={`Remove reviewer ${names.get(id) ?? ""}`}
                disabled={busy}
                onClick={() => void setReviewers(a.reviewerIds.filter((x) => x !== id))}
              >
                ×
              </button>
            )}
          </span>
        ))}
        {canReview && a.reviewerIds.length < 5 && (
          <select
            aria-label="Add a reviewer"
            className={`${selectCls} w-auto`}
            value=""
            disabled={busy}
            onChange={(e) => void setReviewers([...a.reviewerIds, e.target.value])}
          >
            <option value="">Add…</option>
            {(people.data?.items ?? [])
              .filter((p) => !a.reviewerIds.includes(p.id))
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.displayName}
                </option>
              ))}
          </select>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span>Tags:</span>
        {a.tags.map((t) => (
          <span key={t} className="rounded-full bg-muted px-2 py-1">
            {t}
            {canReview && (
              <button
                type="button"
                className="ml-2"
                aria-label={`Remove tag ${t}`}
                disabled={busy}
                onClick={() =>
                  void put("tags", { tags: a.tags.filter((x) => x !== t) }, "Tag removed.")
                }
              >
                ×
              </button>
            )}
          </span>
        ))}
        {canReview && (
          <>
            <input
              aria-label="New tag"
              className={`${inputCls} w-40`}
              value={tag}
              maxLength={30}
              onChange={(e) => setTag(e.target.value)}
            />
            <Button
              size="sm"
              variant="outline"
              disabled={busy || tag.trim() === ""}
              onClick={() =>
                void put("tags", { tags: [...a.tags, tag] }, "Tag added.").then((r) => {
                  if (r.ok) setTag("");
                })
              }
            >
              Add tag
            </Button>
          </>
        )}
      </div>

      {criteria.length === 0 ? (
        <p className="text-muted-foreground">
          This posting has no scoring criteria. Add them when you edit the posting.
        </p>
      ) : (
        <div className="space-y-2">
          {canReview && (
            <div className="grid gap-2 sm:grid-cols-2">
              {criteria.map((c) => (
                <Field key={c.id} label={c.label}>
                  <select
                    className={selectCls}
                    value={draft[c.id] ?? ""}
                    onChange={(e) => setDraft({ ...draft, [c.id]: Number(e.target.value) })}
                  >
                    <option value="" disabled>
                      Choose…
                    </option>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n} / 5
                      </option>
                    ))}
                  </select>
                </Field>
              ))}
            </div>
          )}
          {canReview && (
            <Button
              size="sm"
              disabled={busy || !complete}
              onClick={() =>
                void put(
                  "scorecard",
                  { scores: criteria.map((c) => ({ criterionId: c.id, score: draft[c.id] })) },
                  "Your scores are saved.",
                )
              }
            >
              Save my scores
            </Button>
          )}
          {hidden ? (
            <p className="text-muted-foreground">
              {count} scorecard(s) from colleagues. Save yours to see them.
            </p>
          ) : (
            <>
              {average !== undefined && (
                <p>
                  Average {average} / 5 from {count} reviewer(s)
                </p>
              )}
              <ul className="space-y-1 text-muted-foreground">
                {others.map((card) => (
                  <li key={card.by}>
                    {names.get(card.by) ?? "Former reviewer"}:{" "}
                    {card.scores
                      .map(
                        (s) =>
                          `${criteria.find((c) => c.id === s.criterionId)?.label ?? "Old criterion"} ${String(s.score)}`,
                      )
                      .join(", ")}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </section>
  );
}
