import type * as THREE from 'three'

export interface SubPalette {
  id: string
  name: string
  swatch: string
  colors?: readonly string[]
  uiTheme?: StyleUiTheme
  uiTone?: 'light' | 'dark'
}

export interface StyleUiTheme {
  ink: string
  inkSoft: string
  gold: string
  panel: string
  panelBorder: string
  chip: string
  chipActiveBg: string
  chipActiveFg: string
  pageBackground: string
  meritPop: string
}

export interface StyleView {
  seated?: boolean
  fov: number
  position: readonly [number, number, number]
  target: readonly [number, number, number]
  modelQuaternion?: readonly [number, number, number, number]
}

export interface StyleFrameState {
  tapAge: number
  elapsed: number
  width: number
  height: number
  subPaletteId: string
}

export interface TapContext {
  strength?: number
  point: THREE.Vector3
  muyu: THREE.Object3D
  scene: THREE.Scene
  camera: THREE.Camera
  renderer: THREE.WebGLRenderer
}

export interface BackdropHandle {
  update: (dt: number, elapsed: number, state: StyleFrameState) => void
  resize: (width: number, height: number) => void
  setTap?: (tapAge: number, fishUv: THREE.Vector2, ringRadius: number) => void
  dispose: () => void
}

export interface StyleRenderContext {
  renderer: THREE.WebGLRenderer
  scene: THREE.Scene
  camera: THREE.Camera
  /** CSS pixel size. `setViewport` multiplies this by the renderer pixel ratio. */
  width: number
  height: number
  /** Drawing-buffer size in physical pixels, for offscreen render targets. */
  pixelWidth: number
  pixelHeight: number
}

export interface ArtStyleInfo {
  id: string
  name: string
  description: string
  vibeTag?: string
  paletteStrip?: readonly string[]
  uiTone?: 'light' | 'dark'
  subPalettes: readonly SubPalette[]
  defaultSubPalette: string
  uiTheme: StyleUiTheme
  view: StyleView
}

export interface ArtStyleDefinition extends ArtStyleInfo {
  configureRenderer: (renderer: THREE.WebGLRenderer) => void
  createMaterial: (mesh: THREE.Mesh, subPalette: SubPalette) => THREE.Material
  createOutline?: (mesh: THREE.Mesh) => THREE.Object3D | null
  createBackdrop: (
    scene: THREE.Scene,
    camera: THREE.Camera,
    renderer: THREE.WebGLRenderer,
  ) => BackdropHandle
  onTap: (ctx: TapContext) => void
  update: (dt: number, elapsed: number, state: StyleFrameState) => void
  /** Optional custom present path, used by pixelation and paper-overlay styles. */
  render?: (ctx: StyleRenderContext) => void
  dispose: () => void
}

export type ArtStyleFactory = () => ArtStyleDefinition

export function resolveStylePresentation(
  style: ArtStyleInfo,
  subPaletteId: string,
): { theme: StyleUiTheme; tone: 'light' | 'dark' } {
  const palette = style.subPalettes.find((item) => item.id === subPaletteId)
  return {
    theme: palette?.uiTheme ?? style.uiTheme,
    tone: palette?.uiTone ?? style.uiTone ?? 'light',
  }
}
