// npm run build && node scripts/verify-temple.mjs
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'

const server = await preview({ preview: { port: 0, host: '127.0.0.1' } })
const url = 'http://127.0.0.1:' + server.httpServer.address().port + '/'
let browser
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  })
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    locale: 'zh-CN',
  })
  const page = await context.newPage()
  const errors = []
  const hits = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text())
  })
  page.on('request', (r) => {
    if (r.url().includes('/temple/')) hits.push(r.url())
  })
  await page.addInitScript(() => {
    const orig = AudioContext.prototype.createConvolver
    window.hallCount = 0
    AudioContext.prototype.createConvolver = function () {
      window.hallCount++
      return orig.call(this)
    }
  })
  await page.goto(url)
  await page.waitForFunction(
    () => window.__muyuApp && document.documentElement.dataset.pwaCache === 'ready',
  )
  assert.equal(hits.length, 0)
  console.log('Default style requests no optional scenery.')
  await page.goto(url + '?style=temple-dawn&immersive=1')
  const loaded = () =>
    page.waitForFunction(
      () =>
        window.__muyuApp?.getStyleId() === 'temple-dawn' &&
        document.querySelector('#stage').style.backgroundImage.includes('blob:'),
    )
  await loaded()
  await page.waitForFunction(
    async () => (await (await caches.open('temple-scenery-v1')).keys()).length === 3,
  )
  const tap = async (x, y) => {
    const before = await page.evaluate(() => window.__muyuApp.getMerit())
    await page.touchscreen.tap(x, y)
    await page.waitForFunction((m) => window.__muyuApp.getMerit() === m + 1, before)
  }
  await tap(195, 515)
  await page.waitForFunction(() => window.hallCount === 1)
  const photo = () => page.locator('#stage').evaluate((el) => el.style.backgroundImage)
  const portrait = await photo()
  await page.setViewportSize({ width: 844, height: 390 })
  await page.waitForFunction(
    (prev) => document.querySelector('#stage').style.backgroundImage !== prev,
    portrait,
  )
  await tap(557, 225)
  assert.equal(await page.evaluate(() => window.hallCount), 1)
  await page.locator('#btn-immersive-restore').click()
  await page.waitForTimeout(500)
  if (process.env.SCREEN_DIR)
    await page.screenshot({ path: process.env.SCREEN_DIR + '/landscape.jpg' })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForFunction(
    (prev) => document.querySelector('#stage').style.backgroundImage === prev,
    portrait,
  )
  if (process.env.SCREEN_DIR)
    await page.screenshot({ path: process.env.SCREEN_DIR + '/portrait.jpg' })
  await page.evaluate(() => window.__muyuApp.setStyle('cel-botw'))
  assert.equal(await photo(), '')
  await page.evaluate(() => window.__muyuApp.setStyle('temple-dawn'))
  await loaded()
  console.log('Both orientations, taps, reverb reuse, and style switching passed.')
  await context.setOffline(true)
  await page.reload()
  await loaded()
  await tap(195, 515)
  assert.equal(hits.length, 3)
  assert.deepEqual(errors, [])
  console.log('Offline restart and strike passed.')
} finally {
  await browser?.close()
  await server.close()
}
