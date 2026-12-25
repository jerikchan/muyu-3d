import './style.css'
import { createMuyuApp, type MuyuApp } from './muyu'
import { createPlatformAdapter } from './sdk-bridge'
import { bindOverlay } from './ui/overlay'

async function boot(): Promise<void> {
  const canvas = document.querySelector<HTMLCanvasElement>('#stage')
  if (!canvas) {
    throw new Error('Missing #stage canvas')
  }

  const adapter = createPlatformAdapter()
  await adapter.ready()

  let app: MuyuApp | null = null
  const overlay = bindOverlay({
    onAutoRotate: (enabled) => app?.setAutoRotate(enabled),
    onReset: () => app?.resetView(),
    onStyle: (id) => app?.setStyle(id),
    onSubPalette: (id) => app?.setSubPalette(id),
    onDrawerChange: (open) => app?.setDrawerOpen(open),
  })

  const modelUrl = `${import.meta.env.BASE_URL}models/muyu.glb`
  app = await createMuyuApp({
    canvas,
    modelUrl,
    adapter,
    onMerit: (count) => overlay.setMerit(count),
    onStyleChange: (styleId, subPaletteId) => overlay.syncStyle(styleId, subPaletteId),
  })

  const params = new URLSearchParams(window.location.search)
  const styleParam = params.get('style')
  const paletteParam = params.get('palette')
  if (styleParam) {
    app.setStyle(styleParam)
  }
  if (paletteParam) {
    app.setSubPalette(paletteParam)
  }

  overlay.syncStyle(app.getStyleId(), app.getSubPaletteId())
  overlay.hideLoader()

  if (params.get('drawer') === '1') {
    overlay.openDrawer()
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
