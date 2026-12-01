const { name, paths } = build
const staticPaths = new Set(paths)
const lazyPaths = new Set(build.lazy ?? [])

self.addEventListener('install', event => {
  event.waitUntil(caches.open(name).then(cache => cache.addAll(
    paths.map(path => new Request(path, { cache: 'reload' })),
  )))
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys()
    await Promise.all(names.filter(key => key.startsWith('pielscan-static-') && key !== name)
      .map(key => caches.delete(key)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', event => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return

  const entry = request.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/index.html')
  if (!entry && (url.search || (!staticPaths.has(url.pathname) && !lazyPaths.has(url.pathname)))) return

  event.respondWith((async () => {
    const cache = await caches.open(name)
    const cached = await cache.match(entry ? '/index.html' : url.pathname)
    if (cached) return cached
    const response = await fetch(request)
    if (response.ok && lazyPaths.has(url.pathname)) {
      await cache.put(url.pathname, response.clone()).catch(() => undefined)
    }
    return response
  })())
})
