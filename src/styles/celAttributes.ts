import * as THREE from 'three'

const MOUTH_Y = -0.175
const SLIT_ARC = (74 * Math.PI) / 180
const HOLE_RADIUS = 0.118
const HOLE_SURFACE = 0.99

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

function smin(a: number, b: number, k: number): number {
  const h = Math.min(1, Math.max(0, 0.5 + (0.5 * (b - a)) / k))
  return b * (1 - h) + a * h - k * h * (1 - h)
}

function holeCenters(): { left: THREE.Vector3; right: THREE.Vector3 } {
  const x = Math.sin(SLIT_ARC) * HOLE_SURFACE
  const z = Math.cos(SLIT_ARC) * HOLE_SURFACE
  return {
    left: new THREE.Vector3(-x, MOUTH_Y, z),
    right: new THREE.Vector3(x, MOUTH_Y, z),
  }
}

const HOLES = holeCenters()

function sdWrapSlit(x: number, y: number, z: number): number {
  const radial = Math.hypot(x, z)
  const ang = Math.atan2(x, z)
  const major = 0.955 + 0.035 * Math.min(1, Math.max(0, z))
  const torus = Math.hypot(radial - major, y - MOUTH_Y) - 0.072
  const angOut = (Math.abs(ang) - SLIT_ARC) * 0.92
  let slit = Math.max(torus, angOut)
  slit = Math.max(slit, -0.08 - z)
  slit = Math.max(slit, 0.42 - radial)
  return slit
}

function sdHoles(x: number, y: number, z: number): number {
  const left = Math.hypot(x - HOLES.left.x, y - HOLES.left.y, z - HOLES.left.z) - HOLE_RADIUS
  const right = Math.hypot(x - HOLES.right.x, y - HOLES.right.y, z - HOLES.right.z) - HOLE_RADIUS
  return Math.min(left, right)
}

function sdInner(x: number, y: number, z: number): number {
  const qx = x / 0.8
  const qy = (y + 0.07) / 0.5
  const qz = (z + 0.05) / 0.72
  const k0 = Math.hypot(qx, qy, qz)
  const k1 = Math.hypot(qx / 0.8, qy / 0.5, qz / 0.72)
  return (k0 * (k0 - 1)) / Math.max(k1, 1e-8)
}

function cavityWeight(x: number, y: number, z: number): number {
  const slit = sdWrapSlit(x, y, z)
  const holes = sdHoles(x, y, z)
  const inner = sdInner(x, y, z)
  const carved = smin(smin(inner, slit, 0.03), holes, 0.025)
  return smoothstep(0.04, -0.02, carved)
}

function creviceWeight(x: number, y: number, z: number): number {
  const slit = sdWrapSlit(x, y, z)
  const holes = sdHoles(x, y, z)
  const lip = smoothstep(0.09, 0.01, Math.abs(slit)) * smoothstep(-0.02, 0.08, slit)
  const holeRim = smoothstep(0.08, 0.01, Math.abs(holes))
  const flank = smoothstep(0.28, 0.58, Math.abs(x))
  const rear = smoothstep(0.35, -0.12, z)
  const scaleBand =
    Math.max(flank, rear * 0.8) *
    smoothstep(-0.52, -0.32, y) *
    (1 - smoothstep(0.32, 0.52, y)) *
    (1 - smoothstep(0.18, 0.5, z) * smoothstep(0.0, 0.24, y))
  return Math.min(1, lip * 0.85 + holeRim * 0.7 + scaleBand * 0.16)
}

/**
 * Bake object-space coordinates, a cavity mask, and crevice AO onto a loaded GLB.
 * Style shaders read these attributes in the authored wooden-fish object space.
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
  // The shipped GLB is authored in the wooden-fish object space. Other models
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
    const crevice = new Float32Array(position.count)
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
      crevice[i] = isCavityMesh ? 1 : creviceWeight(x, y, z)
    }

    geometry.setAttribute('celPosition', new THREE.BufferAttribute(cel, 3))
    geometry.setAttribute('cavity', new THREE.BufferAttribute(cavity, 1))
    geometry.setAttribute('crevice', new THREE.BufferAttribute(crevice, 1))
  })
}
