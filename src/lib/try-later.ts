/**
 * A record page that could not be read from the API is answered 503 with Retry-After, so a crawler comes back
 * instead of indexing an empty page. A loader cannot set the status itself (the router writes its own 200 over
 * it), so it leaves this marker header and the server entry applies it.
 */
export const TRY_LATER_HEADER = "x-mdl-try-later";
const RETRY_AFTER_SEC = "120";

export function applyTryLater(response: Response): Response {
  if (!response.headers.has(TRY_LATER_HEADER)) return response;
  const headers = new Headers(response.headers);
  headers.delete(TRY_LATER_HEADER);
  if (response.status !== 200)
    return new Response(response.body, { status: response.status, headers });
  headers.set("retry-after", RETRY_AFTER_SEC);
  headers.set("cache-control", "no-store");
  return new Response(response.body, { status: 503, headers });
}
