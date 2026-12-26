import { PROC_NOISE, PROC_RUNE } from './procCommon'

export const HOLLOW_BG_FRAGMENT = /* glsl */ `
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
  vec3 ivory = vec3(0.894, 0.918, 0.941);
  vec3 rain = vec3(0.357, 0.498, 0.620);
  vec3 abyss = vec3(0.122, 0.204, 0.302);
  vec3 amber = vec3(0.875, 0.494, 0.180);
  vec3 deep = vec3(0.06, 0.09, 0.14);
  if(uMat == 1){
    rain = vec3(0.28, 0.42, 0.58);
    abyss = vec3(0.08, 0.14, 0.24);
    amber = vec3(0.92, 0.62, 0.28);
  } else if(uMat == 2){
    ivory = vec3(0.96, 0.90, 0.78);
    rain = vec3(0.42, 0.38, 0.34);
    abyss = vec3(0.16, 0.12, 0.10);
    amber = vec3(0.95, 0.58, 0.22);
    deep = vec3(0.08, 0.06, 0.05);
  }
  float y = uv.y;
  vec3 col = mix(deep, abyss, smoothstep(0.0, 0.55, y));
  col = mix(col, mix(abyss, rain, 0.45), smoothstep(0.35, 0.95, y)*0.7);
  float fog1 = fbm(vec2(uv.x*asp*1.6 + uTime*0.015, y*2.2));
  float fog2 = fbm(vec2(uv.x*asp*2.8 - uTime*0.01, y*3.4 + 2.0));
  col = mix(col, mix(abyss, rain, 0.55), fog1*0.28);
  col = mix(col, mix(rain, ivory, 0.25), fog2*0.12 * y);
  float x = uv.x * asp;
  float cave = 0.42 + 0.10*sin(x*1.4) + 0.05*fbm(vec2(x*2.0, 1.2));
  col = mix(col, deep, (1.0-smoothstep(cave-0.03, cave+0.08, y))*0.55);
  float stal = 0.0;
  for(int i=0;i<7;i++){
    float fi = float(i);
    float cx = 0.08 + fi*0.14;
    float tip = 0.78 - hash(vec2(fi, 2.2))*0.18;
    float shaft = 1.0 - smoothstep(0.008, 0.022, abs(uv.x-cx));
    shaft *= step(tip, y);
    stal = max(stal, shaft);
  }
  col = mix(col, deep*0.7, stal*0.8);
  for(int i=0;i<14;i++){
    float fi = float(i);
    float rnd = hash(vec2(fi, 6.4));
    vec2 mp = vec2(fract(rnd*5.1 + uTime*(0.01+rnd*0.02)), 0.18 + rnd*0.7 + 0.04*sin(uTime*0.5+fi));
    mp.x = fract(mp.x + 0.03*sin(uTime*0.3+fi));
    float d = length((uv-mp)*vec2(asp,1.0));
    float mote = (1.0-smoothstep(0.003, 0.012, d)) * (0.45+0.55*sin(uTime*1.8+fi));
    col += ivory * mote * 0.55;
  }
  vec2 lamp = uMat == 2 ? vec2(0.22, 0.38) : vec2(0.78, 0.42);
  float ld = length((uv-lamp)*vec2(asp,1.0));
  col += amber * exp(-ld*7.0) * 0.55;
  col += amber * exp(-ld*18.0) * 0.35;
  if(uTap >= 0.0 && uTap < 1.0){
    vec2 q = (uv - uFish) * vec2(asp, 1.0);
    float d = length(q);
    float fade = 1.0 - uTap;
    float rA = uRingR * (0.46 + 1.35*uTap);
    float ring = 1.0 - smoothstep(0.006, 0.014, abs(d-rA));
    col = mix(col, ivory, ring * fade * 0.9);
    col += amber * exp(-d*9.0) * fade * 0.35;
  }
  gl_FragColor = vec4(col, 1.0);
}
`

export const HOLLOW_FISH_FRAGMENT = /* glsl */ `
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
  vec3 ivory = vec3(0.894, 0.918, 0.941);
  vec3 rain = vec3(0.357, 0.498, 0.620);
  vec3 abyss = vec3(0.122, 0.204, 0.302);
  vec3 amber = vec3(0.875, 0.494, 0.180);
  vec3 lit = ivory;
  vec3 shd = mix(abyss, rain, 0.35);
  vec3 ink = vec3(0.06, 0.09, 0.14);
  if(uMat == 1){
    lit = mix(ivory, rain, 0.18); shd = vec3(0.08, 0.14, 0.24);
  } else if(uMat == 2){
    lit = vec3(0.96, 0.90, 0.78); shd = vec3(0.22, 0.16, 0.12); ink = vec3(0.08, 0.06, 0.05);
  }
  if(uOutline > 0.0){
    gl_FragColor = vec4(ink, 1.0);
    return;
  }
  vec3 L = normalize(vec3(-0.38, 0.72, 0.58));
  float ndl = dot(N, L);
  float wrap = clamp(ndl*0.42 + 0.5, 0.0, 1.0);
  vec3 col = mix(shd, lit, wrap);
  float etch = noise3(p*28.0);
  col = mix(col, ink, smoothstep(0.68, 0.88, etch)*0.10);
  float fres = 1.0 - max(dot(N, V), 0.0);
  col = mix(col, ivory, smoothstep(0.42, 0.78, fres)*0.55);
  vec3 R = normalize(vec3(0.55, 0.2, -0.78));
  float rim = smoothstep(0.32, 0.7, fres) * smoothstep(-0.1, 0.5, dot(N, R));
  col += amber * rim * 0.28;
  float mask = runeMask(p, vC);
  float glow = uTap >= 0.0 ? exp(-uTap*3.0) : 0.0;
  col = mix(col, mix(ivory, amber, 0.25), mask * (0.75 + 0.25*glow));
  col += ivory * mask * glow * 0.4;
  float cav = clamp(vC, 0.0, 1.0);
  float crease = clamp(vK, 0.0, 1.0);
  col = mix(col, ink, crease * 0.62);
  col = mix(col, abyss*0.55, smoothstep(0.2, 0.58, cav));
  gl_FragColor = vec4(col, 1.0);
}
`
