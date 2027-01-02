import { isTemple } from '../styles/templeScenes'
import * as THREE from 'three'
import { MuyuSound } from '../audio'
import { createOrbitRig, createStudioRenderer } from '../core-3d'
import {
  AutoTapLoop,
  AUTOTAP_UNLOCK_MERIT,
  saveAutoTapSpeed,
  saveMerit,
  type AutoTapSpeedId,
} from '../game'
import type { PlatformBridge } from '../sdk-bridge'
import { DEFAULT_STYLE_ID, getArtStyleInfo, StyleHost } from '../styles'
import { loadMuyuModel } from './loadMuyu'
import { DEFAULT_MALLET_ID, MalletRig, type MalletId } from './mallets'
import { StrikeAnimator } from './strike'

export interface StrikeFeedback {
  x: number
  y: number
}

export interface MuyuSaveState {
  merit: number
  best: number
  style: string
  palette: string
  mallet: MalletId
  blessing?: string
  autoTapSpeed?: AutoTapSpeedId
}

export interface MuyuApp {
  setStyle: (id: string) => void
  setSubPalette: (id: string) => void
  setMallet: (id: MalletId) => void
  setAutoRotate: (enabled: boolean) => void
  changeShot: (direction: number) => void
  setDrawerOpen: (open: boolean) => void
  setAutoTap: (enabled: boolean) => boolean
  setAutoTapSpeed: (id: AutoTapSpeedId) => void
  setPaused: (paused: boolean) => void
  setInteractive: (enabled: boolean) => void
  setDemoMotion: (enabled: boolean) => void
  setMuted: (muted: boolean) => void
  setPersistMerit: (enabled: boolean) => void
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
  isAutoTapEnabled: () => boolean
  getAutoTapSpeed: () => AutoTapSpeedId
  dispose: () => void
}

export interface MuyuAppOptions {
  canvas: HTMLCanvasElement
  modelUrl: string | ArrayBuffer
  bridge: PlatformBridge
  initialMerit?: number
  initialAutoTapSpeed?: AutoTapSpeedId
  persistMerit?: boolean
  onMerit: (count: number) => void
  onFirstFrame?: () => void
  onImpact?: (feedback: StrikeFeedback) => void
  onHumanStrike?: () => void
  onAutoTapChange?: (enabled: boolean) => void
  onStyleChange?: (styleId: string, subPaletteId: string) => void
  onMalletChange?: (malletId: MalletId) => void
}

const TAP_MOVE_PX = 6

export async function createMuyuApp(options: MuyuAppOptions): Promise<MuyuApp> {
  const {
    canvas,
    modelUrl,
    bridge,
    onMerit,
    onImpact,
    onHumanStrike,
    onAutoTapChange,
    onStyleChange,
    onMalletChange,
  } = options
  let persistMerit = options.persistMerit !== false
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
  const projected = new THREE.Vector3()
  let merit = Math.max(0, Math.floor(options.initialMerit ?? 0))
  let best = merit
  let running = true
  let interactive = true
  let demoMotion = false
  let lastTime = performance.now()
  const started = performance.now()
  let downX = 0,
    downY = 0
  let downId: number | null = null
  let dragged = false
  let holdStart: number | null = null
  let heldPoint: THREE.Vector3 | null = null
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  const chargeAt = (now: number) =>
    holdStart === null ? 0 : THREE.MathUtils.clamp((now - holdStart - 150) / 620, 0, 1)
  const clearPointer = () => {
    downId = null
    holdStart = null
    heldPoint = null
    dragged = false
    mallet.setCharge(0)
  }
  let firstFrameRendered = false
  let frameHandle: number | null = null
  let contextLost = false
  let restoreTimer: number | null = null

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
    clearPointer()
    mallet.finishImpact()
    strike.reset()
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

  // A dynamic CSS viewport may settle after window.resize (especially on iOS).
  // Keep the drawing buffer, camera projection and postprocessing targets in
  // lockstep with the actual canvas before drawing any frame.
  let viewportWidth = 0
  let viewportHeight = 0
  let viewportDpr = 0
  const syncViewport = () => {
    if (contextLost) return false
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    if (width <= 0 || height <= 0) return false
    if (width === viewportWidth && height === viewportHeight && dpr === viewportDpr) return false
    clearPointer()
    studio.resize(width, height, dpr)
    rig.resize(width, height)
    host.resize()
    viewportWidth = width
    viewportHeight = height
    viewportDpr = dpr
    return true
  }

  const resize = () => {
    // ResizeObserver runs before paint, after layout. Redraw the same scene
    // rather than letting the browser stretch the previous drawing buffer.
    if (syncViewport() && firstFrameRendered && running && bridge.lifecycle.isRunning()) {
      host.update(0, (performance.now() - started) / 1000)
      host.render()
    }
  }

  const fallback = document.querySelector<HTMLElement>('#webgl-fallback')
  const retryButton = document.querySelector<HTMLButtonElement>('#btn-webgl-retry')
  const hideFallback = () => {
    if (fallback) {
      fallback.hidden = true
    }
  }
  retryButton?.addEventListener('click', () => window.location.reload())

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

  const projectFeedback = (): StrikeFeedback => {
    const rect = canvas.getBoundingClientRect()
    const box = new THREE.Box3().setFromObject(muyu)
    box.getCenter(projected)
    projected.y = box.max.y
    projected.project(rig.camera)
    const topOffset = Math.max(36, rect.height * 0.16)
    const minTop = rect.height <= 460 ? 36 : 88
    const bottomOffset = rect.height <= 460 ? 52 : 120
    const x = rect.left + (projected.x * 0.5 + 0.5) * rect.width
    const y = rect.top + (-projected.y * 0.5 + 0.5) * rect.height - topOffset
    return {
      x: Math.min(rect.right - 48, Math.max(rect.left + 48, x)),
      y: Math.min(rect.bottom - bottomOffset, Math.max(rect.top + minTop, y)),
    }
  }

  const fireImpact = (point: THREE.Vector3, strength: number) => {
    const seated = isTemple(host.activeStyleId)
    const edge = seated ? Math.min(1, Math.abs(point.x)) : 0
    if (seated) onImpact?.(projectFeedback())
    sound.play(seated, seated ? strength : 1, edge)
    if (!seated) strike.trigger()
    else if (!reducedMotion.matches) strike.trigger(strength)
    host.onTap({ point, muyu, scene, camera: rig.camera, renderer: studio.renderer, strength })
  }

  const defaultStrikePoint = (): THREE.Vector3 => {
    const box = new THREE.Box3().setFromObject(muyu)
    const center = box.getCenter(new THREE.Vector3())
    return new THREE.Vector3(center.x, box.max.y - 0.02, center.z + 0.06)
  }

  const strikeAt = (point: THREE.Vector3, human: boolean, strength = 1) => {
    merit += 1
    best = Math.max(best, merit)
    if (persistMerit) {
      saveMerit(merit)
    }
    if (human) {
      onHumanStrike?.()
    }
    onMerit(merit)
    if (!isTemple(host.activeStyleId)) onImpact?.(projectFeedback())
    if (mallet.isVisible()) {
      mallet.trigger(() => fireImpact(point, strength), strength)
    } else {
      fireImpact(point, strength)
    }
  }

  const autoTap = new AutoTapLoop(() => {
    if (holdStart !== null) return
    if (merit < AUTOTAP_UNLOCK_MERIT) {
      autoTap.setEnabled(false)
      onAutoTapChange?.(false)
      return
    }
    sound.unlock()
    strikeAt(defaultStrikePoint(), false)
  })
  if (options.initialAutoTapSpeed) {
    autoTap.setSpeed(options.initialAutoTapSpeed)
  }

  const tapOnly = bridge.tapOnly === true
  const tapMoveLimit = tapOnly ? 16 : TAP_MOVE_PX
  if (tapOnly) rig.setOrbitEnabled(false)

  const onPointerDown = (event: PointerEvent) => {
    if (!interactive || !running || event.button !== 0) return
    if (!event.isPrimary) {
      clearPointer()
      return
    }
    sound.unlock()
    downX = event.clientX
    downY = event.clientY
    downId = event.pointerId
    dragged = false
    if (isTemple(host.activeStyleId) && !tapOnly) {
      canvas.setPointerCapture(event.pointerId)
      heldPoint = hitTarget(downX, downY)
      if (heldPoint) holdStart = performance.now()
    }
  }

  const onPointerMove = (event: PointerEvent) => {
    if (event.pointerId !== downId || !isTemple(host.activeStyleId) || tapOnly) return
    const dx = event.clientX - downX,
      dy = event.clientY - downY
    if (!dragged && Math.hypot(dx, dy) <= tapMoveLimit) return
    dragged = true
    holdStart = null
    mallet.setCharge(0)
  }

  const onPointerCancel = (event: PointerEvent) => {
    if (event.pointerId === downId) clearPointer()
  }

  const onPointerUp = (event: PointerEvent) => {
    if (event.pointerId !== downId) return
    const moved = dragged || Math.hypot(event.clientX - downX, event.clientY - downY) > tapMoveLimit
    const charge = chargeAt(performance.now())
    const contact = heldPoint
    clearPointer()
    if (!interactive || !running) return
    if (moved) {
      const dx = event.clientX - downX
      if (
        !tapOnly &&
        isTemple(host.activeStyleId) &&
        Math.abs(dx) > 56 &&
        Math.abs(dx) > 1.4 * Math.abs(event.clientY - downY)
      ) {
        rig.changeShot(dx < 0 ? 1 : -1)
      }
      return
    }
    const hit =
      contact ?? hitTarget(event.clientX, event.clientY) ?? (tapOnly ? defaultStrikePoint() : null)
    if (hit) strikeAt(hit, true, 1 + charge * 0.42)
  }

  canvas.addEventListener('pointermove', onPointerMove)
  canvas.addEventListener('pointercancel', onPointerCancel)
  canvas.addEventListener('lostpointercapture', onPointerCancel)
  window.addEventListener('blur', clearPointer)
  canvas.addEventListener('pointerdown', onPointerDown)
  canvas.addEventListener('pointerup', onPointerUp)
  window.addEventListener('resize', resize)
  window.visualViewport?.addEventListener('resize', resize)
  const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null
  resizeObserver?.observe(canvas)

  const tick = (now: number) => {
    frameHandle = null
    if (!running || contextLost || !bridge.lifecycle.isRunning()) {
      return
    }
    syncViewport()
    const frameSeconds = (now - lastTime) / 1000
    const dt = Math.min(0.033, frameSeconds)
    lastTime = now
    rig.update(Math.min(0.1, frameSeconds))
    if (holdStart !== null) mallet.setCharge(chargeAt(now))
    rig.applyBreathing((now - started) / 1000, demoMotion)
    // Keep the original animation order on styles that squash the fish.
    const seated = isTemple(host.activeStyleId)
    if (!seated) strike.update(dt)
    mallet.update(dt, (now - started) / 1000)
    if (seated) strike.update(dt)
    host.update(dt, (now - started) / 1000)
    host.render()
    if (!firstFrameRendered) {
      firstFrameRendered = true
      options.onFirstFrame?.()
    }
    frameHandle = requestAnimationFrame(tick)
  }

  const stopFrame = () => {
    if (frameHandle !== null) {
      cancelAnimationFrame(frameHandle)
      frameHandle = null
    }
  }

  const startFrame = () => {
    if (running && !contextLost && bridge.lifecycle.isRunning() && frameHandle === null) {
      lastTime = performance.now()
      frameHandle = requestAnimationFrame(tick)
    }
  }

  const onContextLost = (event: Event) => {
    event.preventDefault()
    clearPointer()
    contextLost = true
    stopFrame()
    sound.pause()
    autoTap.setPaused(true)
    if (persistMerit) {
      saveMerit(merit)
    }
    if (restoreTimer !== null) {
      window.clearTimeout(restoreTimer)
    }
    restoreTimer = window.setTimeout(() => {
      if (contextLost && fallback) {
        fallback.hidden = false
      }
    }, 1200)
  }

  const onContextRestored = () => {
    contextLost = false
    viewportWidth = viewportHeight = viewportDpr = 0
    if (restoreTimer !== null) {
      window.clearTimeout(restoreTimer)
      restoreTimer = null
    }
    hideFallback()
    applyPresentation(host.activeStyleId, host.activeSubPaletteId)
    applyMallet(mallet.getMalletId())
    autoTap.setPaused(!running)
    if (running && bridge.lifecycle.isRunning()) {
      startFrame()
    }
  }

  canvas.addEventListener('webglcontextlost', onContextLost)
  canvas.addEventListener('webglcontextrestored', onContextRestored)

  bridge.lifecycle.onPause(() => {
    clearPointer()
    running = false
    stopFrame()
    sound.pause()
    autoTap.setPaused(true)
  })
  bridge.lifecycle.onResume(() => {
    running = true
    autoTap.setPaused(contextLost)
    if (!bridge.audio.isMuted()) {
      sound.resume()
    }
    startFrame()
  })
  startFrame()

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
    changeShot: rig.changeShot,
    setAutoRotate: (enabled) => {
      rig.controls.autoRotate = enabled
    },
    setDrawerOpen: (open) => {
      rig.setDrawerOpen(open)
    },
    setAutoTap: (enabled) => {
      if (enabled && merit < AUTOTAP_UNLOCK_MERIT) {
        autoTap.setEnabled(false)
        onAutoTapChange?.(false)
        return false
      }
      if (enabled) {
        sound.unlock()
      }
      autoTap.setEnabled(enabled)
      onAutoTapChange?.(autoTap.isEnabled())
      return autoTap.isEnabled()
    },
    setAutoTapSpeed: (id) => {
      autoTap.setSpeed(id)
      if (persistMerit) {
        saveAutoTapSpeed(id)
      }
    },
    setPaused: (paused) => {
      running = !paused
      autoTap.setPaused(paused || contextLost)
      if (paused) {
        clearPointer()
        stopFrame()
        sound.pause()
      } else {
        startFrame()
      }
    },
    setInteractive: (enabled) => {
      if (!enabled) clearPointer()
      interactive = enabled
      rig.setOrbitEnabled(enabled && !tapOnly)
    },
    setDemoMotion: (enabled) => {
      demoMotion = enabled
      if (enabled) {
        autoTap.setEnabled(false)
        onAutoTapChange?.(false)
      }
    },
    setMuted: (muted) => {
      sound.setMuted(muted)
    },
    setPersistMerit: (enabled) => {
      persistMerit = enabled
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
      strikeAt(defaultStrikePoint(), false)
    },
    strikeAtClient: (clientX, clientY) => {
      const hit = hitTarget(clientX, clientY) ?? defaultStrikePoint()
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
      autoTapSpeed: autoTap.getSpeed(),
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
      if (state.autoTapSpeed) {
        autoTap.setSpeed(state.autoTapSpeed)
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
    isAutoTapEnabled: () => autoTap.isEnabled(),
    getAutoTapSpeed: () => autoTap.getSpeed(),
    dispose: () => {
      stopFrame()
      if (restoreTimer !== null) {
        window.clearTimeout(restoreTimer)
      }
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointercancel', onPointerCancel)
      canvas.removeEventListener('lostpointercapture', onPointerCancel)
      window.removeEventListener('blur', clearPointer)
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointerup', onPointerUp)
      canvas.removeEventListener('webglcontextlost', onContextLost)
      canvas.removeEventListener('webglcontextrestored', onContextRestored)
      window.removeEventListener('resize', resize)
      window.visualViewport?.removeEventListener('resize', resize)
      resizeObserver?.disconnect()
      autoTap.dispose()
      mallet.dispose()
      host.dispose()
      rig.dispose()
      studio.dispose()
    },
  }

  return app
}
