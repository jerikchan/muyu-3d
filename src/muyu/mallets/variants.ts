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

  const handleLen = 0.54
  const handle = meshFrom(
    lathe(taperedHandleProfile(handleLen, 0.036, 0.022)),
    'wood',
    'ClassicHandle',
  )
  swing.add(handle)

  const cord = meshFrom(new THREE.TorusGeometry(0.028, 0.008, 10, 28), 'cord', 'ClassicCord')
  cord.rotation.x = Math.PI / 2
  cord.position.y = handleLen - 0.01
  swing.add(cord)

  const cordB = meshFrom(new THREE.TorusGeometry(0.025, 0.0055, 8, 24), 'cord', 'ClassicCordBraid', {
    skipOutline: true,
  })
  cordB.rotation.x = Math.PI / 2
  cordB.rotation.z = 0.4
  cordB.position.y = handleLen + 0.008
  swing.add(cordB)

  const headProfile: Array<[number, number]> = [
    [0.024, handleLen],
    [0.046, handleLen + 0.024],
    [0.088, handleLen + 0.058],
    [0.132, handleLen + 0.102],
    [0.15, handleLen + 0.148],
    [0.142, handleLen + 0.196],
    [0.104, handleLen + 0.234],
    [0.052, handleLen + 0.262],
    [0.001, handleLen + 0.28],
  ]
  const head = meshFrom(lathe(headProfile, 44), 'cloth', 'ClassicClothHead')
  swing.add(head)

  const wrap = meshFrom(
    lathe(
      [
        [0.028, handleLen + 0.008],
        [0.05, handleLen + 0.034],
        [0.048, handleLen + 0.054],
        [0.026, handleLen + 0.068],
      ],
      28,
    ),
    'cloth',
    'ClassicNeckWrap',
  )
  swing.add(wrap)

  const headCenter = handleLen + 0.148
  const anchor = addHeadAnchor(swing, headCenter)
  const root = new THREE.Group()
  root.name = 'MalletClassicCloth'
  root.add(swing)

  return {
    id: 'classic-cloth',
    root,
    swing,
    head: anchor,
    headRadius: 0.15,
    length: headCenter,
    feel: { downDuration: 0.15, holdDuration: 0.035, upDuration: 0.28, restLift: 0.02 },
    tassel: null,
    trailAnchor: null,
  }
}

export function buildMinimalWood(): BuiltMallet {
  const swing = new THREE.Group()
  swing.name = 'MinimalWoodSwing'

  const profile: Array<[number, number]> = []
  profile.push([0.001, 0])
  profile.push([0.026, 0.01])
  profile.push([0.032, 0.026])
  profile.push([0.028, 0.048])

  const gripStart = 0.09
  const gripEnd = 0.28
  for (let i = 0; i <= 32; i += 1) {
    const t = i / 32
    const y = 0.048 + t * 0.4
    let radius = THREE.MathUtils.lerp(0.027, 0.022, t)
    if (y >= gripStart && y <= gripEnd) {
      const u = (y - gripStart) / (gripEnd - gripStart)
      radius -= Math.max(0, Math.sin(u * Math.PI * 5)) * 0.005
    }
    profile.push([radius, y])
  }

  const neckY = 0.46
  profile.push([0.024, neckY])
  profile.push([0.036, neckY + 0.032])
  profile.push([0.068, neckY + 0.072])
  profile.push([0.094, neckY + 0.118])
  profile.push([0.104, neckY + 0.158])
  profile.push([0.096, neckY + 0.2])
  profile.push([0.068, neckY + 0.236])
  profile.push([0.032, neckY + 0.264])
  profile.push([0.001, neckY + 0.282])

  swing.add(meshFrom(lathe(profile, 48), 'wood', 'MinimalWoodBody'))

  const headCenter = neckY + 0.158
  const anchor = addHeadAnchor(swing, headCenter)
  const root = new THREE.Group()
  root.name = 'MalletMinimalWood'
  root.add(swing)

  return {
    id: 'minimal-wood',
    root,
    swing,
    head: anchor,
    headRadius: 0.108,
    length: headCenter,
    feel: { downDuration: 0.085, holdDuration: 0.018, upDuration: 0.14, restLift: 0.012 },
    tassel: null,
    trailAnchor: null,
  }
}

export function buildJadeTassel(): BuiltMallet {
  const swing = new THREE.Group()
  swing.name = 'JadeTasselSwing'

  const handleLen = 0.52
  swing.add(
    meshFrom(lathe(taperedHandleProfile(handleLen, 0.034, 0.021)), 'darkWood', 'JadeHandle'),
  )

  const pommel = meshFrom(
    lathe(
      [
        [0.001, -0.028],
        [0.022, -0.02],
        [0.03, -0.006],
        [0.028, 0.01],
        [0.02, 0.022],
      ],
      28,
    ),
    'darkWood',
    'JadePommel',
  )
  swing.add(pommel)

  const brass = meshFrom(new THREE.TorusGeometry(0.028, 0.007, 10, 28), 'brass', 'JadeBrassCollar')
  brass.rotation.x = Math.PI / 2
  brass.position.y = handleLen - 0.016
  swing.add(brass)

  const jadeRing = meshFrom(new THREE.TorusGeometry(0.032, 0.01, 12, 32), 'jade', 'JadeCollarRing')
  jadeRing.rotation.x = Math.PI / 2
  jadeRing.position.y = handleLen + 0.01
  swing.add(jadeRing)

  const headProfile: Array<[number, number]> = [
    [0.022, handleLen + 0.016],
    [0.048, handleLen + 0.042],
    [0.086, handleLen + 0.08],
    [0.112, handleLen + 0.122],
    [0.118, handleLen + 0.16],
    [0.104, handleLen + 0.198],
    [0.064, handleLen + 0.228],
    [0.026, handleLen + 0.25],
    [0.001, handleLen + 0.262],
  ]
  swing.add(meshFrom(lathe(headProfile, 42), 'wood', 'JadeMalletHead'))

  const tassel = new THREE.Group()
  tassel.name = 'JadeTasselPendulum'
  tassel.position.set(0, 0, 0)

  const bead = meshFrom(new THREE.SphereGeometry(0.03, 18, 14), 'jade', 'JadeTasselBead')
  bead.position.y = -0.058
  tassel.add(bead)

  const cap = meshFrom(new THREE.CylinderGeometry(0.016, 0.02, 0.018, 16), 'brass', 'JadeTasselCap', {
    skipOutline: true,
  })
  cap.position.y = -0.03
  tassel.add(cap)

  const strandCount = 11
  for (let i = 0; i < strandCount; i += 1) {
    const angle = (i / strandCount) * Math.PI * 2
    const strand = meshFrom(
      new THREE.CylinderGeometry(0.007, 0.0036, 0.28, 6),
      i % 3 === 0 ? 'goldThread' : 'tassel',
      `JadeTasselStrand${i}`,
      { skipOutline: true },
    )
    const radius = 0.014 + (i % 2) * 0.005
    strand.position.set(Math.cos(angle) * radius, -0.2, Math.sin(angle) * radius)
    tassel.add(strand)
  }

  const knot = meshFrom(new THREE.SphereGeometry(0.018, 12, 10), 'tassel', 'JadeTasselKnot', {
    skipOutline: true,
  })
  knot.position.y = -0.082
  tassel.add(knot)

  const headCenter = handleLen + 0.16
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
    headRadius: 0.118,
    length: headCenter,
    feel: { downDuration: 0.17, holdDuration: 0.03, upDuration: 0.34, restLift: 0.018 },
    tassel,
    trailAnchor: null,
  }
}

export function buildStyleTrail(): BuiltMallet {
  const swing = new THREE.Group()
  swing.name = 'StyleTrailSwing'

  const handleLen = 0.5
  swing.add(
    meshFrom(lathe(taperedHandleProfile(handleLen, 0.032, 0.019)), 'darkWood', 'TrailHandle'),
  )

  const band = meshFrom(new THREE.TorusGeometry(0.027, 0.009, 12, 32), 'rune', 'TrailRuneBand')
  band.rotation.x = Math.PI / 2
  band.position.y = handleLen - 0.008
  swing.add(band)

  const halo = meshFrom(new THREE.TorusGeometry(0.044, 0.0045, 8, 36), 'rune', 'TrailRuneHalo', {
    skipOutline: true,
    ignoreHit: true,
  })
  halo.rotation.x = Math.PI / 2
  halo.position.y = handleLen + 0.018
  swing.add(halo)

  const headProfile: Array<[number, number]> = [
    [0.018, handleLen + 0.008],
    [0.044, handleLen + 0.034],
    [0.082, handleLen + 0.072],
    [0.108, handleLen + 0.114],
    [0.114, handleLen + 0.152],
    [0.1, handleLen + 0.19],
    [0.06, handleLen + 0.22],
    [0.022, handleLen + 0.242],
    [0.001, handleLen + 0.254],
  ]
  swing.add(meshFrom(lathe(headProfile, 40), 'wood', 'TrailMalletHead'))

  const headCenter = handleLen + 0.152
  const anchor = addHeadAnchor(swing, headCenter)
  const root = new THREE.Group()
  root.name = 'MalletStyleTrail'
  root.add(swing)

  return {
    id: 'style-trail',
    root,
    swing,
    head: anchor,
    headRadius: 0.114,
    length: headCenter,
    feel: { downDuration: 0.1, holdDuration: 0.02, upDuration: 0.18, restLift: 0.028 },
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
