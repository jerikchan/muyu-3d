import { spawnSync } from 'node:child_process'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs'
import { dirname, extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist-taptap')
const artifacts = '/opt/cursor/artifacts'
const port = 4188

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
    let filePath = join(dist, decodeURIComponent(url.pathname))
    if (url.pathname === '/' || url.pathname === '') {
      filePath = join(dist, 'index.html')
    }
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
const pngPath = join(artifacts, 'taptap_cover.png')
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--use-gl=angle', '--ignore-gpu-blocklist'],
})
const page = await browser.newPage({ viewport: { width: 600, height: 800 }, deviceScaleFactor: 1 })
await page.goto(`http://127.0.0.1:${port}/?cover=1`, { waitUntil: 'networkidle' })
await page.waitForFunction(() => Boolean(window.__muyuApp), null, { timeout: 15000 })
await page.waitForTimeout(800)
await page.screenshot({ path: pngPath, type: 'png' })
await browser.close()
server.close()

const webpPath = join(dist, 'cover.webp')
const converted = spawnSync(
  'ffmpeg',
  ['-y', '-i', pngPath, '-vf', 'scale=600:800:force_original_aspect_ratio=increase,crop=600:800', '-quality', '78', webpPath],
  { stdio: 'inherit' },
)
if (converted.status !== 0 || !existsSync(webpPath)) {
  throw new Error('Failed to convert cover.webp')
}

console.log(`Wrote ${webpPath}`)
