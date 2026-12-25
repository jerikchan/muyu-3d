import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

export interface StudioLighting {
  contactShadow: THREE.Mesh
  dispose: () => void
}

function createShadowTexture(): THREE.CanvasTexture {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Unable to create contact shadow canvas')
  }

  const gradient = ctx.createRadialGradient(size / 2, size / 2, 8, size / 2, size / 2, size / 2)
  gradient.addColorStop(0, 'rgba(62, 42, 24, 0.38)')
  gradient.addColorStop(0.42, 'rgba(62, 42, 24, 0.16)')
  gradient.addColorStop(1, 'rgba(62, 42, 24, 0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, size, size)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.needsUpdate = true
  return texture
}

export function applyStudioLighting(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
): StudioLighting {
  const pmrem = new THREE.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  const envMap = pmrem.fromScene(room, 0.04).texture
  scene.environment = envMap
  scene.environmentIntensity = 0.92

  const hemi = new THREE.HemisphereLight(0xfff6ea, 0xcbb79a, 0.42)
  scene.add(hemi)

  const key = new THREE.DirectionalLight(0xfff1dc, 1.15)
  key.position.set(2.6, 4.4, 3.2)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.camera.near = 0.5
  key.shadow.camera.far = 14
  key.shadow.camera.left = -3
  key.shadow.camera.right = 3
  key.shadow.camera.top = 3
  key.shadow.camera.bottom = -3
  key.shadow.bias = -0.0008
  scene.add(key)
  scene.add(key.target)

  const fill = new THREE.DirectionalLight(0xd7e4ff, 0.28)
  fill.position.set(-3.2, 1.6, -1.4)
  scene.add(fill)

  const shadowTex = createShadowTexture()
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 3.4),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.95,
    }),
  )
  contactShadow.rotation.x = -Math.PI / 2
  contactShadow.position.y = -0.84
  contactShadow.renderOrder = -1
  scene.add(contactShadow)

  const shadowCatcher = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 8),
    new THREE.ShadowMaterial({ opacity: 0.12 }),
  )
  shadowCatcher.rotation.x = -Math.PI / 2
  shadowCatcher.position.y = -0.845
  shadowCatcher.receiveShadow = true
  scene.add(shadowCatcher)

  return {
    contactShadow,
    dispose: () => {
      scene.remove(hemi)
      scene.remove(key)
      scene.remove(key.target)
      scene.remove(fill)
      scene.remove(contactShadow)
      scene.remove(shadowCatcher)
      scene.environment = null
      envMap.dispose()
      pmrem.dispose()
      shadowTex.dispose()
      contactShadow.geometry.dispose()
      ;(contactShadow.material as THREE.Material).dispose()
      shadowCatcher.geometry.dispose()
      ;(shadowCatcher.material as THREE.Material).dispose()
      hemi.dispose()
      key.dispose()
      fill.dispose()
      room.traverse((obj) => {
        const mesh = obj as THREE.Mesh
        if (mesh.isMesh) {
          mesh.geometry.dispose()
          const material = mesh.material
          if (Array.isArray(material)) {
            material.forEach((item) => item.dispose())
          } else {
            material.dispose()
          }
        }
      })
    },
  }
}
