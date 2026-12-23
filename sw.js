/* KIM Fee Management System — PWA Service Worker */
const CACHE_NAME = 'kim-fee-pwa-v25';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  // Never intercept POST or Google Apps Script API calls
  if (req.method !== 'GET') return;
  const url = req.url || '';
  if (url.includes('script.google.com') || url.includes('script.googleusercontent.com')) return;

  const isSameOrigin = url.startsWith(self.location.origin);

  // Network-First for HTML navigations & same-origin files (ensures fresh GitHub updates)
  if (req.mode === 'navigate' || isSameOrigin) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req).then((cached) => cached || caches.match('./index.html')))
    );
    return;
  }

  // Cache-First with background refresh for external static assets (fonts, QR, html2canvas)
  if (url.includes('fonts.googleapis.com') || url.includes('fonts.gstatic.com') || url.includes('cdn.jsdelivr.net') || url.includes('cdnjs.cloudflare.com')) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const netFetch = fetch(req).then((res) => {
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        }).catch(() => cached);
        return cached || netFetch;
      })
    );
  }
});

self.addEventListener('sync', (event) => {
  if (event && event.tag === 'kim-offline-fee-sync') {
    event.waitUntil(
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
        list.forEach((client) => {
          try { client.postMessage({ type: 'KIM_TRIGGER_OFFLINE_SYNC' }); } catch (e) {}
        });
      })
    );
  }
});
