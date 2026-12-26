import * as THREE from 'three'

export type MaterialId = 'rosewood' | 'jade' | 'gold'

export interface MaterialPreset {
  id: MaterialId
  body: THREE.MeshPhysicalMaterial
  cavity: THREE.MeshPhysicalMaterial
}

interface MapSet {
  albedo: THREE.CanvasTexture
  roughness: THREE.CanvasTexture
  bump: THREE.CanvasTexture
}

const cache = new Map<MaterialId, MaterialPreset>()

function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return n - Math.floor(n)
}

function valueNoise(x: number, y: number): number {
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const fx = x - x0
  const fy = y - y0
  const sx = fx * fx * (3 - 2 * fx)
  const sy = fy * fy * (3 - 2 * fy)
  const n00 = hash2(x0, y0)
  const n10 = hash2(x0 + 1, y0)
  const n01 = hash2(x0, y0 + 1)
  const n11 = hash2(x0 + 1, y0 + 1)
  const nx0 = n00 + (n10 - n00) * sx
  const nx1 = n01 + (n11 - n01) * sx
  return nx0 + (nx1 - nx0) * sy
}

function fbm(x: number, y: number): number {
  let value = 0
  let amp = 0.5
  let freq = 1
  for (let i = 0; i < 5; i += 1) {
    value += valueNoise(x * freq, y * freq) * amp
    freq *= 2.03
    amp *= 0.5
  }
  return value
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Unable to create material canvas')
  }
  return [canvas, ctx]
}

function canvasTexture(canvas: HTMLCanvasElement, srgb: boolean): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.RepeatWrapping
  texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
  texture.anisotropy = 8
  texture.needsUpdate = true
  return texture
}

function paintMaps(
  size: number,
  paint: (u: number, v: number) => { r: number; g: number; b: number; rough: number; bump: number },
): MapSet {
  const [albedoCanvas, albedoCtx] = makeCanvas(size)
  const [roughCanvas, roughCtx] = makeCanvas(size)
  const [bumpCanvas, bumpCtx] = makeCanvas(size)
  const albedo = albedoCtx.createImageData(size, size)
  const rough = roughCtx.createImageData(size, size)
  const bump = bumpCtx.createImageData(size, size)

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const sample = paint(x / size, y / size)
      const i = (y * size + x) * 4
      albedo.data[i] = sample.r
      albedo.data[i + 1] = sample.g
      albedo.data[i + 2] = sample.b
      albedo.data[i + 3] = 255
      const rv = Math.round(sample.rough * 255)
      rough.data[i] = rv
      rough.data[i + 1] = rv
      rough.data[i + 2] = rv
      rough.data[i + 3] = 255
      const bv = Math.round(sample.bump * 255)
      bump.data[i] = bv
      bump.data[i + 1] = bv
      bump.data[i + 2] = bv
      bump.data[i + 3] = 255
    }
  }

  albedoCtx.putImageData(albedo, 0, 0)
  roughCtx.putImageData(rough, 0, 0)
  bumpCtx.putImageData(bump, 0, 0)

  return {
    albedo: canvasTexture(albedoCanvas, true),
    roughness: canvasTexture(roughCanvas, false),
    bump: canvasTexture(bumpCanvas, false),
  }
}

function rosewoodMaps(): MapSet {
  return paintMaps(512, (u, v) => {
    // The shipped UVs run v with height, so grain follows a warped diagonal
    // instead of locked vertical or horizontal bands.
    const warp = fbm(u * 2.4, v * 2.1)
    const flow = u * 0.62 + v * 0.78 + warp * 0.55
    const grain = Math.sin((flow * 9.5 + fbm(u * 5.5, v * 4.2) * 1.8) * Math.PI * 2)
    const fine = Math.sin((flow * 22 + fbm(u * 11, v * 9) * 2.4) * Math.PI * 2)
    const pore = fbm(u * 28, v * 26)
    const shade = 0.5 + grain * 0.09 + fine * 0.03 + pore * 0.05
    return {
      r: Math.round(86 + shade * 88),
      g: Math.round(38 + shade * 40),
      b: Math.round(22 + shade * 22),
      rough: 0.60 + pore * 0.06 + (1 - Math.abs(grain)) * 0.03,
      bump: 0.5 + grain * 0.08 + fine * 0.03,
    }
  })
}

function jadeMaps(): MapSet {
  return paintMaps(512, (u, v) => {
    const cloud = fbm(u * 4.4, v * 4.4)
    const vein = Math.abs(Math.sin((u * 3.2 + cloud * 2.4) * Math.PI * 2))
    const milk = 0.86 + cloud * 0.1 - vein * 0.05
    return {
      r: Math.round(228 * milk + 18),
      g: Math.round(214 * milk + 16),
      b: Math.round(186 * milk + 14),
      rough: 0.22 + cloud * 0.12,
      bump: 0.5 + cloud * 0.08,
    }
  })
}

function goldMaps(): MapSet {
  return paintMaps(512, (u, v) => {
    const brush = fbm(u * 22, v * 3.4)
    const satin = 0.78 + brush * 0.16
    return {
      r: Math.round(198 * satin + 28),
      g: Math.round(150 * satin + 18),
      b: Math.round(62 * satin + 8),
      rough: 0.26 + brush * 0.14,
      bump: 0.5 + brush * 0.1,
    }
  })
}

function applyMaps(material: THREE.MeshPhysicalMaterial, maps: MapSet, bumpScale: number): void {
  material.map = maps.albedo
  material.roughnessMap = maps.roughness
  material.bumpMap = maps.bump
  material.bumpScale = bumpScale
}

function createRosewood(): MaterialPreset {
  const maps = rosewoodMaps()
  const body = new THREE.MeshPhysicalMaterial({
    color: 0x8d4a34,
    roughness: 1,
    metalness: 0,
    clearcoat: 0.06,
    clearcoatRoughness: 0.7,
    envMapIntensity: 0.4,
  })
  applyMaps(body, maps, 0.0045)

  const cavity = new THREE.MeshPhysicalMaterial({
    color: 0x0a0504,
    roughness: 0.94,
    metalness: 0,
    clearcoat: 0,
    envMapIntensity: 0.06,
  })

  return { id: 'rosewood', body, cavity }
}

function createJade(): MaterialPreset {
  const maps = jadeMaps()
  const body = new THREE.MeshPhysicalMaterial({
    color: 0xf3ead8,
    roughness: 0.26,
    metalness: 0,
    transmission: 0.16,
    thickness: 0.55,
    ior: 1.42,
    sheen: 0.45,
    sheenColor: new THREE.Color(0xfff7ea),
    sheenRoughness: 0.4,
    clearcoat: 0.38,
    clearcoatRoughness: 0.22,
    envMapIntensity: 1.1,
  })
  applyMaps(body, maps, 0.008)

  const cavity = body.clone()
  cavity.color = new THREE.Color(0x5c5344)
  cavity.transmission = 0
  cavity.roughness = 0.78
  cavity.sheen = 0
  cavity.clearcoat = 0.04
  cavity.envMapIntensity = 0.22

  return { id: 'jade', body, cavity }
}

function createGold(): MaterialPreset {
  const maps = goldMaps()
  const body = new THREE.MeshPhysicalMaterial({
    color: 0xd4ae55,
    roughness: 0.3,
    metalness: 1,
    clearcoat: 0.22,
    clearcoatRoughness: 0.28,
    envMapIntensity: 1.2,
  })
  applyMaps(body, maps, 0.01)

  const cavity = body.clone()
  cavity.color = new THREE.Color(0x6a4e1c)
  cavity.roughness = 0.58
  cavity.metalness = 0.85
  cavity.envMapIntensity = 0.45

  return { id: 'gold', body, cavity }
}

export function getMaterialPreset(id: MaterialId): MaterialPreset {
  const cached = cache.get(id)
  if (cached) {
    return cached
  }

  const preset = id === 'jade' ? createJade() : id === 'gold' ? createGold() : createRosewood()
  preset.body.userData.keepAlive = true
  preset.cavity.userData.keepAlive = true
  cache.set(id, preset)
  return preset
}

export function applyMaterialPreset(root: THREE.Object3D, id: MaterialId): void {
  const preset = getMaterialPreset(id)
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (!mesh.isMesh) {
      return
    }
    const isCavity = mesh.name.toLowerCase().includes('cavity')
    mesh.material = isCavity ? preset.cavity : preset.body
    mesh.castShadow = !isCavity
    mesh.receiveShadow = true
  })
}
