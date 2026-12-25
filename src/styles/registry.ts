import { createCelBotwStyle } from './celBotw'
import { createPixelStardewStyle } from './pixelStardew'
import { createStudioPbrStyle } from './studioPbr'
import { createSumiOkamiStyle } from './sumiOkami'
import type { ArtStyleFactory, ArtStyleInfo } from './types'

interface RegisteredStyle {
  info: ArtStyleInfo
  create: ArtStyleFactory
}

const celInfo = createCelBotwStyle()
const sumiInfo = createSumiOkamiStyle()
const pixelInfo = createPixelStardewStyle()
const studioInfo = createStudioPbrStyle()

const REGISTERED: RegisteredStyle[] = [
  { info: celInfo, create: createCelBotwStyle },
  { info: sumiInfo, create: createSumiOkamiStyle },
  { info: pixelInfo, create: createPixelStardewStyle },
  { info: studioInfo, create: createStudioPbrStyle },
]

export const DEFAULT_STYLE_ID = 'cel-botw'

export function listArtStyles(): ArtStyleInfo[] {
  return REGISTERED.map((entry) => entry.info)
}

export function getArtStyleInfo(id: string): ArtStyleInfo {
  const found = REGISTERED.find((entry) => entry.info.id === id)
  if (!found) {
    throw new Error(`Unknown art style: ${id}`)
  }
  return found.info
}

export function createArtStyle(id: string) {
  const found = REGISTERED.find((entry) => entry.info.id === id)
  if (!found) {
    throw new Error(`Unknown art style: ${id}`)
  }
  return found.create()
}
