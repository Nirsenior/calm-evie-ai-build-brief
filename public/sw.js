// Minimal service worker for Calm Evie.
// Purpose: installability + offline READING of the app shell and locally-stored
// instructions, and letting draft saving happen in the page. It does NOT cache
// API responses or pretend AI works offline (brief §8).

const CACHE = "calm-evie-shell-v1";
const SHELL = ["/", "/today", "/offline", "/manifest.webmanifest", "/icon.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);

  // Never cache API or media — always go to network; these need auth + fresh data.
  if (url.pathname.startsWith("/api/")) return;

  // Navigations: network-first, fall back to cached shell / offline page.
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).catch(() => caches.match(req).then((r) => r || caches.match("/offline")))
    );
    return;
  }

  // Static assets: cache-first.
  if (req.method === "GET" && (url.pathname.startsWith("/_next/") || SHELL.includes(url.pathname))) {
    event.respondWith(
      caches.match(req).then((cached) => cached || fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        return res;
      }))
    );
  }
});
