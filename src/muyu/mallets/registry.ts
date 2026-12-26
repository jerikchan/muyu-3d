import type { MalletId, MalletInfo } from './types'

export const DEFAULT_MALLET_ID: MalletId = 'classic-cloth'

export const MALLET_INFOS: readonly MalletInfo[] = [
  {
    id: 'classic-cloth',
    name: '经典包布槌',
    shortName: '包布槌',
    description: '禅意传统：细柄包布圆头，软弹回震',
  },
  {
    id: 'minimal-wood',
    name: '极简一体棒',
    shortName: '一体棒',
    description: '素雅现代：车旋一体，腕击干脆',
  },
  {
    id: 'jade-tassel',
    name: '玉环流苏槌',
    shortName: '流苏槌',
    description: '国风精致：玉环铜箍，流苏随击摆动',
  },
  {
    id: 'style-trail',
    name: '风格光效槌',
    shortName: '光效槌',
    description: '灵动特效：符文光带与随画风变化的挥击轨迹',
  },
  {
    id: 'none',
    name: '隐藏木棒',
    shortName: '隐藏',
    description: '只看木鱼本身',
  },
]

export function getMalletInfo(id: MalletId): MalletInfo {
  const found = MALLET_INFOS.find((item) => item.id === id)
  if (!found) {
    throw new Error(`Unknown mallet: ${id}`)
  }
  return found
}

export function listMallets(): readonly MalletInfo[] {
  return MALLET_INFOS
}
