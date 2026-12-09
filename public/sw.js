const SHELL_CACHE = "openstart-shell-__BUILD_ID__";
const RUNTIME_CACHE = "openstart-runtime-__BUILD_ID__";
const PRECACHE_ASSETS = [];
const BASE_SHELL_FILES = [
  "/",
  "/index.html",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/tutortwin-icon.svg",
  "/characters/milo.svg",
  "/characters/nori.svg",
  "/characters/bit.svg",
  "/characters/tutortwin-character-sheet.svg"
];
const SHELL_FILES = [...new Set([...BASE_SHELL_FILES, ...PRECACHE_ASSETS])];

// Cache the decoded body, not a second copy of a compressed representation.
// Some servers keep Content-Encoding on the response after fetch decodes it.
async function cacheResponse(cacheName, request, response) {
  if (response.status !== 200) return;
  const body = await response.arrayBuffer();
  const headers = new Headers(response.headers);
  headers.delete("content-encoding");
  headers.delete("content-length");
  headers.delete("transfer-encoding");
  headers.delete("connection");
  headers.delete("keep-alive");
  // Same-origin modules may add an Origin header; cached public files are
  // identical for every origin, so do not let Vary make them cache-miss offline.
  headers.delete("vary");
  const cache = await caches.open(cacheName);
  await cache.put(request, new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  }));
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    Promise.all(SHELL_FILES.map(async (file) => {
      try {
        const response = await fetch(file, { cache: "reload" });
        await cacheResponse(SHELL_CACHE, file, response);
      } catch {
        // A missing optional asset should not prevent the app shell installing.
      }
    })).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== SHELL_CACHE && key !== RUNTIME_CACHE)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname === "/api/catalog") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok && !url.searchParams.has("refresh")) {
            event.waitUntil(cacheResponse(RUNTIME_CACHE, request, response.clone()));
          }
          return response;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            event.waitUntil(cacheResponse(RUNTIME_CACHE, "/index.html", response.clone()));
          }
          return response;
        })
        .catch(() => caches.match("/index.html").then((response) => response || caches.match("/")))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request).then((response) => {
        if (response.ok) {
          event.waitUntil(cacheResponse(RUNTIME_CACHE, request, response.clone()));
        }
        return response;
      });
      return cached || network;
    })
  );
});
