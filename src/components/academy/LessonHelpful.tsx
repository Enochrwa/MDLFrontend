import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { academyApi } from "@/lib/academy";
import type { LessonAnswer, LessonFeedback } from "@/lib/academy";

const CHOICES: [LessonAnswer, string][] = [
  ["yes", "Yes"],
  ["no", "No"],
  ["stuck", "I'm stuck"],
];

/** "Was this lesson helpful?" (Sprint 23). Shown to people taking the course. */
export function LessonHelpful({ slug, lessonSlug }: { slug: string; lessonSlug: string }) {
  const client = useQueryClient();
  const key = ["lesson-feedback", slug, lessonSlug];
  const query = useQuery({
    queryKey: key,
    retry: false,
    queryFn: async () => {
      const r = await academyApi.lessonFeedback(slug, lessonSlug);
      if (!r.ok) throw new Error(r.reason);
      return r.data.feedback;
    },
  });
  const [note, setNote] = useState<string | null>(null);
  const save = useMutation({
    mutationFn: async (body: LessonFeedback) => {
      const r = await academyApi.saveLessonFeedback(slug, lessonSlug, body);
      if (!r.ok) throw new Error(r.reason);
      return r.data.feedback;
    },
    onSuccess: (feedback) => {
      client.setQueryData(key, feedback);
      setNote(null);
    },
  });
  // Nothing is offered until we know what they said before, or if the server cannot tell us.
  if (!query.isSuccess) return null;
  const mine = query.data;
  const text = note ?? mine?.note ?? "";

  return (
    <section aria-labelledby="helpful" className="mt-8 rounded-xl border border-border p-4 text-sm">
      <h2 id="helpful" className="font-semibold">
        Was this lesson helpful?
      </h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {CHOICES.map(([answer, label]) => (
          <Button
            key={answer}
            size="sm"
            variant={mine?.answer === answer ? "default" : "outline"}
            aria-pressed={mine?.answer === answer}
            disabled={save.isPending}
            onClick={() => save.mutate({ answer, ...(text.trim() ? { note: text.trim() } : {}) })}
          >
            {label}
          </Button>
        ))}
      </div>
      {mine && mine.answer !== "yes" && (
        <div className="mt-3">
          <label htmlFor="helpful-note">What was unclear? (optional, no personal details)</label>
          <textarea
            id="helpful-note"
            className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2"
            rows={2}
            maxLength={300}
            value={text}
            onChange={(e) => setNote(e.target.value)}
          />
          <Button
            size="sm"
            variant="outline"
            disabled={save.isPending || note === null}
            onClick={() => save.mutate({ answer: mine.answer, note: text.trim() })}
          >
            Send note
          </Button>
        </div>
      )}
      <p role="status" className="mt-2 text-muted-foreground">
        {save.isError
          ? "Your answer was not saved. Please try again."
          : save.isSuccess
            ? "Thank you. Your course team sees this without your name."
            : ""}
      </p>
    </section>
  );
}
