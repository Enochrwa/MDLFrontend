/** Site search (Sprint 23, R1). Guides are matched here; courses and internships by the API. */
import { request } from "./api";
import { GUIDES } from "./guides";

export interface SearchHit {
  slug: string;
  title: string;
  summary: string;
}

export const searchApi = (q: string) =>
  request<{ courses: SearchHit[]; internships: SearchHit[] }>(
    "GET",
    `/search?${new URLSearchParams({ q }).toString()}`,
  );

const fold = (text: string): string => text.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();

/** Same rule as the API: every word must appear; title matches come first. */
export function searchGuides(q: string): SearchHit[] {
  const words = fold(q).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return GUIDES.flatMap((g) => {
    const title = fold(g.title);
    const all = `${title} ${fold(g.description)}`;
    if (!words.every((w) => all.includes(w))) return [];
    return [
      {
        hit: { slug: g.slug, title: g.title, summary: g.description },
        score: words.filter((w) => title.includes(w)).length,
      },
    ];
  })
    .sort((a, b) => b.score - a.score)
    .map((r) => r.hit);
}
