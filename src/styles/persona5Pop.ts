import { createProcStyle, styleQuaternion } from './procCommon'
import {
  PERSONA_BG_FRAGMENT,
  PERSONA_FISH_FRAGMENT,
  PERSONA_POST_FRAGMENT,
} from './persona5PopShaders'
import type { ArtStyleDefinition, StyleUiTheme } from './types'

const RED_THEME: StyleUiTheme = {
  ink: '#FAF7F2',
  inkSoft: 'rgba(250, 247, 242, 0.74)',
  gold: '#E21836',
  panel: 'rgba(12, 7, 8, 0.88)',
  panelBorder: 'rgba(226, 24, 54, 0.38)',
  chip: 'rgba(255, 255, 255, 0.08)',
  chipActiveBg: 'rgba(226, 24, 54, 0.32)',
  chipActiveFg: '#FAF7F2',
  pageBackground: '#0C0708',
  meritPop: '#E21836',
}

export function createPersona5PopStyle(): ArtStyleDefinition {
  return createProcStyle({
    id: 'persona5-pop',
    name: '女神异闻录5',
    description: '女神异闻录5式怪盗红黑纸白撞色、半调网点与速度线',
    vibeTag: '波普漫画',
    paletteStrip: ['#E21836', '#EE96A4', '#FAF7F2', '#0C0708'],
    uiTone: 'dark',
    defaultSubPalette: 'phantomRed',
    subPalettes: [
      {
        id: 'phantomRed',
        name: '怪盗红',
        swatch: '#E21836',
        colors: ['#E21836', '#FAF7F2', '#0C0708'],
        uiTheme: RED_THEME,
        uiTone: 'dark',
      },
      {
        id: 'inkPaper',
        name: '墨纸黑白',
        swatch: '#0C0708',
        colors: ['#0C0708', '#FAF7F2', '#EE96A4'],
        uiTheme: {
          ...RED_THEME,
          gold: '#FAF7F2',
          chipActiveBg: 'rgba(250, 247, 242, 0.18)',
          meritPop: '#FAF7F2',
        },
        uiTone: 'dark',
      },
      {
        id: 'rosePop',
        name: '玫瑰粉',
        swatch: '#EE96A4',
        colors: ['#EE96A4', '#E21836', '#FAF7F2'],
        uiTheme: {
          ink: '#3A1820',
          inkSoft: 'rgba(58, 24, 32, 0.7)',
          gold: '#E21836',
          panel: 'rgba(250, 247, 242, 0.9)',
          panelBorder: 'rgba(238, 150, 164, 0.4)',
          chip: 'rgba(255, 255, 255, 0.4)',
          chipActiveBg: 'rgba(238, 150, 164, 0.32)',
          chipActiveFg: '#3A1820',
          pageBackground: '#FAF7F2',
          meritPop: '#E21836',
        },
        uiTone: 'light',
      },
    ],
    uiTheme: RED_THEME,
    view: {
      fov: 36,
      position: [0.1, 0.2, 3.98],
      target: [0.0, 0.06, 0.0],
      modelQuaternion: styleQuaternion(-0.26, 0.48),
    },
    clearColor: 0x0c0708,
    outlineWidth: 0.015,
    fishFragment: PERSONA_FISH_FRAGMENT,
    bgFragment: PERSONA_BG_FRAGMENT,
    post: { fragmentShader: PERSONA_POST_FRAGMENT },
  })
}
