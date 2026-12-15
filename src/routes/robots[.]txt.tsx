import { createFileRoute } from "@tanstack/react-router";
import { SITE } from "@/lib/seo";
import { buildRobotsTxt } from "@/lib/sitemap";

/** Served by the app, not from public/, so the Sitemap line always carries the configured site address. */
export const Route = createFileRoute("/robots.txt")({
  server: {
    handlers: {
      GET: () =>
        new Response(buildRobotsTxt(SITE), {
          status: 200,
          headers: {
            "content-type": "text/plain; charset=utf-8",
            "cache-control": "public, max-age=3600",
          },
        }),
    },
  },
});
