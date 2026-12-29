import { isTemple } from '../../styles/templeScenes'
import * as THREE from 'three'
import { disposeObject } from './geometry'
import { tickMalletMaterials, trailColors } from './materials'
import { buildMallet } from './variants'
import type { BuiltMallet, MalletId } from './types'

const Y_AXIS = new THREE.Vector3(0, 1, 0)
const NEG_Y = new THREE.Vector3(0, -1, 0)
const TRAIL_SAMPLES = 18

type StrikePhase = 'idle' | 'down' | 'hold' | 'up'

export interface MalletRigOptions {
  scene: THREE.Scene
  muyu: THREE.Object3D
}

function easeInCubic(t: number): number {
  return t * t * t
}

function easeOutCubic(t: number): number {
  const u = 1 - t
  return 1 - u * u * u
}

function easeOutBack(t: number): number {
  const c1 = 1.201
  const c3 = c1 + 1
  return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2
}

export class MalletRig {
  private readonly scene: THREE.Scene
  private readonly muyu: THREE.Object3D
  private readonly root = new THREE.Group()
  private readonly trailGroup = new THREE.Group()
  private built: BuiltMallet | null = null
  private malletId: MalletId = 'classic-cloth'
  private phase: StrikePhase = 'idle'
  private phaseTime = 0
  private charge = 0
  private strength = 1
  private fromQuat = new THREE.Quaternion()
  private restQuat = new THREE.Quaternion()
  private hitQuat = new THREE.Quaternion()
  private impactQueued = false
  private onImpact: (() => void) | null = null
  private holdProgress: number | null = null
  private fishTop = 0.78
  private tasselAngle = 0
  private tasselVel = 0
  private trailPositions: THREE.Vector3[] = []
  private trailMesh: THREE.Mesh | null = null
  private burst: THREE.Group | null = null
  private burstLife = -1
  private styleId = 'cel-botw'
  private readonly tmpHead = new THREE.Vector3()
  private readonly tmpPivot = new THREE.Vector3()
  private readonly tmpDir = new THREE.Vector3()
  private readonly tmpHang = new THREE.Vector3()
  private readonly tmpQuat = new THREE.Quaternion()

  constructor(options: MalletRigOptions) {
    this.scene = options.scene
    this.muyu = options.muyu
    this.root.name = 'MalletRig'
    this.trailGroup.name = 'MalletTrailVfx'
    this.scene.add(this.root)
    this.scene.add(this.trailGroup)
    this.measureFish()
    this.setMallet('classic-cloth')
  }

  getMalletId(): MalletId {
    return this.malletId
  }

  getRoot(): THREE.Object3D {
    return this.root
  }

  isVisible(): boolean {
    return this.malletId !== 'none' && this.built !== null
  }

  setStyle(styleId: string): void {
    if (this.styleId !== styleId) {
      this.phase = 'idle'
      this.charge = 0
    }
    this.styleId = styleId
    this.rebuildTrailMaterial()
    if (this.built) {
      this.layoutRestPose()
    }
  }

  setMallet(id: MalletId): void {
    this.finishImpact()
    this.charge = 0
    this.clearBuilt()
    this.malletId = id
    this.phase = 'idle'
    this.phaseTime = 0
    this.impactQueued = false
    this.holdProgress = null
    this.tasselAngle = 0
    this.tasselVel = 0
    this.clearTrail()
    if (id === 'none') {
      this.root.visible = false
      this.trailGroup.visible = false
      return
    }
    this.root.visible = true
    this.trailGroup.visible = id === 'style-trail'
    this.built = buildMallet(id)
    this.root.add(this.built.root)
    this.layoutRestPose()
    this.rebuildTrailMaterial()
  }

  syncToFish(): void {
    this.root.position.copy(this.muyu.position)
    this.root.quaternion.copy(this.muyu.quaternion)
    this.root.scale.set(1, 1, 1)
    this.root.updateMatrixWorld(true)
  }

  setCharge(value: number): void {
    this.charge = THREE.MathUtils.clamp(value, 0, 1)
  }

  trigger(onImpact: () => void, strength = 1): void {
    if (!this.built) {
      onImpact()
      return
    }
    if (this.impactQueued) {
      this.finishImpact()
    }
    this.strength = strength
    this.charge = 0
    this.onImpact = onImpact
    this.impactQueued = true
    this.holdProgress = null
    this.fromQuat.copy(this.built.swing.quaternion)
    this.phase = 'down'
    this.phaseTime = 0
    this.tasselVel += 7.5 * strength
  }

  holdAt(progress: number): void {
    this.holdProgress = THREE.MathUtils.clamp(progress, 0, 1)
    this.phase = 'idle'
    this.applySwing(this.holdProgress)
  }

  releaseHold(): void {
    this.holdProgress = null
    this.applySwing(0)
  }

  update(dt: number, elapsed: number): void {
    this.syncToFish()
    if (!this.built) {
      return
    }

    tickMalletMaterials(this.root, elapsed)

    if (this.holdProgress !== null) {
      this.applySwing(this.holdProgress)
      this.updateTassel(dt)
      this.updateTrail(false)
      return
    }

    const seated = isTemple(this.styleId)
    if (this.phase === 'down') {
      this.phaseTime += dt
      const t = Math.min(1, this.phaseTime / (seated ? 0.082 : this.built.feel.downDuration))
      this.built.swing.quaternion.slerpQuaternions(this.fromQuat, this.hitQuat, easeInCubic(t))
      if (t >= 1) {
        this.phase = 'hold'
        this.phaseTime = 0
        this.finishImpact()
        this.spawnBurst()
      }
    } else if (this.phase === 'hold') {
      this.phaseTime += dt
      this.built.swing.quaternion.copy(this.hitQuat)
      if (this.phaseTime >= (seated ? 0.016 : this.built.feel.holdDuration)) {
        this.phase = 'up'
        this.phaseTime = 0
        this.fromQuat.copy(this.hitQuat)
      }
    } else if (this.phase === 'up') {
      this.phaseTime += dt
      const t = Math.min(1, this.phaseTime / (seated ? 0.31 : this.built.feel.upDuration))
      const eased =
        this.built.id === 'classic-cloth' ? easeOutBack(Math.min(t, 1)) : easeOutCubic(t)
      // A short overshoot at the wrist, then settle. Preserve each original mallet elsewhere.
      const clamped = seated
        ? 1 - (1 - t) ** 3 * Math.cos(t * (5.5 + this.strength))
        : Math.min(1, Math.max(0, eased))
      this.built.swing.quaternion.slerpQuaternions(this.fromQuat, this.restQuat, clamped)
      if (t >= 1) {
        this.phase = 'idle'
        this.built.swing.quaternion.copy(this.restQuat)
      }
    } else {
      if (seated && this.charge > 0) this.applySwing(-this.charge * 0.92)
      else this.built.swing.quaternion.copy(this.restQuat)
      if (this.built.id === 'style-trail') {
        this.built.swing.position.y = Math.sin(elapsed * 2.1) * 0.012
      }
    }

    this.updateTassel(dt)
    this.updateTrail(this.phase === 'down' || this.phase === 'hold')
    this.updateBurst(dt)
  }

  dispose(): void {
    this.clearBuilt()
    this.clearTrail()
    this.scene.remove(this.root)
    this.scene.remove(this.trailGroup)
  }

  private measureFish(): void {
    const savedQuat = this.muyu.quaternion.clone()
    this.muyu.quaternion.identity()
    this.muyu.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(this.muyu)
    this.fishTop = box.max.y - this.muyu.position.y
    this.muyu.quaternion.copy(savedQuat)
    this.muyu.updateMatrixWorld(true)
    if (!Number.isFinite(this.fishTop)) {
      this.fishTop = 0.78
    }
  }

  private layoutRestPose(): void {
    if (!this.built) {
      return
    }
    this.measureFish()
    const length = this.built.length
    const hit = new THREE.Vector3(0.04, this.fishTop + this.built.headRadius * 0.97, 0.14)
    const pommelDir = new THREE.Vector3(0.94, 0.26, 0.04).normalize()
    const pommel = hit.clone().addScaledVector(pommelDir, length)
    const rest = new THREE.Vector3(
      0.16,
      this.fishTop +
        this.built.headRadius +
        (isTemple(this.styleId) ? 0.265 : 0.06) +
        this.built.feel.restLift,
      0.16,
    )
    rest.sub(pommel).normalize().multiplyScalar(length).add(pommel)

    this.built.root.scale.setScalar(1)
    this.built.root.position.copy(pommel)
    this.built.swing.position.set(0, 0, 0)
    this.restQuat.copy(this.aim(pommel, rest))
    this.hitQuat.copy(this.aim(pommel, hit))
    this.built.swing.quaternion.copy(this.restQuat)
    this.root.updateMatrixWorld(true)
  }

  private aim(pivot: THREE.Vector3, head: THREE.Vector3): THREE.Quaternion {
    this.tmpDir.copy(head).sub(pivot).normalize()
    return new THREE.Quaternion().setFromUnitVectors(Y_AXIS, this.tmpDir)
  }

  private applySwing(progress: number): void {
    if (!this.built) {
      return
    }
    this.built.swing.quaternion.slerpQuaternions(this.restQuat, this.hitQuat, progress)
  }

  finishImpact(): void {
    if (!this.impactQueued) {
      return
    }
    this.impactQueued = false
    const callback = this.onImpact
    this.onImpact = null
    callback?.()
  }

  private updateTassel(dt: number): void {
    const tassel = this.built?.tassel
    if (!tassel) {
      return
    }
    const gravity = 18
    const damping = 3.4
    this.tasselVel += (-gravity * Math.sin(this.tasselAngle) - damping * this.tasselVel) * dt
    if (this.phase === 'down') {
      this.tasselVel += 10 * dt
    } else if (this.phase === 'up') {
      this.tasselVel -= 6 * dt
    }
    this.tasselAngle += this.tasselVel * dt
    this.tasselAngle = THREE.MathUtils.clamp(this.tasselAngle, -0.9, 0.9)
    this.built?.root.getWorldQuaternion(this.tmpQuat)
    this.tmpHang.copy(NEG_Y).applyQuaternion(this.tmpQuat.invert())
    this.tmpHang.x += Math.sin(this.tasselAngle) * 0.62
    this.tmpHang.z += Math.cos(this.tasselAngle * 0.7) * 0.08
    this.tmpHang.normalize()
    tassel.quaternion.setFromUnitVectors(NEG_Y, this.tmpHang)
  }

  private rebuildTrailMaterial(): void {
    if (this.trailMesh) {
      this.trailGroup.remove(this.trailMesh)
      this.trailMesh.geometry.dispose()
      ;(this.trailMesh.material as THREE.Material).dispose()
      this.trailMesh = null
    }
    if (this.malletId !== 'style-trail') {
      return
    }
    const colors = trailColors(this.styleId)
    const geometry = new THREE.BufferGeometry()
    const positions = new Float32Array(TRAIL_SAMPLES * 2 * 3)
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    const material = new THREE.MeshBasicMaterial({
      color: colors.core,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: this.styleId === 'sumi-okami' ? THREE.NormalBlending : THREE.AdditiveBlending,
    })
    this.trailMesh = new THREE.Mesh(geometry, material)
    this.trailMesh.name = 'MalletTrailRibbon'
    this.trailMesh.frustumCulled = false
    this.trailMesh.raycast = () => undefined
    this.trailMesh.userData.ignoreHit = true
    this.trailGroup.add(this.trailMesh)
  }

  private updateTrail(active: boolean): void {
    if (!this.built?.trailAnchor || !this.trailMesh) {
      return
    }
    this.built.trailAnchor.getWorldPosition(this.tmpHead)
    this.trailPositions.push(this.tmpHead.clone())
    if (this.trailPositions.length > TRAIL_SAMPLES) {
      this.trailPositions.shift()
    }
    const positions = this.trailMesh.geometry.getAttribute('position') as THREE.BufferAttribute
    const width = this.styleId === 'sumi-okami' ? 0.08 : 0.055
    for (let i = 0; i < TRAIL_SAMPLES; i += 1) {
      const sample =
        this.trailPositions[Math.min(i, this.trailPositions.length - 1)] ?? this.tmpHead
      const next = this.trailPositions[Math.min(i + 1, this.trailPositions.length - 1)] ?? sample
      this.tmpDir.copy(next).sub(sample)
      if (this.tmpDir.lengthSq() < 1e-6) {
        this.tmpDir.set(0, 1, 0)
      }
      this.tmpDir.normalize()
      this.tmpPivot.set(-this.tmpDir.z, 0, this.tmpDir.x).normalize().multiplyScalar(width)
      positions.setXYZ(
        i * 2,
        sample.x + this.tmpPivot.x,
        sample.y + this.tmpPivot.y,
        sample.z + this.tmpPivot.z,
      )
      positions.setXYZ(
        i * 2 + 1,
        sample.x - this.tmpPivot.x,
        sample.y - this.tmpPivot.y,
        sample.z - this.tmpPivot.z,
      )
    }
    positions.needsUpdate = true
    this.trailMesh.geometry.setIndex(this.trailIndex())
    const material = this.trailMesh.material as THREE.MeshBasicMaterial
    material.opacity = active
      ? this.styleId === 'studio-pbr'
        ? 0.42
        : 0.7
      : Math.max(0, material.opacity - 0.08)
  }

  private trailIndex(): number[] {
    const index: number[] = []
    for (let i = 0; i < TRAIL_SAMPLES - 1; i += 1) {
      const a = i * 2
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
    return index
  }

  private spawnBurst(): void {
    if (this.malletId !== 'style-trail' || !this.built) {
      return
    }
    this.clearBurst()
    const colors = trailColors(this.styleId)
    const group = new THREE.Group()
    group.name = 'MalletImpactBurst'
    this.built.head.getWorldPosition(this.tmpHead)
    group.position.copy(this.tmpHead)

    if (this.styleId === 'pixel-stardew') {
      const count = 14
      const positions = new Float32Array(count * 3)
      const sparks = new THREE.Points(
        new THREE.BufferGeometry().setAttribute(
          'position',
          new THREE.BufferAttribute(positions, 3),
        ),
        new THREE.PointsMaterial({
          color: colors.core,
          size: 0.06,
          transparent: true,
          depthWrite: false,
        }),
      )
      sparks.userData.ignoreHit = true
      group.add(sparks)
    } else {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.05, this.styleId === 'sumi-okami' ? 0.09 : 0.075, 28),
        new THREE.MeshBasicMaterial({
          color: colors.glow,
          transparent: true,
          opacity: 0.85,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      )
      ring.rotation.x = -Math.PI / 2
      ring.userData.ignoreHit = true
      group.add(ring)
    }

    this.scene.add(group)
    this.burst = group
    this.burstLife = 0
  }

  private updateBurst(dt: number): void {
    if (!this.burst || this.burstLife < 0) {
      return
    }
    this.burstLife += dt
    const fade = Math.max(0, 1 - this.burstLife / 0.38)
    this.burst.traverse((obj) => {
      const mesh = obj as THREE.Mesh
      if (mesh.isMesh) {
        const material = mesh.material as THREE.MeshBasicMaterial
        material.opacity = fade * 0.85
        mesh.scale.setScalar(1 + this.burstLife * 3.2)
      }
      const points = obj as THREE.Points
      if (points.isPoints) {
        const positions = points.geometry.getAttribute('position') as THREE.BufferAttribute
        for (let i = 0; i < positions.count; i += 1) {
          const theta = (i / positions.count) * Math.PI * 2
          const dist = this.burstLife * (0.55 + (i % 4) * 0.12)
          positions.setXYZ(i, Math.cos(theta) * dist, this.burstLife * 0.35, Math.sin(theta) * dist)
        }
        positions.needsUpdate = true
        ;(points.material as THREE.PointsMaterial).opacity = fade
      }
    })
    if (this.burstLife >= 0.38) {
      this.clearBurst()
    }
  }

  private clearBurst(): void {
    if (!this.burst) {
      return
    }
    this.burst.traverse((obj) => {
      const mesh = obj as THREE.Mesh
      if (mesh.isMesh || (obj as THREE.Points).isPoints) {
        mesh.geometry?.dispose()
        const material = mesh.material
        if (material && !Array.isArray(material)) {
          material.dispose()
        }
      }
    })
    this.burst.parent?.remove(this.burst)
    this.burst = null
    this.burstLife = -1
  }

  private clearTrail(): void {
    this.trailPositions = []
    if (this.trailMesh) {
      this.trailGroup.remove(this.trailMesh)
      this.trailMesh.geometry.dispose()
      ;(this.trailMesh.material as THREE.Material).dispose()
      this.trailMesh = null
    }
    this.clearBurst()
  }

  private clearBuilt(): void {
    if (!this.built) {
      return
    }
    this.root.remove(this.built.root)
    disposeObject(this.built.root)
    this.built = null
  }
}
