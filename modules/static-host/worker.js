// The service worker (Stage 5.4): the whole site works offline after the first visit, and installs as an app.
// The build puts this file in sw.js after two constants (modules/static-host/serviceWorker.ts):
//   VERSION   a hash of the list below: a new deploy is a new VERSION, so the browser installs this worker again;
//   PRECACHE  every file of the build by the address it's served at ('/settings', '/_nuxt/…', '/audio/…'),
//             with a hash of its content.
//
// - Installing caches every file. Files whose content hasn't changed since the last version are copied from its
//   cache rather than downloaded, so a deploy downloads only what changed (not the 260 clips each time).
//   An install that fails partway (a dropped connection) keeps what it saved and carries on next time.
// - Everything is served from the cache when it's there, so a page and the script files it loads always come
//   from the same build. Pages are found by their address in any spelling ('/settings', '/settings/',
//   '/settings.html'); an address that isn't a page gets the network if it's reachable, else the 404 page.
// - A new version waits until the app asks for it (app/plugins/serviceWorker.client.ts), which happens at the next
//   page change, so a page never mixes two builds.
/* global VERSION, PRECACHE */

const CACHE = `site-${VERSION}`
/** Response header holding the content hash a cached file was saved with. */
const HASH = 'x-precache-hash'
/** Files fetched at once while installing. */
const PARALLEL = 6

self.addEventListener('install', (event) => {
  event.waitUntil(install())
})

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('site-') && key !== CACHE) await caches.delete(key)
    }
    await self.clients.claim()
  })())
})

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'skip-waiting') self.skipWaiting()
})

self.addEventListener('fetch', (event) => {
  const request = event.request
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  if (url.origin !== self.location.origin || url.pathname === '/sw.js') return
  event.respondWith(respond(request, url))
})

async function install() {
  const cache = await caches.open(CACHE)
  const saved = new Set((await cache.keys()).map(r => new URL(r.url).pathname))
  const older = await Promise.all((await caches.keys())
    .filter(key => key.startsWith('site-') && key !== CACHE)
    .map(key => caches.open(key)))
  const todo = Object.entries(PRECACHE).filter(([url]) => !saved.has(url))

  async function save([url, hash]) {
    for (const old of older) {
      const hit = await old.match(url)
      if (hit && hit.headers.get(HASH) === hash) return cache.put(url, hit)
    }
    // no-cache: check with the server rather than trust a copy the browser kept from an older deploy.
    const response = await fetch(url, { cache: 'no-cache' })
    if (!response.ok) throw new Error(`${url}: ${response.status}`)
    const headers = new Headers(response.headers)
    headers.set(HASH, hash)
    // A new Response: one that followed a redirect can't answer a page request.
    await cache.put(url, new Response(await response.blob(), { status: 200, statusText: 'OK', headers }))
  }

  let next = 0
  await Promise.all(Array.from({ length: PARALLEL }, async () => {
    while (next < todo.length) await save(todo[next++])
  }))
}

/** A page's address as it's listed: no trailing slash, no .html; '/' for the home page. */
function pageKey(url) {
  let path = url.pathname
  if (path.endsWith('.html')) path = path.slice(0, -5)
  if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1)
  if (path === '/index') path = '/'
  return path
}

async function respond(request, url) {
  const cache = await caches.open(CACHE)

  if (request.mode === 'navigate') {
    const page = await cache.match(pageKey(url))
    if (page) return page
    try {
      return await fetch(request)
    }
    catch (error) {
      const notFound = await cache.match('/404')
      if (!notFound) throw error
      return new Response(notFound.body, { status: 404, statusText: 'Not Found', headers: notFound.headers })
    }
  }

  // Ignoring the query: Nuxt adds the build id to payload and message files.
  const file = await cache.match(url.pathname)
  if (!file) return fetch(request)
  const range = request.headers.get('range')
  return range ? partial(file, range) : file
}

/** Part of a cached file, for a Range request (Safari asks for audio in parts). */
async function partial(response, range) {
  const body = await response.arrayBuffer()
  const size = body.byteLength
  const m = /^bytes=(\d*)-(\d*)$/.exec(range.trim())
  let start = m && m[1] !== '' ? Number(m[1]) : NaN
  let end = m && m[2] !== '' ? Number(m[2]) : size - 1
  if (m && m[1] === '' && m[2] !== '') {
    start = Math.max(0, size - Number(m[2]))
    end = size - 1
  }
  end = Math.min(end, size - 1)
  if (!m || Number.isNaN(start) || start > end) {
    return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } })
  }
  const headers = new Headers(response.headers)
  headers.set('Content-Range', `bytes ${start}-${end}/${size}`)
  headers.set('Content-Length', String(end - start + 1))
  return new Response(body.slice(start, end + 1), { status: 206, statusText: 'Partial Content', headers })
}
