// CLUTCH CALL offline cache — booth Wi-Fi cannot be trusted.
const CACHE = "clutch-call-v1";
const ASSETS = ["./", "index.html", "styles.css", "src/game.js", "src/logic.js", "manifest.webmanifest", "assets/icon.svg"];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener("fetch", (e) => {
  e.respondWith(
    caches.match(e.request).then((hit) => hit || fetch(e.request).catch(() => caches.match("index.html")))
  );
});
