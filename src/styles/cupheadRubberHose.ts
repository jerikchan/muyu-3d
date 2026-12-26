import { createProcStyle, styleQuaternion } from './procCommon'
import {
  CUPHEAD_BG_FRAGMENT,
  CUPHEAD_FISH_FRAGMENT,
  CUPHEAD_FISH_VERTEX,
  CUPHEAD_POST_FRAGMENT,
} from './cupheadRubberHoseShaders'
import type { ArtStyleDefinition, StyleUiTheme } from './types'

const CUP_THEME: StyleUiTheme = {
  ink: '#1D1B1A',
  inkSoft: 'rgba(29, 27, 26, 0.7)',
  gold: '#C82834',
  panel: 'rgba(244, 223, 176, 0.9)',
  panelBorder: 'rgba(200, 40, 52, 0.28)',
  chip: 'rgba(255, 255, 255, 0.32)',
  chipActiveBg: 'rgba(200, 40, 52, 0.22)',
  chipActiveFg: '#1D1B1A',
  pageBackground: '#F4DFB0',
  meritPop: '#C82834',
}

export function createCupheadRubberHoseStyle(): ArtStyleDefinition {
  return createProcStyle({
    id: 'cuphead-rubber-hose',
    name: '茶杯头',
    description: '茶杯头式 1930 年代橡皮管赛璐璐、粗墨线与暖水彩远景',
    vibeTag: '橡皮管老动画',
    paletteStrip: ['#C82834', '#2E5B9A', '#F4DFB0', '#1D1B1A'],
    uiTone: 'light',
    defaultSubPalette: 'cupRed',
    subPalettes: [
      {
        id: 'cupRed',
        name: '茶杯红',
        swatch: '#C82834',
        colors: ['#C82834', '#F4DFB0', '#1D1B1A'],
        uiTheme: CUP_THEME,
        uiTone: 'light',
      },
      {
        id: 'inkwellBlue',
        name: '墨水蓝',
        swatch: '#2E5B9A',
        colors: ['#2E5B9A', '#F4DFB0', '#1D1B1A'],
        uiTheme: {
          ...CUP_THEME,
          gold: '#2E5B9A',
          chipActiveBg: 'rgba(46, 91, 154, 0.22)',
          meritPop: '#2E5B9A',
        },
        uiTone: 'light',
      },
      {
        id: 'celCream',
        name: '胶片米',
        swatch: '#F4DFB0',
        colors: ['#F4DFB0', '#C82834', '#2E5B9A'],
        uiTheme: {
          ...CUP_THEME,
          gold: '#8A6A32',
          chipActiveBg: 'rgba(244, 223, 176, 0.55)',
          meritPop: '#C82834',
        },
        uiTone: 'light',
      },
    ],
    uiTheme: CUP_THEME,
    view: {
      fov: 35.5,
      position: [0.04, 0.22, 4.02],
      target: [0.0, 0.06, 0.0],
      modelQuaternion: styleQuaternion(-0.2, 0.4),
    },
    clearColor: 0xf4dfb0,
    outlineWidth: 0.018,
    fishVertex: CUPHEAD_FISH_VERTEX,
    fishFragment: CUPHEAD_FISH_FRAGMENT,
    bgFragment: CUPHEAD_BG_FRAGMENT,
    post: { fragmentShader: CUPHEAD_POST_FRAGMENT },
  })
}
