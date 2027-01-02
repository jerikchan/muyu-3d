import { createEmitter } from './emitter'
import { isFunction } from './hostCall'
import { foldCapsuleTop, insetsFromSafeAreaRect, readCssSafeArea } from './safeArea'
import { safeLocalGet, safeLocalSet, stringifyStore } from './storage'
import {
  emptySafeArea,
  normalizeLocale,
  type HeartbeatState,
  type LocaleId,
  type PlatformBridge,
  type SafeArea,
  type SceneMode,
} from './types'

interface TapWindowInfo {
  windowWidth?: number
  windowHeight?: number
  screenWidth?: number
  screenHeight?: number
  safeArea?: { top?: number; right?: number; bottom?: number; left?: number; width?: number; height?: number }
}

interface TapMenuButton {
  top?: number
  bottom?: number
  left?: number
  right?: number
  width?: number
  height?: number
}

interface TapApi {
  getWindowInfo?: () => TapWindowInfo
  getMenuButtonBoundingClientRect?: () => TapMenuButton
  vibrateShort?: (options: { type: 'light' | 'medium' | 'heavy' }) => void
  onShow?: (cb: () => void) => void
  onHide?: (cb: () => void) => void
}

function getTap(): TapApi | null {
  const host = window as Window & { tap?: TapApi }
  if (typeof host.tap === 'undefined' || !host.tap) {
    return null
  }
  return host.tap
}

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

  const tap = getTap()
  let scene: SceneMode = 'standalone'
  let running = true
  let muted = false
  let locale = normalizeLocale(navigator.language)
  let safe = emptySafeArea()
  let lastHeartbeat: HeartbeatState | null = null

  const readTapSafeArea = (): SafeArea => {
    const fallback = readCssSafeArea()
    if (!tap || !isFunction(tap.getWindowInfo)) {
      return fallback
    }
    try {
      const info = tap.getWindowInfo() ?? {}
      const width = Number(info.windowWidth || info.screenWidth || window.innerWidth) || 0
      const height = Number(info.windowHeight || info.screenHeight || window.innerHeight) || 0
      let next = insetsFromSafeAreaRect(info.safeArea, width, height, fallback)
      if (isFunction(tap.getMenuButtonBoundingClientRect)) {
        try {
          const capsule = tap.getMenuButtonBoundingClientRect()
          next = foldCapsuleTop(next, Number(capsule?.bottom))
        } catch {
          // Capsule metrics are optional on older clients.
        }
      }
      return next
    } catch {
      return fallback
    }
  }

  const applySafe = () => {
    safe = readTapSafeArea()
    safeChange.emit(safe)
  }

  const markPaused = () => {
    running = false
    pause.emit()
  }

  const markResumed = () => {
    running = true
    resume.emit()
  }

  return {
    id: 'taptap-cn',
    capabilities: new Set(['storage', 'haptics']),
    allowCustomBlessingInput: true,

    async init() {
      applySafe()
      window.addEventListener('resize', applySafe)
      if (tap && isFunction(tap.onShow)) {
        tap.onShow(() => {
          markResumed()
        })
      }
      if (tap && isFunction(tap.onHide)) {
        tap.onHide(() => {
          markPaused()
        })
      }
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          markPaused()
        } else {
          markResumed()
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
      lastHeartbeat = lastHeartbeat ?? {
        score: 0,
        audio: 'none',
        label: '',
      }
    },

    lifecycle: {
      onPause(cb) {
        pause.on(cb)
      },
      onResume(cb) {
        resume.on(cb)
      },
      onSceneChange(cb) {
        sceneChange.on(cb)
      },
      getScene() {
        return scene
      },
      onTakeover(cb) {
        takeover.on(cb)
      },
      onRestart(cb) {
        restart.on(cb)
      },
      isRunning() {
        return running
      },
    },

    viewport: {
      getSafeArea() {
        return safe
      },
      onSafeAreaChange(cb) {
        safeChange.on(cb)
      },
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
      isMuted() {
        return muted
      },
      onMuteChange(cb) {
        muteChange.on(cb)
      },
      onUnlock(cb) {
        unlock.on(cb)
      },
    },

    haptics: {
      tap() {
        try {
          if (tap && isFunction(tap.vibrateShort)) {
            tap.vibrateShort({ type: 'light' })
            return
          }
          navigator.vibrate?.(12)
        } catch {
          // Optional.
        }
      },
    },

    i18n: {
      getLocale() {
        return locale
      },
      onLocaleChange(cb) {
        localeChange.on(cb)
      },
    },

    telemetry: {
      sendHeartbeat(state) {
        lastHeartbeat = state
      },
      reportActivity() {
        // Domestic TapTap H5 leaderboard / achievements stay opt-in.
      },
      reportRound() {
        // Reserved until the publisher chooses those services.
      },
    },
  }
}
