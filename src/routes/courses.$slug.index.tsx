import { useEffect, useState } from "react";
import { Link, createFileRoute, notFound, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Eye, PlayCircle, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { PageHero } from "@/components/site/Layout";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { trailFor } from "@/lib/breadcrumbs";
import { Blocks } from "@/components/academy/Blocks";
import { ShareCourse } from "@/components/academy/ShareCourse";
import { CourseCardView } from "@/components/academy/CourseCardView";
import { LEVEL_LABEL, academyApi, formatDuration, relatedCourses } from "@/lib/academy";
import type { CourseCard, CourseDetail } from "@/lib/academy";
import { guidesForCourse } from "@/lib/guides";
import { TRADING_NAME } from "@/lib/legal";
import { answerTryLater, loadPublic } from "@/lib/public-api";
import { failureText } from "@/components/auth/helpers";
import {
  NOT_FOUND_META,
  breadcrumbJsonLd,
  canonicalLinks,
  courseCard,
  courseJsonLd,
  jsonLd,
  previewMeta,
} from "@/lib/seo";
import { useSession } from "@/lib/session";

const ANCESTORS = [
  { name: "Home", to: "/" },
  { name: "Courses", to: "/courses" },
] as const;

const LANGUAGE_LABEL: Record<CourseDetail["language"], string> = {
  en: "English",
  rw: "Kinyarwanda",
  fr: "French",
};

export const Route = createFileRoute("/courses/$slug/")({
  loader: async ({ params, context }) => {
    // The key the page's own query uses, so it renders from the cache with no second request. The catalogue is
    // read beside it for the "more courses" links; if it cannot be read the page simply has none.
    const [course, catalogue] = await Promise.all([
      loadPublic(
        context.queryClient,
        ["course", params.slug],
        `/courses/${encodeURIComponent(params.slug)}`,
        (body) => (body as { course: CourseDetail }).course,
      ),
      loadPublic(
        context.queryClient,
        ["catalogue", "", ""],
        "/courses",
        (body) => body as { courses: CourseCard[] },
      ),
    ]);
    if (course.state === "missing") throw notFound();
    if (course.state === "unavailable") answerTryLater();
    return { course, catalogue };
  },
  head: ({ params, loaderData }) => {
    // No loader data means the loader said "not found".
    if (loaderData === undefined) return { meta: NOT_FOUND_META };
    const course = loaderData.course.state === "ok" ? loaderData.course.data : undefined;
    const path = `/courses/${params.slug}`;
    const title = course ? `${course.title} | Free course | MDL` : "Course | Minds Digital Legacy";
    const description = course?.summary ?? "Practical lessons you can follow at your own pace.";
    const blocks = course
      ? [
          courseJsonLd(course, TRADING_NAME),
          breadcrumbJsonLd(trailFor(ANCESTORS, { name: course.title, path })),
        ]
      : [];
    return {
      links: canonicalLinks(path),
      meta: [
        { title },
        { name: "description", content: description },
        ...previewMeta({ title, description, card: courseCard(params.slug), path }),
      ],
      scripts: blocks.flatMap((block) => (block ? [jsonLd(block)] : [])),
    };
  },
  component: CoursePage,
  notFoundComponent: CourseNotFound,
});

/**
 * An archived course has no public page, but someone already enrolled keeps their lessons. Give them the way back.
 */
function CourseNotFound() {
  const { slug } = Route.useParams();
  const session = useSession();
  const enrolment = useQuery({
    queryKey: ["enrolment", slug],
    enabled: session.status === "authenticated",
    retry: false,
    queryFn: async () => {
      const r = await academyApi.enrolment(slug);
      if (!r.ok) throw new Error(r.reason);
      return r.data.enrolment;
    },
  });
  const resume = enrolment.data?.continueLesson?.slug;
  if (enrolment.data && resume)
    return (
      <div className="container-mdl py-16">
        <h1 className="text-2xl font-bold text-primary">This course is no longer offered</h1>
        <p className="mt-2 text-muted-foreground">
          New learners cannot join, but you are enrolled and can carry on where you left off.
        </p>
        <Button asChild variant="gold" className="mt-6">
          <Link to="/courses/$slug/learn/$lessonSlug" params={{ slug, lessonSlug: resume }}>
            Continue
          </Link>
        </Button>
      </div>
    );
  return (
    <div className="container-mdl py-16">
      <h1 className="text-2xl font-bold text-primary">Course not found</h1>
      <p className="mt-2 text-muted-foreground">
        It may have been renamed or is not published yet.
      </p>
      <Button asChild className="mt-6">
        <Link to="/courses">Browse courses</Link>
      </Button>
    </div>
  );
}

function CoursePage() {
  const { slug } = Route.useParams();
  const { course: loaded, catalogue } = Route.useLoaderData();
  const initial = loaded.state === "ok" && loaded.data.slug === slug ? loaded : undefined;
  const session = useSession();
  const navigate = useNavigate();
  const client = useQueryClient();
  // The server cannot know who is signed in. The header may have answered that before this page hydrates, so the
  // first client render has to match the server's.
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);

  const course = useQuery({
    queryKey: ["course", slug],
    // The server's copy comes from the loader; it never fetches from inside a component.
    enabled: typeof window !== "undefined",
    staleTime: 60_000,
    ...(initial ? { initialData: initial.data, initialDataUpdatedAt: initial.updatedAt } : {}),
    queryFn: async () => {
      const r = await academyApi.course(slug);
      if (!r.ok) throw new Error(r.reason);
      return r.data.course;
    },
    retry: false,
  });
  const enrolment = useQuery({
    queryKey: ["enrolment", slug],
    enabled: session.status === "authenticated",
    queryFn: async () => {
      const r = await academyApi.enrolment(slug);
      if (!r.ok) throw new Error(r.reason);
      return r.data.enrolment;
    },
  });
  const enrol = useMutation({
    mutationFn: async () => {
      const r = await academyApi.enrol(slug);
      if (!r.ok) throw new Error(r.reason);
      return r.data.enrolment;
    },
    onSuccess: async (e) => {
      client.setQueryData(["enrolment", slug], e);
      await client.invalidateQueries({ queryKey: ["learning"] });
    },
  });
  const leave = useMutation({
    mutationFn: async () => {
      const r = await academyApi.withdraw(slug);
      if (!r.ok) throw new Error(r.reason);
    },
    onSuccess: async () => {
      enrol.reset();
      client.setQueryData(["enrolment", slug], null);
      await client.invalidateQueries({ queryKey: ["learning"] });
    },
  });

  if (course.isPending)
    return (
      <p role="status" className="container-mdl py-16 text-muted-foreground">
        Loading course…
      </p>
    );
  if (!course.data) {
    // The API's "no such course" arrives as a refusal; anything else is a passing problem.
    if (course.error?.message === "rejected") return <CourseNotFound />;
    return (
      <div className="container-mdl py-16">
        <p role="alert" className="text-muted-foreground">
          {failureText(course.error?.message ?? "unavailable")}
        </p>
        <Button className="mt-6" onClick={() => void course.refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  const c = course.data;
  const mine = enrolment.data ?? enrol.data ?? null;
  const first = c.sections[0]?.lessons[0];
  const target = mine?.continueLesson?.slug ?? first?.slug;
  const locked = mine?.access.state === "locked";

  return (
    <>
      <PageHero eyebrow={c.category.name} title={c.title} text={c.summary} />
      <Breadcrumbs ancestors={ANCESTORS} current={c.title} />
      <div className="container-mdl grid gap-10 py-12 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-10">
          <section aria-labelledby="about">
            <h2 id="about" className="mb-3 text-2xl font-bold text-primary">
              About this course
            </h2>
            <Blocks blocks={c.description} />
          </section>
          {c.audience ? (
            <section aria-labelledby="audience">
              <h2 id="audience" className="mb-3 text-2xl font-bold text-primary">
                Who this course is for
              </h2>
              <p className="leading-7 text-foreground/90">{c.audience}</p>
            </section>
          ) : null}
          <section aria-labelledby="learn">
            <h2 id="learn" className="mb-3 text-2xl font-bold text-primary">
              What you will learn
            </h2>
            <ul className="space-y-2">
              {c.outcomes.map((o) => (
                <li key={o} className="flex gap-2">
                  <Check className="mt-1 h-4 w-4 shrink-0 text-accent" aria-hidden />
                  {o}
                </li>
              ))}
            </ul>
          </section>
          <section aria-labelledby="outline">
            <h2 id="outline" className="mb-3 text-2xl font-bold text-primary">
              Lessons
            </h2>
            {c.sections.map((s) => (
              <div key={s.title} className="mb-6">
                <h3 className="font-semibold">{s.title}</h3>
                <ol className="mt-2 divide-y divide-border rounded-lg border border-border">
                  {s.lessons.map((l) => (
                    <li key={l.slug} className="flex items-center gap-3 p-3 text-sm">
                      {l.kind === "video" ? (
                        <PlayCircle className="h-4 w-4 text-accent" aria-hidden />
                      ) : (
                        <BookOpen className="h-4 w-4 text-accent" aria-hidden />
                      )}
                      <span className="flex-1">
                        {l.isPreview || mine?.access.state === "unlocked" ? (
                          <Link
                            to="/courses/$slug/learn/$lessonSlug"
                            params={{ slug, lessonSlug: l.slug }}
                            className="font-medium hover:underline"
                          >
                            {l.title}
                          </Link>
                        ) : (
                          <span className="font-medium">{l.title}</span>
                        )}
                        <span className="block text-muted-foreground">{l.summary}</span>
                      </span>
                      {l.isPreview ? (
                        <span className="flex items-center gap-1 text-xs text-primary">
                          <Eye className="h-3.5 w-3.5" aria-hidden />
                          Free preview
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </section>
        </div>
        <aside
          className="h-fit rounded-xl border border-border bg-card p-6 shadow-card lg:sticky lg:top-24"
          aria-label="Enrolment"
        >
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Level</dt>
              <dd>{LEVEL_LABEL[c.level]}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Language</dt>
              <dd>{LANGUAGE_LABEL[c.language]}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Lessons</dt>
              <dd>{c.stats.lessonCount}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Time</dt>
              <dd>{formatDuration(c.stats.totalDurationSec)}</dd>
            </div>
          </dl>
          {c.prerequisites.length > 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">
              Helpful first:{" "}
              {c.prerequisites.map((p, i) => (
                <span key={p.slug}>
                  {i > 0 ? ", " : ""}
                  <Link to="/courses/$slug" params={{ slug: p.slug }} className="underline">
                    {p.title}
                  </Link>
                </span>
              ))}
            </p>
          ) : null}
          <div className="mt-6 space-y-3">
            {mine ? (
              <>
                <Progress value={mine.progress.percent} aria-label="Your progress" />
                <p className="text-sm text-muted-foreground">
                  {mine.status === "completed"
                    ? "You completed this course."
                    : `${mine.progress.percent}% complete`}
                </p>
                {locked ? (
                  <p role="status" className="text-sm">
                    This course is locked. {unlockHint(c.unlockPolicy)}{" "}
                    <Link to="/invite" className="font-medium text-primary underline">
                      Invite friends or enter a code
                    </Link>
                  </p>
                ) : target ? (
                  <Button asChild variant="gold" className="w-full">
                    <Link
                      to="/courses/$slug/learn/$lessonSlug"
                      params={{ slug, lessonSlug: target }}
                    >
                      {mine.progress.percent > 0 ? "Continue" : "Start learning"}
                    </Link>
                  </Button>
                ) : null}
                {mine.status === "active" ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full"
                    disabled={leave.isPending}
                    onClick={() => {
                      if (
                        window.confirm(
                          "Leave this course? Your progress is kept if you enrol again while it is offered.",
                        )
                      )
                        leave.mutate();
                    }}
                  >
                    Leave course
                  </Button>
                ) : null}
                {leave.isError ? (
                  <p role="alert" className="text-sm text-destructive">
                    {failureText(leave.error.message)}
                  </p>
                ) : null}
              </>
            ) : hydrated && session.status === "authenticated" ? (
              <Button
                variant="gold"
                className="w-full"
                disabled={enrol.isPending}
                onClick={() => enrol.mutate()}
              >
                {enrol.isPending ? "Enrolling…" : "Enrol for free"}
              </Button>
            ) : (
              <Button
                variant="gold"
                className="w-full"
                disabled={!hydrated || session.status === "loading"}
                onClick={() => void navigate({ to: "/login" })}
              >
                Sign in to enrol
              </Button>
            )}
            {enrol.isError ? (
              <p role="alert" className="text-sm text-destructive">
                {failureText(enrol.error.message)}
              </p>
            ) : null}
          </div>
        </aside>
        {/* Below both columns: a course is shared after reading about it. */}
        <div className="lg:col-span-2">
          <ShareCourse key={slug} slug={slug} title={c.title} />
        </div>
      </div>
      <RelatedLinks
        course={c}
        others={catalogue.state === "ok" ? relatedCourses(catalogue.data.courses, c) : []}
      />
    </>
  );
}

/** Links onward from a course: other courses and the guides that point here. Plain links, in the first HTML. */
function RelatedLinks({ course, others }: { course: CourseDetail; others: CourseCard[] }) {
  const guides = guidesForCourse(course.slug);
  if (others.length === 0 && guides.length === 0) return null;
  return (
    <div className="container-mdl space-y-12 pb-16">
      {guides.length > 0 ? (
        <section aria-labelledby="course-guides">
          <h2 id="course-guides" className="text-2xl font-bold text-primary">
            Guides on this topic
          </h2>
          <ul className="mt-3 space-y-2">
            {guides.map((g) => (
              <li key={g.slug}>
                <Link
                  to="/guides/$slug"
                  params={{ slug: g.slug }}
                  className="font-medium text-primary underline"
                >
                  {g.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {others.length > 0 ? (
        <section aria-labelledby="more-courses">
          <h2 id="more-courses" className="text-2xl font-bold text-primary">
            More courses
          </h2>
          <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {others.map((o) => (
              <CourseCardView key={o.slug} course={o} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

function unlockHint(policy: { type: "open" | "referral" | "code" }): string {
  if (policy.type === "referral")
    // The number needed is a platform setting (it can differ per person), so the invite page states it.
    return "It opens when enough friends join with your link. Your invite page shows how many.";
  if (policy.type === "code") return "It opens with an unlock code from a school or partner.";
  return "";
}
