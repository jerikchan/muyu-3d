import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { getMaterialPreset } from '../core-3d/materials'
import { createTempleTable } from './templeTable'
import type { ArtStyleDefinition } from './types'

// Versioned, optional scenery. Keep it out of the PWA's atomic shell install.
// This also handles the first visit before the service worker controls the page.
async function scenery(file: string, signal: AbortSignal) {
  const url = new URL(import.meta.env.BASE_URL + 'temple/' + file, document.baseURI).href
  let cache: Cache | undefined
  try {
    cache = await window.caches?.open('temple-scenery-v1')
  } catch {
    /* Storage denied in some embedded browsers. */
  }
  const saved = await cache?.match(url).catch(() => undefined)
  if (saved) return saved
  const response = await fetch(url, { signal })
  if (!response.ok || response.headers.get('Content-Type')?.includes('text/html')) {
    throw new Error('Missing scenery: ' + file)
  }
  if (cache) void cache.put(url, response.clone()).catch(() => undefined)
  return response
}

function textile() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = '#85251b'
  g.fillRect(0, 0, 512, 256)
  g.strokeStyle = '#cb8244'
  g.lineWidth = 2
  for (let x = 0; x <= 512; x += 64) {
    for (let y = 0; y <= 256; y += 64) {
      g.save()
      g.translate(x, y)
      g.rotate(Math.PI / 4)
      g.strokeRect(-21, -21, 42, 42)
      for (let i = 0; i < 4; i++) {
        g.rotate(Math.PI / 2)
        g.beginPath()
        g.ellipse(0, 9, 4, 8, 0, 0, Math.PI * 2)
        g.stroke()
      }
      g.restore()
    }
  }
  const map = new THREE.CanvasTexture(c)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.repeat.set(6, 3)
  map.colorSpace = THREE.SRGBColorSpace
  return map
}

function contact() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128)
  grad.addColorStop(0, '#080200')
  grad.addColorStop(0.59, 'rgba(10,3,0,.95)')
  grad.addColorStop(0.79, 'rgba(10,3,0,.42)')
  grad.addColorStop(1, 'rgba(10,3,0,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 256, 256)
  return new THREE.CanvasTexture(c)
}

export function createTempleDawn(): ArtStyleDefinition {
  let strength = 1
  return {
    id: 'temple-dawn',
    name: '空山晨寺',
    description: '晨光入殿，檀木轻鸣',
    vibeTag: '山寺晨光',
    paletteStrip: ['#221613', '#834423', '#b96437', '#ffdc93'],
    uiTone: 'dark',
    defaultSubPalette: 'rosewood',
    subPalettes: [{ id: 'rosewood', name: '檀木', swatch: '#aa5a33' }],
    uiTheme: {
      ink: '#fff2d6',
      inkSoft: '#dec9a9',
      gold: '#ffda96',
      panel: 'rgba(35,22,15,.79)',
      panelBorder: 'rgba(252,216,161,.24)',
      chip: 'rgba(240,200,150,.11)',
      chipActiveBg: '#ffdb98',
      chipActiveFg: '#321b0d',
      pageBackground: '#261713',
      meritPop: '#ffe5b1',
    },
    view: { fov: 32, position: [0.76, 1.74, 4.2], target: [0, 0.08, 0], seated: true },
    configureRenderer(renderer) {
      renderer.outputColorSpace = THREE.SRGBColorSpace
      renderer.toneMapping = THREE.ACESFilmicToneMapping
      renderer.toneMappingExposure = 1.02
      renderer.setClearColor(0, 0)
      renderer.shadowMap.enabled = true
      renderer.shadowMap.type = THREE.PCFShadowMap
    },
    createMaterial(mesh) {
      const preset = getMaterialPreset('rosewood')
      mesh.receiveShadow = true
      mesh.castShadow = !mesh.name.toLowerCase().includes('cavity')
      if (!mesh.castShadow) return preset.cavity
      const wood = preset.body.clone()
      wood.userData.keepAlive = false
      wood.color.set(0xe3d5c5)
      wood.roughness = 0.81
      wood.clearcoat = 0.095
      wood.clearcoatRoughness = 0.36
      // Fine growth rings in object space avoid a seam along the UV cut.
      wood.onBeforeCompile = (shader) => {
        shader.vertexShader =
          'varying vec3 localGrain;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\nlocalGrain = position;',
          )
        shader.fragmentShader =
          'varying vec3 localGrain;\n' +
          shader.fragmentShader.replace(
            '#include <map_fragment>',
            `#include <map_fragment>
            vec3 p = localGrain;
            float g = length(vec2(p.y + 0.19*p.x + 0.06*sin(3.0*p.x + p.z), p.z*0.48+0.48));
            float ring = g*129.0 + 3.5*sin(21.0*g) + 1.4*sin(8.0*p.x+5.0*p.z);
            float grain = 0.14*sin(ring) + 0.086*sin(2.34*ring + 3.0*p.x);
            diffuseColor.rgb *= 0.9 + grain*(1.0-smoothstep(0.8,2.9,fwidth(ring)));
          `,
          )
      }
      return wood
    },
    createBackdrop(scene, camera, renderer) {
      const canvas = renderer.domElement
      scene.background = null
      const abort = new AbortController()
      const group = new THREE.Group()
      scene.add(group)
      const key = new THREE.DirectionalLight(0xffe6c3, 3.7)
      key.position.set(-4, 5, 1)
      key.castShadow = true
      key.shadow.mapSize.set(1024, 1024)
      Object.assign(key.shadow.camera, {
        left: -2,
        right: 2,
        bottom: -2,
        top: 2,
        near: 0.2,
        far: 12,
      })
      key.shadow.camera.updateProjectionMatrix()
      key.shadow.normalBias = 0.008
      key.shadow.bias = -0.00035
      const rim = new THREE.DirectionalLight(0xffcc99, 2.15)
      rim.position.set(-1, 1, -2)
      group.add(key, key.target, rim, new THREE.HemisphereLight(0xfff0df, 0xcf8861, 1.25))
      const shade = contact()
      const table = createTempleTable(shade)
      group.add(table.root)
      let cushion: THREE.Group | undefined
      const shadow = new THREE.Mesh(
        new THREE.PlaneGeometry(3.35, 3.1),
        new THREE.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false }),
      )
      shadow.rotation.x = -Math.PI / 2
      shadow.position.set(0.12, -0.902, 0)
      const ao = shadow.clone()
      ao.visible = false
      ao.scale.setScalar(0.54)
      ao.position.set(0, -0.56, 0)
      group.add(shadow, ao)
      const weave = textile()
      const silk = new THREE.MeshStandardMaterial({ map: weave, roughness: 0.72 })
      const braid = new THREE.MeshStandardMaterial({
        color: 0xffbd61,
        metalness: 0.34,
        roughness: 0.49,
      })
      const plates = new Map<boolean, string>()
      const failed = new Set<boolean>()
      let lastBackground = ''
      let lastAspect = 0
      let lastShift = Infinity
      const setBackdrop = (wide: boolean) => {
        const url = plates.get(wide) ?? plates.get(!wide)
        if (!url || url === lastBackground) return
        lastBackground = url
        lastAspect = 0
        lastShift = Infinity
        canvas.style.background = 'url(' + url + ') center 10% / cover no-repeat'
      }
      canvas.style.background = 'linear-gradient(165deg,#725137,#24130a)'
      const wideFirst = canvas.clientWidth > canvas.clientHeight * 1.18
      for (const wide of [wideFirst, !wideFirst]) {
        void scenery(wide ? 'wide-v1.webp' : 'dawn-v1.webp', abort.signal)
          .then((r) => r.blob())
          .then((blob) => {
            if (abort.signal.aborted) return
            const url = URL.createObjectURL(blob)
            plates.set(wide, url)
            if (!wide) table.loadGrain(url)
            const currentWide = canvas.clientWidth > canvas.clientHeight * 1.18
            if (wide === currentWide || failed.has(currentWide)) setBackdrop(currentWide)
          })
          .catch(() => {
            failed.add(wide)
            if (!abort.signal.aborted) setBackdrop(canvas.clientWidth > canvas.clientHeight * 1.18)
          })
      }
      void scenery('cushion-v1.glb', abort.signal)
        .then((r) => r.arrayBuffer())
        .then((b) => new GLTFLoader().parseAsync(b, ''))
        .then(({ scene: pad }) => {
          pad.traverse((obj) => {
            if (!(obj instanceof THREE.Mesh)) return
            obj.material.dispose()
            if (abort.signal.aborted) {
              obj.geometry.dispose()
              return
            }
            obj.material = obj.name === 'Silk' ? silk : braid
            obj.receiveShadow = true
          })
          if (!abort.signal.aborted) {
            cushion = pad
            group.add(pad)
            ao.visible = true
          }
        })
        .catch(() => {
          if (!abort.signal.aborted) shadow.position.y = -0.65
        })
      const seed = Float32Array.from({ length: 96 * 3 }, () => Math.random())
      const geo = new THREE.BufferGeometry()
      const pos = new THREE.BufferAttribute(seed.slice(), 3)
      geo.setAttribute('position', pos)
      const dust = new THREE.Points(
        geo,
        new THREE.PointsMaterial({
          color: 0xffda90,
          transparent: true,
          opacity: 0.42,
          size: 0.02,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      )
      dust.frustumCulled = false
      group.add(dust)
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
      return {
        update(_, time, state) {
          const t = reduced ? 0 : time
          table.update(t, state.width / state.height)
          if (cushion) {
            const age = state.tapAge
            const sink =
              reduced || age < 0 || age > 0.45
                ? 0
                : strength * 0.039 * Math.exp(-age * 14) * Math.sin(age * 38)
            cushion.scale.y = 1 - sink / 0.33
            // The bottom ring stays planted on the desk as the fabric compresses.
            cushion.position.y = -0.9 * (1 - cushion.scale.y)
            ao.position.y = -0.56 - sink
          }
          for (let i = 0; i < pos.count; i++) {
            const y = ((seed[i * 3 + 1] + t * 0.018) % 1) * 4 - 1
            pos.setXYZ(
              i,
              (seed[i * 3] - 0.5) * 5 - y * 0.52 + 0.09 * Math.sin(i + t * 0.56),
              y,
              -1.2 - seed[i * 3 + 2] * 2,
            )
          }
          pos.needsUpdate = true
          const wide = state.width > state.height * 1.18
          if (plates.has(wide)) setBackdrop(wide)
          const x = wide ? 42 : 54
          const yaw = Math.atan2(camera.position.x, camera.position.z) - Math.atan2(0.76, 4.2)
          const shift = reduced ? 0 : Math.round(yaw * 185) / 10
          const aspect = state.width / state.height
          if (lastBackground && lastAspect !== aspect) {
            lastAspect = aspect
            const ratio = wide ? 2.3 : 1
            const scale = 1.085 * Math.max(aspect, ratio)
            canvas.style.backgroundSize = ((100 * scale) / aspect).toFixed(2) + '% auto'
          }
          if (lastBackground && lastShift !== x - shift) {
            lastShift = x - shift
            canvas.style.backgroundPositionX = lastShift + '%'
          }
        },
        resize() {},
        dispose() {
          abort.abort()
          table.dispose()
          for (const plate of plates.values()) URL.revokeObjectURL(plate)
          canvas.style.background = ''
          scene.remove(group)
          group.traverse((obj) => {
            if (obj instanceof THREE.Mesh) obj.geometry.dispose()
          })
          for (const item of [
            silk,
            braid,
            weave,
            shade,
            shadow.material,
            geo,
            dust.material,
            key,
            rim,
          ])
            item.dispose()
        },
      }
    },
    onTap(ctx) {
      strength = ctx.strength ?? 1
    },
    update() {},
    dispose() {},
  }
}
