import { PROC_NOISE, PROC_RUNE } from './procCommon'

export const DARKEST_BG_FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform vec2 uRes;
uniform float uTime;
uniform float uTap;
uniform vec2 uFish;
uniform float uRingR;
uniform int uMat;
${PROC_NOISE}
void main(){
  vec2 uv = vUv;
  float asp = uRes.x / max(uRes.y, 1.0);
  vec3 crimson = vec3(0.722, 0.161, 0.141);
  vec3 parch = vec3(0.831, 0.761, 0.639);
  vec3 rust = vec3(0.431, 0.278, 0.208);
  vec3 ink = vec3(0.078, 0.067, 0.071);
  if(uMat == 1){ parch = vec3(0.72, 0.64, 0.5); rust = vec3(0.36, 0.22, 0.16); }
  else if(uMat == 2){ crimson = vec3(0.85, 0.22, 0.16); parch = vec3(0.9, 0.82, 0.68); }
  float y = uv.y;
  vec3 col = mix(ink, mix(ink, rust, 0.35), smoothstep(0.0, 0.7, y));
  float grain = fbm(uv * vec2(asp, 1.0) * 8.0);
  col = mix(col, parch*0.25, grain*0.18);
  float hatch = step(0.62, fract((uv.x*asp + uv.y)*36.0));
  col = mix(col, ink, hatch * 0.22);
  float x = uv.x * asp;
  float arch = 0.55 + 0.12*sin(x*1.2);
  col = mix(col, ink, (1.0-smoothstep(arch-0.02, arch+0.04, y))*0.35);
  vec2 torch = vec2(0.2, 0.42);
  float td = length((uv-torch)*vec2(asp,1.0));
  col += mix(parch, crimson, 0.35) * exp(-td*7.0) * 0.45;
  col += crimson * exp(-td*16.0) * 0.25;
  if(uTap >= 0.0 && uTap < 1.0){
    vec2 q = (uv - uFish) * vec2(asp, 1.0);
    float d = length(q);
    float fade = 1.0 - uTap;
    float flash = exp(-d*7.0) * (1.0-smoothstep(0.0, 0.3, uTap));
    col += crimson * flash * 0.7;
    float rA = uRingR * (0.5 + 1.2*uTap);
    float ring = 1.0 - smoothstep(0.006, 0.014, abs(d-rA));
    col = mix(col, parch, ring * fade * 0.7);
  }
  gl_FragColor = vec4(col, 1.0);
}
`

export const DARKEST_FISH_FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vP;
varying vec3 vN;
varying float vC;
varying float vK;
varying vec3 vW;
uniform int uMat;
uniform float uOutline;
uniform float uTap;
uniform float uTime;
${PROC_NOISE}
${PROC_RUNE}
void main(){
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  vec3 p = vP;
  vec3 crimson = vec3(0.722, 0.161, 0.141);
  vec3 parch = vec3(0.831, 0.761, 0.639);
  vec3 rust = vec3(0.431, 0.278, 0.208);
  vec3 ink = vec3(0.078, 0.067, 0.071);
  vec3 lit = mix(parch, rust, 0.25);
  vec3 shd = mix(ink, rust, 0.2);
  if(uMat == 1){ lit = mix(rust, parch, 0.35); }
  else if(uMat == 2){ lit = mix(parch, crimson, 0.18); }
  if(uOutline > 0.0){
    gl_FragColor = vec4(ink, 1.0);
    return;
  }
  vec3 L = normalize(vec3(-0.55, 0.48, 0.68));
  float ndl = dot(N, L);
  float band = step(-0.02, ndl);
  vec3 col = mix(ink, shd, band);
  col = mix(col, lit, step(0.22, ndl));
  float hatch1 = step(0.55, fract((p.x*1.2 + p.y)*32.0));
  float hatch2 = step(0.6, fract((p.z - p.y)*28.0));
  float dark = 1.0 - step(0.12, ndl);
  col = mix(col, ink, hatch1 * dark * 0.55);
  col = mix(col, ink, hatch2 * dark * 0.35);
  float paper = noise3(p*36.0);
  col = mix(col, parch, paper*0.08);
  float fres = 1.0 - max(dot(N, V), 0.0);
  col = mix(col, crimson, smoothstep(0.55, 0.85, fres)*0.28);
  float mask = runeMask(p, vC);
  float glow = uTap >= 0.0 ? exp(-uTap*2.8) : 0.0;
  col = mix(col, mix(parch, crimson, 0.4), mask * (0.75 + 0.25*glow));
  col += crimson * mask * glow * 0.55;
  float cav = clamp(vC, 0.0, 1.0);
  float crease = clamp(vK, 0.0, 1.0);
  col = mix(col, ink, crease * 0.8);
  col = mix(col, ink, smoothstep(0.16, 0.5, cav));
  gl_FragColor = vec4(col, 1.0);
}
`
