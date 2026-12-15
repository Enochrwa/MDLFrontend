import { Link, createFileRoute, notFound } from "@tanstack/react-router";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { trailFor } from "@/lib/breadcrumbs";
import { PageHero } from "@/components/site/Layout";
import { ApplyForm } from "@/components/internships/ApplyForm";
import { PostingCard } from "@/components/internships/PostingCard";
import { SaveButton } from "@/components/internships/SaveButton";
import {
  COMPENSATION_LABEL,
  DEPARTMENT_LABEL,
  KEYS,
  MODE_LABEL,
  dateText,
  deadlinePassed,
  deadlineText,
  opensLater,
  usePosting,
  workload,
} from "@/lib/internships";
import type { PostingDetail } from "@/lib/internships";
import { TRADING_NAME } from "@/lib/legal";
import { answerTryLater, loadPublic } from "@/lib/public-api";
import {
  NOINDEX_FOLLOW,
  NOT_FOUND_META,
  breadcrumbJsonLd,
  canonicalLinks,
  jobPostingJsonLd,
  jsonLd,
  previewMeta,
} from "@/lib/seo";
import { useSession } from "@/lib/session";

const ANCESTORS = [
  { name: "Home", to: "/" },
  { name: "Internships", to: "/internships" },
] as const;

export const Route = createFileRoute("/internships/$slug")({
  loader: async ({ params, context }) => {
    // The public view only. Match, saved and applied belong to a person and are fetched in the browser.
    const posting = await loadPublic(
      context.queryClient,
      [...KEYS.posting(params.slug), "anonymous"],
      `/internships/${encodeURIComponent(params.slug)}`,
      (body) => body as PostingDetail,
    );
    if (posting.state === "missing") throw notFound();
    if (posting.state === "unavailable") answerTryLater();
    return { posting };
  },
  head: ({ params, loaderData }) => {
    // No loader data means the loader said "not found".
    if (loaderData === undefined) return { meta: NOT_FOUND_META };
    const p = loaderData.posting.state === "ok" ? loaderData.posting.data.posting : undefined;
    const path = `/internships/${params.slug}`;
    const title = p ? `${p.title} | Internship | MDL` : "Internship | Minds Digital Legacy";
    const description = p?.summary ?? "Details of a supervised internship at Minds Digital Legacy.";
    const open = p !== undefined && !p.closed && !opensLater(p) && !deadlinePassed(p);
    // Only an open posting is listed, so only an open posting gets structured data.
    const blocks = open
      ? [
          jobPostingJsonLd(p, TRADING_NAME),
          breadcrumbJsonLd(trailFor(ANCESTORS, { name: p.title, path })),
        ]
      : [];
    return {
      links: canonicalLinks(path),
      meta: [
        { title },
        { name: "description", content: description },
        ...previewMeta({ title, description, card: "default", path }),
        // A closed or not yet open posting is worth following, not listing.
        ...(p !== undefined && !open ? [NOINDEX_FOLLOW] : []),
      ],
      scripts: blocks.flatMap((block) => (block ? [jsonLd(block)] : [])),
    };
  },
  component: PostingPage,
  notFoundComponent: PostingNotAvailable,
});

function PostingNotAvailable() {
  return (
    <div className="container-mdl py-20 text-center">
      <h1 className="text-2xl font-bold text-primary">This internship is not available</h1>
      <p className="mt-2 text-muted-foreground">
        It may have closed or the link may be wrong. See what is open now.
      </p>
      <Link to="/internships" className="mt-4 inline-block font-medium text-primary underline">
        All internships
      </Link>
    </div>
  );
}

function PostingPage() {
  const { slug } = Route.useParams();
  const { posting: loaded } = Route.useLoaderData();
  const session = useSession();
  const query = usePosting(
    slug,
    session.status === "authenticated" ? session.user.email : "anonymous",
    loaded.state === "ok" && loaded.data.posting.slug === slug ? loaded : undefined,
  );

  if (query.isPending) {
    return (
      <div className="container-mdl py-20">
        <p role="status" className="text-muted-foreground">
          Loading…
        </p>
      </div>
    );
  }
  if (query.data === undefined) {
    if (query.error?.message === "rejected:404") return <PostingNotAvailable />;
    return (
      <div className="container-mdl py-20 text-center">
        <p role="alert" className="text-muted-foreground">
          We could not load this internship right now. Please try again in a moment.
        </p>
        <button
          type="button"
          className="mt-4 font-medium text-primary underline"
          onClick={() => void query.refetch()}
        >
          Try again
        </button>
      </div>
    );
  }

  const { posting: p, similar, applied } = query.data;
  const over = p.closed === true || deadlinePassed(p);
  return (
    <>
      <PageHero eyebrow={DEPARTMENT_LABEL[p.department]} title={p.title} text={p.summary} />
      <Breadcrumbs ancestors={ANCESTORS} current={p.title} />
      <div className="container-mdl grid gap-10 py-12 lg:grid-cols-[1fr_28rem]">
        <article>
          {p.closed ? null : (
            <div className="mb-6 flex justify-end">
              <SaveButton key={p.slug} slug={p.slug} title={p.title} saved={p.saved} />
            </div>
          )}

          <dl className="grid gap-4 rounded-xl border border-border bg-muted p-5 text-sm sm:grid-cols-2">
            <div>
              <dt className="font-semibold text-primary">Where</dt>
              <dd>
                {MODE_LABEL[p.mode]} · {p.location}
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-primary">Time</dt>
              <dd>{workload(p)}</dd>
            </div>
            <div>
              <dt className="font-semibold text-primary">Pay</dt>
              <dd>
                {COMPENSATION_LABEL[p.compensation]}
                {p.compensationNote !== "" && <span className="block">{p.compensationNote}</span>}
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-primary">Places and deadline</dt>
              <dd>
                {String(p.slots)} {p.slots === 1 ? "place" : "places"} · {deadlineText(p.closesAt)}
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-primary">Minimum age</dt>
              <dd>{String(p.minAge)}</dd>
            </div>
            {p.startsOn && (
              <div>
                <dt className="font-semibold text-primary">Planned start</dt>
                <dd>{dateText(p.startsOn)}</dd>
              </div>
            )}
          </dl>

          {p.match && p.skills.length > 0 && (
            <div className="mt-5 rounded-xl border border-accent bg-accent/10 p-5 text-sm">
              <p className="font-semibold text-primary">
                Your skills match: {String(p.match.percent)}%
              </p>
              {p.match.matched.length > 0 && (
                <p className="mt-1">You have: {p.match.matched.join(", ")}</p>
              )}
              {p.match.missing.length > 0 && (
                <p className="mt-1 text-muted-foreground">
                  Worth learning: {p.match.missing.join(", ")}. You can still apply.
                </p>
              )}
            </div>
          )}

          <h2 className="mt-8 text-xl font-bold text-primary">About the role</h2>
          <p className="mt-2 whitespace-pre-line text-muted-foreground">{p.description}</p>

          <h2 className="mt-8 text-xl font-bold text-primary">What we are looking for</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
            {p.requirements.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>

          <h2 className="mt-8 text-xl font-bold text-primary">What you will learn</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
            {p.learningGoals.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>

          {p.skills.length > 0 && (
            <>
              <h2 className="mt-8 text-xl font-bold text-primary">Skills</h2>
              <ul className="mt-2 flex flex-wrap gap-2">
                {p.skills.map((skill) => (
                  <li key={skill} className="rounded-full bg-muted px-3 py-1 text-sm">
                    {skill}
                  </li>
                ))}
              </ul>
            </>
          )}
          {[
            { title: "What you will do", items: p.responsibilities },
            { title: "Who can apply", items: p.whoCanApply },
            { title: "What you get", items: p.perks },
          ].map(
            (section) =>
              section.items.length > 0 && (
                <section key={section.title}>
                  <h2 className="mt-8 text-xl font-bold text-primary">{section.title}</h2>
                  <ul className="mt-2 list-disc space-y-1 pl-5 text-muted-foreground">
                    {section.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </section>
              ),
          )}

          <p className="mt-8 rounded-md border border-border bg-muted p-4 text-sm">{p.notice}</p>
        </article>
        <aside>
          {over || opensLater(p) ? (
            <div className="rounded-xl border border-border bg-card p-6 shadow-card">
              <h2 className="text-xl font-bold text-primary">
                {over ? "Applications have closed" : "Applications open soon"}
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                {over
                  ? "This internship is no longer accepting applications."
                  : `You can apply from ${dateText(p.opensAt)}. Come back then.`}
              </p>
              <Link to="/internships" className="mt-3 inline-block text-sm font-medium underline">
                See open internships
              </Link>
            </div>
          ) : (
            <ApplyForm key={p.slug} posting={p} applied={applied} />
          )}
        </aside>
      </div>
      {similar.length > 0 && (
        <section className="container-mdl pb-16" aria-labelledby="similar-heading">
          <h2 id="similar-heading" className="text-2xl font-bold text-primary">
            {over ? "Similar internships that are open" : "Similar internships"}
          </h2>
          <div className="mt-5 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {similar.map((s) => (
              <PostingCard key={s.id} posting={s} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
