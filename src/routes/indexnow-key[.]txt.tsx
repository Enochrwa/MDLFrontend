import { createFileRoute } from "@tanstack/react-router";

/**
 * The IndexNow key file: search engines read it to check that a change notice from the API really comes from this
 * site (docs/25, Sprint 14, L4). The key is public by design. Without one the address answers 404.
 */
export const Route = createFileRoute("/indexnow-key.txt")({
  server: {
    handlers: {
      GET: () => {
        const key = ((import.meta.env["VITE_INDEXNOW_KEY"] as string | undefined) ?? "").trim();
        return new Response(key === "" ? "Not found" : key, {
          status: key === "" ? 404 : 200,
          headers: { "content-type": "text/plain; charset=utf-8" },
        });
      },
    },
  },
});
