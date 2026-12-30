// Turns docs/help/*.md into the public help pages in public/docs. Run after editing: node scripts/build-help.mjs
// Plain static HTML on purpose: the pages add nothing to the app's JavaScript. Only the Markdown used there is
// supported (front matter, ## and ### headings, paragraphs, lists, images, links and bold).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const SITE = "https://mindsdigitallegacy.co.rw";
/** Menu order; each name is a file in docs/help. */
export const PAGES = [
  "index",
  "getting-around",
  "account",
  "courses",
  "invites",
  "internships",
  "organisations",
  "services",
];
const HERE = dirname(fileURLToPath(import.meta.url));
const SOURCE = resolve(HERE, "../../docs/help");

const escape = (text) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

export const slug = (text) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const inline = (text) =>
  escape(text)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2">$1</a>');

function body(markdown) {
  return markdown
    .trim()
    .split(/\n{2,}/)
    .map((block) => {
      const heading = /^(##|###) (.+)$/.exec(block);
      if (heading) {
        const level = heading[1].length;
        return `<h${level} id="${slug(heading[2])}">${inline(heading[2])}</h${level}>`;
      }
      const image = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(block);
      if (image) {
        return `<figure><a href="${image[2]}"><img src="${image[2]}" alt="${escape(image[1])}" loading="lazy"></a></figure>`;
      }
      const lines = block.split("\n");
      for (const [tag, marker] of [
        ["ul", /^- /],
        ["ol", /^\d+\. /],
      ]) {
        if (lines.every((line) => marker.test(line))) {
          const items = lines.map((line) => `<li>${inline(line.replace(marker, ""))}</li>`);
          return `<${tag}>\n${items.join("\n")}\n</${tag}>`;
        }
      }
      return `<p>${inline(lines.join(" "))}</p>`;
    })
    .join("\n");
}

function read(name) {
  const text = readFileSync(resolve(SOURCE, `${name}.md`), "utf8");
  const match = /^---\ntitle: (.+)\nsummary: (.+)\n---\n([\s\S]*)$/.exec(text);
  if (!match) throw new Error(`${name}.md needs a title and a summary`);
  return { name, title: match[1], summary: match[2], markdown: match[3] };
}

/** File name to HTML for every help page. */
export function renderHelp() {
  const pages = PAGES.map(read);
  return new Map(
    pages.map((page) => {
      const menu = pages
        .map((p) => {
          const current = p.name === page.name ? ' aria-current="page"' : "";
          return `<a href="${p.name}.html"${current}>${escape(p.title)}</a>`;
        })
        .join("\n");
      const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(page.title)} | Minds Digital Legacy help</title>
<meta name="description" content="${escape(page.summary)}">
<link rel="canonical" href="${SITE}/docs/${page.name}.html">
<link rel="icon" href="/favicon.png">
<link rel="stylesheet" href="docs.css">
</head>
<body>
<header>
<a href="${SITE}/">← Minds Digital Legacy website</a>
<nav aria-label="Documentation">
${menu}
</nav>
</header>
<main>
<h1>${escape(page.title)}</h1>
<p class="summary">${escape(page.summary)}</p>
${body(page.markdown)}
</main>
</body>
</html>
`;
      return [`${page.name}.html`, html];
    }),
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const out = new URL("../public/docs/", import.meta.url);
  mkdirSync(out, { recursive: true });
  for (const [file, html] of renderHelp()) writeFileSync(new URL(file, out), html);
  console.log(`Wrote ${PAGES.length} pages to ${fileURLToPath(out)}`);
}
