const version = 'edutrack-offline-v1'
self.addEventListener('install', (event) =>
  event.waitUntil(
    caches
      .open(version)
      .then((cache) => cache.addAll(['/offline.html', '/mark.svg']))
      .then(() => self.skipWaiting()),
  ),
)
self.addEventListener('activate', (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith('edutrack-offline-') && k !== version)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  ),
)
self.addEventListener('fetch', (event) => {
  const req = event.request,
    url = new URL(req.url)
  if (req.mode === 'navigate' && url.origin === self.location.origin && url.pathname === '/')
    event.respondWith(fetch(req).catch(() => caches.match('/offline.html')))
  if (url.origin === self.location.origin && url.pathname === '/mark.svg')
    event.respondWith(caches.match('/mark.svg').then((r) => r || fetch(req)))
})
