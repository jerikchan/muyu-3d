export type PlatformId =
  | 'web'
  | 'taptap-play'
  | 'taptap-cn'
  | 'douyin-xiaozhan'
  | 'douyin-interest-card'
  | 'xhs-minitool'
  | 'bilibili-toy'

export type SceneMode = 'demo' | 'play' | 'feed' | 'detail' | 'standalone'

export type LocaleId = 'zh-CN' | 'en'

export type AudioHeartbeat = 'none' | 'suspended' | 'running'

export type PlatformCapability =
  | 'storage'
  | 'cloudSave'
  | 'haptics'
  | 'share'
  | 'leaderboard'
  | 'achievements'
  | 'screenshot'

export interface SafeArea {
  top: number
  right: number
  bottom: number
  left: number
}

export interface TakeoverTap {
  x: number
  y: number
}

export interface HeartbeatState {
  score: number
  audio: AudioHeartbeat
  label: string
  best?: number
  round?: number
  over?: boolean
  personalScore?: number
  inPlay?: boolean
}

export interface PlatformBridge {
  readonly id: PlatformId
  readonly capabilities: ReadonlySet<PlatformCapability>
  /** When false, hide free-text blessing input and keep the 6 presets only. Defaults to true. */
  readonly allowCustomBlessingInput?: boolean
  /** True on feed-card containers (e.g. Douyin Interest Card) that only support single tap and forbid drag gestures. */
  readonly tapOnly?: boolean

  init(): Promise<void>
  signalReady(): void

  lifecycle: {
    onPause(cb: () => void): void
    onResume(cb: () => void): void
    onSceneChange(cb: (scene: SceneMode) => void): void
    getScene(): SceneMode
    onTakeover(cb: (tap?: TakeoverTap) => void): void
    onRestart(cb: () => void): void
    isRunning(): boolean
  }

  viewport: {
    getSafeArea(): SafeArea
    onSafeAreaChange(cb: (safe: SafeArea) => void): void
  }

  storage: {
    get(key: string): Promise<string | null>
    set(key: string, value: string): Promise<boolean>
    saveAll(state: Record<string, string>): Promise<boolean>
  }

  audio: {
    isMuted(): boolean
    onMuteChange(cb: (muted: boolean) => void): void
    onUnlock(cb: () => void): void
  }

  haptics: {
    tap(): void
  }

  i18n: {
    getLocale(): LocaleId
    onLocaleChange(cb: (locale: LocaleId) => void): void
  }

  telemetry: {
    sendHeartbeat(state: HeartbeatState): void
    reportActivity(): void
    reportRound(score: number): void
  }
}

export function emptySafeArea(): SafeArea {
  return { top: 0, right: 0, bottom: 0, left: 0 }
}

export function normalizeLocale(value: string | null | undefined): LocaleId {
  if (!value) {
    return 'zh-CN'
  }
  const lower = value.trim().toLowerCase()
  if (lower === 'en' || lower.startsWith('en-')) {
    return 'en'
  }
  return 'zh-CN'
}

export function isInteractiveScene(scene: SceneMode): boolean {
  return scene === 'play' || scene === 'detail' || scene === 'standalone'
}

export function isDemoScene(scene: SceneMode): boolean {
  return scene === 'demo'
}
