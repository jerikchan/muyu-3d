import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { prepareCelAttributes } from '../styles/celAttributes'

export async function loadMuyuModel(url: string): Promise<THREE.Group> {
  const loader = new GLTFLoader()
  const gltf = await loader.loadAsync(url)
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
