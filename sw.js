// Minimal offline service worker.
// The page itself is network-first, so updates land immediately, with the cache as the offline fallback.
// Files in assets/ have a content hash in their name and never change, so a saved copy is used without asking the network.
const CACHE = 'workout-tracker-v2-2';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
const ASSETS = new URL('assets/', self.registration.scope).pathname;

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await c.addAll(SHELL.map(f => new Request(f, { cache: 'reload' })));
    // The first visit loads the main script before this worker exists, so save it here.
    const html = await (await c.match('index.html')).text();
    await c.addAll([...html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)].map(m => m[1]));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    for (const k of await caches.keys()) {
      if (!k.startsWith('workout-tracker-') || k === CACHE) continue;
      // During an update the page has already loaded some of its new files through the old worker. Keep those for offline use.
      const old = await caches.open(k);
      for (const req of await old.keys()) {
        if (!new URL(req.url).pathname.startsWith(ASSETS) || await c.match(req)) continue;
        await c.put(req, await old.match(req)).catch(() => {});
      }
      await caches.delete(k);
    }
    await self.clients.claim();
  })());
});

const fromCache = req => caches.open(CACHE).then(c => c.match(req, { ignoreSearch: true }));
const fromNetwork = req => fetch(req).then(r => {
  if (r.ok) {
    const copy = r.clone();
    caches.open(CACHE).then(c => c.put(req, copy));
  }
  return r;
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  e.respondWith(
    url.pathname.startsWith(ASSETS)
      ? fromCache(e.request).then(hit => hit || fromNetwork(e.request))
      : fromNetwork(e.request).catch(() => fromCache(e.request))
  );
});
