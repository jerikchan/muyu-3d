import './style.css'
import { applyDomI18n, loadLocale, t } from './i18n'
import { createMuyuApp, isMalletId, type MuyuApp, type MuyuSaveState } from './muyu'
import { applySafeAreaVars, installFeedGuards } from './platform/feedGuards'
import {
  createPlatformBridge,
  isDemoScene,
  isInteractiveScene,
  type PlatformBridge,
  type SceneMode,
} from './sdk-bridge'
import { bindOverlay } from './ui/overlay'

const SAVE_KEY = 'muyu.save.v1'
const DEMO_INTERVAL_MS = 1200

function parseSave(raw: string | null): Partial<MuyuSaveState> | null {
  if (!raw) {
    return null
  }
  try {
    const parsed = JSON.parse(raw) as Partial<MuyuSaveState>
    return parsed
  } catch {
    return null
  }
}

function serializeSave(state: MuyuSaveState): Record<string, string> {
  return {
    merit: String(state.merit),
    best: String(state.best),
    style: state.style,
    palette: state.palette,
    mallet: state.mallet,
    snapshot: JSON.stringify(state),
  }
}

async function boot(): Promise<void> {
  installFeedGuards()

  const canvas = document.querySelector<HTMLCanvasElement>('#stage')
  if (!canvas) {
    throw new Error('Missing #stage canvas')
  }

  const bridge = await createPlatformBridge()
  await bridge.init()
  applySafeAreaVars(bridge.viewport.getSafeArea())
  bridge.viewport.onSafeAreaChange(applySafeAreaVars)

  await loadLocale(bridge.i18n.getLocale())
  applyDomI18n()

  let app: MuyuApp | null = null
  let persistEnabled = false
  let demoTimer: number | null = null
  let heartbeatTimer: number | null = null
  let humanSave: MuyuSaveState | null = null
  let personalScore = 0

  const overlay = bindOverlay({
    onAutoRotate: (enabled) => app?.setAutoRotate(enabled),
    onReset: () => app?.resetView(),
    onStyle: (id) => {
      app?.setStyle(id)
      void persistHuman()
    },
    onSubPalette: (id) => {
      app?.setSubPalette(id)
      void persistHuman()
    },
    onMallet: (id) => {
      app?.setMallet(id)
      if (id !== 'none') {
        app?.previewStrike()
      }
      void persistHuman()
    },
    onDrawerChange: (open) => app?.setDrawerOpen(open),
  })

  const persistHuman = async () => {
    if (!app || !persistEnabled) {
      return
    }
    const scene = bridge.lifecycle.getScene()
    if (isDemoScene(scene)) {
      return
    }
    const state = app.getSaveState()
    humanSave = state
    await bridge.storage.saveAll(serializeSave(state))
    await bridge.storage.set(SAVE_KEY, JSON.stringify(state))
  }

  const pushHeartbeat = () => {
    if (!app) {
      return
    }
    const merit = app.getMerit()
    bridge.telemetry.sendHeartbeat({
      score: merit,
      best: app.getBest(),
      audio: app.getAudioHeartbeat(),
      label: `${t('ui.merit', '功德')} ${merit}`,
      personalScore,
      inPlay: bridge.lifecycle.isRunning(),
      over: false,
      round: 1,
    })
  }

  const stopDemo = () => {
    if (demoTimer !== null) {
      window.clearTimeout(demoTimer)
      demoTimer = null
    }
    app?.setDemoMotion(false)
  }

  const startDemo = () => {
    stopDemo()
    if (!app) {
      return
    }
    persistEnabled = false
    overlay.setChromeVisible(false)
    overlay.closeDrawer()
    app.setInteractive(false)
    app.setDemoMotion(true)
    app.setMerit(0)
    personalScore = 0
    const loop = () => {
      if (!app || !isDemoScene(bridge.lifecycle.getScene()) || !bridge.lifecycle.isRunning()) {
        demoTimer = window.setTimeout(loop, DEMO_INTERVAL_MS)
        return
      }
      overlay.showDemoTap()
      app.previewStrike()
      pushHeartbeat()
      demoTimer = window.setTimeout(loop, DEMO_INTERVAL_MS)
    }
    demoTimer = window.setTimeout(loop, 280)
  }

  const enterPlay = (scene: SceneMode) => {
    stopDemo()
    persistEnabled = scene !== 'feed'
    overlay.setChromeVisible(scene !== 'feed')
    app?.setInteractive(true)
    app?.setDemoMotion(false)
    if (scene === 'feed') {
      app?.setInteractive(true)
    }
  }

  const applyScene = (scene: SceneMode) => {
    document.body.dataset.scene = scene
    if (isDemoScene(scene)) {
      if (app && persistEnabled) {
        humanSave = app.getSaveState()
        void bridge.storage.saveAll(serializeSave(humanSave))
      }
      startDemo()
      return
    }
    enterPlay(scene)
    if (scene === 'play' && humanSave && app) {
      app.applySaveState({
        style: humanSave.style,
        palette: humanSave.palette,
        mallet: humanSave.mallet,
      })
    }
  }

  const modelUrl = `${import.meta.env.BASE_URL}models/muyu.glb`
  app = await createMuyuApp({
    canvas,
    modelUrl,
    bridge,
    onMerit: (count) => {
      overlay.setMerit(count)
      pushHeartbeat()
    },
    onHumanStrike: () => {
      personalScore += 1
      bridge.haptics.tap()
      bridge.telemetry.reportActivity()
      void persistHuman()
    },
    onStyleChange: (styleId, subPaletteId) => overlay.syncStyle(styleId, subPaletteId),
    onMalletChange: (malletId) => overlay.syncMallet(malletId),
  })

  const packed = parseSave(await bridge.storage.get(SAVE_KEY))
  const snapshot = packed ?? parseSave(await bridge.storage.get('snapshot'))
  if (snapshot) {
    humanSave = {
      merit: Number(snapshot.merit) || 0,
      best: Number(snapshot.best) || 0,
      style: snapshot.style ?? app.getStyleId(),
      palette: snapshot.palette ?? app.getSubPaletteId(),
      mallet: snapshot.mallet && isMalletId(snapshot.mallet) ? snapshot.mallet : app.getMalletId(),
    }
    app.applySaveState({
      style: humanSave.style,
      palette: humanSave.palette,
      mallet: humanSave.mallet,
      best: humanSave.best,
      merit: isInteractiveScene(bridge.lifecycle.getScene()) ? humanSave.merit : 0,
    })
  }

  const params = new URLSearchParams(window.location.search)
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
  overlay.hideLoader()

  const holdParam = params.get('holdStrike')
  if (holdParam) {
    app.holdStrike(Number(holdParam))
  }

  if (params.get('drawer') === '1') {
    overlay.openDrawer()
  }

  if (params.get('cover') === '1') {
    document.body.classList.add('cover-shot')
    overlay.setChromeVisible(false)
  }

  app.setMuted(bridge.audio.isMuted())
  bridge.audio.onMuteChange((muted) => {
    app?.setMuted(muted)
    if (!muted) {
      app?.unlockAudio()
    }
  })
  bridge.audio.onUnlock(() => {
    app?.unlockAudio()
  })

  bridge.lifecycle.onSceneChange((scene) => {
    applyScene(scene)
  })
  bridge.lifecycle.onTakeover((tap) => {
    applyScene('play')
    persistEnabled = true
    personalScore = 0
    if (tap && app) {
      app.strikeAtClient(tap.x, tap.y)
    }
  })
  bridge.lifecycle.onRestart(() => {
    if (isDemoScene(bridge.lifecycle.getScene())) {
      startDemo()
    }
  })
  bridge.lifecycle.onPause(() => {
    app?.setPaused(true)
  })
  bridge.lifecycle.onResume(() => {
    app?.setPaused(false)
    if (isDemoScene(bridge.lifecycle.getScene())) {
      startDemo()
    }
  })

  bridge.i18n.onLocaleChange((locale) => {
    void loadLocale(locale).then(() => {
      applyDomI18n()
      overlay.refreshLocale()
      if (app) {
        overlay.syncStyle(app.getStyleId(), app.getSubPaletteId())
        overlay.syncMallet(app.getMalletId())
      }
      pushHeartbeat()
    })
  })

  applyScene(bridge.lifecycle.getScene())
  persistEnabled = isInteractiveScene(bridge.lifecycle.getScene()) && bridge.lifecycle.getScene() !== 'feed'

  window.addEventListener('keydown', (event) => {
    if (event.code !== 'Space' || !app) {
      return
    }
    if (!isInteractiveScene(bridge.lifecycle.getScene()) && bridge.lifecycle.getScene() !== 'feed') {
      return
    }
    event.preventDefault()
    app.strikeAtClient(window.innerWidth / 2, window.innerHeight / 2)
    void persistHuman()
  })

  pushHeartbeat()
  heartbeatTimer = window.setInterval(pushHeartbeat, 1000)
  void heartbeatTimer

  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => resolve())
    })
  })
  bridge.signalReady()

  const debugWindow = window as Window & {
    __muyuApp?: MuyuApp
    __muyuOverlay?: typeof overlay
    __muyuBridge?: PlatformBridge
  }
  debugWindow.__muyuApp = app
  debugWindow.__muyuOverlay = overlay
  debugWindow.__muyuBridge = bridge
}

void boot().catch(() => {
  const loader = document.querySelector<HTMLElement>('#loader')
  if (loader) {
    loader.textContent = t('ui.loadError', '木鱼加载失败')
  }
})
