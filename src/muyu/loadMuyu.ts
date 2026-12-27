import * as THREE from 'three'
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { prepareCelAttributes } from '../styles/celAttributes'

interface EncodedGlbPayload {
  encoding?: string
  data?: string
}

function decodeBase64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes.buffer
}

async function loadGltf(loader: GLTFLoader, url: string): Promise<GLTF> {
  if (url.endsWith('.json')) {
    const response = await fetch(url)
    if (!response.ok) {
      throw new Error(`Failed to fetch encoded GLB model: ${url} (${response.status})`)
    }
    const payload = (await response.json()) as EncodedGlbPayload
    if (!payload.data || payload.encoding !== 'base64') {
      throw new Error(`Invalid encoded GLB payload in ${url}`)
    }
    const buffer = decodeBase64ToArrayBuffer(payload.data)
    return loader.parseAsync(buffer, '')
  }
  return loader.loadAsync(url)
}

export async function loadMuyuModel(url: string): Promise<THREE.Group> {
  const loader = new GLTFLoader()
  const gltf = await loadGltf(loader, url)
  const root = gltf.scene
  root.name = 'MuyuRoot'

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (!mesh.isMesh) {
      return
    }
    mesh.castShadow = true
    mesh.receiveShadow = true
    if (!mesh.geometry.getAttribute('normal')) {
      mesh.geometry.computeVertexNormals()
    }
  })

  const box = new THREE.Box3().setFromObject(root)
  const size = box.getSize(new THREE.Vector3())
  const center = box.getCenter(new THREE.Vector3())
  const maxDim = Math.max(size.x, size.y, size.z, 0.001)
  // Keep the approved cel object near its authored size so framing matches the prototype.
  const scale = maxDim > 1.6 && maxDim < 2.8 ? 1 : 1.85 / maxDim
  root.scale.setScalar(scale)
  root.position.set(-center.x * scale, -center.y * scale + 0.08, -center.z * scale)

  prepareCelAttributes(root)
  return root
}
