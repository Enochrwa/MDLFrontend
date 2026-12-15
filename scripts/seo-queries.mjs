#!/usr/bin/env node
/**
 * Reads a Google Search Console "Queries" CSV export and prints what to act on (docs/25, Sprint 13, C6).
 * It only reads the numbers in the file; it invents no keywords and no volumes.
 *
 *   node scripts/seo-queries.mjs Queries.csv
 *
 * Columns (as exported): Top queries, Clicks, Impressions, CTR, Position. CTR looks like "1.5%".
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** Splits one CSV line, honouring double quotes. */
export function splitCsvLine(line) {
  const out = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

export function parseQueries(csv) {
  const lines = csv
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((l) => l.trim() !== "");
  const header = splitCsvLine(lines[0] ?? "").map((h) => h.trim().toLowerCase());
  const col = (name) => header.findIndex((h) => h.includes(name));
  const [q, c, i, p] = [col("quer"), col("click"), col("impression"), col("position")];
  if ([q, c, i, p].some((x) => x < 0)) throw new Error("Not a Search Console Queries export.");
  return lines.slice(1).map((line) => {
    const cells = splitCsvLine(line);
    return {
      query: (cells[q] ?? "").trim(),
      clicks: Number(cells[c]) || 0,
      impressions: Number(cells[i]) || 0,
      position: Number(cells[p]) || 0,
    };
  });
}

/**
 * - `almost`: shown on page two or the bottom of page one (average position 8 to 20) with real impressions: the
 *   page for it exists and needs a better answer or more links.
 * - `unclicked`: shown often (at least `minImpressions`) but never clicked: the title or description does not match.
 */
export function analyse(rows, { minImpressions = 10 } = {}) {
  const byImpressions = (a, b) => b.impressions - a.impressions;
  return {
    total: rows.length,
    almost: rows
      .filter((r) => r.position >= 8 && r.position <= 20 && r.impressions >= minImpressions)
      .sort(byImpressions),
    unclicked: rows
      .filter((r) => r.clicks === 0 && r.impressions >= minImpressions)
      .sort(byImpressions),
  };
}

function show(title, rows) {
  console.log(`\n${title} (${rows.length})`);
  for (const r of rows.slice(0, 25))
    console.log(
      `  ${r.query}  | impressions ${r.impressions}, clicks ${r.clicks}, position ${r.position.toFixed(1)}`,
    );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = process.argv[2];
  if (!file) {
    console.error("Usage: node scripts/seo-queries.mjs Queries.csv");
    process.exit(2);
  }
  const result = analyse(parseQueries(readFileSync(file, "utf8")));
  console.log(`${result.total} queries read.`);
  show("Close to page one: improve the page that answers these", result.almost);
  show("Shown but never clicked: review the title and description", result.unclicked);
}
