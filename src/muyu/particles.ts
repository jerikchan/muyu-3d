import * as THREE from 'three'

interface Burst {
  points: THREE.Points
  ring: THREE.Mesh
  velocities: Float32Array
  life: number
}

export class MeritParticles {
  private readonly bursts: Burst[] = []
  private readonly group = new THREE.Group()

  constructor(scene: THREE.Scene) {
    scene.add(this.group)
  }

  spawn(origin: THREE.Vector3): void {
    const count = 28
    const positions = new Float32Array(count * 3)
    const velocities = new Float32Array(count * 3)

    for (let i = 0; i < count; i += 1) {
      const theta = Math.random() * Math.PI * 2
      const phi = Math.random() * Math.PI * 0.55
      const speed = 0.55 + Math.random() * 0.85
      positions[i * 3] = origin.x
      positions[i * 3 + 1] = origin.y
      positions[i * 3 + 2] = origin.z
      velocities[i * 3] = Math.cos(theta) * Math.sin(phi) * speed
      velocities[i * 3 + 1] = Math.cos(phi) * speed * 0.9 + 0.25
      velocities[i * 3 + 2] = Math.sin(theta) * Math.sin(phi) * speed
    }

    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    const points = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({
        color: 0xe6c36a,
        size: 0.045,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      }),
    )

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.12, 0.16, 40),
      new THREE.MeshBasicMaterial({
        color: 0xf0d48a,
        transparent: true,
        opacity: 0.7,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    )
    ring.position.copy(origin)
    ring.rotation.x = -Math.PI / 2.4

    this.group.add(points)
    this.group.add(ring)
    this.bursts.push({ points, ring, velocities, life: 0 })
  }

  update(dt: number): void {
    for (let i = this.bursts.length - 1; i >= 0; i -= 1) {
      const burst = this.bursts[i]
      burst.life += dt
      const positions = burst.points.geometry.getAttribute('position') as THREE.BufferAttribute
      for (let p = 0; p < positions.count; p += 1) {
        positions.setXYZ(
          p,
          positions.getX(p) + burst.velocities[p * 3] * dt,
          positions.getY(p) + burst.velocities[p * 3 + 1] * dt,
          positions.getZ(p) + burst.velocities[p * 3 + 2] * dt,
        )
        burst.velocities[p * 3 + 1] -= 1.4 * dt
      }
      positions.needsUpdate = true

      const fade = Math.max(0, 1 - burst.life / 0.7)
      const pointMat = burst.points.material as THREE.PointsMaterial
      pointMat.opacity = fade
      const ringMat = burst.ring.material as THREE.MeshBasicMaterial
      ringMat.opacity = fade * 0.7
      const scale = 1 + burst.life * 2.4
      burst.ring.scale.setScalar(scale)

      if (burst.life >= 0.7) {
        this.release(burst)
        this.bursts.splice(i, 1)
      }
    }
  }

  dispose(): void {
    for (const burst of this.bursts) {
      this.release(burst)
    }
    this.bursts.length = 0
    this.group.parent?.remove(this.group)
  }

  private release(burst: Burst): void {
    this.group.remove(burst.points)
    this.group.remove(burst.ring)
    burst.points.geometry.dispose()
    ;(burst.points.material as THREE.Material).dispose()
    burst.ring.geometry.dispose()
    ;(burst.ring.material as THREE.Material).dispose()
  }
}
