import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, readFile, writeFile, copyFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { webcrypto } from 'node:crypto'
import vm from 'node:vm'
import { buildPwa } from './build-pwa.mjs'

async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), 'muyu-pwa-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  for (const sub of ['assets', 'models', 'locales']) await mkdir(join(dir, sub))
  const files = {
    'index.html': '<!doctype html><html><head><meta charset="UTF-8" /><link rel="stylesheet" href="/assets/app-123.css"></head><body><div id="loader">Loading</div><script type="module" src="/assets/app-123.js"></script></body></html>',
    'assets/app-123.js': 'console.log("muyu")',
    'assets/app-123.css': 'body {color: green}',
    'models/muyu.glb': 'test model content',
    'locales/zh-CN.json': '{"ui":{}}',
    'locales/en.json': '{"ui":{}}',
    'site.webmanifest': '{"start_url":"/","display":"standalone"}',
    'og-image.png': 'irrelevant asset',
  }
  await Promise.all(Object.entries(files).map(([name, body]) => writeFile(join(dir, name), body)))
  await copyFile(new URL('../public/icon-192.png', import.meta.url), join(dir, 'icon-192.png'))
  return dir
}

function workerContext(source, files) {
  const handlers = new Map()
  const stores = new Map()
  const network = { enabled: true, calls: [], corrupt: null }
  const origin = 'https://muyu.test'
  const key = (input) => typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
  const caches = {
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Map())
      const cache = stores.get(name)
      return {
        async put(request, response) { cache.set(key(request), response.clone()) },
        async match(request) { return cache.get(key(request))?.clone() },
      }
    },
    async keys() { return [...stores.keys()] },
    async delete(name) { return stores.delete(name) },
  }
  let claimed = false
  const self = {
    location: { origin },
    clients: { async claim() { claimed = true } },
    addEventListener(name, fn) { handlers.set(name, fn) },
  }
  async function fetch(input) {
    const path = new URL(key(input)).pathname
    network.calls.push(path)
    if (!network.enabled) throw new Error('Offline')
    const content = path === network.corrupt ? Buffer.from('wrong deployment') : files.get(path)
    return new Response(content ?? 'not found', { status: content ? 200 : 404 })
  }
  vm.runInNewContext(source, { self, caches, fetch, URL, Request, Response, crypto: webcrypto })
  return {
    network, stores, caches,
    claimed: () => claimed,
    async dispatch(type, request) {
      let promise
      handlers.get(type)({ request, waitUntil(p) { promise = p }, respondWith(p) { promise = p } })
      return await promise
    },
  }
}

test('Web PWA build generates versioned precache, launch PNGs and a critical loader', async (t) => {
  const dir = await fixture(t)
  const config = { displays: [[375, 667, 2]] }
  const first = await buildPwa(dir, config)
  const html = await readFile(join(dir, 'index.html'), 'utf8')
  assert.match(html, /id="pwa-critical"/)
  assert.match(html, /opacity:0;visibility:hidden;[^}]+animation:muyu-show-loader 1ms linear 1200ms forwards/)
  assert.match(html, /#loader\.is-done\{animation:none;opacity:0;visibility:hidden\}/)
  assert.match(html, /#loader\.is-error\{animation:none;opacity:1;visibility:visible\}/)
  assert.doesNotMatch(html, /#loader::before/)
  assert.match(html, /serviceWorker\.register\("\/sw\.js"/)
  assert.match(html, /apple-touch-startup-image/)
  assert.equal(first.splashLinks.length, 2)
  const links = first.splashLinks.map((link) => link.match(/href="([^"]+)"/)[1])
  for (let i = 0; i < links.length; i++) {
    const png = await readFile(join(dir, links[i]))
    assert.equal(png.readUInt32BE(16), i === 0 ? 750 : 1334)
    assert.equal(png.readUInt32BE(20), i === 0 ? 1334 : 750)
  }
  assert(first.entries.some((x) => x.url === '/models/muyu.glb'))
  assert(first.entries.some((x) => x.url === '/assets/app-123.js'))
  assert(!first.entries.some((x) => x.url.includes('pwa-splash') || x.url.includes('og-image')))
  assert.match(await readFile(join(dir, '_headers'), 'utf8'), /\/sw\.js\n  Cache-Control: no-cache/)
  const second = await buildPwa(dir, config)
  assert.equal(second.version, first.version, 'same output must keep the same cache version')
  await writeFile(join(dir, 'models/muyu.glb'), 'changed model')
  const third = await buildPwa(dir, config)
  assert.notEqual(third.version, first.version)
})

test('service worker installs and serves shell, model, script and locale offline', async (t) => {
  const dir = await fixture(t)
  const built = await buildPwa(dir, { displays: [] })
  const files = new Map(await Promise.all(built.entries.map(async (item) =>
    [item.url, await readFile(join(dir, item.url === '/' ? 'index.html' : item.url))])))
  const worker = workerContext(await readFile(join(dir, 'sw.js'), 'utf8'), files)
  await worker.caches.open('muyu-pwa-old')
  await worker.caches.open('unrelated-cache')
  await worker.dispatch('install')
  assert(worker.stores.has('muyu-pwa-old'), 'old cache should remain until activate')
  await worker.dispatch('activate')
  assert(worker.claimed())
  assert(!worker.stores.has('muyu-pwa-old'))
  assert(worker.stores.has('unrelated-cache'))
  worker.network.enabled = false
  worker.network.calls.length = 0
  for (const path of ['/', '/assets/app-123.js', '/models/muyu.glb', '/locales/zh-CN.json']) {
    const response = await worker.dispatch('fetch', new Request('https://muyu.test' + path))
    assert.equal(response.status, 200)
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), files.get(path))
  }
  const navigation = { url: 'https://muyu.test/?style=cel-botw', method: 'GET', mode: 'navigate', headers: new Headers() }
  assert.equal(await (await worker.dispatch('fetch', navigation)).text(), files.get('/').toString())
  assert.equal(worker.network.calls.length, 0)
  assert.equal(await worker.dispatch('fetch', new Request('https://other.test/assets/app-123.js')), undefined)
})

test('failed version verification keeps prior working cache and never activates a partial update', async (t) => {
  const dir = await fixture(t)
  const built = await buildPwa(dir, { displays: [] })
  const files = new Map(await Promise.all(built.entries.map(async (item) =>
    [item.url, await readFile(join(dir, item.url === '/' ? 'index.html' : item.url))])))
  const worker = workerContext(await readFile(join(dir, 'sw.js'), 'utf8'), files)
  await worker.caches.open('muyu-pwa-old')
  worker.network.corrupt = '/models/muyu.glb'
  await assert.rejects(worker.dispatch('install'), /Deployment changed/)
  assert(worker.stores.has('muyu-pwa-old'))
  assert(!worker.stores.has('muyu-pwa-' + built.version))
  assert(!worker.claimed())
})
