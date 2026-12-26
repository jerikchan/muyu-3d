import type * as THREE from 'three'

export const MALLET_IDS = [
  'classic-cloth',
  'minimal-wood',
  'jade-tassel',
  'style-trail',
  'none',
] as const

export type MalletId = (typeof MALLET_IDS)[number]

export type MalletPart =
  | 'wood'
  | 'darkWood'
  | 'cloth'
  | 'cord'
  | 'brass'
  | 'jade'
  | 'tassel'
  | 'goldThread'
  | 'rune'
  | 'fx'

export interface MalletFeel {
  downDuration: number
  holdDuration: number
  upDuration: number
  restLift: number
}

export interface BuiltMallet {
  id: Exclude<MalletId, 'none'>
  root: THREE.Group
  swing: THREE.Group
  head: THREE.Object3D
  headRadius: number
  length: number
  feel: MalletFeel
  tassel: THREE.Group | null
  trailAnchor: THREE.Object3D | null
}

export interface MalletInfo {
  id: MalletId
  name: string
  shortName: string
  description: string
}

export function isMalletId(value: string): value is MalletId {
  return (MALLET_IDS as readonly string[]).includes(value)
}
