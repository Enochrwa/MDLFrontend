import { canonicalLinks } from "@/lib/seo";
import { Link, createFileRoute } from "@tanstack/react-router";
import { PageHero } from "@/components/site/Layout";
import { StatusBadge } from "@/components/site/StatusBadge";
import { offerId, sectors } from "@/lib/content";
export const Route = createFileRoute("/sectors")({
  head: () => ({
    links: canonicalLinks("/sectors"),
    meta: [
      { title: "Industries & Sectors | Minds Digital Legacy" },
      {
        name: "description",
        content:
          "MDL technology solutions for schools, SMEs, government, healthcare, agriculture and NGOs.",
      },
      { property: "og:title", content: "Industries & Sectors | Minds Digital Legacy" },
      {
        property: "og:description",
        content:
          "MDL technology solutions for schools, SMEs, government, healthcare, agriculture and NGOs.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <>
      <PageHero
        eyebrow="Industries"
        title="Multi-sector solutions"
        text="Every sector works differently. Here are the sectors we want to serve, with what is open and what is coming soon."
      />
      <section className="container-mdl grid gap-5 py-16 md:grid-cols-2 lg:grid-cols-3">
        {sectors.map((s) => (
          <section
            key={s.title}
            id={offerId(s.title)}
            aria-labelledby={`${offerId(s.title)}-title`}
            className="flex scroll-mt-24 flex-col rounded-xl border border-border bg-card p-7 shadow-card"
          >
            <div className="flex items-start justify-between gap-3">
              <s.icon className="h-9 w-9 text-accent" />
              <StatusBadge status={s.status} />
            </div>
            <h2 id={`${offerId(s.title)}-title`} className="mt-4 text-xl font-bold text-primary">
              {s.title}
            </h2>
            <p className="mt-2 flex-1 text-muted-foreground">{s.text}</p>
            <Link to="/contact" className="mt-5 text-sm font-medium text-primary underline">
              Talk to us about {s.title}
            </Link>
          </section>
        ))}
      </section>
      <section aria-labelledby="sector-next" className="container-mdl pb-16">
        <h2 id="sector-next" className="text-2xl font-bold text-primary">
          Working in a sector that is not listed?
        </h2>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Tell us what your organisation does and what takes up the most time. If we are not the
          right people for it, we will say so. The{" "}
          <Link to="/services" className="font-medium text-primary underline">
            services page
          </Link>{" "}
          shows what we offer and how a request is handled.
        </p>
      </section>
    </>
  ),
});
