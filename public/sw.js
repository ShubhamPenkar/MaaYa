/* global self, caches, URL, fetch */
const name = "maaya-help-v2";
const pages = ["/help.html", "/help-hi.html", "/help-mr.html"];
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(name);
      await cache.addAll(pages);
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      await caches.delete("maaya-help-v1");
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.mode !== "navigate" ||
    url.origin !== self.location.origin ||
    event.request.method !== "GET"
  )
    return;
  const lang = url.searchParams.get("lang") || url.pathname.split("/")[1];
  const fallback =
    lang === "hi" ? pages[1] : lang === "mr" ? pages[2] : pages[0];
  const cached = async (path) => (await caches.open(name)).match(path);
  event.respondWith(
    pages.includes(url.pathname)
      ? cached(url.pathname).then((r) => r || fetch(event.request))
      : fetch(event.request).catch(() => cached(fallback)),
  );
});
