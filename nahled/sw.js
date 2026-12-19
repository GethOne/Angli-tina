/* Offline: aplikace se uloží do telefonu. Při změně souborů zvyš VERSION. */
const VERSION = "duse-v4.8.1";
const FILES = ["./", "index.html", "style.css", "retro.css", "v3.css", "ink.css",
  "fonts/PatrickHand-latin.woff2", "fonts/PatrickHand-latin-ext.woff2", "fonts/CaveatBrush-latin.woff2", "fonts/CaveatBrush-latin-ext.woff2", "fonts/pixelify-sans-latin-400-normal.woff2", "fonts/pixelify-sans-latin-ext-400-normal.woff2", "fonts/pixelify-sans-latin-700-normal.woff2", "fonts/pixelify-sans-latin-ext-700-normal.woff2", "app.js", "data.js", "words_extra.js", "fsrs.js", "sprites.js", "rooms.js", "art.js", "engine.js", "maps.js", "ink.js", "grammar.js", "puzzles.js", "run.js", "run.css", "topics/time.js", "manifest.webmanifest",
  "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png",
  "sprites/char_hero.png", "sprites/char_villager.png", "sprites/char_elin.png", "sprites/char_mara.png", "sprites/char_guard.png", "sprites/char_tom.png", "sprites/char_oldman.png", "sprites/char_smith.png",
  "sprites/mon_rat.png", "sprites/mon_wisp.png", "sprites/mon_imp.png", "sprites/mon_goblin.png", "sprites/mon_skeleton.png", "sprites/mon_mimic.png", "sprites/mon_wolf.png", "sprites/mon_banshee.png", "sprites/mon_doppel.png", "sprites/mon_ratking.png", "sprites/mon_chief.png", "sprites/mon_dragon.png", "sprites/mon_timelord.png", "sprites/mon_clockspider.png", "sprites/mon_pendulum.png", "sprites/mon_moth.png", "sprites/mon_hourglass.png", "sprites/mon_inkblot.png",
  "sprites/animal_hen.png", "sprites/animal_rooster.png", "sprites/animal_sheep.png", "sprites/animal_cow.png", "sprites/animal_horse.png", "sprites/animal_frog.png", "sprites/animal_duck.png", "sprites/animal_dog.png", "sprites/animal_cat.png", "sprites/animal_fox.png", "sprites/animal_hedgehog.png", "sprites/animal_owl.png", "sprites/animal_donkey.png"];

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
      if (r.ok) {
        const copy = r.clone();
        caches.open(VERSION).then(c => c.put(e.request, copy));
        return r;
      }
      return caches.match(e.request, { ignoreSearch: true }).then(hit => hit || r);
    }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match("index.html")))
  );
});
