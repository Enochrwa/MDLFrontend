import { createFileRoute } from "@tanstack/react-router";
import { serverApiOrigin } from "@/lib/public-api";
import { SITE } from "@/lib/seo";
import {
  STATIC_PUBLIC_PAGES,
  buildSitemapXml,
  guideEntries,
  helpEntries,
  loadDynamicEntries,
} from "@/lib/sitemap";

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        // The request's own address (the /api forwarder) is the last resort when nothing is configured.
        const dynamic = await loadDynamicEntries(serverApiOrigin() || new URL(request.url).origin);
        const xml = buildSitemapXml(
          [
            ...STATIC_PUBLIC_PAGES.map((path) => ({ path })),
            ...guideEntries(),
            ...helpEntries(),
            ...dynamic.entries,
          ],
          SITE,
        );
        if (xml === undefined) {
          return new Response("The site address is not configured.", {
            status: 404,
            headers: { "content-type": "text/plain; charset=utf-8" },
          });
        }
        return new Response(xml, {
          status: 200,
          headers: {
            "content-type": "application/xml; charset=utf-8",
            // A short life when part of it failed, so the next crawl is not served a gap for an hour.
            "cache-control": dynamic.complete
              ? "public, max-age=900, s-maxage=3600"
              : "public, max-age=60",
          },
        });
      },
    },
  },
});
