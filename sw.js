const CACHE = 'diamond-nations-v126';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './style.css',
  './data-loader.js',
  './bootstrap.js',
  './game/icons.js',
  './players-data.js',
  './nations-data.js',
  './game/core.js',
  './game/api.js',
  './game/home.js',
  './game/team.js',
  './game/gacha.js',
  './game/app.js',
  './game/match.js',
  './data/players.json',
  './data/nations.json',
  './data/packs.json',
  './data/coaches.json',
  './data/eras.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
];
const OPTIONAL_ASSETS = new Set(['./icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png']);


self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(cache =>
      Promise.allSettled(ASSETS.map(asset => cache.add(asset))).then(results => {
        const failedAssets = results.flatMap((result, index) => result.status === 'rejected' ? [ASSETS[index]] : []);
        const criticalFailures = failedAssets.filter(asset => !OPTIONAL_ASSETS.has(asset));
        if (criticalFailures.length) {
          throw new Error(`[service-worker] critical offline assets failed: ${criticalFailures.join(', ')}`);
        }
        if (failedAssets.length) {
          console.warn(`[service-worker] ${failedAssets.length} optional offline asset(s) could not be cached`);
        }
      })
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys =>
    Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
  ));
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  const { request } = e;
  const acceptsHtml = request.headers.get('accept')?.includes('text/html');

  // HTML 一律優先抓新版，避免畫面一直卡在舊快取
  if (request.mode === 'navigate' || acceptsHtml) {
    e.respondWith(
      fetch(request)
        .then(response => {
          const copy = response.clone();
          caches.open(CACHE).then(cache => cache.put(request, copy));
          return response;
        })
        .catch(() => caches.match(request, { ignoreSearch: true }).then(cached => cached || caches.match('./index.html', { ignoreSearch: true })))
    );
    return;
  }

  const requestUrl = new URL(request.url);
  if (requestUrl.search) {
    e.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok && requestUrl.origin === self.location.origin) {
            const copy = response.clone();
            caches.open(CACHE).then(cache => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request, { ignoreSearch: true }))
    );
    return;
  }

  e.respondWith(
    caches.match(request).then(cached => cached || fetch(request))
  );
});
