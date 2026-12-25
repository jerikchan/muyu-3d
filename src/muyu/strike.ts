import * as THREE from 'three'

export class StrikeAnimator {
  private readonly target: THREE.Object3D
  private readonly restScale = new THREE.Vector3(1, 1, 1)
  private readonly restPosition = new THREE.Vector3()
  private elapsed = 1
  private active = false

  constructor(target: THREE.Object3D) {
    this.target = target
    this.restScale.copy(target.scale)
    this.restPosition.copy(target.position)
  }

  trigger(): void {
    this.elapsed = 0
    this.active = true
  }

  update(dt: number): void {
    if (!this.active) {
      return
    }

    this.elapsed += dt
    const t = this.elapsed
    const squash = Math.exp(-t * 9.5) * Math.cos(t * 22)
    const rebound = 1 - squash * 0.085
    const widen = 1 + squash * 0.045

    this.target.scale.set(
      this.restScale.x * widen,
      this.restScale.y * rebound,
      this.restScale.z * widen,
    )
    this.target.position.y = this.restPosition.y - Math.max(0, squash) * 0.035

    if (t > 0.55) {
      this.target.scale.copy(this.restScale)
      this.target.position.copy(this.restPosition)
      this.active = false
    }
  }
}
