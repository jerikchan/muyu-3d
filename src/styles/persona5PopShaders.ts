import { PROC_NOISE, PROC_RUNE } from './procCommon'

export const PERSONA_BG_FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform vec2 uRes;
uniform float uTime;
uniform float uTap;
uniform vec2 uFish;
uniform float uRingR;
uniform int uMat;
${PROC_NOISE}
float halftone(vec2 uv, float scale, float dens){
  vec2 p = uv * scale;
  vec2 f = fract(p) - 0.5;
  return 1.0 - smoothstep(dens, dens+0.08, length(f));
}
void main(){
  vec2 uv = vUv;
  float asp = uRes.x / max(uRes.y, 1.0);
  vec3 red = vec3(0.886, 0.094, 0.212);
  vec3 pink = vec3(0.933, 0.588, 0.643);
  vec3 paper = vec3(0.980, 0.969, 0.949);
  vec3 ink = vec3(0.047, 0.027, 0.031);
  if(uMat == 1){
    red = ink; paper = vec3(0.98, 0.97, 0.95); pink = vec3(0.75, 0.75, 0.74);
  } else if(uMat == 2){
    red = pink; paper = vec3(0.99, 0.94, 0.94);
  }
  vec3 col = paper;
  float slash = step(0.0, uv.x + uv.y*0.35 - 0.42);
  col = mix(ink, red, slash);
  float slash2 = step(0.0, uv.x - uv.y*0.55 - 0.18);
  col = mix(col, paper, slash2 * (1.0-slash)*0.0);
  float band = step(0.62, uv.y) * step(uv.y, 0.78);
  col = mix(col, paper, band * slash);
  float dots = halftone(vec2(uv.x*asp, uv.y), 42.0, 0.22 + 0.12*sin(uv.y*8.0));
  col = mix(col, mix(col, ink, 0.55), dots * (1.0-slash) * 0.45);
  float tear = step(0.0, sin(uv.y*40.0 + fbm(uv*8.0)*6.0) ) * step(abs(uv.x-0.5), 0.02);
  col = mix(col, paper, tear*0.35);
  if(uTap >= 0.0 && uTap < 1.0){
    vec2 q = (uv - uFish) * vec2(asp, 1.0);
    float d = length(q);
    float fade = 1.0 - uTap;
    float ang = atan(q.y, q.x);
    float rays = step(0.82, abs(sin(ang*10.0 + uTap*6.0))) * smoothstep(0.08, 0.55, d) * (1.0-smoothstep(0.55, 0.85, d));
    col = mix(col, paper, rays * fade);
    float burst = 1.0 - smoothstep(0.0, 0.12, d);
    col = mix(col, red, burst * fade * 0.35);
  }
  gl_FragColor = vec4(col, 1.0);
}
`

export const PERSONA_FISH_FRAGMENT = /* glsl */ `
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
float halftone3(vec3 p, float dens){
  vec2 g = fract(p.xy*18.0 + p.z*6.0) - 0.5;
  return 1.0 - smoothstep(dens, dens+0.08, length(g));
}
void main(){
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  vec3 p = vP;
  vec3 red = vec3(0.886, 0.094, 0.212);
  vec3 pink = vec3(0.933, 0.588, 0.643);
  vec3 paper = vec3(0.980, 0.969, 0.949);
  vec3 ink = vec3(0.047, 0.027, 0.031);
  vec3 lit = red;
  vec3 shd = ink;
  if(uMat == 1){ lit = paper; shd = ink; }
  else if(uMat == 2){ lit = pink; shd = mix(ink, red, 0.25); }
  if(uOutline > 0.0){
    gl_FragColor = vec4(ink, 1.0);
    return;
  }
  vec3 L = normalize(vec3(-0.48, 0.62, 0.62));
  float ndl = dot(N, L);
  float band = step(0.08, ndl);
  vec3 col = mix(shd, lit, band);
  float dots = halftone3(p, 0.18 + 0.16*(1.0-band));
  col = mix(col, ink, dots * (1.0-band) * 0.55);
  float fres = 1.0 - max(dot(N, V), 0.0);
  col = mix(col, paper, step(0.55, fres)*0.35);
  float mask = runeMask(p, vC);
  float glow = uTap >= 0.0 ? exp(-uTap*3.2) : 0.0;
  col = mix(col, paper, mask * (0.85 + 0.15*glow));
  float cav = clamp(vC, 0.0, 1.0);
  float crease = clamp(vK, 0.0, 1.0);
  col = mix(col, ink, crease * 0.75);
  col = mix(col, ink, smoothstep(0.2, 0.55, cav));
  gl_FragColor = vec4(col, 1.0);
}
`

export const PERSONA_POST_FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tScene;
uniform vec2 uRes;
uniform float uTime;
uniform float uTap;
uniform vec2 uFish;
void main(){
  vec3 col = texture2D(tScene, vUv).rgb;
  float asp = uRes.x / max(uRes.y, 1.0);
  if(uTap >= 0.0 && uTap < 1.0){
    vec2 q = (vUv - uFish) * vec2(asp, 1.0);
    float d = length(q);
    float ang = atan(q.y, q.x);
    float fade = 1.0 - uTap;
    float lines = step(0.9, abs(sin(ang*18.0))) * smoothstep(0.05, 0.2, d) * (1.0-smoothstep(0.35, 0.7, d));
    col = mix(col, vec3(0.98, 0.97, 0.95), lines * fade * 0.85);
  }
  gl_FragColor = vec4(col, 1.0);
}
`
