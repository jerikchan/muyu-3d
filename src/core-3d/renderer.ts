import * as THREE from 'three'

export interface StudioRenderer {
  renderer: THREE.WebGLRenderer
  resize: () => void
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

  const resize = () => {
    const width = canvas.clientWidth || window.innerWidth
    const height = canvas.clientHeight || window.innerHeight
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    renderer.setPixelRatio(dpr)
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
