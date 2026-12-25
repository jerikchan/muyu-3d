import * as THREE from 'three'
import {
  CEL_BG_FRAGMENT,
  CEL_BG_VERTEX,
  CEL_FISH_FRAGMENT,
  CEL_FISH_VERTEX,
} from './celBotwShaders'
import type {
  ArtStyleDefinition,
  BackdropHandle,
  StyleFrameState,
  SubPalette,
  TapContext,
} from './types'

const PALETTE_INDEX: Record<string, number> = {
  templeWood: 0,
  championCeladon: 1,
  shrineGold: 2,
}

function paletteIndex(id: string): number {
  return PALETTE_INDEX[id] ?? 0
}

function celDefaultQuaternion(): [number, number, number, number] {
  const pitch = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.22)
  const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.30)
  const quat = pitch.multiply(yaw)
  return [quat.x, quat.y, quat.z, quat.w]
}

export function createCelBotwStyle(): ArtStyleDefinition {
  let fishMaterial: THREE.ShaderMaterial | null = null
  let outlineMaterial: THREE.ShaderMaterial | null = null
  let backdrop: BackdropHandle | null = null
  let tapAge = -1
  let activePalette = 'templeWood'

  const ensureMaterials = (): void => {
    if (fishMaterial && outlineMaterial) {
      return
    }
    fishMaterial = new THREE.ShaderMaterial({
      vertexShader: CEL_FISH_VERTEX,
      fragmentShader: CEL_FISH_FRAGMENT,
      uniforms: {
        uMat: { value: paletteIndex(activePalette) },
        uOutline: { value: 0 },
        uTap: { value: -1 },
      },
      toneMapped: false,
    })
    outlineMaterial = new THREE.ShaderMaterial({
      vertexShader: CEL_FISH_VERTEX,
      fragmentShader: CEL_FISH_FRAGMENT,
      uniforms: {
        uMat: { value: paletteIndex(activePalette) },
        uOutline: { value: 0.016 },
        uTap: { value: -1 },
      },
      side: THREE.BackSide,
      toneMapped: false,
    })
  }

  const syncPalette = (subPalette: SubPalette): void => {
    activePalette = subPalette.id
    ensureMaterials()
    const index = paletteIndex(subPalette.id)
    if (fishMaterial) {
      fishMaterial.uniforms.uMat.value = index
    }
    if (outlineMaterial) {
      outlineMaterial.uniforms.uMat.value = index
    }
  }

  return {
    id: 'cel-botw',
    name: '旷野赛璐璐',
    description: '旷野之息式二阶赛璐璐、神庙符文与晨雾草地',
    vibeTag: '二阶赛璐璐',
    paletteStrip: ['#DDE8D0', '#C69D48', '#3778B5', '#4E7A3A'],
    uiTone: 'light',
    defaultSubPalette: 'templeWood',
    subPalettes: [
      { id: 'templeWood', name: '神庙古木', swatch: '#C69D48' },
      { id: 'championCeladon', name: '英杰青瓷', swatch: '#3778B5' },
      { id: 'shrineGold', name: '古神庙金', swatch: '#D4B15A' },
    ],
    uiTheme: {
      ink: '#2E3A24',
      inkSoft: 'rgba(78, 94, 60, 0.78)',
      gold: '#9A7426',
      panel: 'rgba(247, 246, 236, 0.86)',
      panelBorder: 'rgba(92, 110, 70, 0.35)',
      chip: 'rgba(255, 255, 255, 0.28)',
      chipActiveBg: 'rgba(198, 157, 72, 0.28)',
      chipActiveFg: '#3B4A2A',
      pageBackground: '#DDE8D0',
      meritPop: '#9A7426',
    },
    view: {
      fov: 35.5,
      position: [0.0, 0.14, 4.15],
      target: [0.0, 0.08, 0.0],
      modelQuaternion: celDefaultQuaternion(),
    },
    configureRenderer: (renderer) => {
      renderer.toneMapping = THREE.NoToneMapping
      renderer.toneMappingExposure = 1
      renderer.shadowMap.enabled = false
      renderer.setClearColor(0xdde8d0, 1)
      renderer.outputColorSpace = THREE.SRGBColorSpace
    },
    createMaterial: (mesh, subPalette) => {
      syncPalette(subPalette)
      mesh.castShadow = false
      mesh.receiveShadow = false
      return fishMaterial as THREE.ShaderMaterial
    },
    createOutline: (mesh) => {
      if (mesh.name.toLowerCase().includes('cavity')) {
        return null
      }
      ensureMaterials()
      const outline = new THREE.Mesh(mesh.geometry, outlineMaterial as THREE.ShaderMaterial)
      outline.name = 'CelOutline'
      outline.castShadow = false
      outline.receiveShadow = false
      outline.frustumCulled = false
      outline.raycast = () => undefined
      return outline
    },
    createBackdrop: (scene, _camera, renderer) => {
      const geometry = new THREE.PlaneGeometry(2, 2)
      const material = new THREE.ShaderMaterial({
        vertexShader: CEL_BG_VERTEX,
        fragmentShader: CEL_BG_FRAGMENT,
        uniforms: {
          uRes: { value: new THREE.Vector2(1, 1) },
          uTime: { value: 0 },
          uTap: { value: -1 },
          uFish: { value: new THREE.Vector2(0.5, 0.5) },
          uRingR: { value: 0.28 },
        },
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      })
      const quad = new THREE.Mesh(geometry, material)
      quad.name = 'CelBackdrop'
      quad.frustumCulled = false
      quad.renderOrder = -1000
      quad.raycast = () => undefined
      scene.add(quad)
      scene.background = null
      scene.environment = null
      scene.fog = null

      const size = renderer.getDrawingBufferSize(new THREE.Vector2())
      material.uniforms.uRes.value.copy(size)

      backdrop = {
        update: (_dt, elapsed) => {
          material.uniforms.uTime.value = elapsed
        },
        resize: () => {
          renderer.getDrawingBufferSize(material.uniforms.uRes.value as THREE.Vector2)
        },
        setTap: (age, fishUv, ringRadius) => {
          const tapU = age >= 0 && age < 1.1 ? age / 1.1 : -1
          material.uniforms.uTap.value = tapU
          material.uniforms.uFish.value.copy(fishUv)
          material.uniforms.uRingR.value = ringRadius
        },
        dispose: () => {
          scene.remove(quad)
          geometry.dispose()
          material.dispose()
        },
      }
      return backdrop
    },
    onTap: (_ctx: TapContext) => {
      tapAge = 0
    },
    update: (dt, _elapsed, state: StyleFrameState) => {
      if (tapAge >= 0) {
        tapAge += dt
        if (tapAge > 2.5) {
          tapAge = -1
        }
      }
      const shaderTap = tapAge >= 0 && tapAge < 2.5 ? tapAge : -1
      if (fishMaterial) {
        fishMaterial.uniforms.uTap.value = shaderTap
        fishMaterial.uniforms.uMat.value = paletteIndex(state.subPaletteId)
      }
      if (outlineMaterial) {
        outlineMaterial.uniforms.uTap.value = shaderTap
        outlineMaterial.uniforms.uMat.value = paletteIndex(state.subPaletteId)
      }
      backdrop?.update(dt, state.elapsed, state)
    },
    dispose: () => {
      backdrop?.dispose()
      backdrop = null
      fishMaterial?.dispose()
      outlineMaterial?.dispose()
      fishMaterial = null
      outlineMaterial = null
      tapAge = -1
    },
  }
}
