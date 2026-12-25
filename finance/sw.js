/* 家庭财务管家 · 独立 Service Worker（作用域仅限 ./finance/） */
const V = 'fin-v2';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './style.css',
  './cats.js',
  './charts.js',
  './app.js',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (e) => {
  // 逐项容错：单个资源临时失败不应导致整个离线能力安装失败
  e.waitUntil(
    caches.open(V).then((c) => Promise.all(SHELL.map((p) => c.add(p).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.map((k) => (k === V ? null : caches.delete(k))))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  e.respondWith(
    caches.open(V).then((c) => c.match(req)).then((hit) => {
      if (hit) {
        fetch(req).then((r) => { if (r && r.ok) caches.open(V).then((c) => c.put(req, r.clone())); }).catch(() => { });
        return hit;
      }
      return fetch(req).then((r) => {
        if (r && r.ok && r.type === 'basic') { const cp = r.clone(); caches.open(V).then((c) => c.put(req, cp)); }
        return r;
      }).catch(() => req.mode === 'navigate' ? caches.open(V).then((c) => c.match('./index.html')) : Response.error());
    })
  );
});
