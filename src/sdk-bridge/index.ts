import type { PlatformBridge, PlatformId } from './types'

export type {
  AudioHeartbeat,
  HeartbeatState,
  LocaleId,
  PlatformBridge,
  PlatformCapability,
  PlatformId,
  SafeArea,
  SceneMode,
  TakeoverTap,
} from './types'
export { emptySafeArea, isDemoScene, isInteractiveScene, normalizeLocale } from './types'

const BUILD_PLATFORM: PlatformId =
  import.meta.env.VITE_PLATFORM === 'taptap-play' ||
  import.meta.env.VITE_PLATFORM === 'taptap-cn' ||
  import.meta.env.VITE_PLATFORM === 'douyin-xiaozhan' ||
  import.meta.env.VITE_PLATFORM === 'douyin-interest-card' ||
  import.meta.env.VITE_PLATFORM === 'xhs-minitool' ||
  import.meta.env.VITE_PLATFORM === 'bilibili-toy'
    ? import.meta.env.VITE_PLATFORM
    : 'web'

export function detectPlatformId(): PlatformId {
  return BUILD_PLATFORM
}

export async function createPlatformBridge(): Promise<PlatformBridge> {
  if (BUILD_PLATFORM === 'taptap-play') {
    const { createTapTapPlayBridge } = await import('./taptap-play')
    return createTapTapPlayBridge()
  }
  if (BUILD_PLATFORM === 'taptap-cn') {
    const { createTapTapCnBridge } = await import('./taptap-cn')
    return createTapTapCnBridge()
  }
  if (BUILD_PLATFORM === 'douyin-xiaozhan') {
    const { createDouyinXiaozhanBridge } = await import('./douyin-xiaozhan')
    return createDouyinXiaozhanBridge()
  }
  if (BUILD_PLATFORM === 'douyin-interest-card') {
    const { createDouyinInterestCardBridge } = await import('./douyin-interest-card')
    return createDouyinInterestCardBridge()
  }
  if (BUILD_PLATFORM === 'xhs-minitool') {
    const { createXhsMinitoolBridge } = await import('./xhs-minitool')
    return createXhsMinitoolBridge()
  }
  if (BUILD_PLATFORM === 'bilibili-toy') {
    const { createBilibiliToyBridge } = await import('./bilibili-toy')
    return createBilibiliToyBridge()
  }
  const { createWebBridge } = await import('./web')
  return createWebBridge()
}
