/**
 * Registers the service worker, unless the site has been told to switch offline reading off. The switch is a
 * static file (public/offline-config.json): deploying it with "enabled": false removes the worker and every
 * saved copy from each browser on its next visit.
 */
import { wipeOffline } from "./offline-flag";

export async function offlineEnabled(load: typeof fetch = fetch): Promise<boolean | undefined> {
  try {
    const response = await load("/offline-config.json", { cache: "no-store" });
    if (!response.ok) return undefined;
    const config = (await response.json()) as { enabled?: unknown };
    return config.enabled !== false;
  } catch {
    return undefined; // Offline or unreadable: change nothing.
  }
}

export async function setUpOfflineWorker(): Promise<void> {
  if (!("serviceWorker" in navigator)) return;
  const enabled = await offlineEnabled();
  if (enabled === undefined) return;
  if (enabled) {
    await navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    return;
  }
  wipeOffline();
  for (const worker of await navigator.serviceWorker.getRegistrations()) await worker.unregister();
  for (const name of await caches.keys()) if (name.startsWith("mdl-")) await caches.delete(name);
}
