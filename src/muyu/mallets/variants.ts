import * as THREE from 'three'
import { lathe, meshFrom, taperedHandleProfile } from './geometry'
import type { BuiltMallet } from './types'

function addHeadAnchor(swing: THREE.Group, y: number): THREE.Object3D {
  const anchor = new THREE.Object3D()
  anchor.name = 'MalletHeadAnchor'
  anchor.position.set(0, y, 0)
  swing.add(anchor)
  return anchor
}

export function buildClassicCloth(): BuiltMallet {
  const swing = new THREE.Group()
  swing.name = 'ClassicClothSwing'

  const handleLen = 1.62
  swing.add(
    meshFrom(lathe(taperedHandleProfile(handleLen, 0.086, 0.058), 48), 'wood', 'ClassicHandle'),
  )

  const cord = meshFrom(new THREE.TorusGeometry(0.068, 0.017, 12, 32), 'cord', 'ClassicCord')
  cord.rotation.x = Math.PI / 2
  cord.position.y = handleLen - 0.02
  swing.add(cord)

  const cordB = meshFrom(new THREE.TorusGeometry(0.062, 0.012, 10, 28), 'cord', 'ClassicCordBraid', {
    skipOutline: true,
  })
  cordB.rotation.x = Math.PI / 2
  cordB.rotation.z = 0.4
  cordB.position.y = handleLen + 0.012
  swing.add(cordB)

  const headR = 0.24
  const headProfile: Array<[number, number]> = [
    [0.05, handleLen],
    [0.09, handleLen + 0.05],
    [0.16, handleLen + 0.12],
    [0.22, handleLen + 0.22],
    [headR, handleLen + 0.32],
    [0.228, handleLen + 0.42],
    [0.17, handleLen + 0.51],
    [0.09, handleLen + 0.575],
    [0.001, handleLen + 0.61],
  ]
  swing.add(meshFrom(lathe(headProfile, 52), 'cloth', 'ClassicClothHead'))

  swing.add(
    meshFrom(
      lathe(
        [
          [0.054, handleLen + 0.01],
          [0.092, handleLen + 0.055],
          [0.088, handleLen + 0.09],
          [0.05, handleLen + 0.12],
        ],
        32,
      ),
      'cloth',
      'ClassicNeckWrap',
    ),
  )

  const headCenter = handleLen + 0.32
  const anchor = addHeadAnchor(swing, headCenter)
  const root = new THREE.Group()
  root.name = 'MalletClassicCloth'
  root.add(swing)

  return {
    id: 'classic-cloth',
    root,
    swing,
    head: anchor,
    headRadius: headR,
    length: headCenter,
    feel: { downDuration: 0.15, holdDuration: 0.035, upDuration: 0.28, restLift: 0.04 },
    tassel: null,
    trailAnchor: null,
  }
}

export function buildMinimalWood(): BuiltMallet {
  const swing = new THREE.Group()
  swing.name = 'MinimalWoodSwing'

  const profile: Array<[number, number]> = []
  profile.push([0.001, 0])
  profile.push([0.058, 0.02])
  profile.push([0.07, 0.055])
  profile.push([0.062, 0.1])

  const gripStart = 0.22
  const gripEnd = 0.72
  for (let i = 0; i <= 40; i += 1) {
    const t = i / 40
    const y = 0.1 + t * 1.32
    let radius = THREE.MathUtils.lerp(0.064, 0.054, t)
    if (y >= gripStart && y <= gripEnd) {
      const u = (y - gripStart) / (gripEnd - gripStart)
      radius -= Math.max(0, Math.sin(u * Math.PI * 5)) * 0.01
    }
    profile.push([radius, y])
  }

  const neckY = 1.56
  const headR = 0.226
  profile.push([0.054, neckY])
  profile.push([0.08, neckY + 0.07])
  profile.push([0.145, neckY + 0.16])
  profile.push([0.2, neckY + 0.26])
  profile.push([headR, neckY + 0.35])
  profile.push([0.21, neckY + 0.44])
  profile.push([0.148, neckY + 0.52])
  profile.push([0.072, neckY + 0.575])
  profile.push([0.001, neckY + 0.61])

  swing.add(meshFrom(lathe(profile, 56), 'wood', 'MinimalWoodBody'))

  const headCenter = neckY + 0.35
  const anchor = addHeadAnchor(swing, headCenter)
  const root = new THREE.Group()
  root.name = 'MalletMinimalWood'
  root.add(swing)

  return {
    id: 'minimal-wood',
    root,
    swing,
    head: anchor,
    headRadius: headR,
    length: headCenter,
    feel: { downDuration: 0.085, holdDuration: 0.018, upDuration: 0.14, restLift: 0.03 },
    tassel: null,
    trailAnchor: null,
  }
}

export function buildJadeTassel(): BuiltMallet {
  const swing = new THREE.Group()
  swing.name = 'JadeTasselSwing'

  const handleLen = 1.58
  swing.add(
    meshFrom(lathe(taperedHandleProfile(handleLen, 0.082, 0.056), 48), 'darkWood', 'JadeHandle'),
  )

  const pommel = meshFrom(
    lathe(
      [
        [0.001, -0.07],
        [0.048, -0.05],
        [0.066, -0.018],
        [0.06, 0.02],
        [0.042, 0.048],
      ],
      32,
    ),
    'darkWood',
    'JadePommel',
  )
  swing.add(pommel)

  const brass = meshFrom(new THREE.TorusGeometry(0.066, 0.015, 12, 32), 'brass', 'JadeBrassCollar')
  brass.rotation.x = Math.PI / 2
  brass.position.y = handleLen - 0.03
  swing.add(brass)

  const jadeRing = meshFrom(new THREE.TorusGeometry(0.076, 0.021, 14, 36), 'jade', 'JadeCollarRing')
  jadeRing.rotation.x = Math.PI / 2
  jadeRing.position.y = handleLen + 0.02
  swing.add(jadeRing)

  const headR = 0.23
  const headProfile: Array<[number, number]> = [
    [0.048, handleLen + 0.03],
    [0.1, handleLen + 0.09],
    [0.17, handleLen + 0.17],
    [0.215, handleLen + 0.26],
    [headR, handleLen + 0.34],
    [0.21, handleLen + 0.42],
    [0.14, handleLen + 0.49],
    [0.06, handleLen + 0.54],
    [0.001, handleLen + 0.565],
  ]
  swing.add(meshFrom(lathe(headProfile, 48), 'wood', 'JadeMalletHead'))

  const tassel = new THREE.Group()
  tassel.name = 'JadeTasselPendulum'
  tassel.position.set(0, 0, 0)

  const bead = meshFrom(new THREE.SphereGeometry(0.058, 20, 16), 'jade', 'JadeTasselBead')
  bead.position.y = -0.12
  tassel.add(bead)

  const cap = meshFrom(new THREE.CylinderGeometry(0.032, 0.04, 0.036, 16), 'brass', 'JadeTasselCap', {
    skipOutline: true,
  })
  cap.position.y = -0.062
  tassel.add(cap)

  const strandCount = 12
  for (let i = 0; i < strandCount; i += 1) {
    const angle = (i / strandCount) * Math.PI * 2
    const strand = meshFrom(
      new THREE.CylinderGeometry(0.012, 0.006, 0.52, 7),
      i % 3 === 0 ? 'goldThread' : 'tassel',
      `JadeTasselStrand${i}`,
      { skipOutline: true },
    )
    const radius = 0.028 + (i % 2) * 0.01
    strand.position.set(Math.cos(angle) * radius, -0.4, Math.sin(angle) * radius)
    tassel.add(strand)
  }

  const knot = meshFrom(new THREE.SphereGeometry(0.034, 12, 10), 'tassel', 'JadeTasselKnot', {
    skipOutline: true,
  })
  knot.position.y = -0.17
  tassel.add(knot)

  const headCenter = handleLen + 0.34
  const anchor = addHeadAnchor(swing, headCenter)
  const root = new THREE.Group()
  root.name = 'MalletJadeTassel'
  root.add(swing)
  root.add(tassel)

  return {
    id: 'jade-tassel',
    root,
    swing,
    head: anchor,
    headRadius: headR,
    length: headCenter,
    feel: { downDuration: 0.17, holdDuration: 0.03, upDuration: 0.34, restLift: 0.036 },
    tassel,
    trailAnchor: null,
  }
}

export function buildStyleTrail(): BuiltMallet {
  const swing = new THREE.Group()
  swing.name = 'StyleTrailSwing'

  const handleLen = 1.64
  swing.add(
    meshFrom(lathe(taperedHandleProfile(handleLen, 0.08, 0.054), 48), 'darkWood', 'TrailHandle'),
  )

  const band = meshFrom(new THREE.TorusGeometry(0.064, 0.018, 12, 36), 'rune', 'TrailRuneBand')
  band.rotation.x = Math.PI / 2
  band.position.y = handleLen - 0.016
  swing.add(band)

  const halo = meshFrom(new THREE.TorusGeometry(0.092, 0.008, 10, 40), 'rune', 'TrailRuneHalo', {
    skipOutline: true,
    ignoreHit: true,
  })
  halo.rotation.x = Math.PI / 2
  halo.position.y = handleLen + 0.03
  swing.add(halo)

  const headR = 0.232
  const headProfile: Array<[number, number]> = [
    [0.046, handleLen + 0.016],
    [0.098, handleLen + 0.07],
    [0.17, handleLen + 0.15],
    [0.216, handleLen + 0.24],
    [headR, handleLen + 0.32],
    [0.212, handleLen + 0.4],
    [0.14, handleLen + 0.47],
    [0.058, handleLen + 0.52],
    [0.001, handleLen + 0.55],
  ]
  swing.add(meshFrom(lathe(headProfile, 48), 'wood', 'TrailMalletHead'))

  const headCenter = handleLen + 0.32
  const anchor = addHeadAnchor(swing, headCenter)
  const root = new THREE.Group()
  root.name = 'MalletStyleTrail'
  root.add(swing)

  return {
    id: 'style-trail',
    root,
    swing,
    head: anchor,
    headRadius: headR,
    length: headCenter,
    feel: { downDuration: 0.1, holdDuration: 0.02, upDuration: 0.18, restLift: 0.045 },
    tassel: null,
    trailAnchor: anchor,
  }
}

export function buildMallet(id: BuiltMallet['id']): BuiltMallet {
  if (id === 'minimal-wood') {
    return buildMinimalWood()
  }
  if (id === 'jade-tassel') {
    return buildJadeTassel()
  }
  if (id === 'style-trail') {
    return buildStyleTrail()
  }
  return buildClassicCloth()
}
