/* 家庭工作台 · Service Worker
   离线可用：预缓存应用外壳，数据本身存于 LocalStorage / IndexedDB */
const V = 'fw-v5';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/css/base.css',
  './assets/css/themes.css',
  './assets/css/components.css',
  './assets/css/print.css',
  './assets/js/data/growth-who.js',
  './assets/js/data/growth-cdc.js',
  './assets/js/core.js',
  './assets/js/aihelper.js',
  './assets/js/knowledge.js',
  './assets/js/standards.js',
  './assets/js/charts.js',
  './assets/js/music.js',
  './assets/js/video.js',
  './assets/js/exporters.js',
  './assets/js/modules/daughter-growth.js',
  './assets/js/modules/daughter-traces.js',
  './assets/js/modules/daughter-future.js',
  './assets/js/modules/theme.js',
  './assets/js/modules/mother-profile.js',
  './assets/js/modules/mother-health.js',
  './assets/js/modules/mother-joy.js',
  './assets/js/modules/mother-couple.js',
  './assets/js/modules/bingo-album.js',
  './assets/js/modules/bingo-essay.js',
  './assets/js/modules/bingo-finance.js',
  './assets/js/app.js',
  './assets/icons/icon-192.png'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.map((k) => (k === V ? null : caches.delete(k)))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  // 独立财务管家 PWA 有自己的 Service Worker，主应用不接管其子路径
  if (url.pathname.indexOf('/finance/') >= 0) return;
  e.respondWith(
    caches.match(req).then((hit) => {
      if (hit) {
        // 后台更新
        fetch(req).then((r) => { if (r && r.ok) caches.open(V).then((c) => c.put(req, r.clone())); }).catch(() => { });
        return hit;
      }
      return fetch(req).then((r) => {
        if (r && r.ok && r.type === 'basic') {
          const copy = r.clone();
          caches.open(V).then((c) => c.put(req, copy));
        }
        return r;
      }).catch(() => caches.match('./index.html'));
    })
  );
});
