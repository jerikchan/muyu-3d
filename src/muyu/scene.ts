import * as THREE from 'three'
import { MuyuSound } from '../audio'
import { createOrbitRig, createStudioRenderer } from '../core-3d'
import type { PlatformAdapter } from '../sdk-bridge'
import { DEFAULT_STYLE_ID, getArtStyleInfo, StyleHost } from '../styles'
import { loadMuyuModel } from './loadMuyu'
import { DEFAULT_MALLET_ID, MalletRig, type MalletId } from './mallets'
import { StrikeAnimator } from './strike'

export interface MuyuApp {
  setStyle: (id: string) => void
  setSubPalette: (id: string) => void
  setMallet: (id: MalletId) => void
  setAutoRotate: (enabled: boolean) => void
  setDrawerOpen: (open: boolean) => void
  resetView: () => void
  previewStrike: () => void
  holdStrike: (progress: number) => void
  getStyleId: () => string
  getSubPaletteId: () => string
  getMalletId: () => MalletId
  dispose: () => void
}

export interface MuyuAppOptions {
  canvas: HTMLCanvasElement
  modelUrl: string
  adapter: PlatformAdapter
  onMerit: (count: number) => void
  onStyleChange?: (styleId: string, subPaletteId: string) => void
  onMalletChange?: (malletId: MalletId) => void
}

const TAP_MOVE_PX = 6

export async function createMuyuApp(options: MuyuAppOptions): Promise<MuyuApp> {
  const { canvas, modelUrl, adapter, onMerit, onStyleChange, onMalletChange } = options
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
  const mallet = new MalletRig({ scene, muyu })
  const raycaster = new THREE.Raycaster()
  const pointer = new THREE.Vector2()
  let merit = 0
  let running = true
  let lastTime = performance.now()
  const started = performance.now()
  const strikePoint = new THREE.Vector3()

  const frameScene = () => {
    muyu.updateMatrixWorld(true)
    mallet.syncToFish()
    const box = new THREE.Box3().setFromObject(muyu)
    if (mallet.isVisible()) {
      box.union(new THREE.Box3().setFromObject(mallet.getRoot()))
    }
    rig.setContentBounds(box)
  }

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
    mallet.setStyle(styleId)
    mallet.syncToFish()
    host.setMalletRoot(mallet.getRoot())
    rig.setView(info.view)
    frameScene()
    onStyleChange?.(host.activeStyleId, host.activeSubPaletteId)
  }

  const applyMallet = (id: MalletId) => {
    mallet.setMallet(id)
    mallet.setStyle(host.activeStyleId)
    mallet.syncToFish()
    host.setMalletRoot(mallet.getRoot())
    frameScene()
    onMalletChange?.(id)
  }

  applyPresentation(DEFAULT_STYLE_ID)
  applyMallet(DEFAULT_MALLET_ID)

  const resize = () => {
    studio.resize()
    frameScene()
    host.resize()
  }

  const hitTarget = (clientX: number, clientY: number): THREE.Vector3 | null => {
    const rect = canvas.getBoundingClientRect()
    pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1
    pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1
    raycaster.setFromCamera(pointer, rig.camera)
    const hits = [
      ...raycaster.intersectObject(muyu, true),
      ...(mallet.isVisible() ? raycaster.intersectObject(mallet.getRoot(), true) : []),
    ].sort((a, b) => a.distance - b.distance)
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

  const fireImpact = (point: THREE.Vector3) => {
    sound.play()
    strike.trigger()
    host.onTap({
      point,
      muyu,
      scene,
      camera: rig.camera,
      renderer: studio.renderer,
    })
  }

  const strikeAt = (point: THREE.Vector3) => {
    strikePoint.copy(point)
    merit += 1
    onMerit(merit)
    adapter.reportMerit(merit)
    if (mallet.isVisible()) {
      mallet.trigger(() => fireImpact(strikePoint))
    } else {
      fireImpact(strikePoint)
    }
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
    const hit = hitTarget(event.clientX, event.clientY)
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
      mallet.update(dt, (now - started) / 1000)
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
      mallet.setStyle(host.activeStyleId)
      host.setMalletRoot(mallet.getRoot())
      onStyleChange?.(host.activeStyleId, host.activeSubPaletteId)
    },
    setMallet: (id) => {
      applyMallet(id)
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
      mallet.setStyle(host.activeStyleId)
      mallet.syncToFish()
      frameScene()
      rig.reset()
    },
    previewStrike: () => {
      strikeAt(strikePoint.set(0, 0.72, 0.12))
    },
    holdStrike: (progress) => {
      mallet.holdAt(progress)
    },
    getStyleId: () => host.activeStyleId,
    getSubPaletteId: () => host.activeSubPaletteId,
    getMalletId: () => mallet.getMalletId(),
    dispose: () => {
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointerup', onPointerUp)
      window.removeEventListener('resize', resize)
      mallet.dispose()
      host.dispose()
      rig.dispose()
      studio.dispose()
    },
  }

  return app
}
