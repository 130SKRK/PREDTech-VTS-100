const CACHE_NAME = "preditech-v1";
const assets = [
  "./",
  "./index.html",
  "./assets/style.css",
  "./assets/js/app.js",
  "./assets/img/icon-512.png"
];

self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(assets);
    })
  );
});

self.addEventListener("fetch", e => {
  e.respondWith(
    caches.match(e.request).then(response => {
      return response || fetch(e.request);
    })
  );
});