import type { PlatformAdapter } from './types'

export function createWebAdapter(): PlatformAdapter {
  return {
    mode: 'web',
    ready: async () => undefined,
    reportMerit: () => undefined,
    onPause: (handler) => {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          handler()
        }
      })
    },
    onResume: (handler) => {
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) {
          handler()
        }
      })
    },
  }
}
