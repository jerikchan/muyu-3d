import { createEmitter } from './emitter'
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

interface DouyinSafeSnapshot {
  safeArea?: { top?: number; right?: number; bottom?: number; left?: number }
  avoidAreas?: Array<{ left?: number; top?: number; right?: number; bottom?: number }>
  hasAvoidAreas?: boolean
}

interface DouyinLifecycleEvent {
  type?: string
  visible?: boolean
  scene?: 'feed' | 'detail' | null
}

interface DouyinBridgeApi {
  onLifecycleChange?: (cb: (event: DouyinLifecycleEvent) => void) => void
  watchSafeArea?: (listener: (snapshot: DouyinSafeSnapshot | null) => void) => void
  getSafeArea?: () => DouyinSafeSnapshot | null
  loadArchive?: () => Promise<unknown> | unknown
  saveArchive?: (data: string) => Promise<unknown> | unknown
  vibrateShort?: () => void
}

const SAVE_DEBOUNCE_MS = 3000
const ARCHIVE_KEY = 'muyu.archive'

function getDy(): DouyinBridgeApi | null {
  const host = window as Window & { dy?: DouyinBridgeApi }
  return host.dy ?? null
}

function fallbackSafeArea(): SafeArea {
  const width = window.innerWidth || 720
  const height = window.innerHeight || 1560
  return {
    top: Math.round((196 / 1560) * height),
    right: Math.round(width / 5),
    bottom: Math.round(height / 4),
    left: Math.round((56 / 720) * width),
  }
}

function parseSafe(snapshot: DouyinSafeSnapshot | null | undefined): SafeArea {
  if (!snapshot?.safeArea) {
    return fallbackSafeArea()
  }
  const area = snapshot.safeArea
  const safe: SafeArea = {
    top: Number(area.top) || 0,
    right: Number(area.right) || 0,
    bottom: Number(area.bottom) || 0,
    left: Number(area.left) || 0,
  }
  if (snapshot.hasAvoidAreas && Array.isArray(snapshot.avoidAreas)) {
    const width = window.innerWidth || 720
    const height = window.innerHeight || 1560
    for (const avoid of snapshot.avoidAreas) {
      const left = Number(avoid.left) || 0
      const top = Number(avoid.top) || 0
      const right = Number(avoid.right) || 0
      const bottom = Number(avoid.bottom) || 0
      if (top <= height / 2) {
        safe.top = Math.max(safe.top, bottom)
      }
      if (bottom >= height / 2) {
        safe.bottom = Math.max(safe.bottom, Math.max(0, height - top))
      }
      if (left <= width / 2) {
        safe.left = Math.max(safe.left, right)
      }
      if (right >= width / 2) {
        safe.right = Math.max(safe.right, Math.max(0, width - left))
      }
    }
  }
  return safe
}

async function readArchive(dy: DouyinBridgeApi | null): Promise<string | null> {
  if (!dy?.loadArchive) {
    return safeLocalGet(ARCHIVE_KEY)
  }
  try {
    const result = await dy.loadArchive()
    if (typeof result === 'string') {
      return result
    }
    if (result && typeof result === 'object') {
      const record = result as { data?: unknown; archive?: unknown; code?: number }
      if (record.code === -1) {
        return safeLocalGet(ARCHIVE_KEY)
      }
      if (typeof record.data === 'string') {
        return record.data
      }
      if (typeof record.archive === 'string') {
        return record.archive
      }
    }
  } catch {
    return safeLocalGet(ARCHIVE_KEY)
  }
  return safeLocalGet(ARCHIVE_KEY)
}

export function createDouyinXiaozhanBridge(): PlatformBridge {
  const pause = createEmitter()
  const resume = createEmitter()
  const sceneChange = createEmitter<SceneMode>()
  const takeover = createEmitter<{ x: number; y: number } | undefined>()
  const restart = createEmitter()
  const safeChange = createEmitter<SafeArea>()
  const muteChange = createEmitter<boolean>()
  const unlock = createEmitter()
  const localeChange = createEmitter<LocaleId>()

  const dy = getDy()
  let scene: SceneMode = dy ? 'feed' : 'standalone'
  let running = true
  let muted = false
  let locale = normalizeLocale(navigator.language)
  let safe = dy ? fallbackSafeArea() : emptySafeArea()
  let archive: Record<string, string> = {}
  let archiveReady = false
  let saveTimer: number | null = null
  let lastHeartbeat: HeartbeatState | null = null

  const setScene = (next: SceneMode) => {
    if (scene === next) {
      return
    }
    scene = next
    sceneChange.emit(scene)
  }

  const flushArchive = async () => {
    const payload = JSON.stringify(archive)
    safeLocalSet(ARCHIVE_KEY, payload)
    if (!archiveReady || !dy?.saveArchive) {
      return
    }
    try {
      await dy.saveArchive(payload)
    } catch {
      // Keep the in-memory copy if the cloud write is rate-limited.
    }
  }

  const scheduleSave = () => {
    if (saveTimer !== null) {
      window.clearTimeout(saveTimer)
    }
    saveTimer = window.setTimeout(() => {
      saveTimer = null
      void flushArchive()
    }, SAVE_DEBOUNCE_MS)
  }

  return {
    id: 'douyin-xiaozhan',
    capabilities: new Set(['storage', 'cloudSave', 'haptics']),

    async init() {
      const raw = await readArchive(dy)
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as Record<string, unknown>
          archive = stringifyStore(
            Object.fromEntries(
              Object.entries(parsed).map(([key, value]) => [key, String(value)]),
            ),
          )
        } catch {
          archive = {}
        }
      }
      archiveReady = true

      if (dy?.onLifecycleChange) {
        dy.onLifecycleChange((event) => {
          if (event.type === 'hide' || event.visible === false) {
            running = false
            pause.emit()
          }
          if (event.type === 'show' || event.visible === true) {
            running = true
            resume.emit()
          }
          if (event.type === 'scene' || event.scene !== undefined) {
            setScene(event.scene === 'detail' ? 'detail' : 'feed')
          }
          if (event.type === 'init') {
            setScene(event.scene === 'detail' ? 'detail' : 'feed')
          }
        })
      } else {
        document.addEventListener('visibilitychange', () => {
          if (document.hidden) {
            running = false
            pause.emit()
          } else {
            running = true
            resume.emit()
          }
        })
      }

      if (dy?.watchSafeArea) {
        dy.watchSafeArea((snapshot) => {
          safe = parseSafe(snapshot)
          safeChange.emit(safe)
        })
      } else if (dy?.getSafeArea) {
        safe = parseSafe(dy.getSafeArea())
      } else {
        safe = emptySafeArea()
      }

      const unlockOnce = () => {
        unlock.emit()
        window.removeEventListener('pointerdown', unlockOnce)
      }
      window.addEventListener('pointerdown', unlockOnce)
    },

    signalReady() {
      lastHeartbeat = lastHeartbeat ?? { score: 0, audio: 'none', label: '' }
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
        if (key in archive) {
          return archive[key]
        }
        return safeLocalGet(key)
      },
      async set(key, value) {
        archive[key] = String(value)
        safeLocalSet(key, value)
        scheduleSave()
        return true
      },
      async saveAll(state) {
        archive = { ...archive, ...stringifyStore(state) }
        scheduleSave()
        return true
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
          if (dy?.vibrateShort) {
            dy.vibrateShort()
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
        // Douyin Xiaozhan currently has no activity heartbeat in this foundation.
      },
      reportRound() {
        // Reserved for a later settlement hook.
      },
    },
  }
}
