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
  type TakeoverTap,
} from './types'

interface HostMessage {
  __h?: number
  type?: string
  mode?: string
  on?: boolean
  visit?: string | number
  muted?: boolean
  resume?: boolean
  lang?: string
  safe?: { top?: number; bottom?: number; right?: number; left?: number }
  ev?: { type?: string; x?: number; y?: number }
}

const HEARTBEAT_MS = 1000

function inFeed(): boolean {
  try {
    return window.parent !== window
  } catch {
    return true
  }
}

function send(type: string, data: Record<string, unknown> = {}): void {
  if (!inFeed()) {
    return
  }
  try {
    window.parent.postMessage({ __g: 1, type, ...data }, '*')
  } catch {
    // Host messaging is best-effort inside the sandbox.
  }
}

function readFeedStore(): Record<string, string> {
  const store: Record<string, string> = {}
  try {
    const parsed = JSON.parse(window.name || '{}') as { feedStore?: unknown }
    const feedStore = parsed.feedStore
    if (feedStore && typeof feedStore === 'object') {
      for (const [key, value] of Object.entries(feedStore as Record<string, unknown>)) {
        if (value !== undefined && value !== null) {
          store[key] = String(value)
        }
      }
    }
  } catch {
    // Corrupt window.name falls through to an empty save.
  }
  return store
}

function readSafe(input: HostMessage['safe'] | undefined, fallback: SafeArea): SafeArea {
  if (!input) {
    return fallback
  }
  return {
    top: Number(input.top) || 0,
    right: Number(input.right) || 0,
    bottom: Number(input.bottom) || 0,
    left: Number(input.left) || 0,
  }
}

export function createTapTapPlayBridge(): PlatformBridge {
  const feed = inFeed()
  const pause = createEmitter()
  const resume = createEmitter()
  const sceneChange = createEmitter<SceneMode>()
  const takeover = createEmitter<TakeoverTap | undefined>()
  const restart = createEmitter()
  const safeChange = createEmitter<SafeArea>()
  const muteChange = createEmitter<boolean>()
  const unlock = createEmitter()
  const localeChange = createEmitter<LocaleId>()

  let scene: SceneMode = feed ? 'demo' : 'standalone'
  let hostMode: 'ai' | 'human' = feed ? 'ai' : 'human'
  let running = !feed
  let muted = false
  let locale: LocaleId = 'zh-CN'
  let visit: string | number | undefined
  let safe = feed ? { top: 52, right: 60, bottom: 0, left: 0 } : emptySafeArea()
  let readySent = false
  let heartbeatTimer: number | null = null
  let lastHeartbeat: HeartbeatState = {
    score: 0,
    audio: 'none',
    label: '',
    inPlay: true,
  }
  let feedStore = feed ? readFeedStore() : {}

  const setScene = (next: SceneMode) => {
    if (scene === next) {
      return
    }
    scene = next
    sceneChange.emit(scene)
  }

  const setSafe = (next: SafeArea) => {
    safe = next
    safeChange.emit(safe)
  }

  const persistLocal = (state: Record<string, string>) => {
    for (const [key, value] of Object.entries(state)) {
      safeLocalSet(key, value)
    }
  }

  const canWriteSave = () => hostMode === 'human' || !feed

  const pushStore = () => {
    if (!canWriteSave()) {
      return
    }
    if (feed) {
      send('store', { data: { ...feedStore } })
    }
  }

  const emitHeartbeat = (type: 'ready' | 'state') => {
    send(type, { ...lastHeartbeat })
  }

  const stopHeartbeat = () => {
    if (heartbeatTimer !== null) {
      window.clearInterval(heartbeatTimer)
      heartbeatTimer = null
    }
  }

  const startHeartbeat = () => {
    stopHeartbeat()
    if (!feed) {
      return
    }
    heartbeatTimer = window.setInterval(() => {
      if (!running || !readySent) {
        return
      }
      emitHeartbeat('state')
    }, HEARTBEAT_MS)
  }

  const onHostMessage = (event: MessageEvent) => {
    if (!feed || event.source !== window.parent) {
      return
    }
    const message = event.data as HostMessage | null
    if (!message || message.__h !== 1 || typeof message.type !== 'string') {
      return
    }

    switch (message.type) {
      case 'init': {
        hostMode = message.mode === 'human' ? 'human' : 'ai'
        muted = Boolean(message.muted)
        muteChange.emit(muted)
        if (message.safe) {
          setSafe(readSafe(message.safe, safe))
        }
        setScene(hostMode === 'human' ? 'play' : 'demo')
        if (message.resume && hostMode === 'human') {
          setScene('play')
        }
        break
      }
      case 'run': {
        visit = message.visit
        const nextRunning = message.on !== false
        if (nextRunning === running) {
          break
        }
        running = nextRunning
        if (running) {
          resume.emit()
          if (readySent) {
            startHeartbeat()
            emitHeartbeat('state')
          }
        } else {
          pause.emit()
          stopHeartbeat()
        }
        break
      }
      case 'mode': {
        const nextMode = message.mode === 'human' ? 'human' : 'ai'
        if (nextMode === hostMode) {
          break
        }
        hostMode = nextMode
        if (hostMode === 'human') {
          setScene('play')
          takeover.emit(undefined)
        } else {
          setScene('demo')
        }
        break
      }
      case 'safe': {
        setSafe(readSafe(message.safe, safe))
        break
      }
      case 'mute': {
        muted = Boolean(message.muted)
        muteChange.emit(muted)
        break
      }
      case 'unlock': {
        unlock.emit()
        break
      }
      case 'input': {
        const ev = message.ev
        if (ev && ev.type === 'tap' && typeof ev.x === 'number' && typeof ev.y === 'number') {
          takeover.emit({
            x: ev.x * window.innerWidth,
            y: ev.y * window.innerHeight,
          })
        }
        break
      }
      case 'restart': {
        restart.emit()
        break
      }
      case 'locale': {
        locale = normalizeLocale(message.lang)
        localeChange.emit(locale)
        break
      }
      default:
        break
    }
  }

  return {
    id: 'taptap-play',
    capabilities: new Set(['storage', 'cloudSave', 'haptics']),

    async init() {
      if (!feed) {
        locale = normalizeLocale(navigator.language)
        running = true
        scene = 'standalone'
        hostMode = 'human'
      }
      window.addEventListener('message', onHostMessage)
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          pause.emit()
        } else if (running) {
          resume.emit()
          unlock.emit()
        }
      })
    },

    signalReady() {
      if (readySent) {
        return
      }
      readySent = true
      emitHeartbeat('ready')
      if (running) {
        startHeartbeat()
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
        return running && !document.hidden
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
        if (feed) {
          return key in feedStore ? feedStore[key] : null
        }
        return safeLocalGet(key)
      },
      async set(key, value) {
        if (!canWriteSave()) {
          return false
        }
        if (feed) {
          feedStore[key] = String(value)
          pushStore()
          return true
        }
        return safeLocalSet(key, value)
      },
      async saveAll(state) {
        if (!canWriteSave()) {
          return false
        }
        const packed = stringifyStore(state)
        if (feed) {
          feedStore = { ...feedStore, ...packed }
          pushStore()
          return true
        }
        persistLocal(packed)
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
        if (hostMode !== 'human' || !running) {
          return
        }
        if (feed) {
          send('haptic', { kind: 'impact', style: 'light' })
          return
        }
        try {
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
        lastHeartbeat = {
          ...lastHeartbeat,
          ...state,
        }
      },
      reportActivity() {
        if (!feed || hostMode !== 'human') {
          return
        }
        send('activity', {
          visit,
          changed: true,
          input_action: 'hit',
        })
      },
      reportRound(score) {
        if (!feed || hostMode !== 'human') {
          return
        }
        send('round', { score, visit, result: 'completed' })
      },
    },
  }
}
