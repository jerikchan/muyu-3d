import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { getMaterialPreset } from '../core-3d/materials'
import { temples, type TempleId } from './templeScenes'
import { createTempleTable } from './templeTable'
import type { ArtStyleDefinition } from './types'

// Versioned, optional scenery. Keep it out of the PWA's atomic shell install.
// This also handles the first visit before the service worker controls the page.
function loadImageBlob(url: string, signal: AbortSignal): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    const abort = () => reject(new DOMException('Aborted', 'AbortError'))
    signal.addEventListener('abort', abort, { once: true })
    image.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = image.naturalWidth
      canvas.height = image.naturalHeight
      const context = canvas.getContext('2d')
      if (!context) {
        reject(new Error('Missing scenery canvas'))
        return
      }
      context.drawImage(image, 0, 0)
      canvas.toBlob((blob) => {
        if (blob) {
          resolve(blob)
        } else {
          reject(new Error('Missing scenery blob'))
        }
      }, 'image/webp')
    }
    image.onerror = () => reject(new Error('Missing scenery: ' + url))
    image.src = url
  })
}

async function scenery(file: string, signal: AbortSignal) {
  if (import.meta.env.VITE_PLATFORM === 'xhs-minitool') {
    if (file.endsWith('.glb')) {
      const { default: bytes } = await import('virtual:temple-cushion-glb')
      const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
      return new Response(buffer)
    }
    const blob = await loadImageBlob('./temple/' + file, signal)
    return new Response(blob)
  }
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

function textile(cloth: string, thread: string) {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = cloth
  g.fillRect(0, 0, 512, 256)
  g.strokeStyle = thread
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

export function createTemple(id: TempleId): ArtStyleDefinition {
  const theme = temples[id]
  const rain = id === 'temple-rain'
  const lanna = id === 'temple-lanna'
  const dawn = id === 'temple-dawn'
  let strength = 1
  return {
    id,
    name: theme.name,
    description: theme.description,
    vibeTag: theme.vibeTag,
    paletteStrip: theme.paletteStrip,
    uiTone: 'dark',
    defaultSubPalette: 'rosewood',
    subPalettes: [{ id: 'rosewood', name: '檀木', swatch: '#aa5a33' }],
    uiTheme: {
      ink: '#fff2d6',
      inkSoft: '#dec9a9',
      gold: '#ffda96',
      panel: rain ? 'rgba(9,26,38,.84)' : lanna ? 'rgba(48,13,7,.83)' : 'rgba(35,22,15,.79)',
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
      wood.color.set(rain ? 0xbac2cc : lanna ? 0xffdfa7 : 0xe3d5c5)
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
      const key = new THREE.DirectionalLight(theme.key, rain ? 2.45 : lanna ? 4.6 : 3.7)
      key.position.set(lanna ? 4 : -4, 5, 1)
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
      const rim = new THREE.DirectionalLight(theme.rim, rain ? 3.3 : 2.15)
      rim.position.set(lanna ? 1 : -1, 1, -2)
      group.add(key, key.target, rim, new THREE.HemisphereLight(theme.sky, theme.bounce, 1.25))
      const shade = contact()
      const table = createTempleTable(shade, id)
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
      const weave = textile(theme.cloth, theme.thread)
      const silk = new THREE.MeshStandardMaterial({ map: weave, roughness: 0.72 })
      const braid = new THREE.MeshStandardMaterial({
        color: rain ? 0xb5955b : 0xffbd61,
        metalness: 0.34,
        roughness: 0.49,
      })
      const plates = new Map<boolean, string>()
      const failed = new Set<boolean>()
      let lastBackground = ''
      let lastAspect = 0
      const setBackdrop = (wide: boolean) => {
        const url = plates.get(wide) ?? plates.get(!wide)
        if (!url || url === lastBackground) return
        lastBackground = url
        lastAspect = 0
        canvas.style.background = 'url(' + url + ') center 10% / cover no-repeat'
      }
      canvas.style.background = 'linear-gradient(165deg,#725137,#24130a)'
      const wideFirst = canvas.clientWidth > canvas.clientHeight * 1.18
      for (const wide of dawn ? [wideFirst, !wideFirst] : [false]) {
        void scenery(wide ? 'wide-v1.webp' : theme.plate, abort.signal)
          .then((r) => r.blob())
          .then((blob) => {
            if (abort.signal.aborted) return
            const url = URL.createObjectURL(blob)
            plates.set(wide, url)
            if (!wide) table.loadGrain(url)
            const currentWide = canvas.clientWidth > canvas.clientHeight * 1.18
            if (!dawn || wide === currentWide || failed.has(currentWide)) setBackdrop(currentWide)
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
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
      const shower = rain && !reduced ? createRain() : null
      if (shower) group.add(shower)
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
      if (!rain) group.add(dust)
      return {
        update(_, time, state) {
          const t = reduced ? 0 : time
          table.update(
            t,
            state.width / state.height,
            Math.atan2(camera.position.x, camera.position.z),
          )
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
          if (shower) {
            shower.material.uniforms.time.value = t
            shower.material.uniforms.aspect.value = state.width / state.height
          }
          if (!rain)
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
          const aspect = state.width / state.height
          if (lastBackground && lastAspect !== aspect) {
            lastAspect = aspect
            const ratio = wide || !dawn ? 2.3 : 1
            const scale = (dawn ? 1.085 : 1.01) * Math.max(aspect, ratio)
            const width = scale / aspect
            const target = wide ? 0.356 : 0.5
            const x = dawn
              ? wide
                ? 42
                : 52.7
              : THREE.MathUtils.clamp((theme.focus * width - target) / (width - 1), 0, 1) * 100
            canvas.style.backgroundSize = (100 * width).toFixed(2) + '% auto'
            canvas.style.backgroundPositionX = x + '%'
          }
        },
        resize() {},
        dispose() {
          abort.abort()
          table.dispose()
          shower?.material.dispose()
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

// A distant screen-space layer. The depth buffer occludes rain behind every
// physical surface including the table, and caps it below the sheltered eaves.
function createRain() {
  const rain = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { time: { value: 0 }, aspect: { value: 1 } },
      vertexShader: `varying vec2 st;
      void main(){st=uv;gl_Position=vec4(position.xy,.9999,1.);}`,
      fragmentShader: `varying vec2 st;
      uniform float time,aspect;
      float hash(vec2 p){return fract(sin(dot(p,vec2(41.21,173.39)))*13451.58);}
      float streaks(vec2 p,float seed){
        float lane=floor(p.x);
        p.y+=time*(3.7+2.8*hash(vec2(lane,seed)))+hash(vec2(seed,lane))*11.;
        float n=hash(floor(p)+seed);
        float dx=abs(fract(p.x)-.15-.7*n);
        float dy=abs(fract(p.y)-.5);
        return (1.-smoothstep(.0,.05,dx))*(1.-smoothstep(.0,.17,dy))*n;
      }
      void main(){
        vec2 p=vec2(st.x*aspect-st.y*.055,st.y);
        float a=streaks(p*vec2(59.,10.),3.)+.48*streaks(p*vec2(85.,16.),11.);
        a*=smoothstep(.46,.55,st.y)*(1.-smoothstep(.91,.96,st.y));
        gl_FragColor=vec4(.74,.87,1.,a*.54);
      }`,
    }),
  )
  rain.frustumCulled = false
  rain.renderOrder = -4
  return rain
}
