const CACHE_NAME = 'gold-price-v60-ultra-premium';

const PRECACHE_ASSETS = [
  './index.html',
  './manifest.json',
  './styles/main.css',
  './js/config.js',
  './js/api.js',
  './js/chart.js',
  './js/forecast.js',
  './js/ui.js',
  './js/features.js',
  './js/app.js',
  './data/yahoo-gold.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  const isYahooDataFile = url.pathname.includes('/data/yahoo-gold.json');
  const isBlockedLegacyRemote = url.hostname.includes('legacy-blocked-domain.com');
  const isNoCacheApi = /gold-api|open\.er-api|currency-api|firebaseio|gstatic\.com\/firebase/.test(url.href);
  const isNavigation = request.mode === 'navigate';
  const isStaticOrFont = request.destination === 'style' || 
                         request.destination === 'script' || 
                         request.destination === 'font' || 
                         request.destination === 'image' ||
                         url.pathname.endsWith('.css') ||
                         url.pathname.endsWith('.js') ||
                         url.pathname.endsWith('.json');

  if (isBlockedLegacyRemote) {
    event.respondWith(
      new Response(JSON.stringify({ error: 'Blocked legacy endpoint' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json' }
      })
    );
    return;
  }

  if (isNoCacheApi) {
    event.respondWith(
      fetch(request, { cache: 'no-store' }).catch(() => {
        return new Response(JSON.stringify({ error: 'Network offline for live API' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' }
        });
      })
    );
    return;
  }

  const isAppCode = url.origin === self.location.origin && /\.(js|css)$/i.test(url.pathname);
  if (isYahooDataFile || isNavigation || isAppCode) {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, responseClone);
            });
          }
          return networkResponse;
        })
        .catch(() => {
          return caches.match(request).then((cachedResponse) => {
            if (cachedResponse) {
              return cachedResponse;
            }
            if (isNavigation) {
              return caches.match('./index.html');
            }
            return new Response('Network error and no cache available', {
              status: 404,
              headers: { 'Content-Type': 'text/plain' }
            });
          });
        })
    );
    return;
  }

  if (isStaticOrFont) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        const fetchPromise = fetch(request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(request, responseClone);
            });
          }
          return networkResponse;
        }).catch(() => {
          // Network failure ignored if we have cache fallback
        });

        return cachedResponse || fetchPromise;
      })
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      return cachedResponse || fetch(request).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(request, responseClone);
          });
        }
        return networkResponse;
      });
    })
  );
});