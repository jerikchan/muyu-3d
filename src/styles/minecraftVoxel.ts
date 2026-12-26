import { createProcStyle, styleQuaternion } from './procCommon'
import {
  MINECRAFT_BG_FRAGMENT,
  MINECRAFT_FISH_FRAGMENT,
  MINECRAFT_FISH_VERTEX,
} from './minecraftVoxelShaders'
import type { ArtStyleDefinition, StyleUiTheme } from './types'

const GRASS_THEME: StyleUiTheme = {
  ink: '#2A2418',
  inkSoft: 'rgba(42, 36, 24, 0.7)',
  gold: '#5D9B3A',
  panel: 'rgba(232, 220, 184, 0.9)',
  panelBorder: 'rgba(93, 155, 58, 0.32)',
  chip: 'rgba(255, 255, 255, 0.32)',
  chipActiveBg: 'rgba(93, 155, 58, 0.24)',
  chipActiveFg: '#2A2418',
  pageBackground: '#7EB4D8',
  meritPop: '#E57A28',
}

export function createMinecraftVoxelStyle(): ArtStyleDefinition {
  return createProcStyle({
    id: 'minecraft-voxel',
    name: '我的世界',
    description: '我的世界式 16×16 方块体素、阶梯光影与火把暖光',
    vibeTag: '方块体素',
    paletteStrip: ['#5D9B3A', '#8B5A2B', '#7444C4', '#E57A28'],
    uiTone: 'light',
    defaultSubPalette: 'grassBlock',
    subPalettes: [
      {
        id: 'grassBlock',
        name: '草方块',
        swatch: '#5D9B3A',
        colors: ['#5D9B3A', '#8B5A2B', '#E57A28'],
        uiTheme: GRASS_THEME,
        uiTone: 'light',
      },
      {
        id: 'netherTorch',
        name: '下界火把',
        swatch: '#E57A28',
        colors: ['#E57A28', '#7444C4', '#2A1820'],
        uiTheme: {
          ink: '#F4E0C8',
          inkSoft: 'rgba(244, 224, 200, 0.74)',
          gold: '#E57A28',
          panel: 'rgba(28, 16, 22, 0.86)',
          panelBorder: 'rgba(229, 122, 40, 0.32)',
          chip: 'rgba(255, 255, 255, 0.08)',
          chipActiveBg: 'rgba(229, 122, 40, 0.26)',
          chipActiveFg: '#F8E6C8',
          pageBackground: '#1A1018',
          meritPop: '#E57A28',
        },
        uiTone: 'dark',
      },
      {
        id: 'enchantPurple',
        name: '附魔紫',
        swatch: '#7444C4',
        colors: ['#7444C4', '#5D9B3A', '#E57A28'],
        uiTheme: {
          ...GRASS_THEME,
          gold: '#7444C4',
          chipActiveBg: 'rgba(116, 68, 196, 0.22)',
          meritPop: '#7444C4',
          pageBackground: '#3A2A58',
        },
        uiTone: 'light',
      },
    ],
    uiTheme: GRASS_THEME,
    view: {
      fov: 35.5,
      position: [0.08, 0.26, 4.0],
      target: [0.0, 0.06, 0.0],
      modelQuaternion: styleQuaternion(-0.28, 0.52),
    },
    clearColor: 0x7eb4d8,
    outlineWidth: 0.006,
    fishVertex: MINECRAFT_FISH_VERTEX,
    fishFragment: MINECRAFT_FISH_FRAGMENT,
    bgFragment: MINECRAFT_BG_FRAGMENT,
  })
}
