import { createServer } from 'node:http'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist-taptap')
const artifacts = '/opt/cursor/artifacts'
const port = 4190

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.glb': 'model/gltf-binary',
  '.webp': 'image/webp',
  '.png': 'image/png',
}

function serve() {
  return createServer((req, res) => {
    const url = new URL(req.url ?? '/', `http://127.0.0.1:${port}`)
    if (url.pathname === '/host.html') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
      res.end(`<!doctype html>
<html>
  <body style="margin:0;background:#111">
    <iframe id="game" src="/index.html" style="border:0;width:390px;height:844px"></iframe>
    <script>
      window.__hostMessages = [];
      window.addEventListener('message', (event) => {
        window.__hostMessages.push(event.data);
      });
      window.__send = (payload) => {
        document.getElementById('game').contentWindow.postMessage(payload, '*');
      };
    </script>
  </body>
</html>`)
      return
    }
    let filePath = join(dist, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname))
    if (!filePath.startsWith(dist) || !existsSync(filePath) || statSync(filePath).isDirectory()) {
      res.writeHead(404)
      res.end('not found')
      return
    }
    res.writeHead(200, { 'content-type': mime[extname(filePath)] ?? 'application/octet-stream' })
    res.end(readFileSync(filePath))
  })
}

const server = serve()
await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve))
mkdirSync(artifacts, { recursive: true })

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-gl=angle', '--ignore-gpu-blocklist'],
})
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
  const external = []
  const missing = []
  page.on('request', (request) => {
    const url = request.url()
    if (!url.startsWith(`http://127.0.0.1:${port}/`) && !url.startsWith('data:') && !url.startsWith('blob:')) {
      external.push(url)
    }
  })
  page.on('response', (response) => {
    if (response.status() === 404 && !response.url().endsWith('/favicon.ico')) {
      missing.push(response.url())
    }
  })
const errors = []
page.on('pageerror', (error) => errors.push(String(error)))
page.on('console', (msg) => {
  if (msg.type() === 'error' && !msg.text().includes('404')) {
    errors.push(msg.text())
  }
})

await page.goto(`http://127.0.0.1:${port}/host.html`, { waitUntil: 'networkidle' })
const game = page.frameLocator('#game')
await game.locator('#stage').waitFor({ timeout: 15000 })
await page.waitForTimeout(1200)

await page.evaluate(() => {
  window.__send({ __h: 1, type: 'init', mode: 'ai', muted: true, safe: { top: 99, bottom: 110, right: 60 } })
  window.__send({ __h: 1, type: 'run', on: true, visit: 'verify-1' })
  window.__send({ __h: 1, type: 'safe', safe: { top: 99, bottom: 110, right: 60 } })
  window.__send({ __h: 1, type: 'locale', lang: 'zh-CN' })
})
await page.waitForTimeout(1800)

const demoState = await page.evaluate(() => {
  const iframe = document.getElementById('game')
  const doc = iframe.contentDocument
  return {
    scene: doc.body.dataset.scene,
    chromeHidden: doc.body.classList.contains('chrome-hidden'),
    merit: doc.getElementById('merit-count')?.textContent,
    title: doc.querySelector('[data-i18n="ui.title"]')?.textContent,
    messages: window.__hostMessages.filter((item) => item && item.__g === 1).map((item) => item.type),
  }
})
await page.locator('#game').screenshot({ path: join(artifacts, 'taptap_demo_mobile.png') })

await page.evaluate(() => {
  window.__send({ __h: 1, type: 'mode', mode: 'human' })
  window.__send({ __h: 1, type: 'input', ev: { type: 'tap', x: 0.5, y: 0.48 } })
  window.__send({ __h: 1, type: 'safe', safe: { top: 99, bottom: 110, right: 0 } })
  window.__send({ __h: 1, type: 'locale', lang: 'en' })
  window.__send({ __h: 1, type: 'mute', muted: false })
})
await page.waitForTimeout(1200)

const playState = await page.evaluate(() => {
  const iframe = document.getElementById('game')
  const doc = iframe.contentDocument
  return {
    scene: doc.body.dataset.scene,
    chromeHidden: doc.body.classList.contains('chrome-hidden'),
    merit: doc.getElementById('merit-count')?.textContent,
    title: doc.querySelector('[data-i18n="ui.title"]')?.textContent,
    hint: doc.querySelector('[data-i18n="ui.hint"]')?.textContent,
    meritLabel: doc.querySelector('[data-i18n="ui.merit"]')?.textContent,
    messages: window.__hostMessages.filter((item) => item && item.__g === 1),
  }
})
await page.locator('#game').screenshot({ path: join(artifacts, 'taptap_play_en_mobile.png') })

await browser.close()
server.close()

const report = {
  demoState,
  playState: {
    ...playState,
    messageTypes: playState.messages.map((item) => item.type),
  },
  external,
  missing,
  errors,
}
writeFileSync(join(artifacts, 'taptap_verify.json'), JSON.stringify(report, null, 2))
console.log(JSON.stringify(report, null, 2))

if (external.length) {
  throw new Error(`External requests detected: ${external.join(', ')}`)
}
if (missing.length) {
  throw new Error(`Missing resources: ${missing.join(', ')}`)
}
if (errors.length) {
  throw new Error(`Page errors: ${errors.join(' | ')}`)
}
if (demoState.scene !== 'demo' || !demoState.chromeHidden) {
  throw new Error('Demo mode did not hide chrome')
}
if (playState.scene !== 'play' || playState.title !== '3D Wooden Fish') {
  throw new Error('English takeover UI did not apply')
}
const messageTypes = playState.messages.map((item) => item.type)
if (!messageTypes.includes('ready') || !messageTypes.includes('state')) {
  throw new Error('Missing ready/state host messages')
}
