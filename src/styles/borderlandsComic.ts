import { createProcStyle, styleQuaternion } from './procCommon'
import { BORDERLANDS_BG_FRAGMENT, BORDERLANDS_FISH_FRAGMENT } from './borderlandsComicShaders'
import type { ArtStyleDefinition, StyleUiTheme } from './types'

const VAULT_THEME: StyleUiTheme = {
  ink: '#F8E8B0',
  inkSoft: 'rgba(248, 232, 176, 0.74)',
  gold: '#F2B705',
  panel: 'rgba(22, 20, 18, 0.88)',
  panelBorder: 'rgba(242, 183, 5, 0.34)',
  chip: 'rgba(255, 255, 255, 0.08)',
  chipActiveBg: 'rgba(242, 183, 5, 0.28)',
  chipActiveFg: '#161412',
  pageBackground: '#161412',
  meritPop: '#F2B705',
}

export function createBorderlandsComicStyle(): ArtStyleDefinition {
  return createProcStyle({
    id: 'borderlands-comic',
    name: '无主之地3',
    description: '无主之地3式粗黑描边、阴影排线与黄红青撞色',
    vibeTag: '粗线排线漫画',
    paletteStrip: ['#F2B705', '#D92B3A', '#199EC7', '#161412'],
    uiTone: 'dark',
    defaultSubPalette: 'vaultGold',
    subPalettes: [
      {
        id: 'vaultGold',
        name: '秘藏黄',
        swatch: '#F2B705',
        colors: ['#F2B705', '#D92B3A', '#161412'],
        uiTheme: VAULT_THEME,
        uiTone: 'dark',
      },
      {
        id: 'sirenCyan',
        name: '霓虹青',
        swatch: '#199EC7',
        colors: ['#199EC7', '#F2B705', '#161412'],
        uiTheme: {
          ...VAULT_THEME,
          gold: '#199EC7',
          chipActiveBg: 'rgba(25, 158, 199, 0.28)',
          chipActiveFg: '#F4FBFF',
          meritPop: '#199EC7',
        },
        uiTone: 'dark',
      },
      {
        id: 'psychoRed',
        name: '涂鸦红',
        swatch: '#D92B3A',
        colors: ['#D92B3A', '#F2B705', '#161412'],
        uiTheme: {
          ...VAULT_THEME,
          gold: '#D92B3A',
          chipActiveBg: 'rgba(217, 43, 58, 0.28)',
          chipActiveFg: '#F8E8B0',
          meritPop: '#D92B3A',
        },
        uiTone: 'dark',
      },
    ],
    uiTheme: VAULT_THEME,
    view: {
      fov: 35.5,
      position: [0.08, 0.22, 4.0],
      target: [0.0, 0.06, 0.0],
      modelQuaternion: styleQuaternion(-0.24, 0.46),
    },
    clearColor: 0x161412,
    outlineWidth: 0.02,
    fishFragment: BORDERLANDS_FISH_FRAGMENT,
    bgFragment: BORDERLANDS_BG_FRAGMENT,
  })
}
