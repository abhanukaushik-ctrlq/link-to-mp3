/* Link2MP3 docs PWA service worker (v0.3.0) */
const CACHE_NAME = "link2mp3-docs-v0.3.0";
const SHELL = ["./", "./index.html", "./app.js", "./manifest.webmanifest", "./icon.png", "./favicon-32.png", "./apple-touch-icon.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (event.request.mode === "navigate") {
    event.respondWith(fetch(event.request).then((r) => { const c = r.clone(); caches.open(CACHE_NAME).then((cache) => cache.put("./index.html", c)).catch(() => {}); return r; }).catch(() => caches.match("./index.html")));
    return;
  }
  event.respondWith(caches.match(event.request).then((cached) => cached || fetch(event.request).then((r) => { if (r && r.status === 200) { const c = r.clone(); caches.open(CACHE_NAME).then((cache) => cache.put(event.request, c)).catch(() => {}); } return r; })));
});
