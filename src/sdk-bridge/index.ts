import { createDouyinDetailAdapter } from './douyin-detail'
import { createDouyinFeedAdapter } from './douyin-feed'
import type { PlatformAdapter, PlatformMode } from './types'
import { createWebAdapter } from './web'

export type { PlatformAdapter, PlatformMode } from './types'

export function detectPlatformMode(search = window.location.search): PlatformMode {
  const mode = new URLSearchParams(search).get('mode')
  if (mode === 'douyin-feed' || mode === 'douyin-detail') {
    return mode
  }
  return 'web'
}

export function createPlatformAdapter(mode = detectPlatformMode()): PlatformAdapter {
  if (mode === 'douyin-feed') {
    return createDouyinFeedAdapter()
  }
  if (mode === 'douyin-detail') {
    return createDouyinDetailAdapter()
  }
  return createWebAdapter()
}
