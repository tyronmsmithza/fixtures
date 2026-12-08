// Fixtures Terminal — service worker
// Cache app shell for offline use; network-first for live API calls.
const SHELL_CACHE = 'fixtures-shell-v7';
const API_CACHE = 'fixtures-api-v1';
const SHELL_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './live-data.js',
  './match.js',
  './welcome.js',
  './setup-options.json',
  './fixtures.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL_CACHE).then(c => c.addAll(SHELL_ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== SHELL_CACHE && k !== API_CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  // Live API: network-first with 10-min cache fallback
  if (url.hostname.includes('jolpi.ca') || url.hostname.includes('thesportsdb.com') ||
      url.hostname.includes('githubusercontent.com') || url.pathname.endsWith('/fixtures.json')) {
    e.respondWith(
      fetch(e.request).then(res => {
        const copy = res.clone();
        caches.open(API_CACHE).then(c => c.put(e.request, copy));
        return res;
      }).catch(() => caches.match(e.request))
    );
    return;
  }
  // App shell: cache-first
  if (e.request.method === 'GET') {
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request)));
  }
});
