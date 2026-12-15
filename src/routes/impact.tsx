import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PageHero } from "@/components/site/Layout";
import { request } from "@/lib/api";
import { publicFigureText } from "@/lib/impact";
import type { PublicImpact } from "@/lib/impact";
import { loadPublic } from "@/lib/public-api";
import { canonicalLinks, previewMeta } from "@/lib/seo";

const TITLE = "Our impact in numbers | Minds Digital Legacy";
const DESCRIPTION =
  "Figures counted from our own records: learners, certificates, interns, partners and delivered projects.";

export const Route = createFileRoute("/impact")({
  loader: async ({ context }) => ({
    impact: await loadPublic(
      context.queryClient,
      ["public-impact"],
      "/impact",
      (body) => (body as { impact: PublicImpact }).impact,
    ),
  }),
  head: () => ({
    links: canonicalLinks("/impact"),
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      ...previewMeta({ title: TITLE, description: DESCRIPTION, card: "default", path: "/impact" }),
    ],
  }),
  component: ImpactPage,
});

function ImpactPage() {
  const { impact: loaded } = Route.useLoaderData();
  const initial = loaded.state === "ok" ? loaded : undefined;
  const query = useQuery({
    queryKey: ["public-impact"],
    enabled: typeof window !== "undefined",
    staleTime: 60_000,
    retry: false,
    ...(initial ? { initialData: initial.data, initialDataUpdatedAt: initial.updatedAt } : {}),
    queryFn: async () => {
      const r = await request<{ impact: PublicImpact }>("GET", "/impact");
      if (!r.ok) throw new Error(r.reason);
      return r.data.impact;
    },
  });
  return (
    <>
      <PageHero
        eyebrow="Impact"
        title="What we can show so far"
        text="Every number here is counted from our own records. Where there is nothing to count yet, we say so."
      />
      <div className="container-mdl space-y-12 py-12">
        {query.data ? (
          <>
            {query.data.sections.map((section) => (
              <section key={section.key} aria-labelledby={`impact-${section.key}`}>
                <h2 id={`impact-${section.key}`} className="text-2xl font-bold text-primary">
                  {section.title}
                </h2>
                <dl className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {section.figures.map((f) => (
                    <div key={f.key} className="rounded-xl border border-border bg-card p-5">
                      <dt className="text-sm text-muted-foreground">{f.label}</dt>
                      <dd className="mt-1 text-3xl font-bold text-primary">
                        {publicFigureText(f)}
                      </dd>
                      <dd className="mt-2 text-xs text-muted-foreground">Source: {f.source}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            ))}
            <p className="text-sm text-muted-foreground">
              Counted on {query.data.asOf.slice(0, 10)}. Averages of client answers are shown only
              once there are at least five.
            </p>
          </>
        ) : (
          <p role="status" className="text-muted-foreground">
            {query.isError ? "We could not load the figures right now." : "Loading…"}
          </p>
        )}
      </div>
    </>
  );
}
