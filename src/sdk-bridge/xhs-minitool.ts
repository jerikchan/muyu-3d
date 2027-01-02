import { createEmitter } from './emitter'
import { asHostMethod, invokeHostApi, isFunction } from './hostCall'
import { foldCapsuleTop, insetsFromSafeAreaRect, readCssSafeArea } from './safeArea'
import { memoryGet, memorySet, safeLocalGet, safeLocalSet, stringifyStore } from './storage'
import {
  emptySafeArea,
  normalizeLocale,
  type HeartbeatState,
  type LocaleId,
  type PlatformBridge,
  type SafeArea,
  type SceneMode,
} from './types'

interface MiniToolMenuButton {
  top?: number
  bottom?: number
  left?: number
  right?: number
}

interface MiniToolWindowInfo {
  windowWidth?: number
  windowHeight?: number
  screenWidth?: number
  screenHeight?: number
  safeArea?: { top?: number; right?: number; bottom?: number; left?: number; width?: number; height?: number }
  menuButtons?: {
    capsule?: MiniToolMenuButton
    back?: MiniToolMenuButton
    me?: MiniToolMenuButton
    share?: MiniToolMenuButton
  }
}

interface MiniToolStorageResult {
  data?: unknown
}

interface MiniToolLaunchOptions {
  miniToolEnv?: {
    buildVersion?: string
    windowInfo?: MiniToolWindowInfo
  }
}

interface MiniToolApi {
  setStorage?: (options: Record<string, unknown>) => unknown
  getStorage?: (options: Record<string, unknown>) => unknown
  getWindowInfo?: (options: Record<string, unknown>) => unknown
  getLaunchOptions?: (options: Record<string, unknown>) => unknown
  vibrateShort?: (options: Record<string, unknown>) => unknown
}

function getMiniTool(): MiniToolApi | null {
  const host = window as Window & { xhs?: { miniTool?: MiniToolApi } }
  return host.xhs?.miniTool ?? null
}

function hasMiniToolStorage(api: MiniToolApi | null): boolean {
  return Boolean(api && isFunction(api.setStorage) && isFunction(api.getStorage))
}

function encodeStorageValue(value: string): string {
  return JSON.stringify(value)
}

function decodeStorageValue(data: unknown): string | null {
  if (data === undefined || data === null || data === '') {
    return null
  }
  if (typeof data !== 'string') {
    return String(data)
  }
  try {
    const parsed = JSON.parse(data) as unknown
    return typeof parsed === 'string' ? parsed : JSON.stringify(parsed)
  } catch {
    return data
  }
}

function parseWindowSafe(info: MiniToolWindowInfo | null | undefined): SafeArea {
  const fallback = readCssSafeArea()
  if (!info) {
    return fallback
  }
  const width = Number(info.windowWidth || info.screenWidth || window.innerWidth) || 0
  const height = Number(info.windowHeight || info.screenHeight || window.innerHeight) || 0
  let safe = insetsFromSafeAreaRect(info.safeArea, width, height, fallback)
  const buttons = info.menuButtons
  if (buttons?.capsule && Number.isFinite(Number(buttons.capsule.bottom))) {
    safe = foldCapsuleTop(safe, Number(buttons.capsule.bottom))
  } else {
    for (const key of ['back', 'me', 'share'] as const) {
      const button = buttons?.[key]
      if (button && Number.isFinite(Number(button.bottom))) {
        safe = foldCapsuleTop(safe, Number(button.bottom))
      }
    }
  }
  return safe
}

export function createXhsMinitoolBridge(): PlatformBridge {
  const pause = createEmitter()
  const resume = createEmitter()
  const sceneChange = createEmitter<SceneMode>()
  const takeover = createEmitter<{ x: number; y: number } | undefined>()
  const restart = createEmitter()
  const safeChange = createEmitter<SafeArea>()
  const muteChange = createEmitter<boolean>()
  const unlock = createEmitter()
  const localeChange = createEmitter<LocaleId>()

  const miniTool = getMiniTool()
  const inContainer = Boolean(miniTool)
  const useHostStorage = hasMiniToolStorage(miniTool)
  let scene: SceneMode = 'standalone'
  let running = true
  let muted = false
  let locale = normalizeLocale(navigator.language)
  let safe = emptySafeArea()
  let lastHeartbeat: HeartbeatState | null = null

  const applySafe = (next: SafeArea) => {
    safe = next
    safeChange.emit(safe)
  }

  const readHostSafeArea = async () => {
    if (miniTool && isFunction(miniTool.getWindowInfo)) {
      try {
        const info = await invokeHostApi<MiniToolWindowInfo>(asHostMethod(miniTool.getWindowInfo))
        applySafe(parseWindowSafe(info))
        return
      } catch {
        // Fall through to launch options / CSS env().
      }
    }
    if (miniTool && isFunction(miniTool.getLaunchOptions)) {
      try {
        const launch = await invokeHostApi<MiniToolLaunchOptions>(asHostMethod(miniTool.getLaunchOptions))
        if (launch?.miniToolEnv?.windowInfo) {
          applySafe(parseWindowSafe(launch.miniToolEnv.windowInfo))
          return
        }
      } catch {
        // Fall through to CSS env().
      }
    }
    applySafe(readCssSafeArea())
  }

  return {
    id: 'xhs-minitool',
    capabilities: new Set(['storage', 'haptics']),
    allowCustomBlessingInput: true,

    async init() {
      await readHostSafeArea()
      window.addEventListener('resize', () => {
        void readHostSafeArea()
      })
      const onHidden = () => {
        running = false
        pause.emit()
      }
      const onVisible = () => {
        running = true
        resume.emit()
      }
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          onHidden()
        } else {
          onVisible()
        }
      })
      window.addEventListener('pagehide', onHidden)
      window.addEventListener('pageshow', onVisible)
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
        if (useHostStorage && miniTool?.getStorage) {
          try {
            const result = await invokeHostApi<MiniToolStorageResult>(asHostMethod(miniTool.getStorage), { key })
            return decodeStorageValue(result?.data)
          } catch {
            return memoryGet(key)
          }
        }
        if (!inContainer) {
          return safeLocalGet(key)
        }
        return memoryGet(key)
      },
      async set(key, value) {
        memorySet(key, value)
        if (useHostStorage && miniTool?.setStorage) {
          try {
            await invokeHostApi(asHostMethod(miniTool.setStorage), {
              key,
              data: encodeStorageValue(value),
            })
            return true
          } catch {
            return false
          }
        }
        if (!inContainer) {
          return safeLocalSet(key, value)
        }
        return false
      },
      async saveAll(state) {
        const packed = stringifyStore(state)
        let ok = true
        for (const [key, value] of Object.entries(packed)) {
          ok = (await this.set(key, value)) && ok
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
          if (miniTool && isFunction(miniTool.vibrateShort)) {
            miniTool.vibrateShort({ type: 'light' })
            return
          }
          if (!inContainer) {
            navigator.vibrate?.(12)
          }
        } catch {
          // Vibration is optional.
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
        // Mini Tool has no host analytics channel in this adapter.
      },
      reportRound() {
        // Reserved.
      },
    },
  }
}
