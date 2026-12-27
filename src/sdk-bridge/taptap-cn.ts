import { createEmitter } from './emitter'
import { safeLocalGet, safeLocalSet, stringifyStore } from './storage'
import {
  emptySafeArea,
  type HeartbeatState,
  type LocaleId,
  type PlatformBridge,
  type SafeArea,
  type SceneMode,
} from './types'

function readCssSafeArea(): SafeArea {
  const probe = document.createElement('div')
  probe.style.cssText =
    'position:absolute;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'
  document.body.append(probe)
  const style = getComputedStyle(probe)
  const safe = {
    top: Number.parseFloat(style.paddingTop) || 0,
    right: Number.parseFloat(style.paddingRight) || 0,
    bottom: Number.parseFloat(style.paddingBottom) || 0,
    left: Number.parseFloat(style.paddingLeft) || 0,
  }
  probe.remove()
  return safe
}

/**
 * Domestic TapTap H5 Mini-Game (developer.taptap.cn):
 * Launches directly in interactive standalone mode with zh-CN default locale
 * and offline-safe relative asset loading (no overseas demo/takeover gate).
 */
export function createTapTapCnBridge(): PlatformBridge {
  const pause = createEmitter()
  const resume = createEmitter()
  const sceneChange = createEmitter<SceneMode>()
  const takeover = createEmitter<{ x: number; y: number } | undefined>()
  const restart = createEmitter()
  const safeChange = createEmitter<SafeArea>()
  const muteChange = createEmitter<boolean>()
  const unlock = createEmitter()
  const localeChange = createEmitter<LocaleId>()

  const scene: SceneMode = 'standalone'
  let running = true
  const muted = false
  const locale: LocaleId = 'zh-CN'
  let safe = emptySafeArea()
  let lastHeartbeat: HeartbeatState | null = null

  const applySafe = () => {
    safe = readCssSafeArea()
    safeChange.emit(safe)
  }

  return {
    id: 'taptap-cn',
    capabilities: new Set(['storage', 'haptics']),

    async init() {
      applySafe()
      window.addEventListener('resize', applySafe)
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          running = false
          pause.emit()
        } else {
          running = true
          resume.emit()
        }
      })
      const unlockOnce = () => {
        unlock.emit()
        window.removeEventListener('pointerdown', unlockOnce)
        window.removeEventListener('keydown', unlockOnce)
      }
      window.addEventListener('pointerdown', unlockOnce)
      window.addEventListener('keydown', unlockOnce)
    },

    signalReady() {
      lastHeartbeat = lastHeartbeat ?? { score: 0, audio: 'none', label: '' }
    },

    lifecycle: {
      onPause: (cb) => pause.on(cb),
      onResume: (cb) => resume.on(cb),
      onSceneChange: (cb) => sceneChange.on(cb),
      getScene: () => scene,
      onTakeover: (cb) => takeover.on(cb),
      onRestart: (cb) => restart.on(cb),
      isRunning: () => running,
    },

    viewport: {
      getSafeArea: () => safe,
      onSafeAreaChange: (cb) => safeChange.on(cb),
    },

    storage: {
      async get(key) {
        return safeLocalGet(key)
      },
      async set(key, value) {
        return safeLocalSet(key, value)
      },
      async saveAll(state) {
        const packed = stringifyStore(state)
        let ok = true
        for (const [key, value] of Object.entries(packed)) {
          ok = safeLocalSet(key, value) && ok
        }
        return ok
      },
    },

    audio: {
      isMuted: () => muted,
      onMuteChange: (cb) => muteChange.on(cb),
      onUnlock: (cb) => unlock.on(cb),
    },

    haptics: {
      tap() {
        try {
          navigator.vibrate?.(12)
        } catch {
          // Optional.
        }
      },
    },

    i18n: {
      getLocale: () => locale,
      onLocaleChange: (cb) => localeChange.on(cb),
    },

    telemetry: {
      sendHeartbeat(state) {
        lastHeartbeat = state
      },
      reportActivity() {
        // Domestic TapTap H5 build.
      },
      reportRound() {
        // Domestic TapTap H5 build.
      },
    },
  }
}
