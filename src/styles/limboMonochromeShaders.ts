import { PROC_NOISE, PROC_RUNE } from './procCommon'

export const LIMBO_BG_FRAGMENT = /* glsl */ `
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
  float fogW = 0.894;
  float mist = 0.588;
  float charc = 0.290;
  float ink = 0.035;
  if(uMat == 1){
    fogW = 0.78; mist = 0.48; charc = 0.22;
  } else if(uMat == 2){
    fogW = 0.96; mist = 0.70; charc = 0.38;
  }
  float y = uv.y;
  float col = mix(charc, fogW, smoothstep(0.05, 0.95, y));
  float haze = fbm(vec2(uv.x*asp*1.8 + uTime*0.012, y*2.6));
  col = mix(col, mist, haze*0.35);
  float x = uv.x * asp;
  float ridge = 0.38 + 0.08*sin(x*1.5) + 0.04*fbm(vec2(x*2.2, 1.1));
  col = mix(col, charc, (1.0-smoothstep(ridge-0.02, ridge+0.06, y))*0.7);
  float trees = 0.0;
  for(int i=0;i<9;i++){
    float fi = float(i);
    float cx = 0.06 + fi*0.11;
    float h = 0.28 + hash(vec2(fi, 1.7))*0.22;
    float trunk = 1.0 - smoothstep(0.006, 0.014, abs(uv.x-cx));
    trunk *= step(0.16, y) * step(y, 0.16+h);
    trees = max(trees, trunk);
    float crown = 1.0 - smoothstep(0.03, 0.07, length((uv-vec2(cx, 0.16+h))*vec2(asp,1.4)));
    trees = max(trees, crown);
  }
  col = mix(col, ink, trees*0.92);
  float floor_ = 1.0 - smoothstep(0.12, 0.22, y);
  col = mix(col, ink, floor_);
  for(int i=0;i<12;i++){
    float fi = float(i);
    float rnd = hash(vec2(fi, 8.8));
    vec2 mp = vec2(fract(rnd*4.7 + uTime*0.015), 0.2 + rnd*0.6);
    float d = length((uv-mp)*vec2(asp,1.0));
    col = mix(col, fogW, (1.0-smoothstep(0.004, 0.02, d))*0.25);
  }
  if(uTap >= 0.0 && uTap < 1.0){
    vec2 q = (uv - uFish) * vec2(asp, 1.0);
    float d = length(q);
    float fade = 1.0 - uTap;
    float rA = uRingR * (0.5 + 1.3*uTap);
    float ring = 1.0 - smoothstep(0.006, 0.014, abs(d-rA));
    col = mix(col, fogW, ring * fade);
  }
  gl_FragColor = vec4(vec3(col), 1.0);
}
`

export const LIMBO_FISH_FRAGMENT = /* glsl */ `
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
  vec3 L = normalize(vec3(0.15, 0.35, -0.85));
  float ndl = dot(N, L);
  float lum = clamp(ndl*0.35 + 0.18, 0.0, 1.0);
  if(uOutline > 0.0){
    gl_FragColor = vec4(vec3(0.035), 1.0);
    return;
  }
  float tone = lum > 0.55 ? 0.29 : (lum > 0.28 ? 0.12 : 0.035);
  if(uMat == 2){ tone = min(tone + 0.06, 0.42); }
  float fres = 1.0 - max(dot(N, V), 0.0);
  tone = mix(tone, 0.72, smoothstep(0.62, 0.9, fres)*0.35);
  float mask = runeMask(vP, vC);
  tone = mix(tone, 0.82, mask * 0.55);
  float cav = clamp(vC, 0.0, 1.0);
  float crease = clamp(vK, 0.0, 1.0);
  tone = mix(tone, 0.035, crease * 0.7);
  tone = mix(tone, 0.035, smoothstep(0.18, 0.55, cav));
  if(uTap >= 0.0){ tone += exp(-uTap*3.4)*0.08; }
  gl_FragColor = vec4(vec3(tone), 1.0);
}
`

export const LIMBO_POST_FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tScene;
uniform vec2 uRes;
uniform float uTime;
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
void main(){
  vec3 src = texture2D(tScene, vUv).rgb;
  float lum = dot(src, vec3(0.299, 0.587, 0.114));
  float t0 = 0.035;
  float t1 = 0.290;
  float t2 = 0.588;
  float t3 = 0.894;
  float q = t0;
  if(lum > 0.16) q = t1;
  if(lum > 0.42) q = t2;
  if(lum > 0.72) q = t3;
  float grain = hash(vUv * uRes + floor(uTime*18.0));
  q += (grain-0.5)*0.06;
  float vig = smoothstep(1.2, 0.38, length((vUv-0.5)*vec2(1.2,1.05)));
  q *= mix(0.35, 1.0, vig);
  gl_FragColor = vec4(vec3(q), 1.0);
}
`
