// Fails the build when the production bundle grows past perf-budget.json (docs/25, Sprint 11 to 15).
// Usage: bun run build && bun run budget
//
// Besides the size limits it enforces three rules that a size total cannot see:
//  - fonts are self-hosted and small (Sprint 15, P1): total WOFF2 under `maxFontsKb`, and no address of a font
//    service anywhere in the built JavaScript or CSS;
//  - no image or font is inlined as a base64 string, because that puts the bytes in the JavaScript for every visitor
//    and defeats `srcset` (Vite does this to any asset under 4 KB unless the import ends in `?no-inline`).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { gzipSync } from "node:zlib";

const ROOT = new URL("../.output/public", import.meta.url).pathname;
const budget = JSON.parse(readFileSync(new URL("../perf-budget.json", import.meta.url), "utf8"));

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

let files;
let fontFiles;
try {
  const all = walk(ROOT);
  files = all.filter((f) => f.endsWith(".js") || f.endsWith(".css"));
  fontFiles = all.filter((f) => f.endsWith(".woff2") || f.endsWith(".woff") || f.endsWith(".ttf"));
} catch {
  console.error("No build found. Run `bun run build` first.");
  process.exit(2);
}
if (files.length === 0) {
  console.error("Build output has no JS or CSS files; refusing to pass an empty check.");
  process.exit(2);
}

const sized = files
  .map((f) => ({
    name: relative(ROOT, f),
    kb: gzipSync(readFileSync(f), { level: 6 }).length / 1024,
  }))
  .sort((a, b) => b.kb - a.kb);
const js = sized.filter((f) => f.name.endsWith(".js"));
const css = sized.filter((f) => f.name.endsWith(".css"));
const total = sized.reduce((n, f) => n + f.kb, 0);

const checks = [
  ["largest JS chunk", js[0]?.kb ?? 0, budget.maxJsChunkKb, js[0]?.name],
  ["largest CSS file", css[0]?.kb ?? 0, budget.maxCssKb, css[0]?.name],
  ["total JS + CSS", total, budget.maxTotalKb, `${sized.length} files`],
];

const fontKb = fontFiles.reduce((n, f) => n + statSync(f).size, 0) / 1024;
checks.push([
  "font files (WOFF2, already compressed)",
  fontKb,
  budget.maxFontsKb,
  `${fontFiles.length} files`,
  "KB",
]);

let failed = false;
for (const [label, value, limit, detail, unit = "KB gz"] of checks) {
  // A missing limit fails: a budget that is not written down is not a budget.
  const ok = typeof limit === "number" && value <= limit;
  failed ||= !ok;
  console.log(
    `${ok ? "ok  " : "FAIL"} ${label}: ${value.toFixed(1)} ${unit} (limit ${limit}) ${detail ?? ""}`,
  );
}
// Rules about what the built code contains. Each prints the files that break it.
// A real payload (200+ characters), not the string "data:image/gif;base64," that a QR-code library builds at run time.
const INLINED =
  /data:(?:image\/(?:avif|webp|png|jpe?g|gif)|font\/woff2?|application\/(?:font-woff2?|x-font-[a-z0-9-]+));base64,[A-Za-z0-9+/]{200,}/;
// Plain substring checks on purpose: this scans built code for a name, it does not decide anything about a URL.
const FONT_SERVICES = [
  "fonts.googleapis.com",
  "fonts.gstatic.com",
  "use.typekit.net",
  "fonts.bunny.net",
];
const offenders = { inlined: [], fontService: [] };
for (const f of files) {
  const text = readFileSync(f, "utf8");
  if (INLINED.test(text)) offenders.inlined.push(relative(ROOT, f));
  if (FONT_SERVICES.some((host) => text.includes(host)))
    offenders.fontService.push(relative(ROOT, f));
}
for (const [label, list] of [
  ["no image or font inlined as base64 (add ?no-inline to the import)", offenders.inlined],
  ["no third-party font service in the built code", offenders.fontService],
]) {
  const ok = list.length === 0;
  failed ||= !ok;
  console.log(`${ok ? "ok  " : "FAIL"} ${label}${ok ? "" : `: ${list.join(", ")}`}`);
}

if (failed) {
  console.error(
    "\nBundle budget exceeded. Check what grew (a new dependency, a missing lazy import, an inlined asset).",
  );
  process.exit(1);
}
