// Rede primeiro (sempre a versão nova); o cache só entra se a internet falhar.
const CACHE = 'seeds-v1'
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', (e) => {
  const { request } = e
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return
  const key = request.mode === 'navigate' ? '/' : request
  e.respondWith(
    fetch(request)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone()
          e.waitUntil(caches.open(CACHE).then((c) => c.put(key, copy)))
        }
        return res
      })
      .catch(async () => (await caches.match(key)) ?? Response.error()),
  )
})
