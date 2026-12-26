import { createProcStyle, styleQuaternion } from './procCommon'
import { HADES_BG_FRAGMENT, HADES_FISH_FRAGMENT } from './hadesImpastoShaders'
import type { ArtStyleDefinition, StyleUiTheme } from './types'

const STYX_THEME: StyleUiTheme = {
  ink: '#F3E6D4',
  inkSoft: 'rgba(243, 230, 212, 0.74)',
  gold: '#E8A94B',
  panel: 'rgba(24, 16, 22, 0.86)',
  panelBorder: 'rgba(217, 52, 43, 0.32)',
  chip: 'rgba(255, 255, 255, 0.08)',
  chipActiveBg: 'rgba(217, 52, 43, 0.28)',
  chipActiveFg: '#F8E6D0',
  pageBackground: '#181016',
  meritPop: '#E8A94B',
}

export function createHadesImpastoStyle(): ArtStyleDefinition {
  return createProcStyle({
    id: 'hades-impasto',
    name: '哈迪斯厚涂',
    description: '哈迪斯式美漫重黑影、硬边描线与冥府撞色轮廓光',
    vibeTag: '美漫厚涂',
    paletteStrip: ['#D9342B', '#E8A94B', '#31B889', '#181016'],
    uiTone: 'dark',
    defaultSubPalette: 'styxCrimson',
    subPalettes: [
      {
        id: 'styxCrimson',
        name: '冥府猩红',
        swatch: '#D9342B',
        colors: ['#D9342B', '#E8A94B', '#181016'],
        uiTheme: STYX_THEME,
        uiTone: 'dark',
      },
      {
        id: 'tartarusJade',
        name: '冥河翠焰',
        swatch: '#31B889',
        colors: ['#31B889', '#E8A94B', '#181016'],
        uiTheme: {
          ...STYX_THEME,
          gold: '#31B889',
          panelBorder: 'rgba(49, 184, 137, 0.32)',
          chipActiveBg: 'rgba(49, 184, 137, 0.26)',
          meritPop: '#31B889',
        },
        uiTone: 'dark',
      },
      {
        id: 'olympusGold',
        name: '奥林金辉',
        swatch: '#E8A94B',
        colors: ['#E8A94B', '#D9342B', '#181016'],
        uiTheme: {
          ...STYX_THEME,
          gold: '#E8A94B',
          panelBorder: 'rgba(232, 169, 75, 0.32)',
          chipActiveBg: 'rgba(232, 169, 75, 0.26)',
        },
        uiTone: 'dark',
      },
    ],
    uiTheme: STYX_THEME,
    view: {
      fov: 35.5,
      position: [0.06, 0.22, 4.04],
      target: [0.0, 0.06, 0.0],
      modelQuaternion: styleQuaternion(-0.22, 0.42),
    },
    clearColor: 0x181016,
    outlineWidth: 0.016,
    fishFragment: HADES_FISH_FRAGMENT,
    bgFragment: HADES_BG_FRAGMENT,
  })
}
