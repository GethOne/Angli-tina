/* Offline: aplikace se uloží do telefonu. Při změně souborů zvyš VERSION. */
const VERSION = "duse-v3.2.0";
const FILES = ["./", "index.html", "style.css", "retro.css", "v3.css", "fonts/pixelify-sans-latin-400-normal.woff2", "fonts/pixelify-sans-latin-ext-400-normal.woff2", "fonts/pixelify-sans-latin-700-normal.woff2", "fonts/pixelify-sans-latin-ext-700-normal.woff2", "app.js", "data.js", "fsrs.js", "sprites.js", "rooms.js", "art.js", "engine.js", "maps.js", "grammar.js", "puzzles.js", "manifest.webmanifest",
  "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// síť napřed (kvůli aktualizacím), offline z mezipaměti
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: "no-cache" }).then(r => {
      const copy = r.clone();
      caches.open(VERSION).then(c => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match("index.html")))
  );
});
