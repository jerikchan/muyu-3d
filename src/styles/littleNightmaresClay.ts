import { createProcStyle, styleQuaternion } from './procCommon'
import { NIGHTMARES_BG_FRAGMENT, NIGHTMARES_FISH_FRAGMENT } from './littleNightmaresClayShaders'
import type { ArtStyleDefinition, StyleUiTheme } from './types'

const ATTIC_THEME: StyleUiTheme = {
  ink: '#E8F0F2',
  inkSoft: 'rgba(232, 240, 242, 0.74)',
  gold: '#EAB938',
  panel: 'rgba(15, 23, 27, 0.88)',
  panelBorder: 'rgba(93, 140, 156, 0.32)',
  chip: 'rgba(255, 255, 255, 0.08)',
  chipActiveBg: 'rgba(234, 185, 56, 0.24)',
  chipActiveFg: '#F8E8B8',
  pageBackground: '#0F171B',
  meritPop: '#EAB938',
}

export function createLittleNightmaresClayStyle(): ArtStyleDefinition {
  return createProcStyle({
    id: 'little-nightmares-clay',
    name: '小小梦魇2',
    description: '小小梦魇2式暗黑微缩定格、黏土哑光与顶光黄衣点睛',
    vibeTag: '暗黑微缩定格',
    paletteStrip: ['#EAB938', '#5D8C9C', '#2A404A', '#0F171B'],
    uiTone: 'dark',
    defaultSubPalette: 'raincoatYellow',
    subPalettes: [
      {
        id: 'raincoatYellow',
        name: '雨衣黄',
        swatch: '#EAB938',
        colors: ['#EAB938', '#5D8C9C', '#0F171B'],
        uiTheme: ATTIC_THEME,
        uiTone: 'dark',
      },
      {
        id: 'signalStatic',
        name: '静电蓝',
        swatch: '#5D8C9C',
        colors: ['#5D8C9C', '#EAB938', '#0F171B'],
        uiTheme: {
          ...ATTIC_THEME,
          gold: '#5D8C9C',
          chipActiveBg: 'rgba(93, 140, 156, 0.28)',
          meritPop: '#EAB938',
        },
        uiTone: 'dark',
      },
      {
        id: 'atticShadow',
        name: '暗室黑',
        swatch: '#0F171B',
        colors: ['#0F171B', '#2A404A', '#EAB938'],
        uiTheme: {
          ...ATTIC_THEME,
          pageBackground: '#080C0E',
          gold: '#C4A050',
        },
        uiTone: 'dark',
      },
    ],
    uiTheme: ATTIC_THEME,
    view: {
      fov: 34,
      position: [0.0, 0.42, 3.9],
      target: [0.0, 0.04, 0.0],
      modelQuaternion: styleQuaternion(-0.32, 0.28),
    },
    clearColor: 0x0f171b,
    outlineWidth: 0.007,
    fishFragment: NIGHTMARES_FISH_FRAGMENT,
    bgFragment: NIGHTMARES_BG_FRAGMENT,
  })
}
