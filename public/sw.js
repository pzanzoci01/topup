// KM TopUp PWA Service Worker
// Enables Android & Desktop installation while keeping API, CMS, orders, and admin strictly network-only.

const CACHE_NAME = "km-topup-shell-v1";
const STATIC_ASSETS = [
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(STATIC_ASSETS))
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Never intercept API, CMS data/media, or admin routes
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/ad-min") ||
    url.pathname.startsWith("/data/")
  ) {
    return;
  }

  // Network-first for navigations so storefront & live prices stay fresh
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).catch(() => caches.match("/") || Response.error())
    );
    return;
  }

  // Cache-first only for static PWA icons
  if (url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.match(req).then((cached) => cached || fetch(req))
    );
  }
});
