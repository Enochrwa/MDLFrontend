import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { inputCls, selectCls } from "@/components/admin/ui";
import type { Reviewer } from "@/components/admin/SelectionPanel";
import { adminApi, useAdminAction, useAdminQuery } from "@/lib/admin";
import { loadViews, saveView, storeViews } from "@/lib/selection";
import type { SavedView } from "@/lib/selection";

export function SavedViews({
  current,
  onPick,
}: {
  current: Record<string, string>;
  onPick: (filters: Record<string, string>) => void;
}) {
  const [views, setViews] = useState<SavedView[]>([]);
  const [name, setName] = useState("");
  const [picked, setPicked] = useState("");
  // After mount: storage does not exist while the page is rendered on the server.
  useEffect(() => setViews(loadViews()), []);
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
      {views.length > 0 && (
        <select
          aria-label="Saved views"
          className={`${selectCls} w-auto`}
          value={picked}
          onChange={(e) => {
            setPicked(e.target.value);
            const view = views.find((v) => v.name === e.target.value);
            if (view) onPick(view.filters);
          }}
        >
          <option value="">Saved views…</option>
          {views.map((v) => (
            <option key={v.name} value={v.name}>
              {v.name}
            </option>
          ))}
        </select>
      )}
      {picked !== "" && (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => {
            setViews(storeViews(views.filter((v) => v.name !== picked)));
            setPicked("");
          }}
        >
          Delete view
        </Button>
      )}
      <input
        aria-label="Name for this view"
        placeholder="Name these filters"
        className={`${inputCls} w-48`}
        value={name}
        maxLength={40}
        onChange={(e) => setName(e.target.value)}
      />
      <Button
        size="sm"
        variant="outline"
        disabled={name.trim() === ""}
        onClick={() => {
          setViews(saveView(views, name.trim(), current));
          setPicked(name.trim());
          setName("");
        }}
      >
        Save view
      </Button>
    </div>
  );
}

/** Tag or assign every selected row. Adds to what is there; removes nothing. */
export function BulkOrganise({ ids, onDone }: { ids: string[]; onDone: () => void }) {
  const { run, busy } = useAdminAction();
  const people = useAdminQuery<{ items: Reviewer[] }>("/internships/reviewers");
  const [tag, setTag] = useState("");
  const [reviewer, setReviewer] = useState("");
  const apply = async () => {
    const result = await run(
      () =>
        adminApi.post<{ done: number; failed: number }>("/internships/applications/bulk-organise", {
          ids,
          ...(tag.trim() ? { addTags: [tag.trim()] } : {}),
          ...(reviewer ? { addReviewers: [reviewer] } : {}),
        }),
      { success: "Selection updated.", refresh: ["/internships"] },
    );
    if (result.ok && result.data.failed === 0) onDone();
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input
        aria-label="Tag for selected"
        placeholder="Tag"
        className={`${inputCls} w-32`}
        value={tag}
        maxLength={30}
        onChange={(e) => setTag(e.target.value)}
      />
      <select
        aria-label="Reviewer for selected"
        className={`${selectCls} w-auto`}
        value={reviewer}
        onChange={(e) => setReviewer(e.target.value)}
      >
        <option value="">Reviewer…</option>
        {(people.data?.items ?? []).map((p) => (
          <option key={p.id} value={p.id}>
            {p.displayName}
          </option>
        ))}
      </select>
      <Button
        size="sm"
        variant="outline"
        disabled={busy || (!tag.trim() && !reviewer)}
        onClick={() => void apply()}
      >
        Tag or assign
      </Button>
    </div>
  );
}

type Funnel = {
  total: number;
  reached: { stage: string; count: number }[];
  rejected: number;
  withdrawn: number;
  decided: number;
  medianDaysToDecision?: number;
};

export function PostingFunnel({ postingId }: { postingId: string }) {
  const { data } = useAdminQuery<Funnel>(`/internships/postings/${postingId}/funnel`);
  if (!data) return null;
  return (
    <section aria-label="Funnel" className="mb-4 rounded-md border border-border p-3 text-sm">
      <ul className="flex flex-wrap gap-x-4 gap-y-1">
        {data.reached.map((r) => (
          <li key={r.stage}>
            <span className="capitalize">{r.stage}</span> <strong>{r.count}</strong>
          </li>
        ))}
      </ul>
      <p className="mt-1 text-muted-foreground">
        {data.rejected} not offered, {data.withdrawn} withdrawn.{" "}
        {data.medianDaysToDecision === undefined
          ? "No decisions yet."
          : `Median ${String(data.medianDaysToDecision)} days to a decision (${String(data.decided)} decided).`}
      </p>
    </section>
  );
}
