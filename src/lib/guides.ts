/**
 * Guides (docs/25, Sprint 13, C3): short, plain-English articles that answer a real beginner question and end with
 * the free course that teaches it properly.
 *
 * Rules (ADR 0019, enforced by guides.test.ts):
 *  - the text itself lives in guides-content.ts, so pages that only list guides (home, course pages, sitemap) do not
 *    carry it;
 *  - written from the lessons in backend/content/academy.json, so a guide never teaches something the course does
 *    not;
 *  - every guide names one **published** course whose access is open, and links to it;
 *  - `published` is the day the text was written, a real date, shown on the page and used in the structured data;
 *    nothing is claimed about who reviewed it or when it was last changed;
 *  - English only until the Kinyarwanda text has a native reviewer (docs/25, K1).
 */
export interface Guide {
  slug: string;
  /** The page's H1. */
  title: string;
  /** The title in search results, shorter than the H1 where the H1 is long. */
  metaTitle: string;
  /** One or two sentences, at most 160 characters: the meta description and the line under the title. */
  description: string;
  /** ISO date (UTC) the text was written. */
  published: string;
  /** The course that teaches this properly. Title and slug must match the published course. */
  course: { slug: string; title: string };
  /** Slugs of other guides to read next. */
  related: string[];
  /** Whole minutes to read, about 200 words a minute; guides-content.test.ts checks it against the text. */
  minutes: number;
}

export const GUIDES: readonly Guide[] = [
  {
    slug: "what-is-a-computer",
    title: "What is a computer? Hardware and software explained simply",
    metaTitle: "What is a computer? Hardware and software explained",
    description:
      "A plain-English guide for complete beginners: what a computer does, the parts you can touch, the programs that run it, and how to look after your files.",
    published: "2026-12-13",
    course: { slug: "introduction-to-computers", title: "Introduction to Computers" },
    related: ["how-websites-work", "create-email-account"],
    minutes: 2,
  },
  {
    slug: "create-email-account",
    title: "How to create an email account and write a professional email",
    metaTitle: "Create an email account and write a professional email",
    description:
      "Choose a sensible address, protect your account, and write a clear email for a job, internship or school application. Includes a short example you can copy.",
    published: "2026-12-13",
    course: { slug: "internet-and-email", title: "Internet and Email" },
    related: ["spot-online-scams", "what-is-a-computer"],
    minutes: 2,
  },
  {
    slug: "spot-online-scams",
    title: "How to spot an online scam and check whether a website can be trusted",
    metaTitle: "Spot online scams and check if a website can be trusted",
    description:
      "The warning signs of common online scams, four questions to ask about any website, and what to do when you are not sure. No technical knowledge needed.",
    published: "2026-12-13",
    course: { slug: "internet-and-email", title: "Internet and Email" },
    related: ["create-email-account", "how-websites-work"],
    minutes: 2,
  },
  {
    slug: "how-websites-work",
    title: "How a website works: HTML, CSS and JavaScript for beginners",
    metaTitle: "How a website works: HTML, CSS and JavaScript explained",
    description:
      "What happens when you open a web address, what HTML, CSS and JavaScript each do, and a tiny page you can save and open in your browser today.",
    published: "2026-12-13",
    course: { slug: "web-development-basics", title: "Web development basics" },
    related: ["what-is-a-computer", "spot-online-scams"],
    minutes: 1,
  },
  {
    slug: "spreadsheet-formulas",
    title: "Spreadsheet formulas for beginners: add, average and multiply",
    metaTitle: "Spreadsheet formulas for beginners: SUM, AVERAGE and more",
    description:
      "How a spreadsheet formula works, the four you will use most, a small shop example, and what to do when you see ##### instead of a number.",
    published: "2026-12-13",
    course: { slug: "office-and-productivity", title: "Office and productivity" },
    related: ["what-is-a-computer", "create-email-account"],
    minutes: 1,
  },
];

export const GUIDE_PATHS: readonly string[] = GUIDES.map((g) => `/guides/${g.slug}`);

/** The guides that end with this course, in the order they are listed. */
export function guidesForCourse(courseSlug: string): Guide[] {
  return GUIDES.filter((g) => g.course.slug === courseSlug);
}

export function guideBySlug(slug: string): Guide | undefined {
  return GUIDES.find((g) => g.slug === slug);
}

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/** `2026-12-13` as `13 December 2026`, the same on the server and in the browser (no time zone involved). */
export function guideDateText(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  const name = MONTHS[(month ?? 1) - 1] ?? "";
  return `${String(day)} ${name} ${String(year)}`;
}
