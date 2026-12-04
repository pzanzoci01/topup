// KM TopUp PWA Service Worker
// Enables Android & Desktop installation while keeping API, CMS, icons, orders, and admin fresh.

const CACHE_NAME = "km-topup-shell-v2";

self.addEventListener("install", () => {
  self.skipWaiting();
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

  // Never intercept API, CMS data/media/icons, or admin routes
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/ad-min") ||
    url.pathname.startsWith("/data/") ||
    url.pathname.startsWith("/icons/")
  ) {
    return;
  }

  // Network-first for navigations so storefront & live prices stay fresh
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).catch(() => caches.match("/") || Response.error())
    );
  }
});
