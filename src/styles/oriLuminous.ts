import { createProcStyle, styleQuaternion } from './procCommon'
import { ORI_BG_FRAGMENT, ORI_FISH_FRAGMENT } from './oriLuminousShaders'
import type { ArtStyleDefinition, StyleUiTheme } from './types'

const GROVE_THEME: StyleUiTheme = {
  ink: '#E7F7F2',
  inkSoft: 'rgba(231, 247, 242, 0.74)',
  gold: '#F0B85A',
  panel: 'rgba(12, 36, 34, 0.82)',
  panelBorder: 'rgba(47, 169, 179, 0.32)',
  chip: 'rgba(255, 255, 255, 0.08)',
  chipActiveBg: 'rgba(47, 169, 179, 0.28)',
  chipActiveFg: '#E7F7F2',
  pageBackground: '#12332F',
  meritPop: '#F0B85A',
}

export function createOriLuminousStyle(): ArtStyleDefinition {
  return createProcStyle({
    id: 'ori-luminous',
    name: '奥日微光',
    description: '奥日式发光手绘密林、体积光束与灵火轮廓',
    vibeTag: '发光手绘',
    paletteStrip: ['#CBF5EE', '#2FA9B3', '#1B5D55', '#F0B85A'],
    uiTone: 'dark',
    defaultSubPalette: 'spiritGrove',
    subPalettes: [
      {
        id: 'spiritGrove',
        name: '灵林微光',
        swatch: '#2FA9B3',
        colors: ['#CBF5EE', '#2FA9B3', '#F0B85A'],
        uiTheme: GROVE_THEME,
        uiTone: 'dark',
      },
      {
        id: 'fireflyHollow',
        name: '萤火秘境',
        swatch: '#F0B85A',
        colors: ['#F0B85A', '#2FA9B3', '#1B5D55'],
        uiTheme: {
          ...GROVE_THEME,
          gold: '#F0B85A',
          chipActiveBg: 'rgba(240, 184, 90, 0.26)',
        },
        uiTone: 'dark',
      },
      {
        id: 'abyssPool',
        name: '幽蓝深潭',
        swatch: '#1B5D55',
        colors: ['#7EB8D4', '#1B4A62', '#0B1C28'],
        uiTheme: {
          ...GROVE_THEME,
          gold: '#8EC4DC',
          panel: 'rgba(8, 20, 32, 0.84)',
          panelBorder: 'rgba(80, 140, 180, 0.32)',
          chipActiveBg: 'rgba(80, 140, 180, 0.28)',
          pageBackground: '#0B1C28',
          meritPop: '#8EC4DC',
        },
        uiTone: 'dark',
      },
    ],
    uiTheme: GROVE_THEME,
    view: {
      fov: 35.5,
      position: [0.02, 0.22, 4.02],
      target: [0.0, 0.06, 0.0],
      modelQuaternion: styleQuaternion(-0.2, 0.4),
    },
    clearColor: 0x12332f,
    outlineWidth: 0.009,
    fishFragment: ORI_FISH_FRAGMENT,
    bgFragment: ORI_BG_FRAGMENT,
  })
}
