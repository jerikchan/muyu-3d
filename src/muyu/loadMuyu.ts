import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import type { GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { prepareCelAttributes } from '../styles/celAttributes'

function parseGltf(loader: GLTFLoader, data: ArrayBuffer): Promise<GLTF> {
  return new Promise((resolve, reject) => {
    loader.parse(data, '', resolve, reject)
  })
}

function finishModel(root: THREE.Group): THREE.Group {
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

export async function loadMuyuModel(source: string | ArrayBuffer): Promise<THREE.Group> {
  const loader = new GLTFLoader()
  const gltf =
    typeof source === 'string' ? await loader.loadAsync(source) : await parseGltf(loader, source)
  return finishModel(gltf.scene)
}
