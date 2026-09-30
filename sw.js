/* Service worker minimo: solo guarda el icono y la pagina de arranque.
   La aplicacion en si siempre se pide a Google (necesita internet). */
const CACHE = 'controlkm-v1';
const BASE = ['./index.html', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE)).catch(() => {}));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks =>
    Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))
  ).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;          // Google: siempre en vivo
  e.respondWith(
    fetch(e.request).catch(() => caches.match(e.request))
  );
});
