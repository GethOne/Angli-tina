/* Stará první verze aplikace už neexistuje. Tento service worker odregistruje sám sebe a smaže její offline data,
   aby nepřekážel hře v nahled/. Uložený progres (localStorage) zůstává. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => /^duse-v1\./.test(k)).map(k => caches.delete(k))))
    .then(() => self.registration.unregister()));
});
