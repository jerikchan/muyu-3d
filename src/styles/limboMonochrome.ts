import { createProcStyle, styleQuaternion } from './procCommon'
import {
  LIMBO_BG_FRAGMENT,
  LIMBO_FISH_FRAGMENT,
  LIMBO_POST_FRAGMENT,
} from './limboMonochromeShaders'
import type { ArtStyleDefinition, StyleUiTheme } from './types'

const FOG_THEME: StyleUiTheme = {
  ink: '#E4E4E4',
  inkSoft: 'rgba(228, 228, 228, 0.72)',
  gold: '#969696',
  panel: 'rgba(18, 18, 18, 0.86)',
  panelBorder: 'rgba(150, 150, 150, 0.28)',
  chip: 'rgba(255, 255, 255, 0.08)',
  chipActiveBg: 'rgba(228, 228, 228, 0.16)',
  chipActiveFg: '#E4E4E4',
  pageBackground: '#090909',
  meritPop: '#E4E4E4',
}

export function createLimboMonochromeStyle(): ArtStyleDefinition {
  return createProcStyle({
    id: 'limbo-monochrome',
    name: '地狱边境',
    description: '地狱边境式四阶黑白剪影、逆光银雾与重度暗角',
    vibeTag: '黑白剪影',
    paletteStrip: ['#E4E4E4', '#969696', '#4A4A4A', '#090909'],
    uiTone: 'dark',
    defaultSubPalette: 'fogWhite',
    subPalettes: [
      {
        id: 'fogWhite',
        name: '雾白',
        swatch: '#E4E4E4',
        colors: ['#E4E4E4', '#969696', '#090909'],
        uiTheme: FOG_THEME,
        uiTone: 'dark',
      },
      {
        id: 'charcoal',
        name: '炭灰',
        swatch: '#4A4A4A',
        colors: ['#4A4A4A', '#090909', '#969696'],
        uiTheme: {
          ...FOG_THEME,
          pageBackground: '#050505',
          gold: '#4A4A4A',
        },
        uiTone: 'dark',
      },
      {
        id: 'mistGrey',
        name: '雾灰',
        swatch: '#969696',
        colors: ['#969696', '#E4E4E4', '#4A4A4A'],
        uiTheme: {
          ink: '#1A1A1A',
          inkSoft: 'rgba(26, 26, 26, 0.7)',
          gold: '#4A4A4A',
          panel: 'rgba(228, 228, 228, 0.9)',
          panelBorder: 'rgba(74, 74, 74, 0.22)',
          chip: 'rgba(255, 255, 255, 0.4)',
          chipActiveBg: 'rgba(74, 74, 74, 0.16)',
          chipActiveFg: '#1A1A1A',
          pageBackground: '#C8C8C8',
          meritPop: '#1A1A1A',
        },
        uiTone: 'light',
      },
    ],
    uiTheme: FOG_THEME,
    view: {
      fov: 35.5,
      position: [0.0, 0.2, 4.08],
      target: [0.0, 0.06, 0.0],
      modelQuaternion: styleQuaternion(-0.16, 0.3),
    },
    clearColor: 0x090909,
    outlineWidth: 0.01,
    fishFragment: LIMBO_FISH_FRAGMENT,
    bgFragment: LIMBO_BG_FRAGMENT,
    post: { fragmentShader: LIMBO_POST_FRAGMENT },
  })
}
