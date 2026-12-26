import { createProcStyle, styleQuaternion } from './procCommon'
import { HOLLOW_BG_FRAGMENT, HOLLOW_FISH_FRAGMENT } from './hollowKnightGothicShaders'
import type { ArtStyleDefinition, StyleUiTheme } from './types'

const SOUL_THEME: StyleUiTheme = {
  ink: '#E4EAF0',
  inkSoft: 'rgba(228, 234, 240, 0.74)',
  gold: '#DF7E2E',
  panel: 'rgba(18, 28, 42, 0.86)',
  panelBorder: 'rgba(91, 127, 158, 0.32)',
  chip: 'rgba(255, 255, 255, 0.08)',
  chipActiveBg: 'rgba(223, 126, 46, 0.24)',
  chipActiveFg: '#E4EAF0',
  pageBackground: '#1F344D',
  meritPop: '#DF7E2E',
}

export function createHollowKnightGothicStyle(): ArtStyleDefinition {
  return createProcStyle({
    id: 'hollow-knight-gothic',
    name: '空洞骑士',
    description: '空洞骑士式手绘暗黑哥特、冷靛洞穴雾与暖橙点光',
    vibeTag: '手绘暗黑哥特',
    paletteStrip: ['#E4EAF0', '#5B7F9E', '#1F344D', '#DF7E2E'],
    uiTone: 'dark',
    defaultSubPalette: 'soulIvory',
    subPalettes: [
      {
        id: 'soulIvory',
        name: '魂火白',
        swatch: '#E4EAF0',
        colors: ['#E4EAF0', '#5B7F9E', '#1F344D'],
        uiTheme: SOUL_THEME,
        uiTone: 'dark',
      },
      {
        id: 'cityRain',
        name: '泪城蓝',
        swatch: '#5B7F9E',
        colors: ['#5B7F9E', '#E4EAF0', '#1F344D'],
        uiTheme: {
          ...SOUL_THEME,
          gold: '#5B7F9E',
          chipActiveBg: 'rgba(91, 127, 158, 0.28)',
          meritPop: '#E4EAF0',
        },
        uiTone: 'dark',
      },
      {
        id: 'infectionAmber',
        name: '感染橙',
        swatch: '#DF7E2E',
        colors: ['#DF7E2E', '#E4EAF0', '#1F344D'],
        uiTheme: {
          ...SOUL_THEME,
          gold: '#DF7E2E',
          pageBackground: '#241810',
          panel: 'rgba(28, 18, 12, 0.86)',
        },
        uiTone: 'dark',
      },
    ],
    uiTheme: SOUL_THEME,
    view: {
      fov: 35.5,
      position: [0.02, 0.22, 4.06],
      target: [0.0, 0.06, 0.0],
      modelQuaternion: styleQuaternion(-0.2, 0.36),
    },
    clearColor: 0x1f344d,
    outlineWidth: 0.009,
    fishFragment: HOLLOW_FISH_FRAGMENT,
    bgFragment: HOLLOW_BG_FRAGMENT,
  })
}
