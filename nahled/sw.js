/* Offline: aplikace se uloží do telefonu. Při změně souborů zvyš VERSION. */
const VERSION = "duse-v4.2.0";
const FILES = ["./", "index.html", "style.css", "retro.css", "v3.css", "ink.css", "fonts/PatrickHand-latin.woff2", "fonts/PatrickHand-latin-ext.woff2", "fonts/CaveatBrush-latin.woff2", "fonts/CaveatBrush-latin-ext.woff2", "fonts/pixelify-sans-latin-400-normal.woff2", "fonts/pixelify-sans-latin-ext-400-normal.woff2", "fonts/pixelify-sans-latin-700-normal.woff2", "fonts/pixelify-sans-latin-ext-700-normal.woff2", "app.js", "data.js", "fsrs.js", "sprites.js", "rooms.js", "art.js", "engine.js", "maps.js", "ink.js", "grammar.js", "puzzles.js", "run.js", "run.css", "topics/time.js", "manifest.webmanifest",
  "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== "duse-audio").map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// síť napřed (kvůli aktualizacím), offline z mezipaměti
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  // nahrávky hlasu se nemění: z mezipaměti, jinak stáhnout a uložit
  if (/\/audio\/[0-9a-f]+\.mp3$/.test(new URL(e.request.url).pathname)) {
    e.respondWith(caches.open("duse-audio").then(c => c.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }))));
    return;
  }
  e.respondWith(
    fetch(e.request, { cache: "no-cache" }).then(r => {
      const copy = r.clone();
      caches.open(VERSION).then(c => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match("index.html")))
  );
});
