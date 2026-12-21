/* global self, caches, URL, fetch */
const name = "maaya-help-v5";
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
      for (const key of await caches.keys())
        if (key.startsWith("maaya-help-") && key !== name)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.mode !== "navigate" ||
    url.pathname.startsWith("/api/") ||
    event.request.headers.has("rsc") ||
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
self.addEventListener("push", (event) => {
  let data;
  try {
    data = event.data.json();
  } catch {
    return;
  }
  const lang = ["hi", "mr"].includes(data.lang) ? data.lang : "en";
  event.waitUntil(
    self.registration.showNotification("MaaYa", {
      body: data.body,
      icon: "/icon-192.png",
      data: { lang },
    }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const lang = event.notification.data?.lang;
  event.waitUntil(
    self.clients.openWindow(
      (["hi", "mr"].includes(lang) ? "/" + lang : "") + "/today",
    ),
  );
});
