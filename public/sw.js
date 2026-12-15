/* global self, caches, URL, fetch */
const cacheName = "maaya-help-v1";
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(cacheName)
      .then((c) => c.add("/help.html"))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  if (
    e.request.mode === "navigate" &&
    new URL(e.request.url).origin === self.location.origin
  ) {
    const help = () =>
      caches.open(cacheName).then((c) => c.match("/help.html"));
    e.respondWith(
      new URL(e.request.url).pathname === "/help.html"
        ? help().then((r) => r || fetch(e.request))
        : fetch(e.request).catch(help),
    );
  }
});
