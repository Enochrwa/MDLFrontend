import { Link, createFileRoute } from "@tanstack/react-router";
import { Breadcrumbs } from "@/components/site/Breadcrumbs";
import { trailFor } from "@/lib/breadcrumbs";
import { PageHero } from "@/components/site/Layout";
import { Button } from "@/components/ui/button";
import { GUIDES, guideDateText } from "@/lib/guides";
import { breadcrumbJsonLd, canonicalLinks, jsonLd, previewMeta } from "@/lib/seo";

const TITLE = "Free beginner guides: computers, email, the web and spreadsheets | MDL";
const DESCRIPTION =
  "Short, plain-English guides for beginners: what a computer is, how to use email, how to avoid online scams, how websites work and how spreadsheet formulas work.";
const ANCESTORS = [{ name: "Home", to: "/" }] as const;

export const Route = createFileRoute("/guides/")({
  head: () => {
    const crumbs = breadcrumbJsonLd(trailFor(ANCESTORS, { name: "Guides", path: "/guides" }));
    return {
      links: canonicalLinks("/guides"),
      meta: [
        { title: TITLE },
        { name: "description", content: DESCRIPTION },
        ...previewMeta({
          title: TITLE,
          description: DESCRIPTION,
          card: "default",
          path: "/guides",
        }),
      ],
      scripts: crumbs ? [jsonLd(crumbs)] : [],
    };
  },
  component: GuidesPage,
});

function GuidesPage() {
  return (
    <>
      <PageHero
        eyebrow="Guides"
        title="Beginner guides to everyday digital skills"
        text="Short answers to the questions new learners ask most. Each guide ends with the free course that teaches the topic step by step."
      />
      <Breadcrumbs ancestors={ANCESTORS} current="Guides" />
      <section className="container-mdl py-12" aria-label="All guides">
        <ul className="grid gap-5 md:grid-cols-2">
          {GUIDES.map((g) => (
            <li
              key={g.slug}
              className="flex flex-col rounded-xl border border-border bg-card p-6 shadow-card"
            >
              <h2 className="text-lg font-bold text-primary">
                <Link to="/guides/$slug" params={{ slug: g.slug }} className="hover:underline">
                  {g.title}
                </Link>
              </h2>
              <p className="mt-2 flex-1 text-sm text-muted-foreground">{g.description}</p>
              <p className="mt-4 text-xs text-muted-foreground">
                {guideDateText(g.published)} · {g.minutes} min read · Course:{" "}
                <Link
                  to="/courses/$slug"
                  params={{ slug: g.course.slug }}
                  className="font-medium text-primary underline"
                >
                  {g.course.title}
                </Link>
              </p>
            </li>
          ))}
        </ul>
        <div className="mt-10">
          <Button asChild variant="gold">
            <Link to="/courses">Browse all free courses</Link>
          </Button>
        </div>
      </section>
    </>
  );
}
