import type { PlatformAdapter } from './types'
import { createWebAdapter } from './web'

/**
 * Stub for Douyin Xiaozhan detail pages.
 * Replace the web fallback with Doubridge lifecycle hooks when the SDK is available.
 */
export function createDouyinDetailAdapter(): PlatformAdapter {
  const fallback = createWebAdapter()
  return {
    ...fallback,
    mode: 'douyin-detail',
    ready: async () => {
      await fallback.ready()
    },
  }
}
