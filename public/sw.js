/* HotTake website service worker.
 * - Public pages: network first, fall back to the last cached copy, then to /offline.
 * - Static assets (Next chunks, fonts, covers, icons, ASCII runtime): stale-while-revalidate.
 * - API, admin, unsubscribe, and cross-origin requests always use the network.
 */
const VERSION = "ht-v3";
const PAGES = `${VERSION}-pages`;
const ASSETS = `${VERSION}-assets`;

self.addEventListener("install", (event) => {
  event.waitUntil(
    Promise.all([
      caches.open(PAGES).then((cache) => cache.add("/offline")),
      caches.open(ASSETS).then((cache) => cache.addAll(["/icons/icon-192.png", "/icons/icon-512.png", "/icon.svg"])),
    ]).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys
        .filter((key) => /^ht-v\d+-(pages|assets)$/.test(key) && key !== PAGES && key !== ASSETS)
        .map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

const isAsset = (url) =>
  url.pathname.startsWith("/_next/static/") ||
  url.pathname.startsWith("/games/") && /\.(svg|png|webp)$/.test(url.pathname) ||
  url.pathname.startsWith("/icons/") ||
  url.pathname === "/icon.svg" ||
  url.pathname.startsWith("/vendor/");

function fetchAndCache(event, cacheName, accepts) {
  const request = event.request;
  const fetched = fetch(request).then((response) => {
    const restricted = /(?:^|,)\s*(?:private|no-store)\b/i.test(response.headers.get("cache-control") || "");
    const copy = response.status === 200 && !response.redirected && !restricted && accepts(response)
      ? response.clone()
      : null;
    return { response, copy };
  });
  event.waitUntil(fetched.then(async ({ copy }) => {
    if (copy) await (await caches.open(cacheName)).put(request, copy);
  }).catch(() => {
    // The response is still usable if the cache write fails or storage is full.
  }));
  return fetched.then(({ response }) => response);
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || /^\/(api|admin|unsubscribe)(\/|$)/i.test(url.pathname)) return;

  if (req.mode === "navigate") {
    if (url.search) return;
    const network = fetchAndCache(event, PAGES, (res) =>
      res.headers.get("content-type")?.toLowerCase().startsWith("text/html"),
    );
    event.respondWith(network.catch(async () => {
      const cache = await caches.open(PAGES);
      return (await cache.match(req)) || (await cache.match("/offline")) || Response.error();
    }));
    return;
  }

  if (isAsset(url)) {
    const network = fetchAndCache(event, ASSETS, () => true).catch(() => Response.error());
    event.respondWith(
      caches.match(req, { cacheName: ASSETS }).catch(() => undefined).then((cached) => cached || network),
    );
  }
});
