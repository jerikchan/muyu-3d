import * as THREE from 'three'
import { applyMaterialPreset, type MaterialId } from '../core-3d/materials'
import { applyStudioLighting, type StudioLighting } from '../core-3d/lighting'
import { MeritParticles } from '../muyu/particles'
import type { ArtStyleDefinition, BackdropHandle, SubPalette, TapContext } from './types'

const MATERIAL_IDS: Record<string, MaterialId> = {
  rosewood: 'rosewood',
  jade: 'jade',
  gold: 'gold',
}

export function createStudioPbrStyle(): ArtStyleDefinition {
  let lighting: StudioLighting | null = null
  let particles: MeritParticles | null = null
  let sceneRef: THREE.Scene | null = null

  return {
    id: 'studio-pbr',
    name: '写实 PBR',
    description: '工作室光照下的檀木、白玉与鎏金',
    vibeTag: '写实光影',
    paletteStrip: ['#EFE8DC', '#8C3A2A', '#F3EAD8', '#D4AE55'],
    uiTone: 'light',
    defaultSubPalette: 'rosewood',
    subPalettes: [
      { id: 'rosewood', name: '檀木', swatch: '#8C3A2A' },
      { id: 'jade', name: '白玉', swatch: '#F3EAD8' },
      { id: 'gold', name: '鎏金', swatch: '#D4AE55' },
    ],
    uiTheme: {
      ink: '#3b3228',
      inkSoft: 'rgba(59, 50, 40, 0.62)',
      gold: '#b0893e',
      panel: 'rgba(255, 250, 242, 0.78)',
      panelBorder: 'rgba(90, 70, 42, 0.12)',
      chip: 'rgba(255, 255, 255, 0.55)',
      chipActiveBg: '#3b3228',
      chipActiveFg: '#f7efe3',
      pageBackground: '#efe8dc',
      meritPop: '#a67c2d',
    },
    view: {
      fov: 35.5,
      position: [0.22, 0.24, 4.15],
      target: [0, 0.06, 0],
    },
    configureRenderer: (renderer) => {
      renderer.outputColorSpace = THREE.SRGBColorSpace
      renderer.toneMapping = THREE.ACESFilmicToneMapping
      renderer.toneMappingExposure = 1.0
      renderer.shadowMap.enabled = true
      renderer.shadowMap.type = THREE.PCFSoftShadowMap
      renderer.setClearColor(0x000000, 0)
    },
    createMaterial: (mesh, subPalette: SubPalette) => {
      const presetId = MATERIAL_IDS[subPalette.id] ?? 'rosewood'
      const isCavity = mesh.name.toLowerCase().includes('cavity')
      mesh.castShadow = !isCavity
      mesh.receiveShadow = true
      // applyMaterialPreset assigns both meshes; return the matching material.
      const root = mesh.parent ?? mesh
      applyMaterialPreset(root, presetId)
      return (isCavity
        ? (mesh.material as THREE.Material)
        : (mesh.material as THREE.Material))
    },
    createBackdrop: (scene, _camera, renderer) => {
      sceneRef = scene
      lighting = applyStudioLighting(scene, renderer)
      particles = new MeritParticles(scene)
      scene.background = null

      const handle: BackdropHandle = {
        update: (dt) => {
          particles?.update(dt)
        },
        resize: () => undefined,
        dispose: () => {
          lighting?.dispose()
          lighting = null
          particles?.dispose()
          particles = null
          scene.environment = null
          sceneRef = null
        },
      }
      return handle
    },
    onTap: (ctx: TapContext) => {
      particles?.spawn(ctx.point.clone().add(new THREE.Vector3(0, 0.08, 0)))
    },
    update: () => undefined,
    dispose: () => {
      lighting?.dispose()
      lighting = null
      particles?.dispose()
      particles = null
      if (sceneRef) {
        sceneRef.environment = null
      }
      sceneRef = null
    },
  }
}
