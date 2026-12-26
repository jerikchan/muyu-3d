import * as THREE from 'three'
import type { MalletPart } from './types'

export function lathe(
  profile: ReadonlyArray<readonly [number, number]>,
  segments = 40,
): THREE.LatheGeometry {
  const points = profile.map(([radius, y]) => new THREE.Vector2(Math.max(radius, 0.0008), y))
  const geometry = new THREE.LatheGeometry(points, segments)
  geometry.computeVertexNormals()
  return geometry
}

export function markPart(
  mesh: THREE.Mesh,
  part: MalletPart,
  extras?: { skipOutline?: boolean; ignoreHit?: boolean },
): THREE.Mesh {
  mesh.userData.malletPart = part
  mesh.castShadow = part !== 'fx'
  mesh.receiveShadow = part !== 'fx'
  if (extras?.skipOutline) {
    mesh.userData.skipOutline = true
  }
  if (extras?.ignoreHit || part === 'fx') {
    mesh.userData.ignoreHit = true
    mesh.raycast = () => undefined
  }
  return mesh
}

export function meshFrom(
  geometry: THREE.BufferGeometry,
  part: MalletPart,
  name: string,
  extras?: { skipOutline?: boolean; ignoreHit?: boolean },
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: 0xffffff }))
  mesh.name = name
  return markPart(mesh, part, extras)
}

export function disposeObject(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (!mesh.isMesh && !(obj as THREE.Points).isPoints && !(obj as THREE.Line).isLine) {
      return
    }
    const drawable = obj as THREE.Mesh
    drawable.geometry?.dispose()
    const material = drawable.material
    if (!material) {
      return
    }
    const list = Array.isArray(material) ? material : [material]
    for (const item of list) {
      if (!item.userData.keepAlive) {
        item.dispose()
      }
    }
  })
}

export function taperedHandleProfile(
  length: number,
  rPommel: number,
  rNeck: number,
  grooves?: { start: number; end: number; count: number; depth: number },
): Array<[number, number]> {
  const points: Array<[number, number]> = []
  const knob = Math.max(0.04, rPommel * 1.15)
  points.push([0.001, 0])
  points.push([rPommel * 0.72, knob * 0.28])
  points.push([rPommel, knob * 0.72])
  points.push([rPommel * 0.92, knob * 1.35])

  const startY = knob * 1.35
  const steps = 36
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps
    const y = startY + (length - startY) * t
    let radius = THREE.MathUtils.lerp(rPommel * 0.86, rNeck, t)
    if (grooves && y >= grooves.start && y <= grooves.end) {
      const u = (y - grooves.start) / Math.max(grooves.end - grooves.start, 0.001)
      const wave = Math.sin(u * Math.PI * grooves.count)
      radius -= Math.max(0, wave) * grooves.depth
    }
    points.push([radius, y])
  }
  return points
}
