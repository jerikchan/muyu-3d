import { createProcStyle, styleQuaternion } from './procCommon'
import { OBRA_BG_FRAGMENT, OBRA_FISH_FRAGMENT, OBRA_POST_FRAGMENT } from './obraDinnShaders'
import type { ArtStyleDefinition, StyleUiTheme } from './types'

const PAPER_THEME: StyleUiTheme = {
  ink: '#1C1E1B',
  inkSoft: 'rgba(28, 30, 27, 0.7)',
  gold: '#64665C',
  panel: 'rgba(239, 239, 226, 0.92)',
  panelBorder: 'rgba(28, 30, 27, 0.22)',
  chip: 'rgba(255, 255, 255, 0.4)',
  chipActiveBg: 'rgba(28, 30, 27, 0.12)',
  chipActiveFg: '#1C1E1B',
  pageBackground: '#EFEFE2',
  meritPop: '#1C1E1B',
}

export function createObraDinn1BitStyle(): ArtStyleDefinition {
  return createProcStyle({
    id: 'obra-dinn-1bit',
    name: '奥伯拉丁',
    description: '奥伯拉丁式 1-Bit 双色点阵抖动与锐利剪影',
    vibeTag: '1-Bit 点阵',
    paletteStrip: ['#EFEFE2', '#C4C4B4', '#64665C', '#1C1E1B'],
    uiTone: 'light',
    defaultSubPalette: 'parchment',
    subPalettes: [
      {
        id: 'parchment',
        name: '经典羊皮纸',
        swatch: '#EFEFE2',
        colors: ['#EFEFE2', '#1C1E1B', '#64665C'],
        uiTheme: PAPER_THEME,
        uiTone: 'light',
      },
      {
        id: 'amberTerm',
        name: '琥珀终端',
        swatch: '#E8A43A',
        colors: ['#FFB84A', '#1E1004', '#8A5A18'],
        uiTheme: {
          ink: '#FFD089',
          inkSoft: 'rgba(255, 208, 137, 0.74)',
          gold: '#FFB84A',
          panel: 'rgba(28, 14, 4, 0.86)',
          panelBorder: 'rgba(255, 184, 74, 0.28)',
          chip: 'rgba(255, 184, 74, 0.08)',
          chipActiveBg: 'rgba(255, 184, 74, 0.22)',
          chipActiveFg: '#FFE2A8',
          pageBackground: '#1A0E04',
          meritPop: '#FFB84A',
        },
        uiTone: 'dark',
      },
      {
        id: 'greenPhosphor',
        name: '复古青磷',
        swatch: '#6BE07A',
        colors: ['#6BE07A', '#041208', '#2A6A32'],
        uiTheme: {
          ink: '#C8F5CC',
          inkSoft: 'rgba(200, 245, 204, 0.74)',
          gold: '#6BE07A',
          panel: 'rgba(4, 16, 8, 0.86)',
          panelBorder: 'rgba(107, 224, 122, 0.28)',
          chip: 'rgba(107, 224, 122, 0.08)',
          chipActiveBg: 'rgba(107, 224, 122, 0.22)',
          chipActiveFg: '#D8F8DC',
          pageBackground: '#041208',
          meritPop: '#6BE07A',
        },
        uiTone: 'dark',
      },
    ],
    uiTheme: PAPER_THEME,
    view: {
      fov: 35.5,
      position: [0.0, 0.22, 4.0],
      target: [0.0, 0.06, 0.0],
      modelQuaternion: styleQuaternion(-0.16, 0.34),
    },
    clearColor: 0xefefe2,
    outlineWidth: 0.012,
    fishFragment: OBRA_FISH_FRAGMENT,
    bgFragment: OBRA_BG_FRAGMENT,
    post: { fragmentShader: OBRA_POST_FRAGMENT },
  })
}
