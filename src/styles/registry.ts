import { createCelBotwStyle } from './celBotw'
import { createGrisWatercolorStyle } from './grisWatercolor'
import { createHadesImpastoStyle } from './hadesImpasto'
import { createJourneyLightStyle } from './journeyLight'
import { createObraDinn1BitStyle } from './obraDinn1bit'
import { createOriLuminousStyle } from './oriLuminous'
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
const journeyInfo = createJourneyLightStyle()
const grisInfo = createGrisWatercolorStyle()
const oriInfo = createOriLuminousStyle()
const obraInfo = createObraDinn1BitStyle()
const hadesInfo = createHadesImpastoStyle()

const REGISTERED: RegisteredStyle[] = [
  { info: celInfo, create: createCelBotwStyle },
  { info: sumiInfo, create: createSumiOkamiStyle },
  { info: pixelInfo, create: createPixelStardewStyle },
  { info: studioInfo, create: createStudioPbrStyle },
  { info: journeyInfo, create: createJourneyLightStyle },
  { info: grisInfo, create: createGrisWatercolorStyle },
  { info: oriInfo, create: createOriLuminousStyle },
  { info: obraInfo, create: createObraDinn1BitStyle },
  { info: hadesInfo, create: createHadesImpastoStyle },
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
