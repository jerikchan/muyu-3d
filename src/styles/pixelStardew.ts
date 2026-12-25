import * as THREE from 'three'
import {
  ScreenQuad,
  createPixelTarget,
  resizeTarget,
} from './screenQuad'
import {
  PIXEL_BG_FRAGMENT,
  PIXEL_BG_VERTEX,
  PIXEL_FISH_FRAGMENT,
  PIXEL_FISH_VERTEX,
  PIXEL_POST_FRAGMENT,
  PIXEL_POST_VERTEX,
} from './pixelStardewShaders'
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
  harvestWheat: 0,
  harborGlow: 1,
  winterBlank: 2,
}

const VIRTUAL_SHORT_EDGE = 240

const HARVEST_THEME: StyleUiTheme = {
  ink: '#3A2A16',
  inkSoft: 'rgba(58, 42, 22, 0.7)',
  gold: '#9E3E22',
  panel: 'rgba(255, 244, 214, 0.88)',
  panelBorder: 'rgba(158, 62, 34, 0.28)',
  chip: 'rgba(255, 255, 255, 0.34)',
  chipActiveBg: 'rgba(232, 173, 50, 0.32)',
  chipActiveFg: '#3A2A16',
  pageBackground: '#E8AD32',
  meritPop: '#9E3E22',
}

const HARBOR_THEME: StyleUiTheme = {
  ink: '#F4E6C8',
  inkSoft: 'rgba(244, 230, 200, 0.74)',
  gold: '#E8AD32',
  panel: 'rgba(16, 26, 46, 0.82)',
  panelBorder: 'rgba(232, 173, 50, 0.28)',
  chip: 'rgba(255, 255, 255, 0.08)',
  chipActiveBg: 'rgba(232, 173, 50, 0.28)',
  chipActiveFg: '#F8E7B8',
  pageBackground: '#1A2744',
  meritPop: '#E8AD32',
}

const WINTER_THEME: StyleUiTheme = {
  ink: '#243444',
  inkSoft: 'rgba(36, 52, 68, 0.7)',
  gold: '#8A5A32',
  panel: 'rgba(244, 248, 252, 0.9)',
  panelBorder: 'rgba(70, 110, 140, 0.24)',
  chip: 'rgba(255, 255, 255, 0.5)',
  chipActiveBg: 'rgba(90, 140, 180, 0.22)',
  chipActiveFg: '#243444',
  pageBackground: '#D7E6F0',
  meritPop: '#8A5A32',
}

interface PixelBurst {
  sparks: THREE.Points
  plus: THREE.Sprite
  velocities: Float32Array
  life: number
}

function paletteIndex(id: string): number {
  return PALETTE_INDEX[id] ?? 0
}

function makeSquareTexture(color: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 8
  canvas.height = 8
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Unable to create pixel spark texture')
  }
  ctx.fillStyle = color
  ctx.fillRect(0, 0, 8, 8)
  const texture = new THREE.CanvasTexture(canvas)
  texture.magFilter = THREE.NearestFilter
  texture.minFilter = THREE.NearestFilter
  texture.needsUpdate = true
  return texture
}

function makePlusTexture(color: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 32
  canvas.height = 16
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Unable to create pixel plus texture')
  }
  ctx.imageSmoothingEnabled = false
  ctx.fillStyle = color
  ctx.font = 'bold 12px monospace'
  ctx.fillText('+1', 4, 13)
  const texture = new THREE.CanvasTexture(canvas)
  texture.magFilter = THREE.NearestFilter
  texture.minFilter = THREE.NearestFilter
  texture.needsUpdate = true
  return texture
}

class PixelTapVfx {
  private readonly group = new THREE.Group()
  private readonly bursts: PixelBurst[] = []
  private sparkMap: THREE.CanvasTexture
  private plusMap: THREE.CanvasTexture

  constructor(scene: THREE.Scene, spark: string, plus: string) {
    this.group.name = 'PixelVfx'
    scene.add(this.group)
    this.sparkMap = makeSquareTexture(spark)
    this.plusMap = makePlusTexture(plus)
  }

  setColors(spark: string, plus: string): void {
    this.sparkMap.dispose()
    this.plusMap.dispose()
    this.sparkMap = makeSquareTexture(spark)
    this.plusMap = makePlusTexture(plus)
  }

  spawn(origin: THREE.Vector3): void {
    const count = 18
    const positions = new Float32Array(count * 3)
    const velocities = new Float32Array(count * 3)
    for (let i = 0; i < count; i += 1) {
      const theta = (i / count) * Math.PI * 2
      const speed = 0.45 + (i % 5) * 0.12
      positions[i * 3] = origin.x
      positions[i * 3 + 1] = origin.y
      positions[i * 3 + 2] = origin.z
      velocities[i * 3] = Math.cos(theta) * speed
      velocities[i * 3 + 1] = 0.55 + (i % 4) * 0.12
      velocities[i * 3 + 2] = Math.sin(theta) * speed
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    const sparks = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({
        map: this.sparkMap,
        size: 0.07,
        transparent: true,
        depthWrite: false,
        sizeAttenuation: true,
      }),
    )
    sparks.raycast = () => undefined
    const plus = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.plusMap,
        transparent: true,
        depthWrite: false,
      }),
    )
    plus.scale.set(0.42, 0.21, 1)
    plus.position.copy(origin).add(new THREE.Vector3(0.12, 0.28, 0.1))
    plus.raycast = () => undefined
    this.group.add(sparks)
    this.group.add(plus)
    this.bursts.push({ sparks, plus, velocities, life: 0 })
  }

  update(dt: number): void {
    for (let i = this.bursts.length - 1; i >= 0; i -= 1) {
      const burst = this.bursts[i]
      burst.life += dt
      const positions = burst.sparks.geometry.getAttribute('position') as THREE.BufferAttribute
      for (let p = 0; p < positions.count; p += 1) {
        positions.setXYZ(
          p,
          positions.getX(p) + burst.velocities[p * 3] * dt,
          positions.getY(p) + burst.velocities[p * 3 + 1] * dt,
          positions.getZ(p) + burst.velocities[p * 3 + 2] * dt,
        )
        burst.velocities[p * 3 + 1] -= 1.8 * dt
      }
      positions.needsUpdate = true
      const fade = Math.max(0, 1 - burst.life / 0.72)
      ;(burst.sparks.material as THREE.PointsMaterial).opacity = fade
      burst.plus.position.y += dt * (0.55 - burst.life * 0.9)
      ;(burst.plus.material as THREE.SpriteMaterial).opacity = fade
      if (burst.life >= 0.72) {
        this.release(burst)
        this.bursts.splice(i, 1)
      }
    }
  }

  dispose(): void {
    for (const burst of this.bursts) {
      this.release(burst)
    }
    this.bursts.length = 0
    this.group.parent?.remove(this.group)
    this.sparkMap.dispose()
    this.plusMap.dispose()
  }

  private release(burst: PixelBurst): void {
    this.group.remove(burst.sparks)
    this.group.remove(burst.plus)
    burst.sparks.geometry.dispose()
    ;(burst.sparks.material as THREE.Material).dispose()
    ;(burst.plus.material as THREE.Material).dispose()
  }
}

function vfxColors(id: string): { spark: string; plus: string } {
  if (id === 'harborGlow') {
    return { spark: '#E8AD32', plus: '#F4E6C8' }
  }
  if (id === 'winterBlank') {
    return { spark: '#D7E6F0', plus: '#8A5A32' }
  }
  return { spark: '#E8AD32', plus: '#9E3E22' }
}

export function createPixelStardewStyle(): ArtStyleDefinition {
  let fishMaterial: THREE.ShaderMaterial | null = null
  let outlineMaterial: THREE.ShaderMaterial | null = null
  let postMaterial: THREE.ShaderMaterial | null = null
  let backdrop: BackdropHandle | null = null
  let pixelTarget: THREE.WebGLRenderTarget | null = null
  let postQuad: ScreenQuad | null = null
  let vfx: PixelTapVfx | null = null
  let tapAge = -1
  let activePalette = 'harvestWheat'

  const ensureMaterials = (): void => {
    if (fishMaterial && outlineMaterial && postMaterial) {
      return
    }
    fishMaterial = new THREE.ShaderMaterial({
      vertexShader: PIXEL_FISH_VERTEX,
      fragmentShader: PIXEL_FISH_FRAGMENT,
      uniforms: {
        uMat: { value: paletteIndex(activePalette) },
        uOutline: { value: 0 },
        uTap: { value: -1 },
      },
      toneMapped: false,
    })
    outlineMaterial = new THREE.ShaderMaterial({
      vertexShader: PIXEL_FISH_VERTEX,
      fragmentShader: PIXEL_FISH_FRAGMENT,
      uniforms: {
        uMat: { value: paletteIndex(activePalette) },
        uOutline: { value: 0.018 },
        uTap: { value: -1 },
      },
      side: THREE.BackSide,
      toneMapped: false,
    })
    postMaterial = new THREE.ShaderMaterial({
      vertexShader: PIXEL_POST_VERTEX,
      fragmentShader: PIXEL_POST_FRAGMENT,
      uniforms: {
        tScene: { value: null },
        uTexel: { value: new THREE.Vector2(1 / 320, 1 / 240) },
        uLevels: { value: 7 },
      },
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    })
    postQuad = new ScreenQuad(postMaterial)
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
    const colors = vfxColors(subPalette.id)
    vfx?.setColors(colors.spark, colors.plus)
  }

  return {
    id: 'pixel-stardew',
    name: '田园像素',
    description: '星露谷式 16-bit 田园像素与暖色夜灯',
    vibeTag: '16-bit 像素',
    paletteStrip: ['#E8AD32', '#4D8E34', '#9E3E22', '#2A4E85'],
    uiTone: 'light',
    defaultSubPalette: 'harvestWheat',
    subPalettes: [
      {
        id: 'harvestWheat',
        name: '丰收麦田',
        swatch: '#E8AD32',
        colors: ['#E8AD32', '#9E3E22', '#4D8E34'],
        uiTheme: HARVEST_THEME,
        uiTone: 'light',
      },
      {
        id: 'harborGlow',
        name: '夜港微光',
        swatch: '#2A4E85',
        colors: ['#2A4E85', '#E8AD32', '#1A2744'],
        uiTheme: HARBOR_THEME,
        uiTone: 'dark',
      },
      {
        id: 'winterBlank',
        name: '冬日留白',
        swatch: '#D7E6F0',
        colors: ['#D7E6F0', '#8A5A32', '#7AA0B8'],
        uiTheme: WINTER_THEME,
        uiTone: 'light',
      },
    ],
    uiTheme: HARVEST_THEME,
    view: {
      fov: 36,
      position: [0.15, 0.16, 4.05],
      target: [0.0, 0.08, 0.0],
      modelQuaternion: (() => {
        const pitch = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.16)
        const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0.28)
        const quat = pitch.multiply(yaw)
        return [quat.x, quat.y, quat.z, quat.w] as [number, number, number, number]
      })(),
    },
    configureRenderer: (renderer) => {
      renderer.toneMapping = THREE.NoToneMapping
      renderer.toneMappingExposure = 1
      renderer.shadowMap.enabled = false
      renderer.setClearColor(0xe8ad32, 1)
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
      outline.name = 'PixelOutline'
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
        vertexShader: PIXEL_BG_VERTEX,
        fragmentShader: PIXEL_BG_FRAGMENT,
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
      quad.name = 'PixelBackdrop'
      quad.frustumCulled = false
      quad.renderOrder = -1000
      quad.raycast = () => undefined
      scene.add(quad)
      scene.background = null
      scene.environment = null
      scene.fog = null

      const colors = vfxColors(activePalette)
      vfx = new PixelTapVfx(scene, colors.spark, colors.plus)

      const size = renderer.getDrawingBufferSize(new THREE.Vector2())
      material.uniforms.uRes.value.copy(size)

      backdrop = {
        update: (dt, elapsed) => {
          material.uniforms.uTime.value = elapsed
          material.uniforms.uMat.value = paletteIndex(activePalette)
          vfx?.update(dt)
        },
        resize: () => {
          renderer.getDrawingBufferSize(material.uniforms.uRes.value as THREE.Vector2)
        },
        setTap: (age, fishUv, ringRadius) => {
          const tapU = age >= 0 && age < 0.9 ? age / 0.9 : -1
          material.uniforms.uTap.value = tapU
          material.uniforms.uFish.value.copy(fishUv)
          material.uniforms.uRingR.value = ringRadius
        },
        dispose: () => {
          scene.remove(quad)
          geometry.dispose()
          material.dispose()
          vfx?.dispose()
          vfx = null
        },
      }
      return backdrop
    },
    onTap: (ctx: TapContext) => {
      tapAge = 0
      vfx?.spawn(ctx.point.clone().add(new THREE.Vector3(0, 0.08, 0)))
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
    render: (ctx: StyleRenderContext) => {
      ensureMaterials()
      const shortEdge = Math.min(ctx.width, ctx.height)
      const scale = VIRTUAL_SHORT_EDGE / Math.max(shortEdge, 1)
      const rtW = Math.max(1, Math.round(ctx.width * scale))
      const rtH = Math.max(1, Math.round(ctx.height * scale))
      if (!pixelTarget) {
        pixelTarget = createPixelTarget(rtW, rtH)
      } else {
        resizeTarget(pixelTarget, rtW, rtH)
      }
      ctx.renderer.setRenderTarget(pixelTarget)
      ctx.renderer.setViewport(0, 0, rtW, rtH)
      ctx.renderer.render(ctx.scene, ctx.camera)
      if (postMaterial && postQuad && pixelTarget) {
        postMaterial.uniforms.tScene.value = pixelTarget.texture
        postMaterial.uniforms.uTexel.value.set(1 / rtW, 1 / rtH)
        ctx.renderer.setRenderTarget(null)
        ctx.renderer.setViewport(0, 0, ctx.width, ctx.height)
        postQuad.render(ctx.renderer)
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
      postMaterial?.dispose()
      postQuad?.dispose()
      pixelTarget?.dispose()
      fishMaterial = null
      outlineMaterial = null
      postMaterial = null
      postQuad = null
      pixelTarget = null
      vfx = null
      tapAge = -1
    },
  }
}
