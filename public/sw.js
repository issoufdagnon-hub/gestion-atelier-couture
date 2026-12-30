// Service worker : met en cache l'application pour un usage hors ligne.
const CACHE = 'atelier-couture-v1';

self.addEventListener('install', (ev) => {
  ev.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', './index.html', './manifest.webmanifest'])));
  self.skipWaiting();
});

self.addEventListener('activate', (ev) => {
  ev.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (ev) => {
  if (ev.request.method !== 'GET') return;
  ev.respondWith(
    caches.match(ev.request).then((rep) => rep || fetch(ev.request).then((net) => {
      const copie = net.clone();
      caches.open(CACHE).then((c) => c.put(ev.request, copie));
      return net;
    }).catch(() => caches.match('./index.html')))
  );
});
