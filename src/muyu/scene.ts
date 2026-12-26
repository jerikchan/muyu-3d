import * as THREE from 'three'
import { MuyuSound } from '../audio'
import { createOrbitRig, createStudioRenderer } from '../core-3d'
import type { PlatformBridge } from '../sdk-bridge'
import { DEFAULT_STYLE_ID, getArtStyleInfo, StyleHost } from '../styles'
import { loadMuyuModel } from './loadMuyu'
import { DEFAULT_MALLET_ID, MalletRig, type MalletId } from './mallets'
import { StrikeAnimator } from './strike'

export interface MuyuSaveState {
  merit: number
  best: number
  style: string
  palette: string
  mallet: MalletId
}

export interface MuyuApp {
  setStyle: (id: string) => void
  setSubPalette: (id: string) => void
  setMallet: (id: MalletId) => void
  setAutoRotate: (enabled: boolean) => void
  setDrawerOpen: (open: boolean) => void
  setPaused: (paused: boolean) => void
  setInteractive: (enabled: boolean) => void
  setDemoMotion: (enabled: boolean) => void
  setMuted: (muted: boolean) => void
  unlockAudio: () => void
  resetView: () => void
  previewStrike: () => void
  strikeAtClient: (clientX: number, clientY: number) => boolean
  holdStrike: (progress: number) => void
  getStyleId: () => string
  getSubPaletteId: () => string
  getMalletId: () => MalletId
  getMerit: () => number
  getBest: () => number
  setMerit: (count: number) => void
  getSaveState: () => MuyuSaveState
  applySaveState: (state: Partial<MuyuSaveState>) => void
  getAudioHeartbeat: () => 'none' | 'suspended' | 'running'
  dispose: () => void
}

export interface MuyuAppOptions {
  canvas: HTMLCanvasElement
  modelUrl: string
  bridge: PlatformBridge
  onMerit: (count: number) => void
  onHumanStrike?: () => void
  onStyleChange?: (styleId: string, subPaletteId: string) => void
  onMalletChange?: (malletId: MalletId) => void
}

const TAP_MOVE_PX = 6

export async function createMuyuApp(options: MuyuAppOptions): Promise<MuyuApp> {
  const { canvas, modelUrl, bridge, onMerit, onHumanStrike, onStyleChange, onMalletChange } =
    options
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
  let best = 0
  let running = true
  let interactive = true
  let demoMotion = false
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

  const strikeAt = (point: THREE.Vector3, human: boolean) => {
    strikePoint.copy(point)
    merit += 1
    best = Math.max(best, merit)
    if (human) {
      onHumanStrike?.()
    }
    onMerit(merit)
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
    if (!interactive) {
      return
    }
    if (dx * dx + dy * dy > TAP_MOVE_PX * TAP_MOVE_PX) {
      return
    }
    const hit = hitTarget(event.clientX, event.clientY)
    if (hit) {
      strikeAt(hit, true)
    }
  }

  canvas.addEventListener('pointerdown', onPointerDown)
  canvas.addEventListener('pointerup', onPointerUp)
  window.addEventListener('resize', resize)

  bridge.lifecycle.onPause(() => {
    running = false
    sound.pause()
  })
  bridge.lifecycle.onResume(() => {
    running = true
    lastTime = performance.now()
    if (!bridge.audio.isMuted()) {
      sound.resume()
    }
  })

  const tick = (now: number) => {
    const dt = Math.min(0.033, (now - lastTime) / 1000)
    lastTime = now
    if (running && bridge.lifecycle.isRunning()) {
      rig.controls.update()
      rig.applyBreathing((now - started) / 1000, demoMotion)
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
    setPaused: (paused) => {
      running = !paused
      if (paused) {
        sound.pause()
      } else {
        lastTime = performance.now()
      }
    },
    setInteractive: (enabled) => {
      interactive = enabled
      rig.setOrbitEnabled(enabled)
    },
    setDemoMotion: (enabled) => {
      demoMotion = enabled
    },
    setMuted: (muted) => {
      sound.setMuted(muted)
    },
    unlockAudio: () => {
      sound.unlock()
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
      strikeAt(strikePoint.set(0, 0.72, 0.12), false)
    },
    strikeAtClient: (clientX, clientY) => {
      const hit = hitTarget(clientX, clientY) ?? strikePoint.set(0, 0.72, 0.12)
      strikeAt(hit, true)
      return true
    },
    holdStrike: (progress) => {
      mallet.holdAt(progress)
    },
    getStyleId: () => host.activeStyleId,
    getSubPaletteId: () => host.activeSubPaletteId,
    getMalletId: () => mallet.getMalletId(),
    getMerit: () => merit,
    getBest: () => best,
    setMerit: (count) => {
      merit = Math.max(0, Math.floor(count))
      best = Math.max(best, merit)
      onMerit(merit)
    },
    getSaveState: () => ({
      merit,
      best,
      style: host.activeStyleId,
      palette: host.activeSubPaletteId,
      mallet: mallet.getMalletId(),
    }),
    applySaveState: (state) => {
      if (state.style) {
        applyPresentation(state.style, state.palette)
      } else if (state.palette) {
        host.setSubPalette(state.palette)
      }
      if (state.mallet) {
        applyMallet(state.mallet)
      }
      if (typeof state.best === 'number') {
        best = Math.max(best, state.best)
      }
      if (typeof state.merit === 'number') {
        merit = Math.max(0, Math.floor(state.merit))
        best = Math.max(best, merit)
        onMerit(merit)
      }
    },
    getAudioHeartbeat: () => sound.getHeartbeat(),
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
