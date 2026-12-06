const CACHE = 'creative-tools-v12';
const CORE = [
  './workspace.css', './workspace.js',
  './studio.html', './quest.html', './map.html', './connections.html', './radar.html', './import-tree.html',
  './shelf.html', './shelf.css?v=1', './shelf.js?v=read1',
  './', './index.html', './manifest.webmanifest', './icon.svg',
  './lab.html', './lab.css?v=depth1', './lab.js?v=read1', './lab-feed.json',
  './study.html', './study.css', './study.js', './study-data.json'
];

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE)));
});

self.addEventListener('activate', event => {
  event.waitUntil(Promise.all([
    caches.keys().then(keys => Promise.all(keys
      .filter(key => key.startsWith('creative-tools-') && key !== CACHE)
      .map(key => caches.delete(key)))),
    self.clients.claim()
  ]));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || !url.pathname.includes('/creative/')) return;

  event.respondWith((async () => {
    try {
      const response = await fetch(request, {cache: 'no-store'});
      if (response.ok && (url.pathname.endsWith('/lab-feed.json') || url.pathname.endsWith('/study-data.json'))) {
        const copy = response.clone();
        try {
          const cache = await caches.open(CACHE);
          await cache.put(request, copy);
        } catch {
          // A storage failure should not prevent a fresh feed from loading.
        }
      }
      return response;
    } catch {
      return (await caches.match(request, {ignoreSearch: true})) || Response.error();
    }
  })());
});
