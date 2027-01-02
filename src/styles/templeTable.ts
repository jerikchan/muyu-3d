import type { TempleId } from './templeScenes'
import * as THREE from 'three'

// Align the table with the authored seated view, keeping the props in world space.
export function createTempleTable(contact: THREE.Texture, id: TempleId) {
  const lanna = id === 'temple-lanna'
  const rain = id === 'temple-rain'
  const root = new THREE.Group()
  root.name = 'Temple table'
  root.position.y = -0.91
  root.rotation.y = Math.atan2(0.76, 4.2)
  const materials = new Set<THREE.Material>()
  function add(
    parent: THREE.Object3D,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    x = 0,
    y = 0,
    z = 0,
  ) {
    materials.add(material)
    const mesh = new THREE.Mesh(geometry, material)
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }
  const wood = new THREE.MeshBasicMaterial({ color: 0x482a19, toneMapped: false })
  // The distant architecture has a fixed vanishing line. Keep the visible
  // table edge and reflected window light aligned with it for each shot.
  // Props stay in world space so they move naturally relative to the fish.
  const surface = new THREE.Group()
  root.add(surface)
  const desk = add(surface, new THREE.PlaneGeometry(1, 1), wood)
  desk.rotation.x = -Math.PI / 2
  const receiver = add(
    surface,
    desk.geometry,
    new THREE.ShadowMaterial({ opacity: 0.34, depthWrite: false }),
  )
  receiver.rotation.copy(desk.rotation)
  receiver.receiveShadow = true
  receiver.renderOrder = -2
  // Sample only the bare walnut portion of the existing image. No extra texture download.
  function loadGrain(url: string) {
    const image = new Image()
    image.onload = () => {
      if (disposed) return
      const map = new THREE.Texture(image)
      map.colorSpace = THREE.SRGBColorSpace
      map.anisotropy = 4
      map.wrapS = THREE.MirroredRepeatWrapping
      map.repeat.set(lanna || rain ? 1 : 1.55, lanna ? 0.428 : rain ? 0.46 : 0.515)
      map.offset.set(lanna || rain ? 0 : -0.25, 0.005)
      map.needsUpdate = true
      wood.map = map
      wood.color.set(lanna ? 0xe5ccb3 : 0xffffff)
      wood.needsUpdate = true
    }
    image.src = url
  }

  const bronze = new THREE.MeshStandardMaterial({
    color: 0x655038,
    metalness: 0.54,
    roughness: 0.39,
  })
  const gold = new THREE.MeshStandardMaterial({ color: 0xe1ad61, metalness: 0.65, roughness: 0.3 })
  const shade = new THREE.MeshBasicMaterial({
    map: contact,
    transparent: true,
    opacity: 0.89,
    depthWrite: false,
  })
  const incense = new THREE.Group()
  root.add(incense)
  const base = add(incense, new THREE.PlaneGeometry(1.07, 0.9), shade, 0.04, 0.009)
  base.rotation.x = -Math.PI / 2
  const profile = [
    [0, 0.014],
    [0.2, 0.014],
    [0.205, 0.037],
    [0.16, 0.06],
    [0.22, 0.095],
    [0.29, 0.15],
    [0.31, 0.215],
    [0.3, 0.24],
    [0.25, 0.29],
    [0.24, 0.317],
    [0.265, 0.338],
    [0.267, 0.35],
    [0.257, 0.36],
    [0.233, 0.352],
    [0.22, 0.325],
    [0.215, 0.27],
    [0, 0.26],
  ]
  const urn = add(
    incense,
    new THREE.LatheGeometry(
      profile.map(([x, y]) => new THREE.Vector2(x, y)),
      48,
    ),
    bronze,
  )
  urn.castShadow = true
  urn.receiveShadow = true
  for (const [r, y] of [
    [0.203, 0.032],
    [0.3, 0.238],
    [0.253, 0.35],
  ]) {
    const lip = add(incense, new THREE.TorusGeometry(r, 0.007, 6, 48), gold, 0, y)
    lip.rotation.x = -Math.PI / 2
  }
  const lamp = new THREE.Group()
  incense.add(lamp)
  lamp.visible = lanna
  const flame = new THREE.MeshBasicMaterial({ color: 0xfff7bf, toneMapped: false })
  const bulb = add(lamp, new THREE.SphereGeometry(0.053, 16, 16), flame, 0, 0.522)
  bulb.scale.y = 2.28
  const glow = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: `varying vec2 v; void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 v;void main(){float d=length(v); gl_FragColor=vec4(1.,.43,.075,exp(-9.*d)*(1.-smoothstep(.38,.5,d)));}`,
  })
  glow.forceSinglePass = true
  add(lamp, new THREE.PlaneGeometry(1.44, 1.44), glow, 0, 0.52, 0.06)
  const light = new THREE.PointLight(0xff991f, 1.35, 3, 2)
  light.position.set(0, 0.56, 0)
  lamp.add(light)
  const ash = new THREE.MeshStandardMaterial({ color: 0x928371, roughness: 1 })
  add(incense, new THREE.CylinderGeometry(0.22, 0.218, 0.02, 40), ash, 0, 0.308)
  const sandal = new THREE.MeshStandardMaterial({ color: 0x713316 })
  add(
    incense,
    new THREE.CylinderGeometry(0.008, 0.009, lanna ? 0.116 : 0.835, 8),
    sandal,
    0,
    lanna ? 0.376 : 0.727,
  )
  const ember = new THREE.MeshBasicMaterial({ color: 0xff6925, toneMapped: false })
  add(incense, new THREE.SphereGeometry(0.012, 10, 6), ember, 0, 1.145).visible = !lanna
  const smoke = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 } },
    depthWrite: false,
    transparent: true,
    side: THREE.DoubleSide,
    vertexShader: `varying vec2 v;
      void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
      varying vec2 v; uniform float time;
      void main(){
        float y=v.y;
        float a=11.*y-time*1.22;
        float x=v.x-.5-y*(.14*sin(a)+.065*sin(19.*y-.83*time))-.12*y;
        float width=.007+.085*y*(.7+.35*cos(a));
        float d=x/width;
        float veil=exp(-d*d)+.36*exp(-pow(abs((x+.065*y*cos(a*1.7))/(width*.58)),2.));
        float alpha=.28*veil*smoothstep(0.,.045,y)*(1.-smoothstep(.1,1.,y));
        gl_FragColor=vec4(.98,.92,.81,alpha);
      }`,
  })
  smoke.forceSinglePass = true
  add(incense, new THREE.PlaneGeometry(1.38, 1.72), smoke, 0, 2.005).visible = !lanna
  let disposed = false
  let aspect = 0
  return {
    root,
    loadGrain,
    update(time: number, ratio: number, azimuth: number) {
      surface.rotation.y = azimuth - root.rotation.y
      smoke.uniforms.time.value = time
      if (lanna) {
        const f = Math.sin(time * 8.1) * 0.07 + Math.sin(time * 12.7) * 0.034
        bulb.scale.y = 2.28 + f * 2.7
        bulb.rotation.z = f
        light.intensity = 1.6 + f * 2
      }
      if (ratio === aspect) return
      aspect = ratio
      const wide = aspect > 1.18
      const frame = Math.max(3.45 / aspect, wide ? 4.85 : 5.75)
      const back = wide ? (lanna ? 3.93 : 4.48) : frame * 0.72 + (lanna ? 1.37 : 2.4)
      const front = frame * 1.1
      desk.position.z = (front - back) / 2
      desk.scale.set(Math.max(12, frame * ratio * 2.2), back + front, 1)
      receiver.position.set(0, 0.002, desk.position.z)
      receiver.scale.copy(desk.scale)
      incense.position.set(
        wide ? -Math.min(2.45, frame * ratio * 0.275) : -Math.max(1.53, frame * ratio * 0.34),
        0,
        wide ? -1.85 : -2.15,
      )
      incense.scale.setScalar(wide ? 1.34 : 1)
    },
    dispose() {
      light.dispose()
      disposed = true
      wood.map?.dispose()
      materials.forEach((m) => m.dispose())
      // The scene's backdrop disposer owns all child geometries.
    },
  }
}
