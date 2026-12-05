const CACHE = 'aeroscope-shell-v8';
const SHELL = [
  '/', '/app.js', '/data.js', '/map.js', '/history-chart.js', '/airport-radar.js', '/schedule.js', '/style.css', '/europe.json',
  '/font.woff2', '/font-ext.woff2', '/favicon.svg', '/manifest.webmanifest',
  '/icon-192.png', '/icon-512.png', '/icon-maskable.png'
];
const assets = new Set(SHELL);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(
    SHELL.map(path => new Request(path, { cache: 'reload' }))
  )).then(()=>self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith('aeroscope-shell-') && key !== CACHE)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || !assets.has(url.pathname)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    if (request.mode === 'navigate') {
      try {
        const response = await fetch(request);
        return response.status >= 500 ? await cache.match('/') || response : response;
      } catch {
        return await cache.match('/') || Response.error();
      }
    }
    return await cache.match(url.pathname) || fetch(request);
  })());
});
