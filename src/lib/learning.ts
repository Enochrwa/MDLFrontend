import { useQuery } from "@tanstack/react-query";
import { academyApi } from "./academy";
import type { CourseCard, EnrolmentView } from "./academy";

export type Enrolled = { course: CourseCard; enrolment: EnrolmentView };

/** The course to carry on with: the API lists the most recently used first. */
export const continueWith = (items: readonly Enrolled[]): Enrolled | undefined =>
  items.find(
    (i) =>
      i.enrolment.status !== "completed" &&
      // A course still waiting to be unlocked has a next lesson but cannot be opened.
      i.enrolment.access.state === "unlocked" &&
      i.enrolment.continueLesson,
  );

/** The signed-in learner's courses and what needs attention. One query, shared by every page that shows them. */
export function useLearning(enabled: boolean) {
  return useQuery({
    queryKey: ["learning"],
    enabled,
    queryFn: async () => {
      const r = await academyApi.learning();
      if (!r.ok) throw new Error(r.reason);
      return { items: r.data.items, attention: r.data.attention ?? [] };
    },
  });
}
