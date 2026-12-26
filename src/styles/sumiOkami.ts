import * as THREE from 'three'
import {
  ScreenQuad,
  createColorTarget,
  resizeTarget,
} from './screenQuad'
import {
  SUMI_BG_FRAGMENT,
  SUMI_BG_VERTEX,
  SUMI_FISH_FRAGMENT,
  SUMI_FISH_VERTEX,
  SUMI_PAPER_FRAGMENT,
  SUMI_PAPER_VERTEX,
} from './sumiOkamiShaders'
import type {
  ArtStyleDefinition,
  BackdropHandle,
  StyleFrameState,
  StyleRenderContext,
  StyleUiTheme,
  SubPalette,
  TapContext,
} from './types'

const PALETTE_INDEX: Record<string, number> = {
  washiPineSoot: 0,
  vermilionSeal: 1,
  celadonMist: 2,
}

const LIGHT_THEME: StyleUiTheme = {
  ink: '#1C1915',
  inkSoft: 'rgba(28, 25, 21, 0.68)',
  gold: '#C43628',
  panel: 'rgba(245, 238, 222, 0.88)',
  panelBorder: 'rgba(28, 25, 21, 0.16)',
  chip: 'rgba(255, 255, 255, 0.38)',
  chipActiveBg: 'rgba(196, 54, 40, 0.16)',
  chipActiveFg: '#1C1915',
  pageBackground: '#E5DCC7',
  meritPop: '#C43628',
}

function paletteIndex(id: string): number {
  return PALETTE_INDEX[id] ?? 0
}

function sumiQuaternion(): [number, number, number, number] {
  const pitch = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.28)
  const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.58)
  const quat = pitch.multiply(yaw)
  return [quat.x, quat.y, quat.z, quat.w]
}

export function createSumiOkamiStyle(): ArtStyleDefinition {
  let fishMaterial: THREE.ShaderMaterial | null = null
  let outlineMaterial: THREE.ShaderMaterial | null = null
  let paperMaterial: THREE.ShaderMaterial | null = null
  let backdrop: BackdropHandle | null = null
  let sceneTarget: THREE.WebGLRenderTarget | null = null
  let paperQuad: ScreenQuad | null = null
  let tapAge = -1
  let activePalette = 'washiPineSoot'

  const ensureMaterials = (): void => {
    if (fishMaterial && outlineMaterial && paperMaterial) {
      return
    }
    const uniforms = () => ({
      uMat: { value: paletteIndex(activePalette) },
      uOutline: { value: 0 },
      uTap: { value: -1 },
      uTime: { value: 0 },
    })
    fishMaterial = new THREE.ShaderMaterial({
      vertexShader: SUMI_FISH_VERTEX,
      fragmentShader: SUMI_FISH_FRAGMENT,
      uniforms: uniforms(),
      toneMapped: false,
    })
    outlineMaterial = new THREE.ShaderMaterial({
      vertexShader: SUMI_FISH_VERTEX,
      fragmentShader: SUMI_FISH_FRAGMENT,
      uniforms: {
        ...uniforms(),
        uOutline: { value: 0.014 },
      },
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    })
    paperMaterial = new THREE.ShaderMaterial({
      vertexShader: SUMI_PAPER_VERTEX,
      fragmentShader: SUMI_PAPER_FRAGMENT,
      uniforms: {
        tScene: { value: null },
        uRes: { value: new THREE.Vector2(1, 1) },
        uTime: { value: 0 },
        uMat: { value: paletteIndex(activePalette) },
      },
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    })
    paperQuad = new ScreenQuad(paperMaterial)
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
    if (paperMaterial) {
      paperMaterial.uniforms.uMat.value = index
    }
  }

  return {
    id: 'sumi-okami',
    name: '水墨写意',
    description: '大神式浮世绘水墨、宣纸纤维与朱砂印章',
    vibeTag: '浮世绘水墨',
    paletteStrip: ['#2E98E6', '#C43628', '#E5DCC7', '#1C1915'],
    uiTone: 'light',
    defaultSubPalette: 'washiPineSoot',
    subPalettes: [
      {
        id: 'washiPineSoot',
        name: '宣纸松烟',
        swatch: '#E5DCC7',
        colors: ['#E5DCC7', '#1C1915', '#C43628'],
        uiTheme: LIGHT_THEME,
        uiTone: 'light',
      },
      {
        id: 'vermilionSeal',
        name: '朱砂赤印',
        swatch: '#C43628',
        colors: ['#C43628', '#8C2A1C', '#D4AE55'],
        uiTheme: {
          ...LIGHT_THEME,
          gold: '#A83222',
          pageBackground: '#E8D3B8',
          meritPop: '#A83222',
        },
        uiTone: 'light',
      },
      {
        id: 'celadonMist',
        name: '青岚墨韵',
        swatch: '#4E8F96',
        colors: ['#D6E0DE', '#1A2929', '#2E98E6'],
        uiTheme: {
          ...LIGHT_THEME,
          ink: '#1A2929',
          inkSoft: 'rgba(26, 41, 41, 0.68)',
          gold: '#2E7A86',
          pageBackground: '#D6E0DE',
          meritPop: '#2E7A86',
        },
        uiTone: 'light',
      },
    ],
    uiTheme: LIGHT_THEME,
    view: {
      fov: 35.5,
      position: [0.05, 0.20, 4.1],
      target: [0.0, 0.06, 0.0],
      modelQuaternion: sumiQuaternion(),
    },
    configureRenderer: (renderer) => {
      renderer.toneMapping = THREE.NoToneMapping
      renderer.toneMappingExposure = 1
      renderer.shadowMap.enabled = false
      renderer.setClearColor(0xe5dcc7, 1)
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
      outline.name = 'SumiOutline'
      outline.castShadow = false
      outline.receiveShadow = false
      outline.frustumCulled = false
      outline.raycast = () => undefined
      outline.userData.ignoreHit = true
      return outline
    },
    createBackdrop: (scene, _camera, renderer) => {
      const geometry = new THREE.PlaneGeometry(2, 2)
      const material = new THREE.ShaderMaterial({
        vertexShader: SUMI_BG_VERTEX,
        fragmentShader: SUMI_BG_FRAGMENT,
        uniforms: {
          uRes: { value: new THREE.Vector2(1, 1) },
          uTime: { value: 0 },
          uTap: { value: -1 },
          uFish: { value: new THREE.Vector2(0.5, 0.5) },
          uRingR: { value: 0.28 },
          uMat: { value: paletteIndex(activePalette) },
        },
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      })
      const quad = new THREE.Mesh(geometry, material)
      quad.name = 'SumiBackdrop'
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
          material.uniforms.uMat.value = paletteIndex(activePalette)
        },
        resize: () => {
          renderer.getDrawingBufferSize(material.uniforms.uRes.value as THREE.Vector2)
        },
        setTap: (age, fishUv, ringRadius) => {
          const tapU = age >= 0 && age < 1.15 ? age / 1.15 : -1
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
    update: (dt, elapsed, state: StyleFrameState) => {
      if (tapAge >= 0) {
        tapAge += dt
        if (tapAge > 2.5) {
          tapAge = -1
        }
      }
      const shaderTap = tapAge >= 0 && tapAge < 2.5 ? tapAge : -1
      if (fishMaterial) {
        fishMaterial.uniforms.uTap.value = shaderTap
        fishMaterial.uniforms.uTime.value = elapsed
        fishMaterial.uniforms.uMat.value = paletteIndex(state.subPaletteId)
      }
      if (outlineMaterial) {
        outlineMaterial.uniforms.uTap.value = shaderTap
        outlineMaterial.uniforms.uTime.value = elapsed
        outlineMaterial.uniforms.uMat.value = paletteIndex(state.subPaletteId)
      }
      if (paperMaterial) {
        paperMaterial.uniforms.uTime.value = elapsed
        paperMaterial.uniforms.uMat.value = paletteIndex(state.subPaletteId)
      }
      backdrop?.update(dt, state.elapsed, state)
    },
    render: (ctx: StyleRenderContext) => {
      ensureMaterials()
      if (!sceneTarget) {
        sceneTarget = createColorTarget(ctx.pixelWidth, ctx.pixelHeight)
      } else {
        resizeTarget(sceneTarget, ctx.pixelWidth, ctx.pixelHeight)
      }
      ctx.renderer.setRenderTarget(sceneTarget)
      ctx.renderer.render(ctx.scene, ctx.camera)
      if (paperMaterial && paperQuad && sceneTarget) {
        paperMaterial.uniforms.tScene.value = sceneTarget.texture
        paperMaterial.uniforms.uRes.value.set(ctx.pixelWidth, ctx.pixelHeight)
        ctx.renderer.setRenderTarget(null)
        ctx.renderer.setViewport(0, 0, ctx.width, ctx.height)
        paperQuad.render(ctx.renderer)
      } else {
        ctx.renderer.setRenderTarget(null)
        ctx.renderer.render(ctx.scene, ctx.camera)
      }
    },
    dispose: () => {
      backdrop?.dispose()
      backdrop = null
      fishMaterial?.dispose()
      outlineMaterial?.dispose()
      paperMaterial?.dispose()
      paperQuad?.dispose()
      sceneTarget?.dispose()
      fishMaterial = null
      outlineMaterial = null
      paperMaterial = null
      paperQuad = null
      sceneTarget = null
      tapAge = -1
    },
  }
}
