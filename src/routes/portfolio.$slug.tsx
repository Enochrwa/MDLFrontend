import { Link, createFileRoute, notFound } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { PageHero } from "@/components/site/Layout";
import { Button } from "@/components/ui/button";
import { request } from "@/lib/api";
import { trailFor } from "@/lib/breadcrumbs";
import { caseStudyCopy } from "@/lib/content";
import type { PublicCaseStudy } from "@/lib/delivery";
import { TRADING_NAME } from "@/lib/legal";
import { answerTryLater, loadPublic } from "@/lib/public-api";
import {
  NOT_FOUND_META,
  articleJsonLd,
  breadcrumbJsonLd,
  canonicalLinks,
  jsonLd,
  previewMeta,
} from "@/lib/seo";

const ANCESTORS = [
  { name: "Home", to: "/" },
  { name: "Portfolio", to: "/portfolio" },
] as const;

export const Route = createFileRoute("/portfolio/$slug")({
  loader: async ({ params, context }) => {
    const study = await loadPublic(
      context.queryClient,
      ["case-study", params.slug],
      `/case-studies/${encodeURIComponent(params.slug)}`,
      (body) => (body as { caseStudy: PublicCaseStudy }).caseStudy,
    );
    if (study.state === "missing") throw notFound();
    if (study.state === "unavailable") answerTryLater();
    return { study };
  },
  head: ({ params, loaderData }) => {
    if (loaderData === undefined) return { meta: NOT_FOUND_META };
    const cs = loaderData.study.state === "ok" ? loaderData.study.data : undefined;
    const path = `/portfolio/${params.slug}`;
    const title = cs ? `${cs.title} | Case study | MDL` : "Case study | Minds Digital Legacy";
    const description = cs?.summary ?? "A project by Minds Digital Legacy.";
    const blocks = cs
      ? [
          articleJsonLd(
            {
              path,
              title: cs.title,
              description: cs.summary,
              published: cs.publishedAt.slice(0, 10),
            },
            TRADING_NAME,
          ),
          breadcrumbJsonLd(trailFor(ANCESTORS, { name: cs.title, path })),
        ]
      : [];
    return {
      links: canonicalLinks(path),
      meta: [
        { title },
        { name: "description", content: description },
        ...previewMeta({ title, description, card: "default", path }),
      ],
      scripts: blocks.flatMap((block) => (block ? [jsonLd(block)] : [])),
    };
  },
  component: CaseStudyPage,
  notFoundComponent: CaseStudyNotFound,
});

function CaseStudyNotFound() {
  return (
    <div className="container-mdl py-16">
      <h1 className="text-2xl font-bold text-primary">Case study not found</h1>
      <p className="mt-2 text-muted-foreground">It may have been withdrawn.</p>
      <Button asChild className="mt-6">
        <Link to="/portfolio">Back to the portfolio</Link>
      </Button>
    </div>
  );
}

function CaseStudyPage() {
  const { slug } = Route.useParams();
  const { study: loaded } = Route.useLoaderData();
  const initial = loaded.state === "ok" && loaded.data.slug === slug ? loaded : undefined;
  const query = useQuery({
    queryKey: ["case-study", slug],
    enabled: typeof window !== "undefined",
    // Consent can be withdrawn at any time, so the browser always checks again.
    staleTime: 0,
    retry: false,
    ...(initial ? { initialData: initial.data, initialDataUpdatedAt: initial.updatedAt } : {}),
    queryFn: async () => {
      const r = await request<{ caseStudy: PublicCaseStudy }>(
        "GET",
        `/case-studies/${encodeURIComponent(slug)}`,
      );
      if (!r.ok) throw new Error(r.reason);
      return r.data.caseStudy;
    },
  });

  if (query.error?.message === "rejected") return <CaseStudyNotFound />;
  const cs = query.data;
  if (!cs)
    return (
      <div className="container-mdl py-16">
        <p role="status" className="text-muted-foreground">
          {query.isError ? "We could not load this case study right now." : "Loading…"}
        </p>
      </div>
    );

  const parts = [
    { id: "challenge", title: "Challenge", text: cs.challenge },
    { id: "approach", title: "What we did", text: cs.approach },
    { id: "result", title: "Result", text: cs.result },
  ];
  return (
    <>
      <PageHero eyebrow={cs.sector} title={cs.title} text={cs.summary} />
      <Breadcrumbs ancestors={ANCESTORS} current={cs.title} />
      <article className="container-mdl max-w-3xl space-y-8 py-12">
        {cs.clientName ? <p className="font-medium">Client: {cs.clientName}</p> : null}
        {parts.map((part) =>
          part.text ? (
            <section key={part.id} aria-labelledby={part.id}>
              <h2 id={part.id} className="text-2xl font-bold text-primary">
                {part.title}
              </h2>
              <p className="mt-2 whitespace-pre-line leading-7">{part.text}</p>
            </section>
          ) : null,
        )}
        <a
          href={cs.evidenceUrl}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="inline-block font-semibold text-primary underline"
        >
          {caseStudyCopy.evidenceLabel}
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      </article>
    </>
  );
}
