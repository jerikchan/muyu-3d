import { PROC_NOISE, PROC_RUNE } from './procCommon'

export const BORDERLANDS_BG_FRAGMENT = /* glsl */ `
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
  vec3 gold = vec3(0.949, 0.718, 0.020);
  vec3 red = vec3(0.851, 0.169, 0.227);
  vec3 cyan = vec3(0.098, 0.620, 0.780);
  vec3 ink = vec3(0.086, 0.078, 0.071);
  vec3 sand = vec3(0.78, 0.58, 0.28);
  if(uMat == 1){ gold = cyan; sand = vec3(0.28, 0.48, 0.55); }
  else if(uMat == 2){ gold = red; sand = vec3(0.62, 0.28, 0.22); }
  float y = uv.y;
  vec3 col = mix(sand*0.55, gold, smoothstep(0.15, 0.95, y));
  float hatch = step(0.55, fract((uv.x*asp + uv.y)*28.0));
  col = mix(col, ink, hatch * (1.0-y) * 0.18);
  float x = uv.x * asp;
  float mesa = 0.38 + 0.08*step(0.5, hash(vec2(floor(x*6.0), 1.0)));
  col = mix(col, mix(sand, ink, 0.35), (1.0-smoothstep(mesa-0.01, mesa+0.03, y))*0.8);
  float crack = step(0.92, hash(floor(vec2(uv.x*asp, y)*22.0)));
  col = mix(col, ink, crack * 0.25 * (1.0-y));
  if(uTap >= 0.0 && uTap < 1.0){
    vec2 q = (uv - uFish) * vec2(asp, 1.0);
    float d = length(q);
    float fade = 1.0 - uTap;
    float rA = uRingR * (0.46 + 1.35*uTap);
    float ring = 1.0 - smoothstep(0.008, 0.02, abs(d-rA));
    col = mix(col, gold, ring * fade);
    float ticks = step(0.6, cos(atan(q.y,q.x)*12.0)) * (1.0-smoothstep(0.01, 0.03, abs(d-rA*0.8)));
    col = mix(col, red, ticks * fade);
  }
  gl_FragColor = vec4(col, 1.0);
}
`

export const BORDERLANDS_FISH_FRAGMENT = /* glsl */ `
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
  vec3 gold = vec3(0.949, 0.718, 0.020);
  vec3 red = vec3(0.851, 0.169, 0.227);
  vec3 cyan = vec3(0.098, 0.620, 0.780);
  vec3 ink = vec3(0.086, 0.078, 0.071);
  vec3 lit = gold;
  vec3 shd = mix(gold, ink, 0.45);
  if(uMat == 1){ lit = cyan; shd = mix(cyan, ink, 0.5); }
  else if(uMat == 2){ lit = red; shd = mix(red, ink, 0.5); }
  if(uOutline > 0.0){
    gl_FragColor = vec4(ink, 1.0);
    return;
  }
  vec3 L = normalize(vec3(-0.5, 0.6, 0.62));
  float ndl = dot(N, L);
  float band = step(0.06, ndl);
  vec3 col = mix(shd, lit, band);
  float hatch1 = step(0.58, fract((p.x + p.y)*26.0));
  float hatch2 = step(0.62, fract((p.x - p.y)*22.0 + p.z*8.0));
  float shade = 1.0 - band;
  col = mix(col, ink, hatch1 * shade * 0.45);
  col = mix(col, ink, hatch2 * shade * 0.28);
  float fres = 1.0 - max(dot(N, V), 0.0);
  col = mix(col, cyan, step(0.58, fres)*0.35);
  float mask = runeMask(p, vC);
  float glow = uTap >= 0.0 ? exp(-uTap*3.1) : 0.0;
  col = mix(col, mix(gold, red, 0.3), mask * (0.82 + 0.18*glow));
  float cav = clamp(vC, 0.0, 1.0);
  float crease = clamp(vK, 0.0, 1.0);
  col = mix(col, ink, crease * 0.7);
  col = mix(col, ink, smoothstep(0.2, 0.55, cav));
  gl_FragColor = vec4(col, 1.0);
}
`
