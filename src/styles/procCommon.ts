import * as THREE from 'three'
import { ScreenQuad, createColorTarget, resizeTarget } from './screenQuad'
import type {
  ArtStyleDefinition,
  BackdropHandle,
  StyleFrameState,
  StyleRenderContext,
  StyleUiTheme,
  StyleView,
  SubPalette,
  TapContext,
} from './types'

export const PROC_NOISE = /* glsl */ `
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float hash3(vec3 p){p=fract(p*0.3183099+vec3(0.1,0.2,0.3));p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec2 p){ vec2 i=floor(p); vec2 f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float v=0.0; float a=0.5; for(int i=0;i<4;i++){ v+=a*noise(p); p=p*2.03+vec2(1.7,9.2); a*=0.5; } return v; }
float noise3(vec3 x){vec3 i=floor(x);vec3 f=fract(x);f=f*f*(3.0-2.0*f);
return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),
mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z);}
`

export const PROC_RUNE = /* glsl */ `
float lineMark(float d, float w){ return 1.0 - smoothstep(w, w+0.006, abs(d)); }
float runeMask(vec3 p, float cavity){
  float side = smoothstep(0.60, 0.80, abs(p.x));
  float vert = smoothstep(-0.08, 0.06, p.y) * (1.0 - smoothstep(0.28, 0.44, p.y));
  float rearish = 1.0 - smoothstep(0.10, 0.42, p.z);
  vec2 q = vec2(p.z + 0.10, p.y - 0.14);
  float rr = length(q);
  float pat = lineMark(rr - 0.16, 0.007);
  pat = max(pat, lineMark(rr - 0.10, 0.004));
  float holeL = length(p - vec3(-0.448, -0.16, 0.843));
  float holeR = length(p - vec3(0.448, -0.16, 0.843));
  float holeMask = smoothstep(0.14, 0.22, min(holeL, holeR));
  return pat * side * vert * rearish * holeMask * (1.0 - clamp(cavity, 0.0, 1.0));
}
`

export const PROC_BG_VERTEX = /* glsl */ `
varying vec2 vUv;
void main(){
  vUv = uv;
  gl_Position = vec4(position.xy, 0.999, 1.0);
}
`

export const PROC_FISH_VERTEX = /* glsl */ `
attribute vec3 celPosition;
attribute float cavity;
attribute float crevice;
uniform float uOutline;
varying vec3 vP;
varying vec3 vN;
varying float vC;
varying float vK;
varying vec3 vW;
void main(){
  vP = celPosition;
  vC = cavity;
  vK = crevice;
  vec3 n = normalize(normal);
  vec3 sp = position + n * uOutline * (1.0 - 0.58 * cavity);
  vec4 w = modelMatrix * vec4(sp, 1.0);
  vW = w.xyz;
  vN = mat3(modelMatrix) * n;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`

export const PROC_POST_VERTEX = /* glsl */ `
varying vec2 vUv;
void main(){
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`

export interface ProcPaletteLook extends SubPalette {
  colors: readonly string[]
  uiTheme: StyleUiTheme
  uiTone: 'light' | 'dark'
}

export interface ProcPostSpec {
  fragmentShader: string
}

export interface ProcStyleSpec {
  id: string
  name: string
  description: string
  vibeTag: string
  paletteStrip: readonly string[]
  uiTone: 'light' | 'dark'
  defaultSubPalette: string
  subPalettes: readonly ProcPaletteLook[]
  uiTheme: StyleUiTheme
  view: StyleView
  clearColor: number
  outlineWidth: number
  outlineTransparent?: boolean
  fishFragment: string
  bgFragment: string
  fishVertex?: string
  post?: ProcPostSpec
  tapHold?: number
}

function paletteIndex(spec: ProcStyleSpec, id: string): number {
  const index = spec.subPalettes.findIndex((item) => item.id === id)
  return index < 0 ? 0 : index
}

export function styleQuaternion(pitch: number, yaw: number): [number, number, number, number] {
  const qPitch = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), pitch)
  const qYaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw)
  const quat = qPitch.multiply(qYaw)
  return [quat.x, quat.y, quat.z, quat.w]
}

export function createProcStyle(spec: ProcStyleSpec): ArtStyleDefinition {
  let fishMaterial: THREE.ShaderMaterial | null = null
  let outlineMaterial: THREE.ShaderMaterial | null = null
  let postMaterial: THREE.ShaderMaterial | null = null
  let backdrop: BackdropHandle | null = null
  let sceneTarget: THREE.WebGLRenderTarget | null = null
  let postQuad: ScreenQuad | null = null
  let tapAge = -1
  let activePalette = spec.defaultSubPalette
  const tapHold = spec.tapHold ?? 1.15

  const ensureMaterials = (): void => {
    if (fishMaterial && (spec.outlineWidth <= 0 || outlineMaterial) && (!spec.post || postMaterial)) {
      return
    }
    const fishUniforms = () => ({
      uMat: { value: paletteIndex(spec, activePalette) },
      uOutline: { value: 0 },
      uTap: { value: -1 },
      uTime: { value: 0 },
    })
    const fishVertex = spec.fishVertex ?? PROC_FISH_VERTEX
    fishMaterial ??= new THREE.ShaderMaterial({
      vertexShader: fishVertex,
      fragmentShader: spec.fishFragment,
      uniforms: fishUniforms(),
      toneMapped: false,
    })
    if (spec.outlineWidth > 0) {
      outlineMaterial ??= new THREE.ShaderMaterial({
        vertexShader: fishVertex,
        fragmentShader: spec.fishFragment,
        uniforms: {
          ...fishUniforms(),
          uOutline: { value: spec.outlineWidth },
        },
        side: THREE.BackSide,
        transparent: spec.outlineTransparent === true,
        depthWrite: spec.outlineTransparent !== true,
        toneMapped: false,
      })
    }
    if (spec.post) {
      postMaterial ??= new THREE.ShaderMaterial({
        vertexShader: PROC_POST_VERTEX,
        fragmentShader: spec.post.fragmentShader,
        uniforms: {
          tScene: { value: null },
          uRes: { value: new THREE.Vector2(1, 1) },
          uTime: { value: 0 },
          uTap: { value: -1 },
          uFish: { value: new THREE.Vector2(0.5, 0.5) },
          uRingR: { value: 0.28 },
          uMat: { value: paletteIndex(spec, activePalette) },
        },
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      })
      postQuad ??= new ScreenQuad(postMaterial)
    }
  }

  const syncPalette = (subPalette: SubPalette): void => {
    activePalette = subPalette.id
    ensureMaterials()
    const index = paletteIndex(spec, subPalette.id)
    if (fishMaterial) {
      fishMaterial.uniforms.uMat.value = index
    }
    if (outlineMaterial) {
      outlineMaterial.uniforms.uMat.value = index
    }
    if (postMaterial) {
      postMaterial.uniforms.uMat.value = index
    }
  }

  const applyFishState = (elapsed: number, shaderTap: number, mat: number): void => {
    if (fishMaterial) {
      fishMaterial.uniforms.uTap.value = shaderTap
      fishMaterial.uniforms.uTime.value = elapsed
      fishMaterial.uniforms.uMat.value = mat
    }
    if (outlineMaterial) {
      outlineMaterial.uniforms.uTap.value = shaderTap
      outlineMaterial.uniforms.uTime.value = elapsed
      outlineMaterial.uniforms.uMat.value = mat
    }
    if (postMaterial) {
      postMaterial.uniforms.uTime.value = elapsed
      postMaterial.uniforms.uMat.value = mat
    }
  }

  const definition: ArtStyleDefinition = {
    id: spec.id,
    name: spec.name,
    description: spec.description,
    vibeTag: spec.vibeTag,
    paletteStrip: spec.paletteStrip,
    uiTone: spec.uiTone,
    defaultSubPalette: spec.defaultSubPalette,
    subPalettes: spec.subPalettes,
    uiTheme: spec.uiTheme,
    view: spec.view,
    configureRenderer: (renderer) => {
      renderer.toneMapping = THREE.NoToneMapping
      renderer.toneMappingExposure = 1
      renderer.shadowMap.enabled = false
      renderer.setClearColor(spec.clearColor, 1)
      renderer.outputColorSpace = THREE.SRGBColorSpace
    },
    createMaterial: (mesh, subPalette) => {
      syncPalette(subPalette)
      mesh.castShadow = false
      mesh.receiveShadow = false
      return fishMaterial as THREE.ShaderMaterial
    },
    createBackdrop: (scene, _camera, renderer) => {
      const geometry = new THREE.PlaneGeometry(2, 2)
      const material = new THREE.ShaderMaterial({
        vertexShader: PROC_BG_VERTEX,
        fragmentShader: spec.bgFragment,
        uniforms: {
          uRes: { value: new THREE.Vector2(1, 1) },
          uTime: { value: 0 },
          uTap: { value: -1 },
          uFish: { value: new THREE.Vector2(0.5, 0.5) },
          uRingR: { value: 0.28 },
          uMat: { value: paletteIndex(spec, activePalette) },
        },
        depthTest: false,
        depthWrite: false,
        toneMapped: false,
      })
      const quad = new THREE.Mesh(geometry, material)
      quad.name = `${spec.id}Backdrop`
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
          material.uniforms.uMat.value = paletteIndex(spec, activePalette)
        },
        resize: () => {
          renderer.getDrawingBufferSize(material.uniforms.uRes.value as THREE.Vector2)
        },
        setTap: (age, fishUv, ringRadius) => {
          const tapU = age >= 0 && age < tapHold ? age / tapHold : -1
          material.uniforms.uTap.value = tapU
          material.uniforms.uFish.value.copy(fishUv)
          material.uniforms.uRingR.value = ringRadius
          if (postMaterial) {
            postMaterial.uniforms.uTap.value = tapU
            postMaterial.uniforms.uFish.value.copy(fishUv)
            postMaterial.uniforms.uRingR.value = ringRadius
          }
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
      applyFishState(elapsed, shaderTap, paletteIndex(spec, state.subPaletteId))
      backdrop?.update(dt, state.elapsed, state)
    },
    dispose: () => {
      backdrop?.dispose()
      backdrop = null
      fishMaterial?.dispose()
      outlineMaterial?.dispose()
      postMaterial?.dispose()
      postQuad?.dispose()
      sceneTarget?.dispose()
      fishMaterial = null
      outlineMaterial = null
      postMaterial = null
      postQuad = null
      sceneTarget = null
      tapAge = -1
    },
  }

  if (spec.outlineWidth > 0) {
    definition.createOutline = (mesh) => {
      if (mesh.name.toLowerCase().includes('cavity')) {
        return null
      }
      ensureMaterials()
      const outline = new THREE.Mesh(mesh.geometry, outlineMaterial as THREE.ShaderMaterial)
      outline.name = `${spec.id}Outline`
      outline.castShadow = false
      outline.receiveShadow = false
      outline.frustumCulled = false
      outline.raycast = () => undefined
      outline.userData.ignoreHit = true
      return outline
    }
  }

  if (spec.post) {
    definition.render = (ctx: StyleRenderContext) => {
      ensureMaterials()
      if (!sceneTarget) {
        sceneTarget = createColorTarget(ctx.pixelWidth, ctx.pixelHeight)
      } else {
        resizeTarget(sceneTarget, ctx.pixelWidth, ctx.pixelHeight)
      }
      ctx.renderer.setRenderTarget(sceneTarget)
      ctx.renderer.render(ctx.scene, ctx.camera)
      if (postMaterial && postQuad && sceneTarget) {
        postMaterial.uniforms.tScene.value = sceneTarget.texture
        postMaterial.uniforms.uRes.value.set(ctx.pixelWidth, ctx.pixelHeight)
        ctx.renderer.setRenderTarget(null)
        ctx.renderer.setViewport(0, 0, ctx.width, ctx.height)
        postQuad.render(ctx.renderer)
      } else {
        ctx.renderer.setRenderTarget(null)
        ctx.renderer.render(ctx.scene, ctx.camera)
      }
    }
  }

  return definition
}
