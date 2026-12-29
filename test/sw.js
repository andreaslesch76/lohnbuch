/* Mit Netz immer die neueste Fassung, ohne Netz die gespeicherte. */
const NAME = 'testlohnbuch-26', FILES = ['index.html', 'chef.html', 'index2.html', 'chef2.html', 'manifest2.webmanifest', 'chef2.webmanifest', 'app.css', 'config.js', 'pruefen.js', 'test.js', 'daten.js', 'karte.js', 'orte.json', 'app.js', 'manifest.webmanifest', 'chef.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('testlohnbuch-') && n != NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method != 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const c = await caches.open(NAME);
    try {
      const r = await fetch(e.request, { cache: 'no-cache', signal: AbortSignal.timeout(5000) });
      if (r.ok) await c.put(e.request, r.clone());
      return r;
    } catch {
      return (await c.match(e.request, { ignoreSearch: true })) || (e.request.mode == 'navigate' && await c.match('index.html')) || Response.error();
    }
  })());
});