import { createProcStyle, styleQuaternion } from './procCommon'
import { DISCO_BG_FRAGMENT, DISCO_FISH_FRAGMENT } from './discoOilShaders'
import type { ArtStyleDefinition, StyleUiTheme } from './types'

const FOG_THEME: StyleUiTheme = {
  ink: '#E8E0D0',
  inkSoft: 'rgba(232, 224, 208, 0.74)',
  gold: '#D49E3B',
  panel: 'rgba(36, 40, 42, 0.86)',
  panelBorder: 'rgba(77, 105, 122, 0.34)',
  chip: 'rgba(255, 255, 255, 0.08)',
  chipActiveBg: 'rgba(212, 158, 59, 0.24)',
  chipActiveFg: '#F0E6D0',
  pageBackground: '#333330',
  meritPop: '#D49E3B',
}

export function createDiscoOilStyle(): ArtStyleDefinition {
  return createProcStyle({
    id: 'disco-oil',
    name: '极乐迪斯科',
    description: '极乐迪斯科式刮刀油画厚涂、亚麻画布与海雾钠灯',
    vibeTag: '表现主义油画',
    paletteStrip: ['#B04230', '#4D697A', '#D49E3B', '#333330'],
    uiTone: 'dark',
    defaultSubPalette: 'martinaiseFog',
    subPalettes: [
      {
        id: 'martinaiseFog',
        name: '海雾蓝',
        swatch: '#4D697A',
        colors: ['#4D697A', '#D49E3B', '#333330'],
        uiTheme: FOG_THEME,
        uiTone: 'dark',
      },
      {
        id: 'revacholRust',
        name: '铁锈红',
        swatch: '#B04230',
        colors: ['#B04230', '#D49E3B', '#333330'],
        uiTheme: {
          ...FOG_THEME,
          gold: '#B04230',
          chipActiveBg: 'rgba(176, 66, 48, 0.26)',
          meritPop: '#D49E3B',
        },
        uiTone: 'dark',
      },
      {
        id: 'sodiumLamp',
        name: '灯晕黄',
        swatch: '#D49E3B',
        colors: ['#D49E3B', '#B04230', '#4D697A'],
        uiTheme: {
          ...FOG_THEME,
          gold: '#D49E3B',
          pageBackground: '#2A261C',
        },
        uiTone: 'dark',
      },
    ],
    uiTheme: FOG_THEME,
    view: {
      fov: 35.5,
      position: [0.06, 0.22, 4.04],
      target: [0.0, 0.06, 0.0],
      modelQuaternion: styleQuaternion(-0.2, 0.4),
    },
    clearColor: 0x333330,
    outlineWidth: 0,
    fishFragment: DISCO_FISH_FRAGMENT,
    bgFragment: DISCO_BG_FRAGMENT,
  })
}
