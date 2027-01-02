import './style.css'
import {
  bindPersistStore,
  loadAutoTapSpeed,
  loadBlessing,
  loadLocalePreference,
  loadMerit,
  readMeritOverride,
  saveLocalePreference,
  setPersistWritesEnabled,
} from './game'
import { applyDomI18n, loadLocale, t } from './i18n'
import { createMuyuApp, isMalletId, type MuyuApp, type MuyuSaveState } from './muyu'
import { applySafeAreaVars, installFeedGuards } from './platform/feedGuards'
import {
  createPlatformBridge,
  isDemoScene,
  isInteractiveScene,
  type LocaleId,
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
    return JSON.parse(raw) as Partial<MuyuSaveState>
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
    blessing: state.blessing ?? '',
    autoTapSpeed: state.autoTapSpeed ?? 'zen',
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
  document.documentElement.dataset.platform = bridge.id
  await bridge.init()
  bindPersistStore(bridge.storage)
  // Native Web safe-area env() values track the current viewport automatically.
  // Only embedded hosts need to override them with their SDK-provided insets.
  if (bridge.id !== 'web') {
    applySafeAreaVars(bridge.viewport.getSafeArea())
    bridge.viewport.onSafeAreaChange(applySafeAreaVars)
  }

  const applyUiLocale = async (locale: LocaleId) => {
    await loadLocale(locale)
    applyDomI18n()
    applyTapOnlyHint(locale)
    overlay.refreshLocale()
    if (app) {
      overlay.syncStyle(app.getStyleId(), app.getSubPaletteId())
      overlay.syncMallet(app.getMalletId())
    }
    pushHeartbeat()
  }

  const savedLocale = await loadLocalePreference()
  await loadLocale(savedLocale ?? bridge.i18n.getLocale())
  applyDomI18n()

  const params = new URLSearchParams(window.location.search)
  const meritOverride = readMeritOverride(window.location.search)
  const savedMerit = await loadMerit()
  const savedBlessing = await loadBlessing()
  const savedSpeed = await loadAutoTapSpeed()
  const packed = parseSave(await bridge.storage.get(SAVE_KEY))
  const snapshot = packed ?? parseSave(await bridge.storage.get('snapshot'))

  let app: MuyuApp | null = null
  let persistEnabled = false
  let demoTimer: number | null = null
  let heartbeatTimer: number | null = null
  let humanSave: MuyuSaveState | null = null
  let personalScore = 0

  const overlay = bindOverlay({
    onAutoRotate: (enabled) => app?.setAutoRotate(enabled),
    onReset: () => app?.resetView(),
    onShot: () => app?.changeShot(1),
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
    onAutoTap: (enabled) => app?.setAutoTap(enabled) ?? false,
    onAutoTapSpeed: (id) => {
      app?.setAutoTapSpeed(id)
      void persistHuman()
    },
    onDrawerChange: (open) => app?.setDrawerOpen(open),
    onLocale: (locale) => {
      saveLocalePreference(locale)
      void applyUiLocale(locale)
    },
    allowCustomBlessingInput: bridge.allowCustomBlessingInput !== false,
  })
  overlay.hydratePersist(snapshot?.blessing || savedBlessing, snapshot?.autoTapSpeed ?? savedSpeed)

  const persistHuman = async () => {
    if (!app || !persistEnabled) {
      return
    }
    const scene = bridge.lifecycle.getScene()
    if (isDemoScene(scene)) {
      return
    }
    const state = {
      ...app.getSaveState(),
      blessing: overlay.getBlessing(),
    }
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
    setPersistWritesEnabled(false)
    app.setPersistMerit(false)
    overlay.setChromeVisible(false)
    overlay.closeDrawer()
    overlay.exitImmersive()
    app.setInteractive(false)
    app.setDemoMotion(true)
    app.setAutoTap(false)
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
    persistEnabled = true
    setPersistWritesEnabled(true)
    app?.setPersistMerit(meritOverride === null)
    overlay.setChromeVisible(scene !== 'feed')
    app?.setInteractive(true)
    app?.setDemoMotion(false)
  }

  const applyScene = (scene: SceneMode) => {
    document.body.dataset.scene = scene
    if (isDemoScene(scene)) {
      if (app && persistEnabled) {
        humanSave = {
          ...app.getSaveState(),
          blessing: overlay.getBlessing(),
        }
        void bridge.storage.saveAll(serializeSave(humanSave))
      }
      startDemo()
      return
    }
    enterPlay(scene)
    if (scene === 'play' && humanSave && app) {
      app.applySaveState(humanSave)
      if (humanSave.blessing) {
        overlay.hydratePersist(humanSave.blessing, humanSave.autoTapSpeed ?? savedSpeed)
      }
    }
  }

  const initialMerit =
    meritOverride ??
    (typeof snapshot?.merit === 'number' ? snapshot.merit : savedMerit)

  if (bridge.tapOnly) {
    document.body.dataset.tapOnly = '1'
    const resetBtn = document.querySelector<HTMLButtonElement>('#btn-reset')
    if (resetBtn) {
      resetBtn.hidden = true
    }
  }
  const applyTapOnlyHint = (locale: LocaleId) => {
    if (!bridge.tapOnly) {
      return
    }
    const hintEl = document.querySelector<HTMLElement>('[data-i18n="ui.hint"]')
    if (hintEl) {
      hintEl.textContent = locale === 'en' ? 'Tap anywhere to strike' : '轻点敲击 · 功德 +1'
    }
  }
  applyTapOnlyHint(savedLocale ?? bridge.i18n.getLocale())

  const modelSource =
    import.meta.env.VITE_PLATFORM === 'xhs-minitool'
      ? (await import('./muyu/embeddedMuyu')).embeddedMuyuBuffer()
      : `${import.meta.env.BASE_URL}models/muyu.glb`
  app = await createMuyuApp({
    canvas,
    modelUrl: modelSource,
    bridge,
    initialMerit: isInteractiveScene(bridge.lifecycle.getScene()) ? initialMerit : 0,
    initialAutoTapSpeed: snapshot?.autoTapSpeed ?? savedSpeed,
    persistMerit: meritOverride === null,
    onMerit: (count) => {
      overlay.setMerit(count)
      pushHeartbeat()
    },
    onFirstFrame: bridge.id === 'web' ? () => overlay.hideLoader() : undefined,
    onImpact: (feedback) => overlay.spawnBlessing(feedback.x, feedback.y),
    onHumanStrike: () => {
      personalScore += 1
      bridge.haptics.tap()
      bridge.telemetry.reportActivity()
      void persistHuman()
    },
    onAutoTapChange: (enabled) => overlay.syncAutoTap(enabled),
    onStyleChange: (styleId, subPaletteId) => overlay.syncStyle(styleId, subPaletteId),
    onMalletChange: (malletId) => overlay.syncMallet(malletId),
  })

  if (snapshot) {
    humanSave = {
      merit: Number(snapshot.merit) || initialMerit,
      best: Number(snapshot.best) || initialMerit,
      style: snapshot.style ?? app.getStyleId(),
      palette: snapshot.palette ?? app.getSubPaletteId(),
      mallet: snapshot.mallet && isMalletId(snapshot.mallet) ? snapshot.mallet : app.getMalletId(),
      blessing: snapshot.blessing || savedBlessing,
      autoTapSpeed: snapshot.autoTapSpeed ?? savedSpeed,
    }
    app.applySaveState({
      style: humanSave.style,
      palette: humanSave.palette,
      mallet: humanSave.mallet,
      best: humanSave.best,
      autoTapSpeed: humanSave.autoTapSpeed,
      merit: isInteractiveScene(bridge.lifecycle.getScene())
        ? (meritOverride ?? humanSave.merit)
        : 0,
    })
  }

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
  if (bridge.id !== 'web') overlay.hideLoader()

  const shot = params.get('shot')
  if (shot === 'side' || shot === 'top') app.changeShot(shot === 'side' ? 1 : 2)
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

  if (params.get('immersive') === '1') {
    overlay.enterImmersive()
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
    setPersistWritesEnabled(true)
    app?.setPersistMerit(meritOverride === null)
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
    void loadLocalePreference().then((saved) => {
      if (saved) {
        return
      }
      void applyUiLocale(locale)
    })
  })

  applyScene(bridge.lifecycle.getScene())
  persistEnabled = !isDemoScene(bridge.lifecycle.getScene())
  setPersistWritesEnabled(persistEnabled)
  app.setPersistMerit(persistEnabled && meritOverride === null)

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
    loader.classList.add('is-error')
  }
})
