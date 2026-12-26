import { createProcStyle, styleQuaternion } from './procCommon'
import { DARKEST_BG_FRAGMENT, DARKEST_FISH_FRAGMENT } from './darkestEtchingShaders'
import type { ArtStyleDefinition, StyleUiTheme } from './types'

const INK_THEME: StyleUiTheme = {
  ink: '#D4C2A3',
  inkSoft: 'rgba(212, 194, 163, 0.74)',
  gold: '#B82924',
  panel: 'rgba(20, 17, 18, 0.88)',
  panelBorder: 'rgba(184, 41, 36, 0.32)',
  chip: 'rgba(255, 255, 255, 0.07)',
  chipActiveBg: 'rgba(184, 41, 36, 0.26)',
  chipActiveFg: '#F0E2C8',
  pageBackground: '#141112',
  meritPop: '#B82924',
}

export function createDarkestEtchingStyle(): ArtStyleDefinition {
  return createProcStyle({
    id: 'darkest-etching',
    name: '暗黑地牢',
    description: '暗黑地牢式哥特钢笔版画、重黑排线与猩红火炬',
    vibeTag: '哥特钢笔版画',
    paletteStrip: ['#B82924', '#D4C2A3', '#6E4735', '#141112'],
    uiTone: 'dark',
    defaultSubPalette: 'parchmentBone',
    subPalettes: [
      {
        id: 'parchmentBone',
        name: '枯骨米',
        swatch: '#D4C2A3',
        colors: ['#D4C2A3', '#B82924', '#141112'],
        uiTheme: INK_THEME,
        uiTone: 'dark',
      },
      {
        id: 'rustedIron',
        name: '铁锈褐',
        swatch: '#6E4735',
        colors: ['#6E4735', '#D4C2A3', '#141112'],
        uiTheme: {
          ...INK_THEME,
          gold: '#6E4735',
          chipActiveBg: 'rgba(110, 71, 53, 0.28)',
          meritPop: '#D4C2A3',
        },
        uiTone: 'dark',
      },
      {
        id: 'afflictionRed',
        name: '圣焰红',
        swatch: '#B82924',
        colors: ['#B82924', '#D4C2A3', '#141112'],
        uiTheme: {
          ...INK_THEME,
          gold: '#B82924',
          meritPop: '#B82924',
        },
        uiTone: 'dark',
      },
    ],
    uiTheme: INK_THEME,
    view: {
      fov: 35.5,
      position: [0.04, 0.2, 4.06],
      target: [0.0, 0.06, 0.0],
      modelQuaternion: styleQuaternion(-0.18, 0.34),
    },
    clearColor: 0x141112,
    outlineWidth: 0.016,
    fishFragment: DARKEST_FISH_FRAGMENT,
    bgFragment: DARKEST_BG_FRAGMENT,
  })
}
