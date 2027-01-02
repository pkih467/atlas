const CACHE_NAME = "atlas-pwa-v56";
const APP_SHELL = [
  "./",
  "./index.html",
  "./audits.html",
  "./layers.html",
  "./map.html",
  "./styles.css",
  "./app.js",
  "./audits.js",
  "./map-view.js",
  "./map-explorer.js",
  "./view.html",
  "./view.js",
  "./pwa.js",
  "./data/catalog.json",
  "./data/excluded-layer-ids.json",
  "./data/aiwatchdogs.json",
  "./data/india-map-mask.geojson",
  "./favicon.svg",
  "./manifest.webmanifest",
  "./icons/atlas.svg",
  "./icons/atlas-180.png",
  "./icons/atlas-192.png",
  "./icons/atlas-512.png",
  "./node_modules/maplibre-gl/dist/maplibre-gl.js",
  "./node_modules/maplibre-gl/dist/maplibre-gl.css",
  "./node_modules/pmtiles/dist/pmtiles.js",
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(APP_SHELL.map((path) => new Request(path, { cache: "reload" })));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames
      .filter((name) => name.startsWith("atlas-pwa-") && name !== CACHE_NAME)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }
        return response;
      } catch {
        const cachedPage = await caches.match(request, { ignoreSearch: true })
          || await caches.match("./index.html");
        return cachedPage || new Response("Atlas is offline and this page is not cached.", {
          status: 503,
          headers: { "content-type": "text/plain; charset=utf-8" },
        });
      }
    })());
    return;
  }

  if (url.pathname.endsWith("/api/nic-roads")) {
    event.respondWith(fetch(request));
    return;
  }

  if (url.pathname.endsWith("/data/aiwatchdogs.json")) {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(request, response.clone());
        }
        return response;
      } catch {
        const cached = await caches.match(request);
        if (cached) return cached;
        throw new Error("Civic audit data is unavailable offline.");
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;

    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(request, response.clone());
    }
    return response;
  })());
});
