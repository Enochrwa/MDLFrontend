import cardManifest from "./og-cards.json";
/**
 * Link previews (WhatsApp, LinkedIn, Facebook, X). Crawlers need an absolute image address, and the root route
 * deliberately sets no image (every page without its own would inherit it), so each page that wants a preview
 * asks for one here. Without VITE_SITE_URL no image tags are written at all: a broken preview is worse than none.
 */
export const SITE: string = ((import.meta.env["VITE_SITE_URL"] as string | undefined) ?? "")
  .trim()
  .replace(/\/+$/, "");

/** Cards in public/og/, made by scripts/make-og-cards.py, which also writes the manifest read here. */
export const OG_CARDS: readonly string[] = Object.keys(cardManifest);
export type OgCard = string;

/** The card for a course, or the general one for a course that has none yet. */
export function courseCard(slug: string): OgCard {
  const name = `course-${slug}`;
  return OG_CARDS.includes(name) ? name : "default";
}

type Meta =
  { title: string } | { name: string; content: string } | { property: string; content: string };

export function previewMeta(
  input: { title: string; description: string; card: OgCard; path?: string },
  site: string = SITE,
): Meta[] {
  const meta: Meta[] = [
    { property: "og:title", content: input.title },
    { property: "og:description", content: input.description },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: input.title },
    { name: "twitter:description", content: input.description },
  ];
  if (site === "") return meta;
  const image = `${site}/og/${input.card}.png`;
  if (input.path !== undefined) meta.push({ property: "og:url", content: `${site}${input.path}` });
  meta.push(
    { property: "og:image", content: image },
    { property: "og:image:width", content: "1200" },
    { property: "og:image:height", content: "630" },
    { property: "og:image:alt", content: input.title },
    { name: "twitter:image", content: image },
  );
  return meta;
}

/**
 * The one public address of a page, or undefined when the site address is not configured (a wrong canonical is
 * worse than none, the same rule as the preview image). Query strings and fragments are never part of it.
 */
export function absoluteUrl(path: string, site: string = SITE): string | undefined {
  if (site === "") return undefined;
  const clean = path.split(/[?#]/)[0] ?? "/";
  const rooted = clean.startsWith("/") ? clean : `/${clean}`;
  // The home page is `https://host/` with no extra slash anywhere else, so one address has one spelling.
  return rooted === "/" ? `${site}/` : `${site}${rooted.replace(/\/+$/, "")}`;
}

/** `<link rel="canonical">` for a route's `head().links`. Empty without a site address. */
export function canonicalLinks(path: string, site: string = SITE): { rel: string; href: string }[] {
  const href = absoluteUrl(path, site);
  return href === undefined ? [] : [{ rel: "canonical", href }];
}

/** Search engines may follow the links on this page but must not list it. Used where a route is public to open, not to find. */
export const NOINDEX_FOLLOW = { name: "robots", content: "noindex, follow" } as const;

/**
 * A JSON-LD block for a route's `head().scripts`. `<` is escaped so no string inside the data can close the tag.
 * `type="application/ld+json"` is data, not script, so the Content-Security-Policy does not apply to it.
 */
export function jsonLd(data: Record<string, unknown>): {
  type: string;
  children: string;
} {
  return {
    type: "application/ld+json",
    children: JSON.stringify(data).replace(/</g, "\\u003c"),
  };
}

/**
 * Who we are, for the home page. Only facts that are set elsewhere on the site: a missing email or telephone is
 * left out, never invented (docs/05, G4). Without a site address there is nothing absolute to say, so no block.
 */
export function organizationJsonLd(
  input: {
    name: string;
    description: string;
    email?: string;
    phone?: string;
    location: string;
    sameAs?: readonly string[];
  },
  site: string = SITE,
): Record<string, unknown> | undefined {
  if (site === "") return undefined;
  const contact = [
    ...(input.email
      ? [{ "@type": "ContactPoint", contactType: "customer support", email: input.email }]
      : []),
    ...(input.phone
      ? [{ "@type": "ContactPoint", contactType: "customer support", telephone: input.phone }]
      : []),
  ];
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${site}/#organization`,
        name: input.name,
        url: `${site}/`,
        logo: `${site}/apple-touch-icon.png`,
        description: input.description,
        address: {
          "@type": "PostalAddress",
          addressLocality: input.location.split(",")[0]?.trim() ?? input.location,
          addressCountry: "RW",
        },
        ...(contact.length > 0 ? { contactPoint: contact } : {}),
        ...(input.sameAs && input.sameAs.length > 0 ? { sameAs: [...input.sameAs] } : {}),
      },
      {
        "@type": "WebSite",
        "@id": `${site}/#website`,
        url: `${site}/`,
        name: input.name,
        publisher: { "@id": `${site}/#organization` },
        inLanguage: "en",
      },
    ],
  };
}

export const NOT_FOUND_META = [{ title: "Page not found | Minds Digital Legacy" }, NOINDEX_FOLLOW];

/** Home > section > page. Mirrors the breadcrumb the visitor can see. */
export function breadcrumbJsonLd(
  trail: readonly { name: string; path: string }[],
  site: string = SITE,
): Record<string, unknown> | undefined {
  if (site === "") return undefined;
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((step, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: step.name,
      item: absoluteUrl(step.path, site),
    })),
  };
}

const organisationRef = (name: string, site: string) => ({
  "@type": "Organization",
  "@id": `${site}/#organization`,
  name,
  url: `${site}/`,
});

const LEVEL_NAME = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
} as const;

/** `PT1H30M` for 5400 seconds. Under a minute is not worth stating, and a course with no durations has none. */
export function isoDuration(totalSeconds: number): string | undefined {
  const minutes = Math.round(totalSeconds / 60);
  if (!Number.isFinite(minutes) || minutes < 1) return undefined;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return `PT${hours > 0 ? `${String(hours)}H` : ""}${rest > 0 ? `${String(rest)}M` : ""}`;
}

/**
 * Only what the course page shows: its name, summary, language, level, who it is for, what it teaches and how long
 * the lessons take. No price, rating or review is written (the page has none).
 */
export function courseJsonLd(
  course: {
    slug: string;
    title: string;
    summary: string;
    language: string;
    level?: keyof typeof LEVEL_NAME;
    audience?: string;
    outcomes?: readonly string[];
    stats?: { totalDurationSec: number };
  },
  provider: string,
  site: string = SITE,
): Record<string, unknown> | undefined {
  if (site === "") return undefined;
  const time = course.stats === undefined ? undefined : isoDuration(course.stats.totalDurationSec);
  return {
    "@context": "https://schema.org",
    "@type": "Course",
    name: course.title,
    description: course.summary,
    inLanguage: course.language,
    url: absoluteUrl(`/courses/${course.slug}`, site),
    provider: organisationRef(provider, site),
    ...(course.level === undefined ? {} : { educationalLevel: LEVEL_NAME[course.level] }),
    ...(course.audience
      ? { audience: { "@type": "Audience", audienceType: course.audience } }
      : {}),
    ...(course.outcomes && course.outcomes.length > 0 ? { teaches: [...course.outcomes] } : {}),
    ...(time === undefined ? {} : { timeRequired: time }),
  };
}

/**
 * A guide or a case study, for its own page. `datePublished` is the day the text was written, the same date the page shows; no
 * modification date, author name or image is written because none is recorded.
 */
export function articleJsonLd(
  page: { path: string; title: string; description: string; published: string },
  publisher: string,
  site: string = SITE,
): Record<string, unknown> | undefined {
  if (site === "") return undefined;
  const url = absoluteUrl(page.path, site);
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: page.title,
    description: page.description,
    inLanguage: "en",
    datePublished: page.published,
    url,
    mainEntityOfPage: url,
    author: organisationRef(publisher, site),
    publisher: organisationRef(publisher, site),
  };
}

/**
 * Only for a posting that is open now. Every value is on the page. No salary is written (the page states no
 * amount), and a posting without a publication date gets no block: `datePosted` is required and never guessed.
 */
export function jobPostingJsonLd(
  posting: {
    title: string;
    description: string;
    location: string;
    mode: "onsite" | "remote" | "hybrid";
    publishedAt?: string | undefined;
    closesAt?: string | undefined;
  },
  employer: string,
  site: string = SITE,
): Record<string, unknown> | undefined {
  if (site === "" || posting.publishedAt === undefined) return undefined;
  return {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: posting.title,
    description: posting.description,
    datePosted: posting.publishedAt,
    ...(posting.closesAt === undefined ? {} : { validThrough: posting.closesAt }),
    employmentType: "INTERN",
    hiringOrganization: organisationRef(employer, site),
    jobLocation: {
      "@type": "Place",
      address: {
        "@type": "PostalAddress",
        addressLocality: posting.location,
        addressCountry: "RW",
      },
    },
    ...(posting.mode === "remote" ? { jobLocationType: "TELECOMMUTE" } : {}),
  };
}
