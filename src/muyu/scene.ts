import * as THREE from 'three'
import { MuyuSound } from '../audio'
import { createOrbitRig, createStudioRenderer } from '../core-3d'
import type { PlatformAdapter } from '../sdk-bridge'
import { DEFAULT_STYLE_ID, getArtStyleInfo, StyleHost } from '../styles'
import { loadMuyuModel } from './loadMuyu'
import { StrikeAnimator } from './strike'

export interface MuyuApp {
  setStyle: (id: string) => void
  setSubPalette: (id: string) => void
  setAutoRotate: (enabled: boolean) => void
  setDrawerOpen: (open: boolean) => void
  resetView: () => void
  getStyleId: () => string
  getSubPaletteId: () => string
  dispose: () => void
}

export interface MuyuAppOptions {
  canvas: HTMLCanvasElement
  modelUrl: string
  adapter: PlatformAdapter
  onMerit: (count: number) => void
  onStyleChange?: (styleId: string, subPaletteId: string) => void
}

const TAP_MOVE_PX = 6

export async function createMuyuApp(options: MuyuAppOptions): Promise<MuyuApp> {
  const { canvas, modelUrl, adapter, onMerit, onStyleChange } = options
  const scene = new THREE.Scene()
  const studio = createStudioRenderer(canvas)
  const rig = createOrbitRig(canvas)
  const sound = new MuyuSound()

  const muyu = await loadMuyuModel(modelUrl)
  scene.add(muyu)

  const host = new StyleHost({
    scene,
    camera: rig.camera,
    renderer: studio.renderer,
    muyu,
  })

  const strike = new StrikeAnimator(muyu)
  const raycaster = new THREE.Raycaster()
  const pointer = new THREE.Vector2()
  let merit = 0
  let running = true
  let lastTime = performance.now()
  const started = performance.now()

  const applyPresentation = (styleId: string, subPaletteId?: string) => {
    const info = getArtStyleInfo(styleId)
    host.apply(styleId, subPaletteId)
    const quat = info.view.modelQuaternion
    if (quat) {
      muyu.quaternion.set(quat[0], quat[1], quat[2], quat[3])
    } else {
      muyu.quaternion.identity()
    }
    muyu.updateMatrixWorld(true)
    rig.setView(info.view)
    onStyleChange?.(host.activeStyleId, host.activeSubPaletteId)
  }

  applyPresentation(DEFAULT_STYLE_ID)

  const resize = () => {
    studio.resize()
    rig.resize()
    host.resize()
  }

  const hitMuyu = (clientX: number, clientY: number): THREE.Vector3 | null => {
    const rect = canvas.getBoundingClientRect()
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1
    raycaster.setFromCamera(pointer, rig.camera)
    const hits = raycaster.intersectObject(muyu, true)
    const hit = hits.find((item) => {
      const name = item.object.name
      return (
        item.object.userData.ignoreHit !== true &&
        !name.includes('Outline') &&
        !name.includes('Backdrop') &&
        !name.includes('Vfx')
      )
    })
    return hit?.point ?? null
  }

  const strikeAt = (point: THREE.Vector3) => {
    sound.play()
    strike.trigger()
    host.onTap({
      point,
      muyu,
      scene,
      camera: rig.camera,
      renderer: studio.renderer,
    })
    merit += 1
    onMerit(merit)
    adapter.reportMerit(merit)
  }

  let downX = 0
  let downY = 0
  let downId: number | null = null

  const onPointerDown = (event: PointerEvent) => {
    sound.unlock()
    downX = event.clientX
    downY = event.clientY
    downId = event.pointerId
  }

  const onPointerUp = (event: PointerEvent) => {
    if (downId !== event.pointerId) {
      return
    }
    const dx = event.clientX - downX
    const dy = event.clientY - downY
    downId = null
    if (dx * dx + dy * dy > TAP_MOVE_PX * TAP_MOVE_PX) {
      return
    }
    const hit = hitMuyu(event.clientX, event.clientY)
    if (hit) {
      strikeAt(hit)
    }
  }

  canvas.addEventListener('pointerdown', onPointerDown)
  canvas.addEventListener('pointerup', onPointerUp)
  window.addEventListener('resize', resize)

  adapter.onPause(() => {
    running = false
  })
  adapter.onResume(() => {
    running = true
    lastTime = performance.now()
  })

  const tick = (now: number) => {
    const dt = Math.min(0.033, (now - lastTime) / 1000)
    lastTime = now
    if (running) {
      rig.controls.update()
      strike.update(dt)
      host.update(dt, (now - started) / 1000)
      host.render()
    }
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)

  const app: MuyuApp = {
    setStyle: (id) => {
      applyPresentation(id)
    },
    setSubPalette: (id) => {
      host.setSubPalette(id)
      onStyleChange?.(host.activeStyleId, host.activeSubPaletteId)
    },
    setAutoRotate: (enabled) => {
      rig.controls.autoRotate = enabled
    },
    setDrawerOpen: (open) => {
      rig.setDrawerOpen(open)
    },
    resetView: () => {
      const info = getArtStyleInfo(host.activeStyleId)
      const quat = info.view.modelQuaternion
      if (quat) {
        muyu.quaternion.set(quat[0], quat[1], quat[2], quat[3])
      } else {
        muyu.quaternion.identity()
      }
      rig.reset()
    },
    getStyleId: () => host.activeStyleId,
    getSubPaletteId: () => host.activeSubPaletteId,
    dispose: () => {
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('resize', resize)
      host.dispose()
      rig.dispose()
      studio.dispose()
    },
  }

  return app
}
