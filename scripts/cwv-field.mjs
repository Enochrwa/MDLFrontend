#!/usr/bin/env node
/**
 * Reads the real-visitor ("field") Core Web Vitals that Google publishes for a page and for the whole site, and
 * prints the line to paste into docs/25 section 7 (Sprint 15, P4). It invents nothing: a page or site with too few
 * visitors has no field data, and the script says so instead of filling the gap.
 *
 *   node scripts/cwv-field.mjs                                  # the site and its key pages, mobile
 *   node scripts/cwv-field.mjs https://example.rw/about ...     # chosen addresses
 *   PSI_API_KEY=... node scripts/cwv-field.mjs                  # a key lifts the shared quota (optional)
 *
 * The data is the Chrome User Experience Report through the PageSpeed Insights API: the 75th percentile over the
 * last 28 days, the same figure Search Console's Core Web Vitals report uses. Run it once a month, and read the
 * Search Console report beside it (that report groups URLs and lists the ones that fail; this script cannot).
 * Needs Node 22 or newer for `fetch`. Nothing is sent to Google except the public address being asked about.
 */
import { fileURLToPath } from "node:url";

const API = "https://pagespeedonline.googleapis.com/pagespeedonline/v5/runPagespeed";

/** The three metrics, the unit to show, and the "good" limit from the guide (docs/25 sprint 15 intro). */
export const METRICS = [
  {
    key: "LARGEST_CONTENTFUL_PAINT_MS",
    label: "LCP",
    good: 2500,
    show: (v) => `${(v / 1000).toFixed(1)} s`,
  },
  { key: "INTERACTION_TO_NEXT_PAINT", label: "INP", good: 200, show: (v) => `${Math.round(v)} ms` },
  // The API reports CLS multiplied by 100 as an integer (for example 5 means 0.05).
  {
    key: "CUMULATIVE_LAYOUT_SHIFT_SCORE",
    label: "CLS",
    good: 0.1,
    scale: 100,
    show: (v) => v.toFixed(2),
  },
];

/**
 * Turns one PageSpeed response section (`loadingExperience` or `originLoadingExperience`) into
 * `{ label, value, text, ok }` rows. Returns null when Google has no field data for it.
 */
export function summarize(section) {
  const metrics = section?.metrics;
  if (metrics === undefined || metrics === null) return null;
  const rows = [];
  for (const m of METRICS) {
    const entry = metrics[m.key];
    if (entry === undefined || typeof entry.percentile !== "number") continue;
    const value = entry.percentile / (m.scale ?? 1);
    rows.push({ label: m.label, value, text: `${m.label} ${m.show(value)}`, ok: value <= m.good });
  }
  return rows.length === 0 ? null : rows;
}

/** One line for the log: "site LCP 2.1 s, INP 90 ms, CLS 0.02 (all good)", or why there is nothing to say. */
export function formatLine(name, rows) {
  if (rows === null) return `${name}: no field data yet (too few visitors in the last 28 days)`;
  const failing = rows.filter((r) => !r.ok).map((r) => r.label);
  const verdict = failing.length === 0 ? "all good" : `failing: ${failing.join(", ")}`;
  return `${name}: ${rows.map((r) => r.text).join(", ")} (${verdict})`;
}

async function ask(url, key, fetchImpl) {
  const query = new URLSearchParams({ url, strategy: "mobile", category: "performance" });
  if (key !== undefined && key !== "") query.set("key", key);
  const response = await fetchImpl(`${API}?${query.toString()}`, {
    signal: AbortSignal.timeout(120_000),
  });
  if (!response.ok) throw new Error(`PageSpeed answered ${response.status} for ${url}`);
  return response.json();
}

export async function report(urls, { key, fetchImpl = fetch } = {}) {
  const lines = [];
  let origin = false;
  for (const url of urls) {
    const body = await ask(url, key, fetchImpl);
    if (!origin) {
      lines.push(formatLine("whole site (origin)", summarize(body.originLoadingExperience)));
      origin = true;
    }
    lines.push(formatLine(new URL(url).pathname || "/", summarize(body.loadingExperience)));
  }
  return lines;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const site = (process.env["VITE_SITE_URL"] ?? "https://mindsdigitallegacy.co.rw").replace(
    /\/$/,
    "",
  );
  const given = process.argv.slice(2);
  const urls =
    given.length > 0
      ? given
      : [`${site}/`, `${site}/courses`, `${site}/internships`, `${site}/about`];
  try {
    const lines = await report(urls, { key: process.env["PSI_API_KEY"] });
    console.log(
      `Field data, mobile, 75th percentile over 28 days, read ${new Date().toISOString().slice(0, 10)}:`,
    );
    for (const line of lines) console.log(`- ${line}`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}
