const CACHE_NAME = 'sanialarm-v12-4.11.0'; // versioniert – Update = neuer Cache-Name
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-144.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './css/app.css',
  './js/version.js',
  './js/store.js',
  './js/undo.js',
  './js/core.js',
  './js/ui.js',
  './js/screens/dashboard.js',
  './js/screens/bulk.js',
  './js/screens/generate.js',
  './js/screens/members.js',
  './js/screens/export.js',
  './js/screens/log.js',
  './js/screens/stats.js',
  './js/screens/settings.js',
  './js/screens/events.js',
  './js/metrics.js',
  './js/solver.js'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE_NAME)
      // Einzelne fehlende Assets duerfen die Installation nicht verhindern.
      .then(cache => Promise.all(ASSETS.map(a => cache.add(a).catch(() => null))))
  );
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  // Alte Caches (v1 mit falschen Dateinamen) aufräumen
  e.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  // Nur GET-Anfragen cachen; Nicht-HTTP/Cross-Origin-Probleme nie blockieren.
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;   // Fonts/CDN direkt vom Netz
  // Navigation: netzwerk-first (frisches HTML), Fallback auf Cache offline.
  if (e.request.mode === 'navigate') {
    e.respondWith(
      fetch(e.request)
        .then(r => { const cp = r.clone(); caches.open(CACHE_NAME).then(c => c.put(e.request, cp)); return r; })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }
  // Statische Assets: cache-first, im Hintergrund aktualisieren.
  e.respondWith(
    caches.match(e.request).then(cached => {
      const net = fetch(e.request)
        .then(r => { if (r && r.ok) { const cp = r.clone(); caches.open(CACHE_NAME).then(c => c.put(e.request, cp)); } return r; })
        .catch(() => cached);
      return cached || net;
    })
  );
});
