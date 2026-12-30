// Service worker : garde l'application pour un usage hors ligne,
// tout en laissant arriver les nouvelles versions.
//
// - Page d'accueil (index.html) : on essaie d'abord Internet, pour avoir la
//   dernière version ; sans connexion, on prend la copie gardée.
// - Fichiers de l'appli (assets/…) : leur nom change à chaque version, donc on
//   peut les servir depuis la copie gardée sans risque.
const CACHE = 'atelier-couture-v2';

self.addEventListener('install', (ev) => {
  ev.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./', './index.html', './manifest.webmanifest', './icones/icone-192.png', './icones/icone-512.png'])));
  self.skipWaiting();
});

// À l'activation, on supprime les copies des anciennes versions.
self.addEventListener('activate', (ev) => {
  ev.waitUntil(
    caches.keys()
      .then((cles) => Promise.all(cles.filter((c) => c !== CACHE).map((c) => caches.delete(c))))
      .then(() => self.clients.claim())
  );
});

function garder(requete, reponse) {
  if (reponse && reponse.ok && reponse.type === 'basic') {
    const copie = reponse.clone();
    caches.open(CACHE).then((c) => c.put(requete, copie));
  }
  return reponse;
}

self.addEventListener('fetch', (ev) => {
  const req = ev.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // WhatsApp, etc. : on ne touche pas.

  if (req.mode === 'navigate') {
    ev.respondWith(
      fetch(req)
        .then((rep) => garder('./index.html', rep))
        .catch(() => caches.match('./index.html').then((rep) => rep || caches.match('./')))
    );
    return;
  }

  ev.respondWith(
    caches.match(req).then((rep) => rep || fetch(req).then((net) => garder(req, net)))
  );
});
