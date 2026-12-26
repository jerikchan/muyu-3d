import { createProcStyle, styleQuaternion } from './procCommon'
import { FIREWATCH_BG_FRAGMENT, FIREWATCH_FISH_FRAGMENT } from './firewatchLowpolyShaders'
import type { ArtStyleDefinition, StyleUiTheme } from './types'

const SUNSET_THEME: StyleUiTheme = {
  ink: '#F8E6C8',
  inkSoft: 'rgba(248, 230, 200, 0.74)',
  gold: '#F5A83D',
  panel: 'rgba(43, 24, 34, 0.86)',
  panelBorder: 'rgba(245, 168, 61, 0.3)',
  chip: 'rgba(255, 255, 255, 0.08)',
  chipActiveBg: 'rgba(245, 168, 61, 0.26)',
  chipActiveFg: '#F8E6C8',
  pageBackground: '#2B1822',
  meritPop: '#F5A83D',
}

export function createFirewatchLowpolyStyle(): ArtStyleDefinition {
  return createProcStyle({
    id: 'firewatch-lowpoly',
    name: '看火人',
    description: '看火人式暖调低多边形、丝网山脊与琥珀落日薄雾',
    vibeTag: '暖调低多边形',
    paletteStrip: ['#F5A83D', '#DF5831', '#6E2B42', '#2B1822'],
    uiTone: 'dark',
    defaultSubPalette: 'sunsetGold',
    subPalettes: [
      {
        id: 'sunsetGold',
        name: '落日金',
        swatch: '#F5A83D',
        colors: ['#F5A83D', '#DF5831', '#2B1822'],
        uiTheme: SUNSET_THEME,
        uiTone: 'dark',
      },
      {
        id: 'wildfire',
        name: '林火橘',
        swatch: '#DF5831',
        colors: ['#DF5831', '#F5A83D', '#6E2B42'],
        uiTheme: {
          ...SUNSET_THEME,
          gold: '#DF5831',
          chipActiveBg: 'rgba(223, 88, 49, 0.26)',
          meritPop: '#F5A83D',
        },
        uiTone: 'dark',
      },
      {
        id: 'duskPlum',
        name: '暮霭绛',
        swatch: '#6E2B42',
        colors: ['#6E2B42', '#DF5831', '#2B1822'],
        uiTheme: {
          ...SUNSET_THEME,
          gold: '#C46A78',
          pageBackground: '#1C1018',
        },
        uiTone: 'dark',
      },
    ],
    uiTheme: SUNSET_THEME,
    view: {
      fov: 35.5,
      position: [0.02, 0.24, 4.05],
      target: [0.0, 0.06, 0.0],
      modelQuaternion: styleQuaternion(-0.22, 0.4),
    },
    clearColor: 0x2b1822,
    outlineWidth: 0,
    fishFragment: FIREWATCH_FISH_FRAGMENT,
    bgFragment: FIREWATCH_BG_FRAGMENT,
  })
}
