import './style.css'
import { loadMerit, readMeritOverride } from './game'
import { createMuyuApp, isMalletId, type MuyuApp } from './muyu'
import { createPlatformAdapter } from './sdk-bridge'
import { bindOverlay } from './ui/overlay'

async function boot(): Promise<void> {
  const canvas = document.querySelector<HTMLCanvasElement>('#stage')
  if (!canvas) {
    throw new Error('Missing #stage canvas')
  }

  const adapter = createPlatformAdapter()
  await adapter.ready()

  const params = new URLSearchParams(window.location.search)
  const meritOverride = readMeritOverride(window.location.search)
  const initialMerit = meritOverride ?? loadMerit()

  let app: MuyuApp | null = null
  const overlay = bindOverlay({
    onAutoRotate: (enabled) => app?.setAutoRotate(enabled),
    onReset: () => app?.resetView(),
    onStyle: (id) => app?.setStyle(id),
    onSubPalette: (id) => app?.setSubPalette(id),
    onMallet: (id) => {
      app?.setMallet(id)
      if (id !== 'none') {
        app?.previewStrike()
      }
    },
    onAutoTap: (enabled) => app?.setAutoTap(enabled) ?? false,
    onAutoTapSpeed: (id) => app?.setAutoTapSpeed(id),
    onDrawerChange: (open) => app?.setDrawerOpen(open),
  })

  const modelUrl = `${import.meta.env.BASE_URL}models/muyu.glb`
  app = await createMuyuApp({
    canvas,
    modelUrl,
    adapter,
    initialMerit,
    persistMerit: meritOverride === null,
    onMerit: (count) => overlay.setMerit(count),
    onImpact: (feedback) => overlay.spawnBlessing(feedback.x, feedback.y),
    onAutoTapChange: (enabled) => overlay.syncAutoTap(enabled),
    onStyleChange: (styleId, subPaletteId) => overlay.syncStyle(styleId, subPaletteId),
    onMalletChange: (malletId) => overlay.syncMallet(malletId),
  })

  const styleParam = params.get('style')
  const paletteParam = params.get('palette')
  const malletParam = params.get('mallet')
  if (styleParam) {
    app.setStyle(styleParam)
  }
  if (paletteParam) {
    app.setSubPalette(paletteParam)
  }
  if (malletParam && isMalletId(malletParam)) {
    app.setMallet(malletParam)
  }

  overlay.syncStyle(app.getStyleId(), app.getSubPaletteId())
  overlay.syncMallet(app.getMalletId())
  overlay.setMerit(app.getMerit(), { silent: true })
  overlay.syncAutoTap(app.isAutoTapEnabled())
  overlay.hideLoader()

  const holdParam = params.get('holdStrike')
  if (holdParam) {
    app.holdStrike(Number(holdParam))
  }

  if (params.get('drawer') === '1') {
    overlay.openDrawer()
  }

  if (params.get('immersive') === '1') {
    overlay.enterImmersive()
  }

  const debugWindow = window as Window & {
    __muyuApp?: MuyuApp
    __muyuOverlay?: typeof overlay
  }
  debugWindow.__muyuApp = app
  debugWindow.__muyuOverlay = overlay
}

void boot().catch((error: unknown) => {
  const loader = document.querySelector<HTMLElement>('#loader')
  if (loader) {
    loader.textContent = '木鱼加载失败'
  }
  console.error(error)
})
