import { createProcStyle, styleQuaternion } from './procCommon'
import { GRIS_BG_FRAGMENT, GRIS_FISH_FRAGMENT } from './grisWatercolorShaders'
import type { ArtStyleDefinition, StyleUiTheme } from './types'

const ROSE_THEME: StyleUiTheme = {
  ink: '#424A56',
  inkSoft: 'rgba(66, 74, 86, 0.7)',
  gold: '#D98C96',
  panel: 'rgba(242, 236, 225, 0.9)',
  panelBorder: 'rgba(66, 74, 86, 0.16)',
  chip: 'rgba(255, 255, 255, 0.42)',
  chipActiveBg: 'rgba(217, 140, 150, 0.24)',
  chipActiveFg: '#424A56',
  pageBackground: '#F2ECE1',
  meritPop: '#C46A78',
}

export function createGrisWatercolorStyle(): ArtStyleDefinition {
  return createProcStyle({
    id: 'gris-watercolor',
    name: '格里斯水彩',
    description: '格里斯式通透水彩、极细几何线与棉纸留白',
    vibeTag: '通透水彩',
    paletteStrip: ['#D98C96', '#6AA8B8', '#F2ECE1', '#424A56'],
    uiTone: 'light',
    defaultSubPalette: 'roseWash',
    subPalettes: [
      {
        id: 'roseWash',
        name: '蔷薇水色',
        swatch: '#D98C96',
        colors: ['#D98C96', '#F2ECE1', '#424A56'],
        uiTheme: ROSE_THEME,
        uiTone: 'light',
      },
      {
        id: 'tealGeo',
        name: '澄青几何',
        swatch: '#6AA8B8',
        colors: ['#6AA8B8', '#F2ECE1', '#424A56'],
        uiTheme: {
          ...ROSE_THEME,
          gold: '#4E8A98',
          chipActiveBg: 'rgba(106, 168, 184, 0.24)',
          meritPop: '#4E8A98',
        },
        uiTone: 'light',
      },
      {
        id: 'duskPaper',
        name: '暮灰留白',
        swatch: '#424A56',
        colors: ['#424A56', '#F2ECE1', '#8A9098'],
        uiTheme: {
          ...ROSE_THEME,
          gold: '#5A6270',
          chipActiveBg: 'rgba(66, 74, 86, 0.16)',
          meritPop: '#5A6270',
        },
        uiTone: 'light',
      },
    ],
    uiTheme: ROSE_THEME,
    view: {
      fov: 35.5,
      position: [0.04, 0.2, 4.12],
      target: [0.0, 0.06, 0.0],
      modelQuaternion: styleQuaternion(-0.18, 0.32),
    },
    clearColor: 0xf2ece1,
    outlineWidth: 0.0055,
    outlineTransparent: true,
    fishFragment: GRIS_FISH_FRAGMENT,
    bgFragment: GRIS_BG_FRAGMENT,
  })
}
