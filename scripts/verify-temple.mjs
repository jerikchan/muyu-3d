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
    window.peaks = []
    const ramp = AudioParam.prototype.exponentialRampToValueAtTime
    AudioParam.prototype.exponentialRampToValueAtTime = function (value, instant) {
      if (value > 0.5 && value < 1) window.peaks.push(value)
      return ramp.call(this, value, instant)
    }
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
  const merit = () => page.evaluate(() => window.__muyuApp.getMerit())
  const count = await merit()
  const shot = () => page.locator('#stage').getAttribute('data-shot')
  const immersiveCamera = page.locator('.immersive-restore.shot-control')
  await page.mouse.move(195, 515)
  await page.mouse.down()
  await page.mouse.move(340, 450, { steps: 3 })
  await page.mouse.move(195, 515)
  await page.mouse.up()
  assert.equal(await shot(), 'front')
  assert.equal(await merit(), count, 'round-trip drag must never count as a tap')
  const swipe = async (x) => {
    await page.mouse.move(195, 515)
    await page.mouse.down()
    await page.mouse.move(x, 510, { steps: 4 })
    await page.mouse.up()
  }
  await swipe(60)
  assert.equal(await shot(), 'side')
  await swipe(330)
  assert.equal(await shot(), 'front')
  await immersiveCamera.click()
  assert.equal(await shot(), 'side')
  await immersiveCamera.click()
  assert.equal(await shot(), 'top')
  await immersiveCamera.click()
  assert.equal(await shot(), 'front')
  assert.equal(await merit(), count, 'swipes and camera buttons must not strike')
  await page.waitForTimeout(650)
  await page.mouse.move(195, 515)
  await page.mouse.down()
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await page.mouse.up()
  assert.equal(await merit(), count, 'aborted gesture must not count')
  await page.mouse.down()
  await page.waitForTimeout(870)
  assert.equal(await merit(), count, 'charge waits for release')
  await page.mouse.up()
  await page.waitForFunction(() => window.peaks.length >= 2)
  const peaks = await page.evaluate(() => window.peaks)
  assert.ok(peaks[1] > peaks[0] * 1.35, 'a full hold should be stronger than a tap')
  assert.equal(await merit(), count + 1)
  for (let i = 0; i < 3; i++) await page.touchscreen.tap(195, 515)
  await page.waitForFunction(() => window.peaks.length === 5)
  assert.equal(await merit(), count + 4)
  console.log('Swipe, camera controls, cancellation, long press and rapid hits passed.')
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
  assert.equal(await shot(), null)
  const dockCamera = page.locator('.zen-dock .shot-control')
  assert.equal(await dockCamera.isVisible(), false)
  await tap(195, 422)
  await page.evaluate(() => window.__muyuApp.setStyle('temple-dawn'))
  await loaded()
  console.log('Both orientations, taps, reverb reuse, and style switching passed.')
  const visit = async (id) => {
    await page.evaluate((id) => window.__muyuApp.setStyle(id), id)
    await page.waitForFunction(
      (id) =>
        window.__muyuApp.getStyleId() === id &&
        document.querySelector('#stage').style.backgroundImage.includes('blob:'),
      id,
    )
    await page.waitForTimeout(650)
    await tap(195, 515)
  }
  await visit('temple-rain')
  await dockCamera.click()
  assert.equal(await shot(), 'side')
  await visit('temple-lanna')
  assert.equal(await shot(), 'side')
  await dockCamera.click()
  assert.equal(await shot(), 'top')
  await page.waitForTimeout(650)
  await tap(195, 515)
  await page.waitForFunction(
    async () => (await (await caches.open('temple-scenery-v1')).keys()).length === 5,
  )
  assert.equal(hits.length, 5)
  await context.setOffline(true)
  await page.reload()
  await loaded()
  await tap(195, 515)
  await visit('temple-lanna')
  await visit('temple-rain')
  assert.equal(hits.length, 5)
  assert.deepEqual(errors, [])
  console.log('Offline restart and strike passed.')
} finally {
  await browser?.close()
  await server.close()
}
