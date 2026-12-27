import { createDouyinXiaozhanBridge } from './douyin-xiaozhan'
import type { PlatformBridge } from './types'

/**
 * Douyin Interest Card (抖音兴趣卡) shares the Douyin interactive card container
 * lifecycle and safe-area model, but feed cards only allow single-tap input
 * (dragging is reserved for vertical feed swiping).
 */
export function createDouyinInterestCardBridge(): PlatformBridge {
  const base = createDouyinXiaozhanBridge()
  return {
    ...base,
    id: 'douyin-interest-card',
    tapOnly: true,
  }
}
