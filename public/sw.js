// Service Worker: App offline verfügbar machen.
// Seiten (HTML) kommen immer zuerst aus dem Netz, damit neue Versionen sofort da sind.
// Gehashte Dateien (assets/*) und die Engine ändern sich nie unter gleichem Namen: Cache zuerst.
const CACHE = 'zugzwang-v3'

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(['./manifest.webmanifest', './engine/stockfish-19-lite-single.js', './engine/stockfish-19-lite-single.wasm'])))
  self.skipWaiting()
})

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()))
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== location.origin) return
  // Versionsabfrage immer frisch aus dem Netz (siehe src/lib/update.ts).
  if (url.pathname.endsWith('/version.json')) return
  const isPage = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html')
  const immutable = url.pathname.includes('/assets/') || url.pathname.includes('/engine/') || url.pathname.includes('/pieces/') || url.pathname.includes('/sounds/')
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      if (isPage) {
        // Netz zuerst, Cache nur offline.
        try {
          const res = await fetch(req, { cache: 'no-cache' })
          if (res.ok) cache.put(req, res.clone())
          return res
        } catch {
          return (await cache.match(req)) || (await cache.match('./')) || Response.error()
        }
      }
      const cached = await cache.match(req)
      if (cached && immutable) return cached
      const network = fetch(req)
        .then((res) => {
          if (res.ok) cache.put(req, res.clone())
          return res
        })
        .catch(() => cached)
      return cached || network
    }),
  )
})
