import { PROC_NOISE, PROC_RUNE } from './procCommon'

export const DISCO_BG_FRAGMENT = /* glsl */ `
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
  vec3 rust = vec3(0.690, 0.259, 0.188);
  vec3 fog = vec3(0.302, 0.412, 0.478);
  vec3 sodium = vec3(0.831, 0.620, 0.231);
  vec3 tar = vec3(0.200, 0.200, 0.188);
  if(uMat == 1){
    fog = vec3(0.24, 0.30, 0.36); tar = vec3(0.12, 0.12, 0.12); sodium = vec3(0.9, 0.7, 0.32);
  } else if(uMat == 2){
    rust = vec3(0.78, 0.32, 0.22); fog = vec3(0.38, 0.42, 0.40);
  }
  float y = uv.y;
  vec3 col = mix(tar, fog, smoothstep(0.05, 0.85, y));
  float stroke = fbm(vec2(uv.x*asp*3.2, y*2.4));
  vec2 dir = vec2(0.7, 0.3);
  float knife = fbm(uv * 7.0 + dir * stroke);
  col = mix(col, mix(fog, rust, 0.35), knife*0.28);
  col = mix(col, mix(fog, sodium, 0.2), fbm(uv*11.0 + 3.0)*0.18);
  float linen = 0.5 + 0.5*sin(uv.x*uRes.x*0.35) * sin(uv.y*uRes.y*0.35);
  col *= 0.94 + linen*0.06;
  float x = uv.x * asp;
  float quay = 0.32 + 0.04*sin(x*1.8);
  col = mix(col, mix(tar, rust, 0.25), (1.0-smoothstep(quay-0.02, quay+0.05, y))*0.7);
  vec2 lamp = vec2(0.24, 0.58);
  float ld = length((uv-lamp)*vec2(asp,1.0));
  col += sodium * exp(-ld*6.5) * 0.5;
  vec2 lamp2 = vec2(0.78, 0.5);
  col += sodium * exp(-length((uv-lamp2)*vec2(asp,1.0))*8.0) * 0.28;
  if(uTap >= 0.0 && uTap < 1.0){
    vec2 q = (uv - uFish) * vec2(asp, 1.0);
    float d = length(q);
    float fade = 1.0 - uTap;
    float rA = uRingR * (0.5 + 1.25*uTap);
    float ring = 1.0 - smoothstep(0.01, 0.03, abs(d-rA));
    col = mix(col, sodium, ring * fade * 0.8);
  }
  gl_FragColor = vec4(col, 1.0);
}
`

export const DISCO_FISH_FRAGMENT = /* glsl */ `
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
  vec3 rust = vec3(0.690, 0.259, 0.188);
  vec3 fog = vec3(0.302, 0.412, 0.478);
  vec3 sodium = vec3(0.831, 0.620, 0.231);
  vec3 tar = vec3(0.200, 0.200, 0.188);
  vec3 lit = mix(fog, sodium, 0.42);
  vec3 shd = mix(tar, rust, 0.22);
  if(uMat == 1){ lit = mix(fog, vec3(0.55, 0.58, 0.6), 0.3); shd = tar*0.7; }
  else if(uMat == 2){ lit = mix(rust, sodium, 0.35); shd = mix(tar, rust, 0.25); }
  if(uOutline > 0.0){
    gl_FragColor = vec4(tar, 1.0);
    return;
  }
  vec3 L = normalize(vec3(-0.4, 0.62, 0.66));
  float ndl = dot(N, L);
  float wrap = clamp(ndl*0.5 + 0.48, 0.0, 1.0);
  vec3 col = mix(shd, lit, wrap);
  float stroke = fbm(p.xy*5.5 + p.z*2.0);
  vec3 smear = mix(col, mix(col, rust, 0.55), stroke);
  smear = mix(smear, mix(smear, sodium, 0.35), fbm(p.yz*6.0 + 2.0));
  col = mix(col, smear, 0.72);
  float ridge = abs(stroke - 0.5);
  col += (0.5-ridge) * 0.14;
  col = mix(col, rust, smoothstep(0.55, 0.85, stroke) * 0.22);
  float linen = noise3(p*42.0);
  col *= 0.94 + linen*0.08;
  float fres = 1.0 - max(dot(N, V), 0.0);
  col = mix(col, sodium, smoothstep(0.5, 0.82, fres)*0.22);
  float mask = runeMask(p, vC);
  float glow = uTap >= 0.0 ? exp(-uTap*3.0) : 0.0;
  col = mix(col, sodium, mask * (0.7 + 0.3*glow));
  float cav = clamp(vC, 0.0, 1.0);
  float crease = clamp(vK, 0.0, 1.0);
  col = mix(col, tar, crease * 0.5);
  col = mix(col, tar*0.7, smoothstep(0.22, 0.58, cav));
  gl_FragColor = vec4(col, 1.0);
}
`
