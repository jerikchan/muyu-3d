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

const SUPPORTED_PLATFORMS = new Set<PlatformId>([
  'web',
  'taptap-play',
  'taptap-cn',
  'douyin-xiaozhan',
  'douyin-interest-card',
  'xhs-minitool',
  'bilibili-toy',
])

const RAW_PLATFORM = import.meta.env.VITE_PLATFORM as PlatformId | undefined
const BUILD_PLATFORM: PlatformId =
  RAW_PLATFORM && SUPPORTED_PLATFORMS.has(RAW_PLATFORM) ? RAW_PLATFORM : 'web'

export function detectPlatformId(): PlatformId {
  return BUILD_PLATFORM
}

export async function createPlatformBridge(): Promise<PlatformBridge> {
  switch (BUILD_PLATFORM) {
    case 'taptap-play': {
      const { createTapTapPlayBridge } = await import('./taptap-play')
      return createTapTapPlayBridge()
    }
    case 'taptap-cn': {
      const { createTapTapCnBridge } = await import('./taptap-cn')
      return createTapTapCnBridge()
    }
    case 'douyin-xiaozhan': {
      const { createDouyinXiaozhanBridge } = await import('./douyin-xiaozhan')
      return createDouyinXiaozhanBridge()
    }
    case 'douyin-interest-card': {
      const { createDouyinInterestCardBridge } = await import('./douyin-interest-card')
      return createDouyinInterestCardBridge()
    }
    case 'xhs-minitool': {
      const { createXhsMinitoolBridge } = await import('./xhs-minitool')
      return createXhsMinitoolBridge()
    }
    case 'bilibili-toy': {
      const { createBilibiliToyBridge } = await import('./bilibili-toy')
      return createBilibiliToyBridge()
    }
    default: {
      const { createWebBridge } = await import('./web')
      return createWebBridge()
    }
  }
}
