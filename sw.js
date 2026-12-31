const CACHE = 'diamond-nations-v127-look-v130-ios-229-load-order';
const ASSETS = [
  './icons/players/tw_pitcher.webp',
  './icons/players/tw_batter.webp',
  './icons/players/tw_catcher.webp',
  './icons/players/tw_infielder.webp',
  './icons/players/tw_outfielder.webp',
  './icons/players/jp_pitcher.webp',
  './icons/players/jp_batter.webp',
  './icons/players/jp_catcher.webp',
  './icons/players/jp_infielder.webp',
  './icons/players/jp_outfielder.webp',
  './icons/players/us_pitcher.webp',
  './icons/players/us_batter.webp',
  './icons/players/us_catcher.webp',
  './icons/players/us_infielder.webp',
  './icons/players/us_outfielder.webp',
  './icons/players/kr_pitcher.webp',
  './icons/players/kr_batter.webp',
  './icons/players/kr_catcher.webp',
  './icons/players/kr_infielder.webp',
  './icons/players/kr_outfielder.webp',
  './icons/players/do_pitcher.webp',
  './icons/players/do_batter.webp',
  './icons/players/do_catcher.webp',
  './icons/players/do_infielder.webp',
  './icons/players/do_outfielder.webp',
  './icons/players/ve_pitcher.webp',
  './icons/players/ve_batter.webp',
  './icons/players/ve_catcher.webp',
  './icons/players/ve_infielder.webp',
  './icons/players/ve_outfielder.webp',
  './icons/players/cu_pitcher.webp',
  './icons/players/cu_batter.webp',
  './icons/players/cu_catcher.webp',
  './icons/players/cu_infielder.webp',
  './icons/players/cu_outfielder.webp',
  './icons/players/pr_pitcher.webp',
  './icons/players/pr_batter.webp',
  './icons/players/pr_catcher.webp',
  './icons/players/pr_infielder.webp',
  './icons/players/pr_outfielder.webp',
  './icons/players/tw_pitcher_b.webp',
  './icons/players/tw_pitcher_c.webp',
  './icons/players/tw_batter_b.webp',
  './icons/players/tw_batter_c.webp',
  './icons/players/tw_catcher_b.webp',
  './icons/players/tw_catcher_c.webp',
  './icons/players/tw_infielder_b.webp',
  './icons/players/tw_infielder_c.webp',
  './icons/players/tw_outfielder_b.webp',
  './icons/players/tw_outfielder_c.webp',
  './icons/players/jp_pitcher_b.webp',
  './icons/players/jp_pitcher_c.webp',
  './icons/players/jp_batter_b.webp',
  './icons/players/jp_batter_c.webp',
  './icons/players/jp_catcher_b.webp',
  './icons/players/jp_catcher_c.webp',
  './icons/players/jp_infielder_b.webp',
  './icons/players/jp_infielder_c.webp',
  './icons/players/jp_outfielder_b.webp',
  './icons/players/jp_outfielder_c.webp',
  './icons/players/us_pitcher_b.webp',
  './icons/players/us_pitcher_c.webp',
  './icons/players/us_batter_b.webp',
  './icons/players/us_batter_c.webp',
  './icons/players/us_catcher_b.webp',
  './icons/players/us_catcher_c.webp',
  './icons/players/us_infielder_b.webp',
  './icons/players/us_infielder_c.webp',
  './icons/players/us_outfielder_b.webp',
  './icons/players/us_outfielder_c.webp',
  './icons/players/kr_pitcher_b.webp',
  './icons/players/kr_pitcher_c.webp',
  './icons/players/kr_batter_b.webp',
  './icons/players/kr_batter_c.webp',
  './icons/players/kr_catcher_b.webp',
  './icons/players/kr_catcher_c.webp',
  './icons/players/kr_infielder_b.webp',
  './icons/players/kr_infielder_c.webp',
  './icons/players/kr_outfielder_b.webp',
  './icons/players/kr_outfielder_c.webp',
  './icons/players/do_pitcher_b.webp',
  './icons/players/do_pitcher_c.webp',
  './icons/players/do_batter_b.webp',
  './icons/players/do_batter_c.webp',
  './icons/players/do_catcher_b.webp',
  './icons/players/do_catcher_c.webp',
  './icons/players/do_infielder_b.webp',
  './icons/players/do_infielder_c.webp',
  './icons/players/do_outfielder_b.webp',
  './icons/players/do_outfielder_c.webp',
  './icons/players/ve_pitcher_b.webp',
  './icons/players/ve_pitcher_c.webp',
  './icons/players/ve_batter_b.webp',
  './icons/players/ve_batter_c.webp',
  './icons/players/ve_catcher_b.webp',
  './icons/players/ve_catcher_c.webp',
  './icons/players/ve_infielder_b.webp',
  './icons/players/ve_infielder_c.webp',
  './icons/players/ve_outfielder_b.webp',
  './icons/players/ve_outfielder_c.webp',
  './icons/players/cu_pitcher_b.webp',
  './icons/players/cu_pitcher_c.webp',
  './icons/players/cu_batter_b.webp',
  './icons/players/cu_batter_c.webp',
  './icons/players/cu_catcher_b.webp',
  './icons/players/cu_catcher_c.webp',
  './icons/players/cu_infielder_b.webp',
  './icons/players/cu_infielder_c.webp',
  './icons/players/cu_outfielder_b.webp',
  './icons/players/cu_outfielder_c.webp',
  './icons/players/pr_pitcher_b.webp',
  './icons/players/pr_pitcher_c.webp',
  './icons/players/pr_batter_b.webp',
  './icons/players/pr_batter_c.webp',
  './icons/players/pr_catcher_b.webp',
  './icons/players/pr_catcher_c.webp',
  './icons/players/pr_infielder_b.webp',
  './icons/players/pr_infielder_c.webp',
  './icons/players/pr_outfielder_b.webp',
  './icons/players/pr_outfielder_c.webp',

  './',
  './index.html',
  './manifest.json',
  './style.css',
  './data-loader.js',
  './bootstrap.js',
  './game/icons.js',
  './players-data.js',
  './nations-data.js',
  './game/appearance.js',
  './game/core.js',
  './game/api.js',
  './game/home.js',
  './game/team.js',
  './game/gacha.js',
  './game/app.js',
  './game/sound.js',
  './game/match.js',
  './game/weekly.js',
  './data/players.json',
  './data/nations.json',
  './data/packs.json',
  './data/coaches.json',
  './data/eras.json',
  './icons/pose_batter.png',
  './icons/pose_catcher.png',
  './icons/pose_infielder.png',
  './icons/pose_outfielder.png',
  './icons/pose_pitcher.png',
  './icons/scouts/s1.webp',
  './icons/scouts/s2.webp',
  './icons/scouts/s3.webp',
  './icons/coaches/mgr.webp',
  './icons/coaches/mgr1.webp',
  './icons/coaches/mgr2.webp',
  './icons/coaches/tw_mgr1.webp',
  './icons/coaches/bat.webp',
  './icons/coaches/bat1.webp',
  './icons/coaches/bat2.webp',
  './icons/coaches/tw_bat1.webp',
  './icons/coaches/tw_bat2.webp',
  './icons/coaches/pit.webp',
  './icons/coaches/pit2.webp',
  './icons/coaches/pit3.webp',
  './icons/coaches/tw_pit1.webp',
  './icons/coaches/tw_pit2.webp',
  './icons/coaches/def.webp',
  './icons/coaches/def1.webp',
  './icons/coaches/def2.webp',
  './icons/coaches/tw_def1.webp',
  './icons/coaches/tw_def2.webp',
  './icons/coaches/tw_def3.webp',
  './icons/coaches/fit.webp',
  './icons/coaches/fit1.webp',
  './icons/coaches/fit3.webp',
  './icons/coaches/tw_fit1.webp',
  './icons/coaches/tw_fit2.webp',
  './icons/coaches/tw_fit3.webp',
  './icons/coaches/tw_fit4.webp',
  './icons/coaches/psy.webp',
  './icons/coaches/psy1.webp',
  './icons/coaches/psy3.webp',
  './icons/coaches/vest.webp',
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
