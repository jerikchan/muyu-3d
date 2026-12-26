import * as THREE from 'three'

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

/**
 * Sound-slit cavity in centered bounding-box space.
 * The kaitain mesh rests with its base at y = 0; after centering, the
 * horizontal +Z mouth sits near y = 0 and the carved handle occupies -Z.
 */
function cavityWeight(
  x: number,
  y: number,
  z: number,
  nx: number,
  _ny: number,
  nz: number,
): number {
  const band = 1 - smoothstep(0.052, 0.094, Math.abs(y))
  if (band <= 0) {
    return 0
  }

  const side = smoothstep(0.22, 0.64, Math.abs(x))
  const frontLimit = -0.04 + 0.58 * side
  const behind = 1 - smoothstep(frontLimit, frontLimit + 0.16, z)
  if (behind <= 0) {
    return 0
  }

  // Outer rear shell and dragon handle face away from the slit.
  if (z < -0.6 || (z < -0.4 && nz < -0.12)) {
    return 0
  }

  const radius = Math.hypot(x, z)
  const radial = radius > 1e-5 ? (nx * x + nz * z) / radius : 0
  const sideShell =
    smoothstep(0.56, 0.66, Math.abs(x)) *
    smoothstep(0.48, 0.68, Math.abs(nx)) *
    smoothstep(0.18, 0.32, radial) *
    (1 - smoothstep(0.12, 0.28, z))
  const outerShell =
    smoothstep(0.5, 0.68, radial) *
    smoothstep(0.7, 0.82, radius) *
    (1 - smoothstep(0.08, 0.22, z))

  return band * behind * (1 - sideShell) * (1 - outerShell)
}

function creviceWeight(
  y: number,
  z: number,
  cavity: number,
): number {
  const lipBand = smoothstep(0.048, 0.07, Math.abs(y)) * (1 - smoothstep(0.1, 0.14, Math.abs(y)))
  const lipFront = smoothstep(0.28, 0.52, z) * (1 - smoothstep(0.92, 1.02, z))
  const lip = lipBand * lipFront * (1 - cavity)
  return Math.min(1, cavity * 0.35 + lip * 0.55)
}

/**
 * Bake centered object-space coordinates, a cavity mask, and crevice AO
 * onto a loaded GLB. Style shaders read these attributes in that space.
 */
export function prepareCelAttributes(root: THREE.Object3D): void {
  root.updateMatrixWorld(true)
  const rootInverse = root.matrixWorld.clone().invert()

  const localBox = new THREE.Box3()
  const vertex = new THREE.Vector3()
  const normal = new THREE.Vector3()
  const normalMatrix = new THREE.Matrix3()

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

  const center = localBox.getCenter(new THREE.Vector3())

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
    if (!geometry.getAttribute('normal')) {
      geometry.computeVertexNormals()
    }
    const normals = geometry.getAttribute('normal')

    const cel = new Float32Array(position.count * 3)
    const cavity = new Float32Array(position.count)
    const crevice = new Float32Array(position.count)
    const isCavityMesh = mesh.name.toLowerCase().includes('cavity')
    normalMatrix.getNormalMatrix(mesh.matrixWorld)

    for (let i = 0; i < position.count; i += 1) {
      vertex.fromBufferAttribute(position, i)
      mesh.localToWorld(vertex)
      vertex.applyMatrix4(rootInverse)
      const x = vertex.x - center.x
      const y = vertex.y - center.y
      const z = vertex.z - center.z
      cel[i * 3] = x
      cel[i * 3 + 1] = y
      cel[i * 3 + 2] = z

      if (normals) {
        normal.fromBufferAttribute(normals, i)
        normal.applyMatrix3(normalMatrix).transformDirection(rootInverse).normalize()
      } else {
        normal.set(0, 1, 0)
      }

      const cavityValue = isCavityMesh
        ? 1
        : cavityWeight(x, y, z, normal.x, normal.y, normal.z)
      cavity[i] = cavityValue
      crevice[i] = isCavityMesh ? 1 : creviceWeight(y, z, cavityValue)
    }

    geometry.setAttribute('celPosition', new THREE.BufferAttribute(cel, 3))
    geometry.setAttribute('cavity', new THREE.BufferAttribute(cavity, 1))
    geometry.setAttribute('crevice', new THREE.BufferAttribute(crevice, 1))
  })
}
