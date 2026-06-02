const CACHE_NAME = 'weeklyco-dashboard-v3';
const LOCAL_ASSETS = [
  './index.html',
  './styles.css',
  './app.js',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];
const EXTERNAL_ASSETS = [
  'https://alcdn.msauth.net/browser/2.38.0/js/msal-browser.min.js',
  'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js',
  'https://cdn.jsdelivr.net/npm/chart.js'
];

// Install Service Worker: cache all assets
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll([...LOCAL_ASSETS, ...EXTERNAL_ASSETS]);
    }).then(() => self.skipWaiting())
  );
});

// Activate Service Worker: delete all old caches
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            console.log('[SW] Deleting old cache:', key);
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Fetch: Network-First for local assets (ensures updates are always loaded),
//        Cache-First for external CDNs (stable, rarely changes).
self.addEventListener('fetch', (e) => {
  const url = e.request.url;
  const isLocal = url.startsWith(self.location.origin);
  const isExternal = url.includes('jsdelivr.net') || url.includes('msauth.net');

  if (isLocal) {
    // Network-First: always try to get fresh local files, fall back to cache
    e.respondWith(
      fetch(e.request).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200 && e.request.method === 'GET') {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(e.request, responseClone));
        }
        return networkResponse;
      }).catch(() => {
        return caches.match(e.request);
      })
    );
  } else if (isExternal) {
    // Cache-First for CDN assets
    e.respondWith(
      caches.match(e.request).then((cached) => {
        return cached || fetch(e.request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200 && e.request.method === 'GET') {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(e.request, responseClone));
          }
          return networkResponse;
        });
      })
    );
  } else {
    e.respondWith(fetch(e.request));
  }
});
