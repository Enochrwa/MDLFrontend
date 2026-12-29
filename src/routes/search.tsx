import { Link, createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { PageHero } from "@/components/site/Layout";
import { Button } from "@/components/ui/button";
import { searchApi, searchGuides } from "@/lib/site-search";
import type { SearchHit } from "@/lib/site-search";
import { useUrlFilters } from "@/lib/url-filters";

export const Route = createFileRoute("/search")({
  head: () => ({
    meta: [{ title: "Search | Minds Digital Legacy" }, { name: "robots", content: "noindex" }],
  }),
  component: SearchPage,
});

function Results({
  heading,
  hits,
  base,
}: {
  heading: string;
  hits: SearchHit[];
  base: "/courses" | "/internships" | "/guides";
}) {
  if (hits.length === 0) return null;
  return (
    <section aria-label={heading}>
      <h2 className="text-xl font-bold text-primary">{heading}</h2>
      <ul className="mt-3 space-y-3">
        {hits.map((h) => (
          <li key={h.slug} className="rounded-xl border border-border p-4">
            <Link
              to={`${base}/$slug`}
              params={{ slug: h.slug }}
              className="font-semibold underline"
            >
              {h.title}
            </Link>
            <p className="mt-1 text-sm text-muted-foreground">{h.summary}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function SearchPage() {
  const url = useUrlFilters();
  const q = url.get("q").trim().slice(0, 60);
  const [draft, setDraft] = useState(q);
  // The back button and shared links change the address from outside the box.
  const [seen, setSeen] = useState(q);
  if (seen !== q) {
    setSeen(q);
    setDraft(q);
  }
  const enough = q.length >= 2;
  const query = useQuery({
    queryKey: ["search", q],
    enabled: enough && typeof window !== "undefined",
    retry: false,
    queryFn: async () => {
      const r = await searchApi(q);
      if (!r.ok) throw new Error(r.reason);
      return r.data;
    },
  });
  const guides = enough ? searchGuides(q) : [];
  const nothing =
    query.isSuccess &&
    guides.length + query.data.courses.length + query.data.internships.length === 0;

  return (
    <>
      <PageHero
        eyebrow="Search"
        title="Find a course, guide or internship"
        text="Search by what you want to learn, for example email or spreadsheets."
      />
      <div className="container-mdl max-w-3xl space-y-8 py-10">
        <form
          role="search"
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            url.set({ q: draft.trim() });
          }}
        >
          <input
            type="search"
            aria-label="Search the site"
            className="min-w-0 flex-1 rounded-md border border-input bg-background px-3 py-2"
            value={draft}
            maxLength={60}
            onChange={(e) => setDraft(e.target.value)}
          />
          <Button type="submit">Search</Button>
        </form>
        <p role="status" className="text-sm text-muted-foreground">
          {!enough
            ? "Type at least two letters."
            : query.isPending
              ? "Searching…"
              : nothing
                ? `Nothing matches “${q}”. Try one shorter word.`
                : ""}
        </p>
        {query.isError && (
          <div role="alert" className="text-sm">
            <p>
              {query.error.message === "rate_limited"
                ? "Too many searches. Wait a minute and try again."
                : "Courses and internships could not be searched. Check your connection."}
            </p>
            <Button size="sm" variant="outline" onClick={() => void query.refetch()}>
              Try again
            </Button>
          </div>
        )}
        <Results heading="Courses" base="/courses" hits={query.data?.courses ?? []} />
        <Results heading="Internships" base="/internships" hits={query.data?.internships ?? []} />
        <Results heading="Guides" base="/guides" hits={guides} />
      </div>
    </>
  );
}
