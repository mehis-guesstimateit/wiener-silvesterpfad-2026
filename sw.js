const SHELL_CACHE = 'silvester-shell-v7';
const TILE_CACHE = 'silvester-tiles-v1';
const SHELL_URLS = [
  './',
  './index.html',
  './uusaasta.html',
  './paevatiir.html',
  './hommikusook.html',
  './loomaaed.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_URLS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== SHELL_CACHE && k !== TILE_CACHE)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Navigation / HTML: network-first so updates arrive immediately, offline fallback to cache
  if (req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname === '/') {
    const cacheKey = url.pathname.endsWith('hommikusook.html')
      ? './hommikusook.html'
      : url.pathname.endsWith('loomaaed.html')
      ? './loomaaed.html'
      : url.pathname.endsWith('paevatiir.html')
      ? './paevatiir.html'
      : url.pathname.endsWith('uusaasta.html')
      ? './uusaasta.html'
      : './index.html';
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(SHELL_CACHE).then((c) => c.put(cacheKey, copy));
          return res;
        })
        .catch(() => caches.match(cacheKey))
    );
    return;
  }

  // Vienna & OSM map tiles: cache-first with background refresh (great for midnight network congestion!)
  if (url.hostname.includes('wien.gv.at') || url.hostname.includes('openstreetmap.org')) {
    event.respondWith(
      caches.open(TILE_CACHE).then((cache) =>
        cache.match(req).then((cached) => {
          const fetched = fetch(req)
            .then((res) => {
              if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone());
              return res;
            })
            .catch(() => cached);
          return cached || fetched;
        })
      )
    );
    return;
  }

  // Same-origin static assets & Leaflet CDN: cache-first
  if (url.origin === self.location.origin || url.hostname === 'unpkg.com') {
    event.respondWith(
      caches.match(req).then((cached) => cached || fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(SHELL_CACHE).then((c) => c.put(req, copy));
        }
        return res;
      }))
    );
  }
});
