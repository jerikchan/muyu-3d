import { createServer } from 'node:http'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const artifacts = '/opt/cursor/artifacts'
mkdirSync(artifacts, { recursive: true })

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

function serve(dist, port) {
  return createServer((req, res) => {
    const url = new URL(req.url ?? '/', `http://127.0.0.1:${port}`)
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

async function withPage(dist, port, run) {
  const server = serve(dist, port)
  await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve))
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--use-gl=angle', '--ignore-gpu-blocklist'],
  })
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
  const requests = []
  const errors = []
  page.on('request', (request) => requests.push({ url: request.url(), type: request.resourceType() }))
  page.on('pageerror', (error) => errors.push(String(error)))
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !msg.text().includes('404')) {
      errors.push(msg.text())
    }
  })
  await page.addInitScript(() => {
    window.__netCalls = []
    const origFetch = window.fetch
    window.fetch = (...args) => {
      window.__netCalls.push({ kind: 'fetch', url: String(args[0]) })
      return origFetch(...args)
    }
    const origOpen = XMLHttpRequest.prototype.open
    XMLHttpRequest.prototype.open = function (...args) {
      window.__netCalls.push({ kind: 'xhr', url: String(args[1]) })
      return origOpen.apply(this, args)
    }
  })
  try {
    return await run(page, requests, errors)
  } finally {
    await browser.close()
    server.close()
  }
}

async function waitForGame(page) {
  await page.locator('#stage').waitFor({ timeout: 15000 })
  await page.waitForFunction(() => {
    const loader = document.querySelector('#loader')
    return loader && loader.classList.contains('is-done')
  }, { timeout: 15000 })
  await page.waitForTimeout(800)
}

const report = {}

report.xhs = await withPage(join(root, 'dist-xhs'), 4211, async (page, requests, errors) => {
  await page.goto('http://127.0.0.1:4211/index.html', { waitUntil: 'networkidle' })
  await waitForGame(page)
  const html = await page.content()
  const state = await page.evaluate(() => ({
    title: document.querySelector('[data-i18n="ui.title"]')?.textContent,
    loaderDone: document.querySelector('#loader')?.classList.contains('is-done'),
    merit: document.querySelector('#merit-count')?.textContent,
    moduleScripts: document.querySelectorAll('script[type="module"]').length,
    inlineScripts: [...document.querySelectorAll('script')].filter((node) => !node.getAttribute('src')).length,
    netCalls: window.__netCalls,
    bridge: window.__muyuBridge?.id,
    canvas: Boolean(document.querySelector('#stage')),
  }))
  await page.screenshot({ path: join(artifacts, 'xhs_minitool_mobile.png') })
  await page.mouse.click(195, 400)
  await page.waitForTimeout(400)
  const afterTap = await page.evaluate(() => document.querySelector('#merit-count')?.textContent)
  const glbRequests = requests.filter((item) => item.url.includes('.glb') || item.url.includes('/locales/'))
  const fetchCalls = (state.netCalls ?? []).filter((item) => item.kind === 'fetch' || item.kind === 'xhr')
  if (html.includes('type="module"')) throw new Error('xhs HTML still has module scripts')
  if (state.moduleScripts || state.inlineScripts) throw new Error('xhs page has module or inline scripts')
  if (glbRequests.length) throw new Error(`xhs requested model/locale files: ${glbRequests.map((item) => item.url).join(', ')}`)
  if (fetchCalls.length) throw new Error(`xhs made fetch/XHR calls: ${JSON.stringify(fetchCalls)}`)
  if (!state.loaderDone) throw new Error('xhs loader did not finish')
  if (errors.length) throw new Error(`xhs page errors: ${errors.join(' | ')}`)
  return { state, afterTap, requests: requests.map((item) => item.url), errors }
})

report.bilibili = await withPage(join(root, 'dist-bilibili-toy'), 4212, async (page, requests, errors) => {
  await page.goto('http://127.0.0.1:4212/index.html', { waitUntil: 'networkidle' })
  await waitForGame(page)
  await page.locator('#btn-sheet-blessing').click()
  await page.waitForTimeout(400)
  const state = await page.evaluate(() => {
    const field = document.querySelector('.blessing-field')
    const input = document.querySelector('#blessing-input')
    const presets = [...document.querySelectorAll('#blessing-presets .chip.blessing')].map((node) => node.textContent)
    return {
      bridge: window.__muyuBridge?.id,
      allowCustom: window.__muyuBridge?.allowCustomBlessingInput,
      fieldHidden: Boolean(field && getComputedStyle(field).display === 'none' && field.hidden),
      inputDisabled: Boolean(input?.disabled),
      presets,
      loaderDone: document.querySelector('#loader')?.classList.contains('is-done'),
    }
  })
  await page.screenshot({ path: join(artifacts, 'bilibili_toy_presets_mobile.png') })
  if (state.allowCustom !== false) throw new Error('bilibili toy still allows custom blessings')
  if (!state.fieldHidden || !state.inputDisabled) throw new Error('bilibili toy custom blessing input is still visible')
  if (state.presets.length !== 6) throw new Error(`expected 6 preset blessings, got ${state.presets.length}`)
  if (errors.length) throw new Error(`bilibili page errors: ${errors.join(' | ')}`)
  return { state, requests: requests.map((item) => item.url), errors }
})

report.taptapCn = await withPage(join(root, 'dist-taptap-cn'), 4213, async (page, requests, errors) => {
  await page.goto('http://127.0.0.1:4213/index.html', { waitUntil: 'networkidle' })
  await waitForGame(page)
  const state = await page.evaluate(() => ({
    bridge: window.__muyuBridge?.id,
    title: document.querySelector('[data-i18n="ui.title"]')?.textContent,
    loaderDone: document.querySelector('#loader')?.classList.contains('is-done'),
    gameJson: false,
  }))
  await page.mouse.click(195, 400)
  await page.waitForTimeout(400)
  const afterTap = await page.evaluate(() => document.querySelector('#merit-count')?.textContent)
  await page.screenshot({ path: join(artifacts, 'taptap_cn_mobile.png') })
  if (state.bridge !== 'taptap-cn') throw new Error(`unexpected bridge ${state.bridge}`)
  if (!state.loaderDone) throw new Error('taptap-cn loader did not finish')
  if (errors.length) throw new Error(`taptap-cn page errors: ${errors.join(' | ')}`)
  return { state, afterTap, requests: requests.map((item) => item.url), errors }
})

writeFileSync(join(artifacts, 'domestic_verify.json'), JSON.stringify(report, null, 2))
console.log(JSON.stringify(report, null, 2))
