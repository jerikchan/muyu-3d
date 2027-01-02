import * as THREE from 'three'

export interface StudioRenderer {
  renderer: THREE.WebGLRenderer
  resize: (width?: number, height?: number, dpr?: number) => void
  dispose: () => void
}

export function createStudioRenderer(canvas: HTMLCanvasElement): StudioRenderer {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  })

  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.08
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.setClearColor(0x000000, 0)

  const resize = (
    width = canvas.clientWidth || window.innerWidth,
    height = canvas.clientHeight || window.innerHeight,
    dpr = Math.min(window.devicePixelRatio || 1, 2),
  ) => {
    if (renderer.getPixelRatio() !== dpr) renderer.setPixelRatio(dpr)
    renderer.setSize(width, height, false)
  }

  resize()

  return {
    renderer,
    resize,
    dispose: () => {
      renderer.dispose()
    },
  }
}
