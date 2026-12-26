import * as THREE from 'three'
import { createMalletMaterial, createMalletOutline } from '../muyu/mallets'
import { createArtStyle, getArtStyleInfo } from './registry'
import type {
  ArtStyleDefinition,
  BackdropHandle,
  StyleFrameState,
  StyleRenderContext,
  SubPalette,
  TapContext,
} from './types'

export interface StyleHostOptions {
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  renderer: THREE.WebGLRenderer
  muyu: THREE.Object3D
}

export class StyleHost {
  private readonly scene: THREE.Scene
  private readonly camera: THREE.PerspectiveCamera
  private readonly renderer: THREE.WebGLRenderer
  private readonly muyu: THREE.Object3D
  private mallet: THREE.Object3D | null = null
  private style: ArtStyleDefinition | null = null
  private backdrop: BackdropHandle | null = null
  private readonly outlines: THREE.Object3D[] = []
  private styleId = ''
  private subPaletteId = ''
  private tapAge = -1
  private elapsed = 0
  private readonly fishUv = new THREE.Vector2(0.5, 0.5)
  private readonly fishWorld = new THREE.Vector3()

  constructor(options: StyleHostOptions) {
    this.scene = options.scene
    this.camera = options.camera
    this.renderer = options.renderer
    this.muyu = options.muyu
  }

  get activeStyleId(): string {
    return this.styleId
  }

  get activeSubPaletteId(): string {
    return this.subPaletteId
  }

  apply(styleId: string, subPaletteId?: string): void {
    this.disposeActive()

    const info = getArtStyleInfo(styleId)
    const palette =
      info.subPalettes.find((item) => item.id === subPaletteId) ??
      info.subPalettes.find((item) => item.id === info.defaultSubPalette) ??
      info.subPalettes[0]

    this.style = createArtStyle(styleId)
    this.styleId = info.id
    this.subPaletteId = palette.id
    this.tapAge = -1

    this.style.configureRenderer(this.renderer)
    this.backdrop = this.style.createBackdrop(this.scene, this.camera, this.renderer)
    this.bindMeshes(palette)
  }

  setSubPalette(subPaletteId: string): void {
    if (!this.style) {
      return
    }
    const palette = this.style.subPalettes.find((item) => item.id === subPaletteId)
    if (!palette) {
      return
    }
    this.subPaletteId = palette.id
    this.bindMeshes(palette)
  }

  setMalletRoot(root: THREE.Object3D | null): void {
    this.mallet = root
    if (!this.style) {
      return
    }
    const info = getArtStyleInfo(this.styleId)
    const palette =
      info.subPalettes.find((item) => item.id === this.subPaletteId) ?? info.subPalettes[0]
    this.bindMallet(palette)
  }

  onTap(ctx: TapContext): void {
    this.tapAge = 0
    this.style?.onTap(ctx)
  }

  update(dt: number, elapsed: number): void {
    this.elapsed = elapsed
    if (this.tapAge >= 0) {
      this.tapAge += dt
      if (this.tapAge > 2.5) {
        this.tapAge = -1
      }
    }

    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2())
    const state: StyleFrameState = {
      tapAge: this.tapAge,
      elapsed: this.elapsed,
      width: size.x,
      height: size.y,
      subPaletteId: this.subPaletteId,
    }
    this.style?.update(dt, elapsed, state)
    this.backdrop?.update(dt, elapsed, state)
    this.syncTapRing(size.x, size.y)
  }

  resize(): void {
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2())
    this.backdrop?.resize(size.x, size.y)
  }

  render(): void {
    const css = this.renderer.getSize(new THREE.Vector2())
    const pixels = this.renderer.getDrawingBufferSize(new THREE.Vector2())
    this.renderer.setRenderTarget(null)
    this.renderer.setViewport(0, 0, css.x, css.y)
    if (this.style?.render) {
      const ctx: StyleRenderContext = {
        renderer: this.renderer,
        scene: this.scene,
        camera: this.camera,
        width: css.x,
        height: css.y,
        pixelWidth: pixels.x,
        pixelHeight: pixels.y,
      }
      this.style.render(ctx)
      this.renderer.setRenderTarget(null)
      this.renderer.setViewport(0, 0, css.x, css.y)
      return
    }
    this.renderer.render(this.scene, this.camera)
  }

  dispose(): void {
    this.disposeActive()
  }

  private bindMeshes(palette: SubPalette): void {
    if (!this.style) {
      return
    }
    this.clearOutlines()
    this.muyu.traverse((obj) => {
      const mesh = obj as THREE.Mesh
      if (
        !mesh.isMesh ||
        mesh.name.includes('Outline') ||
        mesh.name.includes('Backdrop') ||
        mesh.userData.ignoreHit === true
      ) {
        return
      }
      const previous = mesh.material
      mesh.material = this.style!.createMaterial(mesh, palette)
      if (previous && previous !== mesh.material) {
        disposeMaterial(previous)
      }
      const outline = this.style!.createOutline?.(mesh)
      if (outline) {
        mesh.add(outline)
        this.outlines.push(outline)
      }
    })
    this.bindMallet(palette)
  }

  private bindMallet(palette: SubPalette): void {
    if (!this.mallet) {
      return
    }
    const look = { styleId: this.styleId, subPaletteId: palette.id }
    this.mallet.traverse((obj) => {
      const mesh = obj as THREE.Mesh
      if (!mesh.isMesh || mesh.name.includes('Outline') || mesh.userData.malletPart === 'fx') {
        return
      }
      if (!mesh.userData.malletPart) {
        return
      }
      const previous = mesh.material
      mesh.material = createMalletMaterial(mesh, look)
      if (previous && previous !== mesh.material) {
        disposeMaterial(previous)
      }
      const outline = createMalletOutline(mesh, look)
      if (outline) {
        mesh.add(outline)
        this.outlines.push(outline)
      }
    })
  }

  private syncTapRing(width: number, height: number): void {
    if (!this.backdrop?.setTap) {
      return
    }
    const box = new THREE.Box3().setFromObject(this.muyu)
    box.getCenter(this.fishWorld)
    const distance = this.camera.position.distanceTo(this.fishWorld)
    const projected = this.fishWorld.clone().project(this.camera)
    this.fishUv.set(projected.x * 0.5 + 0.5, projected.y * 0.5 + 0.5)

    const aspect = width / Math.max(height, 1)
    const fov = THREE.MathUtils.degToRad(this.camera.fov)
    const worldPerScreen = Math.max(distance, 0.001) * Math.tan(fov / 2) * 2
    const ringRadius = (1.25 / worldPerScreen) * (aspect < 1 ? 1 : aspect)
    this.backdrop.setTap(this.tapAge, this.fishUv, ringRadius)
  }

  private clearOutlines(): void {
    for (const outline of this.outlines) {
      outline.parent?.remove(outline)
    }
    this.outlines.length = 0
  }

  private disposeActive(): void {
    this.clearOutlines()
    this.backdrop?.dispose()
    this.backdrop = null
    this.style?.dispose()
    this.style = null
  }
}

function disposeMaterial(material: THREE.Material | THREE.Material[]): void {
  if (Array.isArray(material)) {
    for (const item of material) {
      // Cached PBR presets are reused across palette switches.
      if (!item.userData.keepAlive) {
        item.dispose()
      }
    }
    return
  }
  if (!material.userData.keepAlive) {
    material.dispose()
  }
}
