import { createProcStyle, styleQuaternion } from './procCommon'
import { JOURNEY_BG_FRAGMENT, JOURNEY_FISH_FRAGMENT } from './journeyLightShaders'
import type { ArtStyleDefinition, StyleUiTheme } from './types'

const DAWN_THEME: StyleUiTheme = {
  ink: '#4A2A1C',
  inkSoft: 'rgba(74, 42, 28, 0.7)',
  gold: '#9E2B25',
  panel: 'rgba(243, 228, 206, 0.88)',
  panelBorder: 'rgba(191, 103, 54, 0.28)',
  chip: 'rgba(255, 255, 255, 0.32)',
  chipActiveBg: 'rgba(216, 162, 103, 0.34)',
  chipActiveFg: '#4A2A1C',
  pageBackground: '#F3E4CE',
  meritPop: '#9E2B25',
}

export function createJourneyLightStyle(): ArtStyleDefinition {
  return createProcStyle({
    id: 'journey-light',
    name: '风之旅人',
    description: '风之旅人式极简沙丘光影、暖金逆光与猩红围巾符文',
    vibeTag: '极简光影',
    paletteStrip: ['#D8A267', '#BF6736', '#9E2B25', '#F3E4CE'],
    uiTone: 'light',
    defaultSubPalette: 'dawnSand',
    subPalettes: [
      {
        id: 'dawnSand',
        name: '晨沙金晖',
        swatch: '#D8A267',
        colors: ['#D8A267', '#BF6736', '#F3E4CE'],
        uiTheme: DAWN_THEME,
        uiTone: 'light',
      },
      {
        id: 'duskCinnabar',
        name: '暮色朱砂',
        swatch: '#9E2B25',
        colors: ['#BF6736', '#9E2B25', '#F3E4CE'],
        uiTheme: {
          ...DAWN_THEME,
          gold: '#9E2B25',
          pageBackground: '#E8C4A4',
          meritPop: '#9E2B25',
        },
        uiTone: 'light',
      },
      {
        id: 'peakSnow',
        name: '圣山暮雪',
        swatch: '#F3E4CE',
        colors: ['#F3E4CE', '#D8A267', '#9E2B25'],
        uiTheme: {
          ...DAWN_THEME,
          ink: '#3A342E',
          inkSoft: 'rgba(58, 52, 46, 0.7)',
          gold: '#8A5A3A',
          pageBackground: '#EFE8DE',
          meritPop: '#8A5A3A',
        },
        uiTone: 'light',
      },
    ],
    uiTheme: DAWN_THEME,
    view: {
      fov: 35.5,
      position: [0.0, 0.2, 4.08],
      target: [0.0, 0.06, 0.0],
      modelQuaternion: styleQuaternion(-0.22, 0.36),
    },
    clearColor: 0xf3e4ce,
    outlineWidth: 0,
    fishFragment: JOURNEY_FISH_FRAGMENT,
    bgFragment: JOURNEY_BG_FRAGMENT,
  })
}
