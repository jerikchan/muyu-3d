// Replaced by build-pwa.mjs with the exact files and hashes for this deployment.
const VERSION = '__MUYU_CACHE_VERSION__'
const PRECACHE = /* __MUYU_PRECACHE__ */ []
const PREFIX = 'muyu-pwa-'
const CACHE_NAME = PREFIX + VERSION
const urls = new Map(PRECACHE.map((entry) => [entry.url, entry.sha256]))
const origin = self.location.origin

async function fetchVerified(url, expectedHash) {
  const response = await fetch(new Request(new URL(url, origin), {
    cache: 'reload',
    credentials: 'same-origin',
  }))
  if (!response.ok || response.type === 'opaque') throw new Error('Precache failed: ' + url)
  const buffer = await response.clone().arrayBuffer()
  const hash = await crypto.subtle.digest('SHA-256', buffer)
  const hex = Array.from(new Uint8Array(hash), (n) => n.toString(16).padStart(2, '0')).join('')
  if (hex !== expectedHash) throw new Error('Deployment changed while caching: ' + url)
  return response
}

self.addEventListener('install', (event) => {
  // Install a complete version atomically. Keep the prior active version if anything fails.
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME)
    try {
      for (let i = 0; i < PRECACHE.length; i += 6) {
        await Promise.all(PRECACHE.slice(i, i + 6).map(async ({ url, sha256 }) => {
          const response = await fetchVerified(url, sha256)
          await cache.put(new URL(url, origin), response)
        }))
      }
    } catch (error) {
      await caches.delete(CACHE_NAME)
      throw error
    }
    // Deliberately do not skipWaiting: never switch code/assets during gameplay.
  })())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys()
    await Promise.all(names.filter((name) => name.startsWith(PREFIX) && name !== CACHE_NAME).map((name) => caches.delete(name)))
    await self.clients.claim()
  })())
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== origin || request.headers.has('range')) return
  // Query parameters (style, palette, immersive, etc.) are interpreted by the same app shell.
  const path = request.mode === 'navigate' && (url.pathname === '/' || url.pathname === '/index.html')
    ? '/'
    : url.pathname
  if (!urls.has(path)) return
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME)
    const key = new URL(path, origin)
    const cached = await cache.match(key)
    if (cached) return cached
    // A browser may evict a cached item. Refill only if its hash still belongs to this version.
    try {
      const response = await fetchVerified(path, urls.get(path))
      await cache.put(key, response.clone())
      return response
    } catch {
      return fetch(request)
    }
  })())
})
