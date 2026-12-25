import type { PlatformAdapter } from './types'
import { createWebAdapter } from './web'

/**
 * Stub for Douyin Xiaozhan feed cards.
 * Replace the web fallback with Doubridge lifecycle hooks when the SDK is available.
 */
export function createDouyinFeedAdapter(): PlatformAdapter {
  const fallback = createWebAdapter()
  return {
    ...fallback,
    mode: 'douyin-feed',
    ready: async () => {
      await fallback.ready()
    },
  }
}
