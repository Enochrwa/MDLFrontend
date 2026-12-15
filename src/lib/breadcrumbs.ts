/** The sections a record page can sit under. Typed, so a breadcrumb can never point at a page that does not exist. */
export type CrumbTarget = "/" | "/courses" | "/internships" | "/guides" | "/portfolio";
export interface Crumb {
  name: string;
  to: CrumbTarget;
}

/**
 * The visible trail and the `BreadcrumbList` data come from the same list (`breadcrumbJsonLd` in lib/seo.ts), so
 * what search engines read is what the visitor sees (docs/25, C4).
 */
export function trailFor(
  ancestors: readonly Crumb[],
  current: { name: string; path: string },
): { name: string; path: string }[] {
  return [...ancestors.map((a) => ({ name: a.name, path: a.to })), current];
}
