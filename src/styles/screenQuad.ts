import * as THREE from 'three'

export class ScreenQuad {
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  readonly mesh: THREE.Mesh

  constructor(material: THREE.Material) {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material)
    this.mesh.frustumCulled = false
    this.scene.add(this.mesh)
  }

  render(renderer: THREE.WebGLRenderer): void {
    renderer.render(this.scene, this.camera)
  }

  dispose(): void {
    this.mesh.geometry.dispose()
    this.scene.remove(this.mesh)
  }
}

export function createColorTarget(width: number, height: number): THREE.WebGLRenderTarget {
  const target = new THREE.WebGLRenderTarget(Math.max(1, width), Math.max(1, height), {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    generateMipmaps: false,
    depthBuffer: true,
    stencilBuffer: false,
  })
  target.texture.colorSpace = THREE.SRGBColorSpace
  return target
}

export function createPixelTarget(width: number, height: number): THREE.WebGLRenderTarget {
  const target = new THREE.WebGLRenderTarget(Math.max(1, width), Math.max(1, height), {
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
    generateMipmaps: false,
    depthBuffer: true,
    stencilBuffer: false,
  })
  target.texture.colorSpace = THREE.SRGBColorSpace
  target.texture.generateMipmaps = false
  return target
}

export function resizeTarget(
  target: THREE.WebGLRenderTarget,
  width: number,
  height: number,
): void {
  const nextW = Math.max(1, Math.round(width))
  const nextH = Math.max(1, Math.round(height))
  if (target.width !== nextW || target.height !== nextH) {
    target.setSize(nextW, nextH)
  }
}
