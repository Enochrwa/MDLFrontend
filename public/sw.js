/*
 * Offline reading (Sprint 23, ADR 0027). This worker does very little on purpose:
 *  - it keeps the reader page (offline.html and its two files) and the icons;
 *  - when a page cannot be loaded at all, it shows that reader.
 * It never stores an API answer, a rendered page or anything about the signed-in person. Saved lessons are
 * written to IndexedDB by the site itself, only when the learner asks.
 */
const CACHE = "mdl-offline-v1";
const SHELL = ["/offline.html", "/offline.js", "/offline.css", "/favicon.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names.filter((n) => n.startsWith("mdl-") && n !== CACHE).map((n) => caches.delete(n)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (SHELL.includes(url.pathname)) {
    // Newest first, so a fixed reader reaches people at once; the stored one only without a connection.
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            event.waitUntil(caches.open(CACHE).then((c) => c.put(url.pathname, copy)));
          }
          return response;
        })
        .catch(() => caches.match(url.pathname)),
    );
    return;
  }
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(() =>
        caches.match("/offline.html").then((page) => page ?? Response.error()),
      ),
    );
  }
});
