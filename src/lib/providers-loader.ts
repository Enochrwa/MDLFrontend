/**
 * Sprint 18, U5: the sign-in and sign-up pages learn which providers are switched on while the server renders, so
 * the buttons are in the first HTML and nothing below them jumps. A sleeping API must not hold the page back, so
 * the server waits only briefly; the browser then asks as before.
 */
import type { QueryClient } from "@tanstack/react-query";
import { KEYS, isProviderId } from "./oauth";
import type { EnabledProvider } from "./oauth";
import { loadPublic } from "./public-api";
import type { Loaded } from "./public-api";

export const PROVIDERS_WAIT_MS = 1_500;

export async function loadProviders(
  client: QueryClient,
  wait = PROVIDERS_WAIT_MS,
  load: typeof loadPublic = loadPublic,
): Promise<EnabledProvider[] | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<undefined>((resolve) => {
    timer = setTimeout(() => resolve(undefined), wait);
  });
  const read: Promise<Loaded<EnabledProvider[]>> = load(
    client,
    KEYS.providers,
    "/auth/oauth/providers",
    (body) =>
      (body as { providers: EnabledProvider[] }).providers.filter((p) => isProviderId(p.id)),
  );
  const result = await Promise.race([read, late]);
  clearTimeout(timer);
  return result?.state === "ok" ? result.data : undefined;
}
