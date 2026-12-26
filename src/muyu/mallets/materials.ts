import * as THREE from 'three'
import { getMaterialPreset } from '../../core-3d/materials'
import type { MalletPart } from './types'

export interface MalletStyleLook {
  styleId: string
  subPaletteId: string
}

interface PartColors {
  lit: THREE.Color
  shd: THREE.Color
  ink: THREE.Color
}

const MALLET_VERTEX = /* glsl */ `
uniform float uOutline;
varying vec3 vP;
varying vec3 vN;
varying vec3 vW;
void main(){
  vP = position;
  vec3 n = normalize(normal);
  vec3 sp = position + n * uOutline;
  vec4 w = modelMatrix * vec4(sp, 1.0);
  vW = w.xyz;
  vN = mat3(modelMatrix) * n;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`

const MALLET_FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vP;
varying vec3 vN;
varying vec3 vW;
uniform vec3 uLit;
uniform vec3 uShd;
uniform vec3 uInk;
uniform float uOutline;
uniform float uMode;
uniform float uGlow;
uniform float uTime;
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p); vec2 f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
void main(){
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  if(uOutline > 0.0){
    float a = uMode > 0.5 && uMode < 1.5 ? 0.82 : 1.0;
    gl_FragColor = vec4(uInk, a);
    return;
  }
  vec3 L = normalize(vec3(-0.42, 0.72, 0.62));
  float ndl = dot(N, L);
  vec3 col;
  if(uMode < 0.5){
    float band = smoothstep(-0.035, 0.035, ndl + 0.08);
    col = mix(uShd, uLit, band);
    float deep = 1.0 - smoothstep(-0.62, -0.56, ndl);
    col = mix(col, uShd*0.82, deep*0.7);
    float fres = 1.0 - max(dot(N, V), 0.0);
    float rim = smoothstep(0.42, 0.52, fres);
    col = mix(col, mix(uLit, vec3(1.0, 0.9, 0.62), 0.45), rim*0.55);
    float sp = smoothstep(0.982, 0.988, dot(N, normalize(L+V)));
    col = mix(col, vec3(1.0, 0.95, 0.82), sp*0.7);
  } else if(uMode < 1.5){
    float wash = ndl + 0.04;
    float b1 = smoothstep(-0.22, -0.16, wash);
    float b2 = smoothstep(0.08, 0.14, wash);
    float b3 = smoothstep(0.38, 0.46, wash);
    col = mix(uShd, mix(uShd, uLit, 0.45), b1);
    col = mix(col, mix(uLit, uShd, 0.25), b2);
    col = mix(col, uLit, b3);
    float dry = noise(vP.xy*18.0 + vP.z*6.0);
    col = mix(col, mix(col, uInk, 0.35), smoothstep(0.58, 0.78, dry)*0.45);
    float fres = 1.0 - max(dot(N, V), 0.0);
    col = mix(col, uInk, smoothstep(0.62, 0.88, fres)*0.5);
  } else if(uMode < 2.5){
    float band = step(0.08, ndl);
    float deep = step(ndl, -0.42);
    col = mix(uShd, uLit, band);
    col = mix(col, uShd*0.72, deep);
    float sp = step(0.92, dot(N, normalize(L+V)));
    col = mix(col, mix(uLit, vec3(1.0), 0.35), sp*0.65);
  } else if(uMode < 3.5){
    float wrap = clamp(ndl*0.55 + 0.48, 0.0, 1.0);
    col = mix(uShd, uLit, wrap*wrap*(3.0-2.0*wrap));
    float fres = 1.0 - max(dot(N, V), 0.0);
    col += mix(uLit, vec3(1.0, 0.86, 0.52), 0.4) * smoothstep(0.28, 0.74, fres) * 0.7;
  } else if(uMode < 4.5){
    float wrap = clamp(ndl*0.5 + 0.5, 0.0, 1.0);
    col = mix(uShd, uLit, wrap);
    float fres = 1.0 - max(dot(N, V), 0.0);
    col += uLit * pow(fres, 1.3) * 0.75;
    col = mix(col, mix(uLit, vec3(1.0), 0.35), smoothstep(0.42, 0.8, fres)*0.4);
  } else if(uMode < 5.5){
    float lum = clamp(ndl*0.55 + 0.42, 0.0, 1.0);
    col = mix(uShd, uLit, lum);
    float fres = 1.0 - max(dot(N, V), 0.0);
    col = mix(col, uInk, smoothstep(0.55, 0.92, fres)*0.55);
  } else if(uMode < 6.5){
    float band = step(0.08, ndl);
    float crush = 1.0 - step(-0.22, ndl);
    col = mix(uInk, uShd, step(-0.18, ndl));
    col = mix(col, uLit, band);
    col = mix(col, uInk, crush);
    float fres = 1.0 - max(dot(N, V), 0.0);
    col = mix(col, uLit, step(0.46, fres)*0.92);
  } else {
    float wash = clamp(ndl*0.45 + 0.55, 0.0, 1.0);
    col = mix(uShd, uLit, wash);
    col = mix(col, vec3(0.95, 0.93, 0.88), 0.18);
    float fres = 1.0 - max(dot(N, V), 0.0);
    col = mix(col, uInk, smoothstep(0.72, 0.94, fres)*0.35);
  }
  if(uGlow > 0.0){
    float pulse = 0.72 + 0.28*sin(uTime*3.4);
    col += uLit * uGlow * pulse;
  }
  gl_FragColor = vec4(col, 1.0);
}
`

function hex(value: string): THREE.Color {
  return new THREE.Color(value)
}

function partColors(part: MalletPart, look: MalletStyleLook): PartColors {
  const { styleId, subPaletteId } = look

  if (styleId === 'sumi-okami') {
    if (part === 'cloth' || part === 'cord') {
      return { lit: hex('#EFE6D2'), shd: hex('#B7A88C'), ink: hex('#1C1915') }
    }
    if (part === 'jade') {
      return { lit: hex('#D7E4D4'), shd: hex('#7E9A86'), ink: hex('#1C1915') }
    }
    if (part === 'brass' || part === 'goldThread') {
      return { lit: hex('#D4B36A'), shd: hex('#8A6A32'), ink: hex('#1C1915') }
    }
    if (part === 'tassel') {
      return { lit: hex('#C43628'), shd: hex('#7A2218'), ink: hex('#1C1915') }
    }
    if (part === 'rune') {
      return { lit: hex('#2E2A24'), shd: hex('#1C1915'), ink: hex('#1C1915') }
    }
    if (part === 'darkWood') {
      return { lit: hex('#5A4638'), shd: hex('#2A221C'), ink: hex('#1C1915') }
    }
    return { lit: hex('#C4B49A'), shd: hex('#6A5A48'), ink: hex('#1C1915') }
  }

  if (styleId === 'pixel-stardew') {
    const night = subPaletteId === 'harborGlow'
    const winter = subPaletteId === 'winterBlank'
    if (part === 'cloth' || part === 'cord') {
      return night
        ? { lit: hex('#E8D8B0'), shd: hex('#8A7048'), ink: hex('#10141F') }
        : { lit: hex('#F4E6C0'), shd: hex('#C4A46A'), ink: hex('#3A2A16') }
    }
    if (part === 'jade') {
      return { lit: hex('#8FCBB0'), shd: hex('#3E7A62'), ink: night ? hex('#10141F') : hex('#243444') }
    }
    if (part === 'brass' || part === 'goldThread' || part === 'rune') {
      return { lit: hex('#E8AD32'), shd: hex('#9E6A18'), ink: night ? hex('#10141F') : hex('#3A2A16') }
    }
    if (part === 'tassel') {
      return { lit: hex('#C44A2A'), shd: hex('#7A2418'), ink: hex('#3A2A16') }
    }
    if (part === 'darkWood') {
      return winter
        ? { lit: hex('#8A5A32'), shd: hex('#4A3020'), ink: hex('#243444') }
        : { lit: hex('#7A3E22'), shd: hex('#3E2014'), ink: hex('#1A100C') }
    }
    return winter
      ? { lit: hex('#C4A07A'), shd: hex('#8A5A32'), ink: hex('#243444') }
      : { lit: hex('#C46A32'), shd: hex('#7A3A1C'), ink: hex('#3A2A16') }
  }

  if (styleId === 'cel-botw') {
    const gold = subPaletteId === 'shrineGold'
    const blue = subPaletteId === 'championCeladon'
    if (part === 'cloth' || part === 'cord') {
      return { lit: hex('#F3E6C8'), shd: hex('#C8B48A'), ink: hex('#2A2118') }
    }
    if (part === 'jade') {
      return { lit: hex('#8FCFC4'), shd: hex('#3E8A82'), ink: hex('#16302C') }
    }
    if (part === 'brass' || part === 'goldThread') {
      return { lit: hex('#E0C36A'), shd: hex('#A07A2A'), ink: hex('#3A2A10') }
    }
    if (part === 'tassel') {
      return { lit: hex('#D24A32'), shd: hex('#8A2A1C'), ink: hex('#3A1410') }
    }
    if (part === 'rune') {
      return blue
        ? { lit: hex('#5AA0E0'), shd: hex('#2A5A98'), ink: hex('#102038') }
        : gold
          ? { lit: hex('#F0D78A'), shd: hex('#C4A04A'), ink: hex('#3A2A10') }
          : { lit: hex('#4A8AD0'), shd: hex('#2A5A98'), ink: hex('#102038') }
    }
    if (part === 'darkWood') {
      return { lit: hex('#6A3A28'), shd: hex('#3A1E16'), ink: hex('#1C100C') }
    }
    return gold
      ? { lit: hex('#D4B06A'), shd: hex('#8A6A32'), ink: hex('#3A2A10') }
      : { lit: hex('#C4844A'), shd: hex('#7A4A28'), ink: hex('#2A1810') }
  }

  if (styleId === 'journey-light') {
    const dusk = subPaletteId === 'duskCinnabar'
    const snow = subPaletteId === 'peakSnow'
    if (part === 'cloth' || part === 'cord') {
      return snow
        ? { lit: hex('#F4EEE6'), shd: hex('#C8B8A4'), ink: hex('#3A342E') }
        : { lit: hex('#F3E4CE'), shd: hex('#C8A078'), ink: hex('#4A2A1C') }
    }
    if (part === 'jade') {
      return { lit: hex('#E8D2B0'), shd: hex('#A07850'), ink: hex('#4A2A1C') }
    }
    if (part === 'brass' || part === 'goldThread' || part === 'rune') {
      return dusk
        ? { lit: hex('#E0A060'), shd: hex('#9E2B25'), ink: hex('#4A2A1C') }
        : { lit: hex('#E8C070'), shd: hex('#BF6736'), ink: hex('#4A2A1C') }
    }
    if (part === 'tassel') {
      return { lit: hex('#9E2B25'), shd: hex('#6A1C18'), ink: hex('#3A1410') }
    }
    if (part === 'darkWood') {
      return { lit: hex('#8A4A2C'), shd: hex('#4A2418'), ink: hex('#2A140C') }
    }
    return snow
      ? { lit: hex('#D8C8B4'), shd: hex('#8A7460'), ink: hex('#3A342E') }
      : { lit: hex('#D8A267'), shd: hex('#8A5430'), ink: hex('#4A2A1C') }
  }

  if (styleId === 'gris-watercolor') {
    const teal = subPaletteId === 'tealGeo'
    const dusk = subPaletteId === 'duskPaper'
    if (part === 'cloth' || part === 'cord') {
      return { lit: hex('#F2ECE1'), shd: hex('#C8C0B4'), ink: hex('#424A56') }
    }
    if (part === 'jade') {
      return teal
        ? { lit: hex('#B8D8DE'), shd: hex('#6AA8B8'), ink: hex('#424A56') }
        : { lit: hex('#E8D0D2'), shd: hex('#C09098'), ink: hex('#424A56') }
    }
    if (part === 'brass' || part === 'goldThread' || part === 'rune') {
      return teal
        ? { lit: hex('#8EC0CC'), shd: hex('#4E8A98'), ink: hex('#424A56') }
        : { lit: hex('#E0B0B6'), shd: hex('#B07078'), ink: hex('#424A56') }
    }
    if (part === 'tassel') {
      return dusk
        ? { lit: hex('#6A727C'), shd: hex('#424A56'), ink: hex('#2A3038') }
        : { lit: hex('#D98C96'), shd: hex('#A06068'), ink: hex('#424A56') }
    }
    if (part === 'darkWood') {
      return { lit: hex('#8A8078'), shd: hex('#5A5450'), ink: hex('#424A56') }
    }
    return dusk
      ? { lit: hex('#C8C4BE'), shd: hex('#7A7874'), ink: hex('#424A56') }
      : teal
        ? { lit: hex('#C8D8DC'), shd: hex('#6A9098'), ink: hex('#424A56') }
        : { lit: hex('#E8D4D0'), shd: hex('#B09090'), ink: hex('#424A56') }
  }

  if (styleId === 'ori-luminous') {
    const fire = subPaletteId === 'fireflyHollow'
    const abyss = subPaletteId === 'abyssPool'
    if (part === 'cloth' || part === 'cord') {
      return { lit: hex('#D8F4EE'), shd: hex('#6AA8A0'), ink: hex('#0C2422') }
    }
    if (part === 'jade') {
      return { lit: hex('#8EE0D4'), shd: hex('#2FA9B3'), ink: hex('#0C2422') }
    }
    if (part === 'brass' || part === 'goldThread' || part === 'rune') {
      return fire
        ? { lit: hex('#F0B85A'), shd: hex('#B07828'), ink: hex('#0C2422') }
        : abyss
          ? { lit: hex('#8EC4DC'), shd: hex('#2A6080'), ink: hex('#081420') }
          : { lit: hex('#CBF5EE'), shd: hex('#2FA9B3'), ink: hex('#0C2422') }
    }
    if (part === 'tassel') {
      return { lit: hex('#F0B85A'), shd: hex('#A07028'), ink: hex('#0C2422') }
    }
    if (part === 'darkWood') {
      return abyss
        ? { lit: hex('#1A3A4A'), shd: hex('#0B1C28'), ink: hex('#061018') }
        : { lit: hex('#1B5D55'), shd: hex('#0C2A28'), ink: hex('#061614') }
    }
    return abyss
      ? { lit: hex('#3A6A80'), shd: hex('#163040'), ink: hex('#081420') }
      : { lit: hex('#3A8A82'), shd: hex('#1B5D55'), ink: hex('#0C2422') }
  }

  if (styleId === 'obra-dinn-1bit') {
    const amber = subPaletteId === 'amberTerm'
    const green = subPaletteId === 'greenPhosphor'
    if (amber) {
      if (part === 'cloth' || part === 'cord' || part === 'jade') {
        return { lit: hex('#FFB84A'), shd: hex('#8A5A18'), ink: hex('#1E1004') }
      }
      if (part === 'tassel') {
        return { lit: hex('#E09030'), shd: hex('#6A3A10'), ink: hex('#1E1004') }
      }
      return { lit: hex('#F0C070'), shd: hex('#6A4010'), ink: hex('#1E1004') }
    }
    if (green) {
      if (part === 'cloth' || part === 'cord' || part === 'jade') {
        return { lit: hex('#6BE07A'), shd: hex('#2A6A32'), ink: hex('#041208') }
      }
      if (part === 'tassel') {
        return { lit: hex('#4CBC5A'), shd: hex('#1A4A22'), ink: hex('#041208') }
      }
      return { lit: hex('#8AE894'), shd: hex('#245A2C'), ink: hex('#041208') }
    }
    if (part === 'cloth' || part === 'cord') {
      return { lit: hex('#EFEFE2'), shd: hex('#C4C4B4'), ink: hex('#1C1E1B') }
    }
    if (part === 'jade') {
      return { lit: hex('#D8D8C8'), shd: hex('#8A8C80'), ink: hex('#1C1E1B') }
    }
    if (part === 'brass' || part === 'goldThread' || part === 'rune') {
      return { lit: hex('#C4C4B4'), shd: hex('#64665C'), ink: hex('#1C1E1B') }
    }
    if (part === 'tassel') {
      return { lit: hex('#8A8C80'), shd: hex('#3A3C36'), ink: hex('#1C1E1B') }
    }
    if (part === 'darkWood') {
      return { lit: hex('#64665C'), shd: hex('#2A2C28'), ink: hex('#1C1E1B') }
    }
    return { lit: hex('#C4C4B4'), shd: hex('#64665C'), ink: hex('#1C1E1B') }
  }

  if (styleId === 'hades-impasto') {
    const jade = subPaletteId === 'tartarusJade'
    const gold = subPaletteId === 'olympusGold'
    if (part === 'cloth' || part === 'cord') {
      return { lit: hex('#E8D8C0'), shd: hex('#6A5040'), ink: hex('#181016') }
    }
    if (part === 'jade') {
      return { lit: hex('#31B889'), shd: hex('#186048'), ink: hex('#181016') }
    }
    if (part === 'brass' || part === 'goldThread' || part === 'rune') {
      return gold
        ? { lit: hex('#E8A94B'), shd: hex('#8A6020'), ink: hex('#181016') }
        : jade
          ? { lit: hex('#31B889'), shd: hex('#186048'), ink: hex('#181016') }
          : { lit: hex('#E8A94B'), shd: hex('#D9342B'), ink: hex('#181016') }
    }
    if (part === 'tassel') {
      return jade
        ? { lit: hex('#31B889'), shd: hex('#145040'), ink: hex('#181016') }
        : { lit: hex('#D9342B'), shd: hex('#7A1814'), ink: hex('#181016') }
    }
    if (part === 'darkWood') {
      return { lit: hex('#3A2428'), shd: hex('#181016'), ink: hex('#0C080A') }
    }
    return gold
      ? { lit: hex('#8A6430'), shd: hex('#3A2814'), ink: hex('#181016') }
      : { lit: hex('#6A2824'), shd: hex('#2A1416'), ink: hex('#181016') }
  }

  // studio-pbr fallback colors if a shader path is requested
  if (part === 'cloth' || part === 'cord') {
    return { lit: hex('#F0E4CC'), shd: hex('#C2B090'), ink: hex('#3B3228') }
  }
  if (part === 'jade') {
    return { lit: hex('#E7F0E4'), shd: hex('#9BB8A8'), ink: hex('#3B3228') }
  }
  if (part === 'brass' || part === 'goldThread' || part === 'rune') {
    return { lit: hex('#D4AE55'), shd: hex('#8A6A28'), ink: hex('#3B3228') }
  }
  if (part === 'tassel') {
    return { lit: hex('#B43328'), shd: hex('#6E1E18'), ink: hex('#3B3228') }
  }
  if (part === 'darkWood') {
    return { lit: hex('#5A3024'), shd: hex('#2A1610'), ink: hex('#1A100C') }
  }
  return { lit: hex('#8D4A34'), shd: hex('#4A2418'), ink: hex('#2A120E') }
}

function modeFor(styleId: string): number {
  if (styleId === 'sumi-okami') {
    return 1
  }
  if (styleId === 'gris-watercolor') {
    return 7
  }
  if (styleId === 'pixel-stardew') {
    return 2
  }
  if (styleId === 'journey-light') {
    return 3
  }
  if (styleId === 'ori-luminous') {
    return 4
  }
  if (styleId === 'obra-dinn-1bit') {
    return 5
  }
  if (styleId === 'hades-impasto') {
    return 6
  }
  return 0
}

function outlineWidth(styleId: string): number {
  if (styleId === 'sumi-okami') {
    return 0.01
  }
  if (styleId === 'pixel-stardew') {
    return 0.009
  }
  if (styleId === 'cel-botw') {
    return 0.008
  }
  if (styleId === 'gris-watercolor') {
    return 0.004
  }
  if (styleId === 'ori-luminous') {
    return 0.008
  }
  if (styleId === 'obra-dinn-1bit') {
    return 0.011
  }
  if (styleId === 'hades-impasto') {
    return 0.014
  }
  return 0
}

function makeShader(
  part: MalletPart,
  look: MalletStyleLook,
  outline: boolean,
): THREE.ShaderMaterial {
  const colors = partColors(part, look)
  const material = new THREE.ShaderMaterial({
    vertexShader: MALLET_VERTEX,
    fragmentShader: MALLET_FRAGMENT,
    uniforms: {
      uLit: { value: colors.lit },
      uShd: { value: colors.shd },
      uInk: { value: colors.ink },
      uOutline: { value: outline ? outlineWidth(look.styleId) * 1.15 : 0 },
      uMode: { value: modeFor(look.styleId) },
      uGlow: { value: part === 'rune' ? 0.55 : 0 },
      uTime: { value: 0 },
    },
    side: outline ? THREE.BackSide : THREE.FrontSide,
    transparent: outline && (look.styleId === 'sumi-okami' || look.styleId === 'gris-watercolor'),
    depthWrite: !(outline && (look.styleId === 'sumi-okami' || look.styleId === 'gris-watercolor')),
    toneMapped: false,
  })
  material.userData.malletShader = true
  return material
}

function linenMaps(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  const bumpCanvas = document.createElement('canvas')
  bumpCanvas.width = size
  bumpCanvas.height = size
  const bumpCtx = bumpCanvas.getContext('2d')
  if (!ctx || !bumpCtx) {
    throw new Error('Unable to create linen canvas')
  }
  const image = ctx.createImageData(size, size)
  const bump = bumpCtx.createImageData(size, size)
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const weave =
        (Math.sin(x * 0.7) * 0.5 + 0.5) * 0.08 + (Math.sin(y * 0.7) * 0.5 + 0.5) * 0.08
      const n = ((x * 13 + y * 7) % 17) / 17
      const shade = 0.86 + weave + n * 0.04
      const i = (y * size + x) * 4
      image.data[i] = Math.round(236 * shade)
      image.data[i + 1] = Math.round(224 * shade)
      image.data[i + 2] = Math.round(196 * shade)
      image.data[i + 3] = 255
      const b = Math.round((0.45 + weave * 2) * 255)
      bump.data[i] = b
      bump.data[i + 1] = b
      bump.data[i + 2] = b
      bump.data[i + 3] = 255
    }
  }
  ctx.putImageData(image, 0, 0)
  bumpCtx.putImageData(bump, 0, 0)
  const map = new THREE.CanvasTexture(canvas)
  map.wrapS = THREE.RepeatWrapping
  map.wrapT = THREE.RepeatWrapping
  map.colorSpace = THREE.SRGBColorSpace
  map.repeat.set(3, 4)
  const bumpMap = new THREE.CanvasTexture(bumpCanvas)
  bumpMap.wrapS = THREE.RepeatWrapping
  bumpMap.wrapT = THREE.RepeatWrapping
  bumpMap.repeat.set(3, 4)
  return { map, bump: bumpMap }
}

let linenCache: { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } | null = null

function pbrMaterial(part: MalletPart, look: MalletStyleLook): THREE.MeshPhysicalMaterial {
  const rosewood = getMaterialPreset('rosewood')
  const jade = getMaterialPreset('jade')
  const gold = getMaterialPreset('gold')
  const gilt = look.subPaletteId === 'gold'
  const icy = look.subPaletteId === 'jade'

  if (part === 'cloth' || part === 'cord') {
    linenCache ??= linenMaps()
    return new THREE.MeshPhysicalMaterial({
      color: part === 'cord' ? 0xd8c4a0 : 0xf0e4cc,
      map: linenCache.map,
      bumpMap: linenCache.bump,
      bumpScale: 0.012,
      roughness: 0.86,
      metalness: 0,
      sheen: 0.55,
      sheenColor: new THREE.Color(0xfff6e4),
      sheenRoughness: 0.62,
      envMapIntensity: 0.35,
    })
  }
  if (part === 'jade') {
    const material = jade.body.clone()
    material.userData.keepAlive = false
    material.color = new THREE.Color(icy ? 0xf4efe4 : 0xdce8d8)
    return material
  }
  if (part === 'brass' || part === 'goldThread') {
    const material = gold.body.clone()
    material.userData.keepAlive = false
    material.color = new THREE.Color(gilt ? 0xe0c06a : 0xc9a24a)
    material.metalness = 0.92
    material.roughness = 0.32
    return material
  }
  if (part === 'tassel') {
    return new THREE.MeshPhysicalMaterial({
      color: 0xb43328,
      roughness: 0.62,
      metalness: 0.04,
      sheen: 0.7,
      sheenColor: new THREE.Color(0xffd0b0),
      sheenRoughness: 0.45,
      envMapIntensity: 0.4,
    })
  }
  if (part === 'rune') {
    return new THREE.MeshPhysicalMaterial({
      color: gilt ? 0xe0c06a : 0x7eb6e8,
      emissive: gilt ? 0xc9a24a : 0x3d7ec4,
      emissiveIntensity: 0.55,
      roughness: 0.28,
      metalness: 0.35,
      envMapIntensity: 0.8,
    })
  }
  const wood = rosewood.body.clone()
  wood.userData.keepAlive = false
  if (part === 'darkWood') {
    wood.color = new THREE.Color(0x4a2418)
    wood.roughness = 0.92
  } else if (icy) {
    wood.color = new THREE.Color(0xa56a48)
  } else if (gilt) {
    wood.color = new THREE.Color(0x8a4a28)
  }
  return wood
}

export function createMalletMaterial(
  mesh: THREE.Mesh,
  look: MalletStyleLook,
): THREE.Material {
  const part = (mesh.userData.malletPart as MalletPart | undefined) ?? 'wood'
  mesh.castShadow = look.styleId === 'studio-pbr' && part !== 'fx'
  mesh.receiveShadow = look.styleId === 'studio-pbr'
  if (look.styleId === 'studio-pbr') {
    return pbrMaterial(part, look)
  }
  return makeShader(part, look, false)
}

export function createMalletOutline(
  mesh: THREE.Mesh,
  look: MalletStyleLook,
): THREE.Object3D | null {
  if (look.styleId === 'studio-pbr' || mesh.userData.skipOutline === true) {
    return null
  }
  const part = (mesh.userData.malletPart as MalletPart | undefined) ?? 'wood'
  if (part === 'fx') {
    return null
  }
  const outline = new THREE.Mesh(mesh.geometry, makeShader(part, look, true))
  outline.name = 'MalletOutline'
  outline.castShadow = false
  outline.receiveShadow = false
  outline.frustumCulled = false
  outline.raycast = () => undefined
  outline.userData.ignoreHit = true
  return outline
}

export function tickMalletMaterials(root: THREE.Object3D, elapsed: number): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (!mesh.isMesh) {
      return
    }
    const material = mesh.material
    const list = Array.isArray(material) ? material : [material]
    for (const item of list) {
      if (item instanceof THREE.ShaderMaterial && item.uniforms.uTime) {
        item.uniforms.uTime.value = elapsed
      }
    }
  })
}

export function trailColors(styleId: string): { core: THREE.Color; glow: THREE.Color } {
  if (styleId === 'sumi-okami') {
    return { core: hex('#1C1915'), glow: hex('#4A433A') }
  }
  if (styleId === 'pixel-stardew') {
    return { core: hex('#E8AD32'), glow: hex('#F4E6C8') }
  }
  if (styleId === 'studio-pbr') {
    return { core: hex('#E8C98A'), glow: hex('#F6E6C0') }
  }
  if (styleId === 'journey-light') {
    return { core: hex('#9E2B25'), glow: hex('#D8A267') }
  }
  if (styleId === 'gris-watercolor') {
    return { core: hex('#D98C96'), glow: hex('#6AA8B8') }
  }
  if (styleId === 'ori-luminous') {
    return { core: hex('#CBF5EE'), glow: hex('#F0B85A') }
  }
  if (styleId === 'obra-dinn-1bit') {
    return { core: hex('#EFEFE2'), glow: hex('#64665C') }
  }
  if (styleId === 'hades-impasto') {
    return { core: hex('#D9342B'), glow: hex('#E8A94B') }
  }
  return { core: hex('#4A8AD0'), glow: hex('#E0C36A') }
}
