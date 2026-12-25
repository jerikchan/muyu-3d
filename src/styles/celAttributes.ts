import * as THREE from 'three'

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

function smin(a: number, b: number, k: number): number {
  const h = Math.min(1, Math.max(0, 0.5 + (0.5 * (b - a)) / k))
  return b * (1 - h) + a * h - k * h * (1 - h)
}

function sdMouth2D(x: number, y: number): number {
  const mouthY = -0.17
  const qx = Math.max(Math.abs(x) - 0.4, 0)
  const slot = Math.hypot(qx, y - mouthY) - 0.072
  const holeL = Math.hypot(x + 0.47, y - mouthY) - 0.135
  const holeR = Math.hypot(x - 0.47, y - mouthY) - 0.135
  return smin(smin(slot, holeL, 0.05), holeR, 0.05)
}

function cavityWeight(x: number, y: number, z: number): number {
  const mouth = sdMouth2D(x, y)
  return (
    smoothstep(0.03, -0.015, mouth) *
    smoothstep(0.0, 0.12, z) *
    smoothstep(0.86, 0.66, z)
  )
}

/**
 * Bake object-space coordinates and a cavity mask onto a loaded GLB.
 * The approved cel shaders read these attributes, matching the prototype mesh.
 */
export function prepareCelAttributes(root: THREE.Object3D): void {
  root.updateMatrixWorld(true)
  const rootInverse = root.matrixWorld.clone().invert()

  const localBox = new THREE.Box3()
  const vertex = new THREE.Vector3()
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (!mesh.isMesh) {
      return
    }
    const position = mesh.geometry.getAttribute('position')
    if (!position) {
      return
    }
    for (let i = 0; i < position.count; i += 1) {
      vertex.fromBufferAttribute(position, i)
      mesh.localToWorld(vertex)
      vertex.applyMatrix4(rootInverse)
      localBox.expandByPoint(vertex)
    }
  })

  const size = localBox.getSize(new THREE.Vector3())
  const center = localBox.getCenter(new THREE.Vector3())
  const span = Math.max(size.x, size.y, size.z, 0.001)
  // The shipped GLB is authored in the prototype object space. Other models
  // are fitted into that space so the rune and cavity masks still land.
  const authoredInCelSpace = span > 1.6 && span < 2.8 && Math.abs(center.x) < 0.35
  const fitScale = authoredInCelSpace ? 1 : 2.05 / span

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (!mesh.isMesh) {
      return
    }

    const geometry = mesh.geometry
    const position = geometry.getAttribute('position')
    if (!position) {
      return
    }

    const cel = new Float32Array(position.count * 3)
    const cavity = new Float32Array(position.count)
    const isCavityMesh = mesh.name.toLowerCase().includes('cavity')

    for (let i = 0; i < position.count; i += 1) {
      vertex.fromBufferAttribute(position, i)
      mesh.localToWorld(vertex)
      vertex.applyMatrix4(rootInverse)
      const x = authoredInCelSpace ? vertex.x : (vertex.x - center.x) * fitScale
      const y = authoredInCelSpace ? vertex.y : (vertex.y - center.y) * fitScale
      const z = authoredInCelSpace ? vertex.z : (vertex.z - center.z) * fitScale
      cel[i * 3] = x
      cel[i * 3 + 1] = y
      cel[i * 3 + 2] = z
      cavity[i] = isCavityMesh ? 1 : cavityWeight(x, y, z)
    }

    geometry.setAttribute('celPosition', new THREE.BufferAttribute(cel, 3))
    geometry.setAttribute('cavity', new THREE.BufferAttribute(cavity, 1))
  })
}
