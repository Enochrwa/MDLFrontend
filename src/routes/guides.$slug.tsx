import { Link, createFileRoute, notFound } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { Blocks } from "@/components/academy/Blocks";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { trailFor } from "@/lib/breadcrumbs";
import { PageHero } from "@/components/site/Layout";
import { Button } from "@/components/ui/button";
import { GUIDES, guideBySlug, guideDateText } from "@/lib/guides";
import { guideBody } from "@/lib/guides-content";
import { TRADING_NAME } from "@/lib/legal";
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
  { name: "Guides", to: "/guides" },
] as const;

export const Route = createFileRoute("/guides/$slug")({
  // A guide is part of the site, so an unknown address is a real 404 (the status is set on the server).
  loader: ({ params }) => {
    if (guideBySlug(params.slug) === undefined) throw notFound();
    return { slug: params.slug };
  },
  head: ({ params, loaderData }) => {
    const guide = loaderData === undefined ? undefined : guideBySlug(params.slug);
    if (guide === undefined) return { meta: NOT_FOUND_META };
    const path = `/guides/${guide.slug}`;
    const title = `${guide.metaTitle} | MDL`;
    const blocks = [
      articleJsonLd({ ...guide, path }, TRADING_NAME),
      breadcrumbJsonLd(trailFor(ANCESTORS, { name: guide.title, path })),
    ];
    return {
      links: canonicalLinks(path),
      meta: [
        { title },
        { name: "description", content: guide.description },
        ...previewMeta({ title, description: guide.description, card: "default", path }),
      ],
      scripts: blocks.flatMap((block) => (block ? [jsonLd(block)] : [])),
    };
  },
  component: GuidePage,
  notFoundComponent: GuideNotFound,
});

function GuideNotFound() {
  return (
    <div className="container-mdl py-16">
      <h1 className="text-2xl font-bold text-primary">Guide not found</h1>
      <p className="mt-2 text-muted-foreground">It may have been renamed or is not published.</p>
      <Button asChild className="mt-6">
        <Link to="/guides">All guides</Link>
      </Button>
    </div>
  );
}

function GuidePage() {
  const { slug } = Route.useParams();
  const guide = guideBySlug(slug);
  if (guide === undefined) return <GuideNotFound />;
  const more = guide.related.flatMap((s) => {
    const g = guideBySlug(s);
    return g ? [g] : [];
  });
  return (
    <>
      <PageHero eyebrow="Guide" title={guide.title} text={guide.description} />
      <Breadcrumbs ancestors={ANCESTORS} current={guide.title} />
      <article className="container-mdl max-w-3xl py-10">
        <p className="text-sm text-muted-foreground">
          Published {guideDateText(guide.published)} · {guide.minutes} min read
        </p>
        <div className="mt-6">
          <Blocks blocks={guideBody(guide.slug)} headingLevel={2} />
        </div>
      </article>
      <section aria-labelledby="next-step" className="container-mdl max-w-3xl pb-12">
        <div className="rounded-xl border border-border bg-card p-6 shadow-card">
          <h2 id="next-step" className="text-xl font-bold text-primary">
            Learn it step by step
          </h2>
          <p className="mt-2 text-muted-foreground">
            The free course {guide.course.title} covers this in short lessons you can follow at your
            own pace.
          </p>
          <Button asChild variant="gold" className="mt-4">
            <Link to="/courses/$slug" params={{ slug: guide.course.slug }}>
              Open the course <ArrowRight className="ml-1 h-4 w-4" aria-hidden />
            </Link>
          </Button>
        </div>
      </section>
      {more.length > 0 ? (
        <section aria-labelledby="more-guides" className="container-mdl max-w-3xl pb-16">
          <h2 id="more-guides" className="text-xl font-bold text-primary">
            More guides
          </h2>
          <ul className="mt-3 space-y-2">
            {more.map((g) => (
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
            <li>
              <Link to="/guides" className="font-medium text-primary underline">
                All guides ({GUIDES.length})
              </Link>
            </li>
          </ul>
        </section>
      ) : null}
    </>
  );
}
