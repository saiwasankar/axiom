// Cache public install artwork only. Never intercept user data or API traffic.
const assets = ['/night.png', '/items.png', '/mark-192.png', '/mark-512.png']
const cacheName = 'p27-artwork-v1'
self.addEventListener('install', (event) =>
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(assets))),
)
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'GET' || url.origin !== location.origin || !assets.includes(url.pathname))
    return
  event.respondWith(caches.match(event.request).then((response) => response || fetch(event.request)))
})
