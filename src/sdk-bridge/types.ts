export type PlatformMode = 'web' | 'douyin-feed' | 'douyin-detail'

export interface PlatformAdapter {
  readonly mode: PlatformMode
  ready: () => Promise<void>
  reportMerit: (count: number) => void
  onPause: (handler: () => void) => void
  onResume: (handler: () => void) => void
}
