import { useEffect } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { PageHero } from "@/components/site/Layout";
import { CourseCardView } from "@/components/academy/CourseCardView";
import { Bone, CardGridSkeleton } from "@/components/site/Skeletons";
import {
  AttentionPanel,
  CertificatesPanel,
  ContinueCard,
  SavedPanel,
  SuggestedPanel,
} from "@/components/learning/Panels";
import { continueWith, useLearning } from "@/lib/learning";
import { authHead, failureText } from "@/components/auth/helpers";
import { useSession } from "@/lib/session";

export const Route = createFileRoute("/learning")({
  head: authHead("My learning"),
  component: LearningPage,
});

/** Courses still under way come before finished ones; the order is otherwise unchanged. */
function inProgressFirst<T extends { enrolment: { status: string } }>(items: T[]): T[] {
  const rank = (i: T) => (i.enrolment.status === "completed" ? 1 : 0);
  return [...items].sort((a, b) => rank(a) - rank(b));
}

function LearningPage() {
  const session = useSession();
  const navigate = useNavigate();
  useEffect(() => {
    if (session.status === "anonymous") void navigate({ to: "/login", replace: true });
  }, [session.status, navigate]);
  const query = useLearning(session.status === "authenticated");
  const items = query.data?.items;
  const resume = items ? continueWith(items) : undefined;
  const retry = () => void query.refetch();
  return (
    <>
      <PageHero
        eyebrow="MDL Digital Academy"
        title="My learning"
        text="Pick up where you left off."
      />
      {/* Tall from the start, so the footer is never drawn on screen and then pushed away. */}
      <div className="container-mdl min-h-screen space-y-10 py-12">
        {resume ? (
          <ContinueCard item={resume} />
        ) : query.isPending ? (
          <Bone className="h-48 w-full rounded-xl" />
        ) : null}
        {session.status === "authenticated" ? (
          <div className="grid gap-5 md:grid-cols-2">
            <AttentionPanel
              items={query.data?.attention ?? []}
              loading={query.isPending}
              failed={query.isError}
              retry={retry}
            />
            <CertificatesPanel />
            <SavedPanel />
            <SuggestedPanel
              level={session.user.skillLevel}
              started={items ? new Set(items.map((i) => i.course.slug)) : undefined}
              startedFailed={query.isError}
              retryStarted={retry}
            />
          </div>
        ) : (
          <CardGridSkeleton label="Loading your learning…" count={2} />
        )}
        <section aria-labelledby="courses-title">
          <h2 id="courses-title" className="mb-5 text-xl font-bold text-primary">
            Your courses
          </h2>
          {query.isError ? (
            <div role="alert">
              <p className="text-destructive">{failureText(query.error.message)}</p>
              <Button variant="outline" size="sm" className="mt-2" onClick={retry}>
                Try again
              </Button>
            </div>
          ) : !items ? (
            <CardGridSkeleton label="Loading your courses…" />
          ) : items.length === 0 ? (
            <div>
              <p className="text-muted-foreground">You have not enrolled in a course yet.</p>
              <Button asChild variant="gold" className="mt-4">
                <Link to="/courses">Browse courses</Link>
              </Button>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {inProgressFirst(items).map((i) => (
                <CourseCardView key={i.course.slug} course={i.course} enrolment={i.enrolment} />
              ))}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
