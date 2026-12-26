import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { StyleView } from '../styles/types'

export interface OrbitRig {
  camera: THREE.PerspectiveCamera
  controls: OrbitControls
  setView: (view: StyleView) => void
  setDrawerOpen: (open: boolean) => void
  reset: () => void
  resize: () => void
  dispose: () => void
}

const FISH_FRAME_WIDTH = 2.78
const PORTRAIT_WIDTH_FILL = 0.74

const FALLBACK_VIEW: StyleView = {
  fov: 35.5,
  position: [0, 0.08, 4.15],
  target: [0, 0.08, 0],
}

export function createOrbitRig(canvas: HTMLCanvasElement): OrbitRig {
  const camera = new THREE.PerspectiveCamera(FALLBACK_VIEW.fov, 1, 0.1, 40)
  camera.position.set(...FALLBACK_VIEW.position)

  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = true
  controls.dampingFactor = 0.065
  controls.enablePan = false
  controls.minDistance = 2.15
  controls.maxDistance = 9.4
  controls.minPolarAngle = 0.04
  controls.maxPolarAngle = Math.PI - 0.04
  controls.autoRotate = false
  controls.autoRotateSpeed = 1.15
  controls.target.set(...FALLBACK_VIEW.target)
  controls.update()

  let activeView: StyleView = FALLBACK_VIEW
  let drawerOpen = false

  const frameDefault = () => {
    const width = canvas.clientWidth || window.innerWidth
    const height = canvas.clientHeight || window.innerHeight
    const aspect = width / Math.max(height, 1)
    camera.fov = activeView.fov
    camera.aspect = aspect

    const target = new THREE.Vector3(...activeView.target)
    const offset = new THREE.Vector3(...activeView.position).sub(target)
    let distance = offset.length()
    if (aspect < 1) {
      const vFov = THREE.MathUtils.degToRad(camera.fov)
      const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect)
      const fitDistance = FISH_FRAME_WIDTH / PORTRAIT_WIDTH_FILL / (2 * Math.tan(hFov / 2))
      distance = Math.max(distance, fitDistance)
      if (drawerOpen) {
        distance *= 1.08
      }
    } else {
      distance *= 1.1
    }
    offset.setLength(distance)

    camera.position.copy(target).add(offset)
    controls.target.copy(target)
    controls.minDistance = Math.min(2.4, distance * 0.55)
    controls.maxDistance = Math.max(7.2, distance * 1.45)
    controls.update()

    if (drawerOpen && aspect < 1) {
      camera.setViewOffset(width, height, 0, height * 0.16, width, height)
    } else {
      camera.clearViewOffset()
    }
    camera.updateProjectionMatrix()
  }

  const resize = () => {
    frameDefault()
  }

  const reset = () => {
    frameDefault()
  }

  const setView = (view: StyleView) => {
    activeView = view
    frameDefault()
  }

  const setDrawerOpen = (open: boolean) => {
    drawerOpen = open
    frameDefault()
  }

  resize()

  return {
    camera,
    controls,
    setView,
    setDrawerOpen,
    reset,
    resize,
    dispose: () => {
      controls.dispose()
    },
  }
}
