import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import type { StyleView } from '../styles/types'

export interface OrbitRig {
  camera: THREE.PerspectiveCamera
  controls: OrbitControls
  setView: (view: StyleView) => void
  setContentBounds: (box: THREE.Box3 | null) => void
  setDrawerOpen: (open: boolean) => void
  setOrbitEnabled: (enabled: boolean) => void
  changeShot: (direction: number) => void
  update: (dt: number) => void
  applyBreathing: (elapsed: number, enabled: boolean) => void
  reset: () => void
  resize: (width?: number, height?: number) => void
  dispose: () => void
}

const FALLBACK_FRAME_WIDTH = 3.6
const FALLBACK_FRAME_HEIGHT = 2.7
const DESKTOP_FILL = 0.7
const PORTRAIT_FILL = 0.84

const FALLBACK_VIEW: StyleView = {
  fov: 35.5,
  position: [0, 0.08, 4.15],
  target: [0, 0.08, 0],
}

export function createOrbitRig(canvas: HTMLCanvasElement): OrbitRig {
  const camera = new THREE.PerspectiveCamera(FALLBACK_VIEW.fov, 1, 0.1, 60)
  camera.position.set(...FALLBACK_VIEW.position)

  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = true
  controls.dampingFactor = 0.065
  controls.enablePan = false
  controls.minDistance = 2.15
  controls.maxDistance = 22
  controls.minPolarAngle = 0.04
  controls.maxPolarAngle = Math.PI - 0.04
  controls.autoRotate = false
  controls.autoRotateSpeed = 1.15
  controls.target.set(...FALLBACK_VIEW.target)
  controls.update()

  let activeView: StyleView = FALLBACK_VIEW
  let drawerOpen = false
  let inputEnabled = true
  const rest = new THREE.Spherical()
  // Distance multiplier, polar angle and azimuth. Interpolate in spherical
  // coordinates so the lens never passes through the instrument.
  const shots = [
    { name: 'front', distance: 1, polar: 1.2, yaw: 0.179 },
    { name: 'side', distance: 0.835, polar: 1.18, yaw: -0.61 },
    { name: 'top', distance: 0.785, polar: 0.5, yaw: 0.43 },
  ]
  let shot = 0
  const current = new THREE.Spherical()
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const changeShot = (direction: number) => {
    if (!activeView.seated) return
    shot = direction === 0 ? 0 : (shot + direction + shots.length) % shots.length
    canvas.dataset.shot = shots[shot].name
  }
  const update = (dt: number) => {
    if (!activeView.seated) {
      controls.update()
      return
    }
    const preset = shots[shot]
    const step = dt === 0 || reducedMotion.matches ? 1 : 1 - Math.exp(-8 * dt)
    current.radius = THREE.MathUtils.lerp(current.radius, rest.radius * preset.distance, step)
    current.phi = THREE.MathUtils.lerp(current.phi, preset.polar, step)
    current.theta = THREE.MathUtils.lerp(current.theta, preset.yaw, step)
    camera.position.setFromSpherical(current).add(controls.target)
    camera.lookAt(controls.target)
  }
  let contentBounds: THREE.Box3 | null = null

  const frameDefault = (
    width = canvas.clientWidth || window.innerWidth,
    height = canvas.clientHeight || window.innerHeight,
  ) => {
    const aspect = width / Math.max(height, 1)
    camera.fov = activeView.fov
    camera.aspect = aspect

    if (activeView.seated) {
      const wide = aspect > 1.18
      const frame = Math.max(3.45 / aspect, wide ? 4.85 : 5.75)
      const distance = frame / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)))
      controls.target.set(...activeView.target)
      camera.position
        .set(...activeView.position)
        .sub(controls.target)
        .setLength(distance)
        .add(controls.target)
      rest.setFromVector3(camera.position.clone().sub(controls.target))
      canvas.dataset.shot = shots[shot].name
      update(0)
      const side = drawerOpen && aspect > 1 && height <= 700
      const dx = side ? -Math.min(440, width * 0.48) * 0.5 : wide ? -width * 0.16 : 0
      const dy = drawerOpen && !side ? height * 0.115 : -height * (wide ? 0.085 : 0.105)
      camera.setViewOffset(width, height, dx, dy, width, height)
      camera.updateProjectionMatrix()
      return
    }
    controls.minPolarAngle = 0.04
    controls.maxPolarAngle = Math.PI - 0.04
    controls.minAzimuthAngle = -Infinity
    controls.maxAzimuthAngle = Infinity
    const target = contentBounds
      ? contentBounds.getCenter(new THREE.Vector3())
      : new THREE.Vector3(...activeView.target)
    target.y -= contentBounds ? 0.08 : 0

    const size = contentBounds
      ? contentBounds.getSize(new THREE.Vector3())
      : new THREE.Vector3(FALLBACK_FRAME_WIDTH, FALLBACK_FRAME_HEIGHT, 2)
    const frameWidth = Math.max(size.x, 2.2) * 1.12
    const frameHeight = Math.max(size.y, 2.0) * 1.2

    const offset = new THREE.Vector3(...activeView.position).sub(
      new THREE.Vector3(...activeView.target),
    )
    let distance = offset.length()
    const vFov = THREE.MathUtils.degToRad(camera.fov)
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect)
    const fill = aspect < 1 ? PORTRAIT_FILL : DESKTOP_FILL
    const fitWidth = frameWidth / fill / (2 * Math.tan(hFov / 2))
    const fitHeight = frameHeight / fill / (2 * Math.tan(vFov / 2))
    distance = Math.max(distance, fitWidth, fitHeight)
    if (drawerOpen) {
      distance *= aspect < 1 ? 1.16 : 1.12
    }
    offset.setLength(distance)

    camera.position.copy(target).add(offset)
    controls.target.copy(target)
    controls.minDistance = Math.min(2.4, distance * 0.55)
    controls.maxDistance = Math.max(22, distance * 1.45)
    controls.update()

    if (drawerOpen) {
      const sideDrawer = aspect > 1 && height <= 700
      if (sideDrawer) {
        const panelWidth = Math.min(440, width * 0.48)
        camera.setViewOffset(width, height, -panelWidth * 0.5, 0, width, height)
      } else {
        const yShift = aspect < 1 ? height * 0.22 : height * 0.16
        camera.setViewOffset(width, height, 0, yShift, width, height)
      }
    } else {
      camera.clearViewOffset()
    }
    camera.updateProjectionMatrix()
  }

  const resize = (width?: number, height?: number) => {
    frameDefault(width, height)
  }

  const reset = () => {
    changeShot(0)
    frameDefault()
  }

  const setView = (view: StyleView) => {
    if (!view.seated) {
      shot = 0
      delete canvas.dataset.shot
    }
    activeView = view
    controls.enabled = inputEnabled && !view.seated
    frameDefault()
  }

  const setContentBounds = (box: THREE.Box3 | null) => {
    contentBounds = box ? box.clone() : null
    frameDefault()
  }

  const setDrawerOpen = (open: boolean) => {
    drawerOpen = open
    frameDefault()
  }

  const setOrbitEnabled = (enabled: boolean) => {
    inputEnabled = enabled
    controls.enabled = enabled && !activeView.seated
    controls.enableRotate = enabled
  }

  const applyBreathing = (elapsed: number, enabled: boolean) => {
    if (!enabled || activeView.seated) {
      return
    }
    camera.position.y += Math.sin(elapsed * 0.85) * 0.018
    camera.position.x += Math.cos(elapsed * 0.52) * 0.012
    camera.lookAt(controls.target)
  }

  resize()

  return {
    camera,
    controls,
    setView,
    setContentBounds,
    setDrawerOpen,
    setOrbitEnabled,
    changeShot,
    update,
    applyBreathing,
    reset,
    resize,
    dispose: () => {
      controls.dispose()
    },
  }
}
