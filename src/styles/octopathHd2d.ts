import { createProcStyle, styleQuaternion } from './procCommon'
import {
  OCTOPATH_BG_FRAGMENT,
  OCTOPATH_FISH_FRAGMENT,
  OCTOPATH_POST_FRAGMENT,
} from './octopathHd2dShaders'
import type { ArtStyleDefinition, StyleUiTheme } from './types'

const LANTERN_THEME: StyleUiTheme = {
  ink: '#F4E6C8',
  inkSoft: 'rgba(244, 230, 200, 0.74)',
  gold: '#E8AE4C',
  panel: 'rgba(38, 30, 25, 0.86)',
  panelBorder: 'rgba(232, 174, 76, 0.3)',
  chip: 'rgba(255, 255, 255, 0.08)',
  chipActiveBg: 'rgba(232, 174, 76, 0.26)',
  chipActiveFg: '#F8E7B8',
  pageBackground: '#261E19',
  meritPop: '#E8AE4C',
}

export function createOctopathHd2dStyle(): ArtStyleDefinition {
  return createProcStyle({
    id: 'octopath-hd2d',
    name: '歧路旅人2',
    description: '歧路旅人2式 HD-2D 像素、暖金体积光与移轴景深',
    vibeTag: 'HD-2D 景深',
    paletteStrip: ['#E8AE4C', '#7A4C2E', '#4A778E', '#261E19'],
    uiTone: 'dark',
    defaultSubPalette: 'lanternGold',
    subPalettes: [
      {
        id: 'lanternGold',
        name: '灯火金',
        swatch: '#E8AE4C',
        colors: ['#E8AE4C', '#7A4C2E', '#261E19'],
        uiTheme: LANTERN_THEME,
        uiTone: 'dark',
      },
      {
        id: 'harborSlate',
        name: '湖影青',
        swatch: '#4A778E',
        colors: ['#4A778E', '#E8AE4C', '#261E19'],
        uiTheme: {
          ...LANTERN_THEME,
          gold: '#8EB4C4',
          chipActiveBg: 'rgba(74, 119, 142, 0.28)',
          meritPop: '#8EB4C4',
          pageBackground: '#1A242C',
        },
        uiTone: 'dark',
      },
      {
        id: 'duskSepia',
        name: '暮霭棕',
        swatch: '#7A4C2E',
        colors: ['#7A4C2E', '#E8AE4C', '#261E19'],
        uiTheme: {
          ...LANTERN_THEME,
          gold: '#C4844A',
          meritPop: '#E8AE4C',
        },
        uiTone: 'dark',
      },
    ],
    uiTheme: LANTERN_THEME,
    view: {
      fov: 34,
      position: [0.04, 0.28, 4.1],
      target: [0.0, 0.06, 0.0],
      modelQuaternion: styleQuaternion(-0.22, 0.38),
    },
    clearColor: 0x261e19,
    outlineWidth: 0.01,
    fishFragment: OCTOPATH_FISH_FRAGMENT,
    bgFragment: OCTOPATH_BG_FRAGMENT,
    post: { fragmentShader: OCTOPATH_POST_FRAGMENT },
  })
}
