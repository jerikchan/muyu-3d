import { createProcStyle, styleQuaternion } from './procCommon'
import { MONUMENT_BG_FRAGMENT, MONUMENT_FISH_FRAGMENT } from './monumentIsometricShaders'
import type { ArtStyleDefinition, StyleUiTheme } from './types'

const CORAL_THEME: StyleUiTheme = {
  ink: '#3A4450',
  inkSoft: 'rgba(58, 68, 80, 0.7)',
  gold: '#DF6B74',
  panel: 'rgba(226, 232, 238, 0.9)',
  panelBorder: 'rgba(126, 123, 199, 0.28)',
  chip: 'rgba(255, 255, 255, 0.42)',
  chipActiveBg: 'rgba(223, 107, 116, 0.22)',
  chipActiveFg: '#3A4450',
  pageBackground: '#E2E8EE',
  meritPop: '#DF6B74',
}

export function createMonumentIsometricStyle(): ArtStyleDefinition {
  return createProcStyle({
    id: 'monument-isometric',
    name: '纪念碑谷',
    description: '纪念碑谷式马卡龙色块、三阶平面光与几何阶梯背景',
    vibeTag: '等距极简建筑',
    paletteStrip: ['#DF6B74', '#4BA8B0', '#7E7BC7', '#E2E8EE'],
    uiTone: 'light',
    defaultSubPalette: 'coralArch',
    subPalettes: [
      {
        id: 'coralArch',
        name: '珊瑚粉',
        swatch: '#DF6B74',
        colors: ['#DF6B74', '#E2E8EE', '#7E7BC7'],
        uiTheme: CORAL_THEME,
        uiTone: 'light',
      },
      {
        id: 'aegeanTeal',
        name: '瓷海青',
        swatch: '#4BA8B0',
        colors: ['#4BA8B0', '#E2E8EE', '#7E7BC7'],
        uiTheme: {
          ...CORAL_THEME,
          gold: '#4BA8B0',
          chipActiveBg: 'rgba(75, 168, 176, 0.22)',
          meritPop: '#4BA8B0',
        },
        uiTone: 'light',
      },
      {
        id: 'twilightLilac',
        name: '暮空紫',
        swatch: '#7E7BC7',
        colors: ['#7E7BC7', '#E2E8EE', '#DF6B74'],
        uiTheme: {
          ...CORAL_THEME,
          gold: '#7E7BC7',
          chipActiveBg: 'rgba(126, 123, 199, 0.22)',
          meritPop: '#7E7BC7',
        },
        uiTone: 'light',
      },
    ],
    uiTheme: CORAL_THEME,
    view: {
      fov: 28,
      position: [1.55, 1.35, 2.55],
      target: [0.0, 0.06, 0.0],
      modelQuaternion: styleQuaternion(-0.42, 0.78),
    },
    clearColor: 0xe2e8ee,
    outlineWidth: 0.004,
    fishFragment: MONUMENT_FISH_FRAGMENT,
    bgFragment: MONUMENT_BG_FRAGMENT,
  })
}
