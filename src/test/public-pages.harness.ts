/**
 * Renders the real route tree in jsdom against a fake API, so tests can read what a visitor gets: the page's
 * headings, links and head tags (docs/25, Sprint 13, C1). No network: every API call is answered from the course
 * content in backend/content/academy.json or with a plain "not found".
 */
import { QueryClient } from "@tanstack/react-query";
import { RouterProvider, createMemoryHistory, createRouter } from "@tanstack/react-router";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement } from "react";
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { vi } from "vitest";
import { routeTree } from "@/routeTree.gen";

interface AcademyLesson {
  slug: string;
  title: string;
  summary?: string;
  kind: string;
  required?: boolean;
  isPreview?: boolean;
}
interface AcademyCourse {
  slug: string;
  categorySlug: string;
  title: string;
  summary: string;
  description: unknown[];
  level: string;
  language: string;
  status: string;
  tags: string[];
  outcomes: string[];
  audience: string;
  prerequisites: string[];
  instructors: { name: string; title?: string }[];
  unlockPolicy: unknown;
  sections: { title: string; lessons: AcademyLesson[] }[];
}
interface Academy {
  categories: { slug: string; name: string; description: string }[];
  courses: AcademyCourse[];
}

export const ACADEMY: Academy = JSON.parse(
  readFileSync(resolve(__dirname, "../../../backend/content/academy.json"), "utf8"),
) as Academy;

const published = ACADEMY.courses.filter((c) => c.status === "published");

function card(c: AcademyCourse) {
  const lessons = c.sections.flatMap((s) => s.lessons);
  const category = ACADEMY.categories.find((x) => x.slug === c.categorySlug);
  return {
    slug: c.slug,
    title: c.title,
    summary: c.summary,
    level: c.level,
    language: c.language,
    category: { slug: c.categorySlug, name: category?.name ?? c.categorySlug },
    tags: c.tags,
    instructors: c.instructors.map((i) => ({ name: i.name, role: i.title })),
    stats: { lessonCount: lessons.length, totalDurationSec: 0 },
    unlockPolicy: c.unlockPolicy,
  };
}

function detail(c: AcademyCourse) {
  return {
    ...card(c),
    description: c.description,
    outcomes: c.outcomes,
    audience: c.audience,
    prerequisites: c.prerequisites.flatMap((slug) => {
      const p = ACADEMY.courses.find((x) => x.slug === slug);
      return p ? [{ slug, title: p.title }] : [];
    }),
    sections: c.sections.map((s) => ({
      title: s.title,
      lessons: s.lessons.map((l) => ({
        slug: l.slug,
        title: l.title,
        summary: l.summary ?? "",
        kind: l.kind,
        required: l.required ?? true,
        isPreview: l.isPreview ?? false,
      })),
    })),
  };
}

/** A complete open posting: every field the page reads. */
export const POSTING = {
  id: "p1",
  slug: "web-intern",
  title: "Web development intern",
  department: "Web Development",
  summary: "Build and improve pages for real users.",
  description: "You will work on pages and forms.",
  requirements: ["Basic HTML"],
  learningGoals: ["Version control"],
  responsibilities: ["Fix small bugs"],
  whoCanApply: ["Students"],
  perks: ["Mentor"],
  skills: ["HTML"],
  screeningQuestions: [],
  mode: "hybrid",
  location: "Kigali",
  durationWeeks: 8,
  hoursPerWeek: 10,
  compensation: "unpaid",
  compensationNote: "",
  minAge: 18,
  slots: 2,
  closesAt: "2999-01-01T00:00:00.000Z",
  publishedAt: "2026-12-01T00:00:00.000Z",
  notice: "This is an internship, not a job offer.",
  facts: {
    isNew: false,
    closingSoon: false,
    daysLeft: 400,
    earlyApplicant: false,
    postedDaysAgo: 12,
  },
  applicants: 0,
  placesOpen: 2,
  saved: false,
};

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const refusal = (status: number, code: string): Response =>
  json({ error: { code, message: code } }, status);

function fakeApi(input: string): Response {
  const url = new URL(input, "http://localhost");
  const path = url.pathname.replace(/^\/api\/v1/, "");
  if (path === "/courses")
    return json({ categories: ACADEMY.categories, courses: published.map(card) });
  const course = /^\/courses\/([^/]+)$/.exec(path);
  if (course) {
    const found = published.find((c) => c.slug === course[1]);
    return found ? json({ course: detail(found) }) : refusal(404, "NOT_FOUND");
  }
  if (path === "/internships")
    return json({
      items: [POSTING],
      total: 1,
      page: 1,
      pageSize: 24,
      facets: { department: {}, mode: {}, compensation: {} },
      sort: "newest",
    });
  const posting = /^\/internships\/([^/]+)$/.exec(path);
  if (posting)
    return posting[1] === POSTING.slug
      ? json({ posting: POSTING, similar: [], applied: null })
      : refusal(404, "NOT_FOUND");
  return refusal(401, "UNAUTHENTICATED");
}

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  };
}

HTMLCanvasElement.prototype.getContext = (() =>
  null) as typeof HTMLCanvasElement.prototype.getContext;

export const CALLS: string[] = [];

export interface Rendered {
  /** Everything the page drew inside <main>. */
  main: HTMLElement;
  /** The head tags the route chain asked for, last one winning. */
  title: string | undefined;
  description: string | undefined;
  meta: Record<string, unknown>[];
  scripts: { type?: string; children?: string }[];
  links: { rel?: string; href?: string }[];
  unmount: () => void;
}

/** Loads and renders `path`. Waits for loaders and for the first round of queries. */
export async function renderPublic(path: string): Promise<Rendered> {
  vi.stubGlobal("fetch", (input: RequestInfo | URL) => {
    const url = typeof input === "string" ? input : input.toString();
    CALLS.push(url);
    return Promise.resolve(fakeApi(url));
  });
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [path] }),
    context: { queryClient: new QueryClient({ defaultOptions: { queries: { retry: false } } }) },
  });
  await router.load();
  document.body.innerHTML = '<div id="app"></div>';
  const target = document.getElementById("app");
  if (!target) throw new Error("no container");
  let root: Root | undefined;
  await act(async () => {
    root = createRoot(target);
    root.render(createElement(RouterProvider, { router }));
  });
  // Queries answer from the fake API a moment after the first paint. React only flushes updates when `act`
  // ends, so wait in short acts until no "Loading" text is left.
  for (let i = 0; i < 40; i += 1) {
    if (!/Loading/.test(document.querySelector("main")?.textContent ?? "")) break;
    await act(async () => {
      await new Promise((r) => setTimeout(r, 25));
    });
  }
  const matches = router.state.matches;
  const meta = matches.flatMap((m) => (m.meta ?? []) as (Record<string, unknown> | undefined)[]);
  const clean = meta.filter((m): m is Record<string, unknown> => m !== undefined);
  const lastTitle = [...clean].reverse().find((m) => typeof m["title"] === "string");
  const lastDescription = [...clean]
    .reverse()
    .find((m) => m["name"] === "description" && typeof m["content"] === "string");
  const main = document.querySelector("main");
  return {
    main: (main ?? document.body) as HTMLElement,
    title: lastTitle?.["title"] as string | undefined,
    description: lastDescription?.["content"] as string | undefined,
    meta: clean,
    scripts: matches.flatMap((m) => (m.scripts ?? []) as { type?: string; children?: string }[]),
    links: matches.flatMap((m) => (m.links ?? []) as { rel?: string; href?: string }[]),
    unmount: () => {
      act(() => root?.unmount());
      vi.unstubAllGlobals();
    },
  };
}
