// App-shell cache only. Documents are in IndexedDB (encrypted) and are
// never fetched, cached here, or sent anywhere.
// Navigation is network-first so new versions reach users immediately;
// hashed static assets are cache-first for offline use.
const CACHE = 'docintel-shell-v5';
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['/'])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) =>
    Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then((res) => {
      if (res.ok) { const copy = res.clone();
        caches.open(CACHE).then((c) => c.put('/', copy)); }
      return res;
    }).catch(() => caches.match('/')));
    return;
  }
  e.respondWith(
    caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
      // Never cache errors, and never cache the SPA-fallback HTML under
      // an asset URL (stale index + old hashed asset = poisoned cache,
      // module load dies on MIME). Only cache a real, OK response.
      const type = res.headers.get('content-type') || '';
      const poisoned = url.pathname.startsWith('/assets/') && type.includes('text/html');
      if (res.ok && !poisoned) { const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy)); }
      return res;
    })));
});
