import { PROC_NOISE, PROC_RUNE } from './procCommon'

export const CUPHEAD_FISH_VERTEX = /* glsl */ `
attribute vec3 celPosition;
attribute float cavity;
attribute float crevice;
uniform float uOutline;
uniform float uTap;
varying vec3 vP;
varying vec3 vN;
varying float vC;
varying float vK;
varying vec3 vW;
void main(){
  vP = celPosition;
  vC = cavity;
  vK = crevice;
  vec3 n = normalize(normal);
  vec3 p = position;
  float hit = uTap >= 0.0 ? exp(-uTap * 9.0) : 0.0;
  p.y *= 1.0 - hit * 0.08;
  p.xz *= 1.0 + hit * 0.055;
  vec3 sp = p + n * uOutline * (1.0 - 0.58 * cavity);
  vec4 w = modelMatrix * vec4(sp, 1.0);
  vW = w.xyz;
  vN = mat3(modelMatrix) * n;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`

export const CUPHEAD_BG_FRAGMENT = /* glsl */ `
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
  vec3 cream = vec3(0.957, 0.875, 0.690);
  vec3 red = vec3(0.784, 0.157, 0.204);
  vec3 blue = vec3(0.180, 0.357, 0.604);
  vec3 ink = vec3(0.114, 0.106, 0.102);
  vec3 washA = vec3(0.86, 0.72, 0.52);
  vec3 washB = vec3(0.72, 0.58, 0.42);
  if(uMat == 1){
    washA = vec3(0.62, 0.70, 0.78);
    washB = vec3(0.42, 0.52, 0.64);
    cream = vec3(0.90, 0.88, 0.80);
  } else if(uMat == 2){
    washA = vec3(0.90, 0.78, 0.48);
    washB = vec3(0.78, 0.58, 0.32);
  }
  float y = uv.y;
  vec3 col = mix(washB, cream, smoothstep(0.08, 0.92, y));
  float gouache = fbm(vec2(uv.x*asp*2.4, y*3.1));
  col = mix(col, washA, gouache*0.38);
  float blot = fbm(vec2(uv.x*asp*5.0 + 2.0, y*4.4));
  col = mix(col, mix(washA, red, 0.12), smoothstep(0.62, 0.86, blot)*0.22);
  float hill = 0.34 + 0.08*sin(uv.x*asp*2.2) + 0.04*fbm(vec2(uv.x*asp*3.0, 1.4));
  col = mix(col, mix(washB, ink, 0.18), (1.0-smoothstep(hill-0.02, hill+0.05, y))*0.55);
  float floor_ = 1.0 - smoothstep(0.16, 0.28, y);
  col = mix(col, mix(washB, cream, 0.25), floor_*0.7);
  for(int i=0;i<10;i++){
    float fi = float(i);
    float rnd = hash(vec2(fi, 3.1));
    vec2 c = vec2(0.08+rnd*0.84, 0.62+hash(vec2(fi, 7.2))*0.28);
    float d = length((uv-c)*vec2(asp,1.0));
    col = mix(col, cream, (1.0-smoothstep(0.04, 0.12, d))*0.18);
  }
  if(uTap >= 0.0 && uTap < 1.0){
    vec2 q = (uv - uFish) * vec2(asp, 1.0);
    float d = length(q);
    float fade = 1.0 - uTap;
    float rA = uRingR * (0.42 + 1.45*uTap);
    float ring = 1.0 - smoothstep(0.008, 0.018, abs(d-rA));
    col = mix(col, red, ring * fade);
    float star = step(0.72, cos(atan(q.y,q.x)*8.0)) * (1.0-smoothstep(0.01, 0.04, abs(d-rA*0.82)));
    col = mix(col, blue, star * fade);
  }
  gl_FragColor = vec4(col, 1.0);
}
`

export const CUPHEAD_FISH_FRAGMENT = /* glsl */ `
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
  vec3 cream = vec3(0.957, 0.875, 0.690);
  vec3 red = vec3(0.784, 0.157, 0.204);
  vec3 blue = vec3(0.180, 0.357, 0.604);
  vec3 ink = vec3(0.114, 0.106, 0.102);
  vec3 lit = red;
  vec3 shd = vec3(0.48, 0.10, 0.12);
  vec3 rune = cream;
  if(uMat == 1){
    lit = blue; shd = vec3(0.10, 0.20, 0.38); rune = cream;
  } else if(uMat == 2){
    lit = cream; shd = vec3(0.72, 0.58, 0.38); rune = red;
  }
  if(uOutline > 0.0){
    gl_FragColor = vec4(ink, 1.0);
    return;
  }
  vec3 L = normalize(vec3(-0.42, 0.70, 0.58));
  float ndl = dot(N, L);
  float band = smoothstep(-0.02, 0.04, ndl + 0.06);
  vec3 col = mix(shd, lit, band);
  float deep = 1.0 - smoothstep(-0.55, -0.48, ndl);
  col = mix(col, shd*0.72, deep*0.65);
  float fres = 1.0 - max(dot(N, V), 0.0);
  col = mix(col, cream, smoothstep(0.48, 0.62, fres)*0.28);
  float spec = smoothstep(0.978, 0.988, dot(N, normalize(L+V)));
  col = mix(col, cream, spec*0.7);
  float mask = runeMask(p, vC);
  float glow = uTap >= 0.0 ? exp(-uTap*3.2) : 0.0;
  col = mix(col, rune, mask * (0.82 + 0.18*glow));
  col += cream * mask * glow * 0.45;
  float cav = clamp(vC, 0.0, 1.0);
  float crease = clamp(vK, 0.0, 1.0);
  col = mix(col, ink, crease * 0.55);
  col = mix(col, shd*0.45, smoothstep(0.22, 0.58, cav));
  gl_FragColor = vec4(col, 1.0);
}
`

export const CUPHEAD_POST_FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tScene;
uniform vec2 uRes;
uniform float uTime;
uniform float uTap;
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
void main(){
  vec2 uv = vUv;
  vec2 px = 1.0 / max(uRes, vec2(1.0));
  float bleed = 0.0016 + 0.0006*sin(uTime*1.7);
  vec3 col;
  col.r = texture2D(tScene, uv + vec2(bleed, 0.0)).r;
  col.g = texture2D(tScene, uv).g;
  col.b = texture2D(tScene, uv - vec2(bleed, 0.0)).b;
  float grain = hash(uv * uRes + floor(uTime*24.0));
  col += (grain - 0.5) * 0.07;
  float vig = smoothstep(1.15, 0.42, length((uv-0.5)*vec2(1.15,1.0)));
  col *= mix(0.82, 1.0, vig);
  if(uTap >= 0.0 && uTap < 0.35){
    col += vec3(0.08, 0.04, 0.02) * (1.0 - uTap/0.35);
  }
  gl_FragColor = vec4(col, 1.0);
}
`
