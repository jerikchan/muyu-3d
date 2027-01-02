import { createBorderlandsComicStyle } from './borderlandsComic'
import { createCelBotwStyle } from './celBotw'
import { createCupheadRubberHoseStyle } from './cupheadRubberHose'
import { createDarkestEtchingStyle } from './darkestEtching'
import { createDiscoOilStyle } from './discoOil'
import { createFirewatchLowpolyStyle } from './firewatchLowpoly'
import { createGrisWatercolorStyle } from './grisWatercolor'
import { createHadesImpastoStyle } from './hadesImpasto'
import { createHollowKnightGothicStyle } from './hollowKnightGothic'
import { createJourneyLightStyle } from './journeyLight'
import { createLimboMonochromeStyle } from './limboMonochrome'
import { createLittleNightmaresClayStyle } from './littleNightmaresClay'
import { createMinecraftVoxelStyle } from './minecraftVoxel'
import { createMonumentIsometricStyle } from './monumentIsometric'
import { createObraDinn1BitStyle } from './obraDinn1bit'
import { createOctopathHd2dStyle } from './octopathHd2d'
import { createOriLuminousStyle } from './oriLuminous'
import { createPersona5PopStyle } from './persona5Pop'
import { createPixelStardewStyle } from './pixelStardew'
import { createTemple } from './templeDawn'
import { temples, type TempleId } from './templeScenes'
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
const cupheadInfo = createCupheadRubberHoseStyle()
const hollowInfo = createHollowKnightGothicStyle()
const minecraftInfo = createMinecraftVoxelStyle()
const limboInfo = createLimboMonochromeStyle()
const personaInfo = createPersona5PopStyle()
const octopathInfo = createOctopathHd2dStyle()
const discoInfo = createDiscoOilStyle()
const firewatchInfo = createFirewatchLowpolyStyle()
const borderlandsInfo = createBorderlandsComicStyle()
const darkestInfo = createDarkestEtchingStyle()
const monumentInfo = createMonumentIsometricStyle()
const nightmaresInfo = createLittleNightmaresClayStyle()

const REGISTERED: RegisteredStyle[] = [
  { info: celInfo, create: createCelBotwStyle },
  ...(Object.keys(temples) as TempleId[]).map((id) => ({
    info: createTemple(id),
    create: () => createTemple(id),
  })),
  { info: sumiInfo, create: createSumiOkamiStyle },
  { info: pixelInfo, create: createPixelStardewStyle },
  { info: studioInfo, create: createStudioPbrStyle },
  { info: journeyInfo, create: createJourneyLightStyle },
  { info: grisInfo, create: createGrisWatercolorStyle },
  { info: oriInfo, create: createOriLuminousStyle },
  { info: obraInfo, create: createObraDinn1BitStyle },
  { info: hadesInfo, create: createHadesImpastoStyle },
  { info: cupheadInfo, create: createCupheadRubberHoseStyle },
  { info: hollowInfo, create: createHollowKnightGothicStyle },
  { info: minecraftInfo, create: createMinecraftVoxelStyle },
  { info: limboInfo, create: createLimboMonochromeStyle },
  { info: personaInfo, create: createPersona5PopStyle },
  { info: octopathInfo, create: createOctopathHd2dStyle },
  { info: discoInfo, create: createDiscoOilStyle },
  { info: firewatchInfo, create: createFirewatchLowpolyStyle },
  { info: borderlandsInfo, create: createBorderlandsComicStyle },
  { info: darkestInfo, create: createDarkestEtchingStyle },
  { info: monumentInfo, create: createMonumentIsometricStyle },
  { info: nightmaresInfo, create: createLittleNightmaresClayStyle },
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
