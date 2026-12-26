import * as THREE from 'three'

const MOUTH_Y = -0.16
const SLIT_ARC = (28 * Math.PI) / 180
const SLIT_HALF = 0.048
const SLIT_DEPTH = 0.27
const SLIT_MID = 0.76
const HOLE_RADIUS = 0.09
const HOLE_HALF = 0.26
const HOLE_SURFACE = 0.955

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

function smin(a: number, b: number, k: number): number {
  const h = Math.min(1, Math.max(0, 0.5 + (0.5 * (b - a)) / k))
  return b * (1 - h) + a * h - k * h * (1 - h)
}

function smax(a: number, b: number, k: number): number {
  return -smin(-a, -b, k)
}

function holeFrames(): {
  left: THREE.Vector3
  leftAxis: THREE.Vector3
  right: THREE.Vector3
  rightAxis: THREE.Vector3
} {
  const x = Math.sin(SLIT_ARC) * HOLE_SURFACE
  const z = Math.cos(SLIT_ARC) * HOLE_SURFACE
  return {
    left: new THREE.Vector3(-x, MOUTH_Y, z),
    leftAxis: new THREE.Vector3(-Math.sin(SLIT_ARC), 0, Math.cos(SLIT_ARC)),
    right: new THREE.Vector3(x, MOUTH_Y, z),
    rightAxis: new THREE.Vector3(Math.sin(SLIT_ARC), 0, Math.cos(SLIT_ARC)),
  }
}

const HOLES = holeFrames()

function sdCylinder(
  x: number,
  y: number,
  z: number,
  center: THREE.Vector3,
  axis: THREE.Vector3,
): number {
  const rx = x - center.x
  const ry = y - center.y
  const rz = z - center.z
  const axial = rx * axis.x + ry * axis.y + rz * axis.z
  const px = rx - axis.x * axial
  const py = ry - axis.y * axial
  const pz = rz - axis.z * axial
  const dRad = Math.hypot(px, py, pz) - HOLE_RADIUS
  const dAx = Math.abs(axial) - HOLE_HALF
  const outside = Math.hypot(Math.max(dRad, 0), Math.max(dAx, 0))
  const inside = Math.min(Math.max(dRad, dAx), 0)
  return outside + inside
}

function sdWrapSlit(x: number, y: number, z: number): number {
  const radial = Math.hypot(x, z)
  const ang = Math.atan2(x, z)
  const qy = (y - MOUTH_Y) / SLIT_HALF
  const qr = (radial - SLIT_MID) / SLIT_DEPTH
  const section = (Math.hypot(qy, qr) - 1) * Math.min(SLIT_HALF, SLIT_DEPTH)
  const angOut = (Math.abs(ang) - SLIT_ARC) * Math.max(radial, 0.36)
  let slit = smax(section, angOut, 0.028)
  slit = smax(slit, 0.03 - z, 0.05)
  return slit
}

function sdHoles(x: number, y: number, z: number): number {
  const left = sdCylinder(x, y, z, HOLES.left, HOLES.leftAxis)
  const right = sdCylinder(x, y, z, HOLES.right, HOLES.rightAxis)
  return smin(left, right, 0.02)
}

function sdMouth(x: number, y: number, z: number): number {
  return smin(sdWrapSlit(x, y, z), sdHoles(x, y, z), 0.042)
}

function sdInner(x: number, y: number, z: number): number {
  const qx = x / 0.66
  const qy = (y + 0.04) / 0.4
  const qz = (z + 0.02) / 0.58
  const k0 = Math.hypot(qx, qy, qz)
  const k1 = Math.hypot(qx / 0.66, qy / 0.4, qz / 0.58)
  return (k0 * (k0 - 1)) / Math.max(k1, 1e-8)
}

function cavityWeight(x: number, y: number, z: number): number {
  const carved = smin(sdInner(x, y, z), sdMouth(x, y, z), 0.026)
  return smoothstep(0.035, -0.018, carved)
}

function creviceWeight(x: number, y: number, z: number): number {
  const mouth = sdMouth(x, y, z)
  const lip = smoothstep(0.08, 0.01, Math.abs(mouth)) * smoothstep(-0.02, 0.07, mouth)
  return Math.min(1, lip * 0.85)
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
  const authoredInCelSpace = span > 1.6 && span < 2.8 && Math.abs(center.x) < 0.35
  const fitScale = authoredInCelSpace ? 1 : 2.0 / span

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
