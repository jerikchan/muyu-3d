import { PROC_NOISE, PROC_RUNE } from './procCommon'

export const FIREWATCH_BG_FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform vec2 uRes;
uniform float uTime;
uniform float uTap;
uniform vec2 uFish;
uniform float uRingR;
uniform int uMat;
${PROC_NOISE}
float ridge(float x, float base, float amp, float seed){
  return base + amp*sin(x*1.6+seed) + amp*0.45*sin(x*3.4+seed*1.7);
}
void main(){
  vec2 uv = vUv;
  float asp = uRes.x / max(uRes.y, 1.0);
  vec3 gold = vec3(0.961, 0.659, 0.239);
  vec3 fire = vec3(0.875, 0.345, 0.192);
  vec3 plum = vec3(0.431, 0.169, 0.259);
  vec3 pine = vec3(0.169, 0.094, 0.133);
  if(uMat == 1){
    gold = vec3(0.98, 0.78, 0.42); fire = vec3(0.92, 0.42, 0.22); plum = vec3(0.38, 0.16, 0.28);
  } else if(uMat == 2){
    gold = vec3(0.72, 0.42, 0.38); fire = vec3(0.55, 0.22, 0.28); plum = vec3(0.22, 0.12, 0.2); pine = vec3(0.1, 0.06, 0.1);
  }
  float y = uv.y;
  vec3 col = mix(fire, gold, smoothstep(0.18, 0.92, y));
  col = mix(col, mix(gold, vec3(1.0, 0.86, 0.55), 0.4), smoothstep(0.55, 1.0, y)*0.45);
  float x = uv.x * asp;
  float r4 = ridge(x, 0.62, 0.06, 0.4);
  col = mix(col, mix(gold, fire, 0.35), (1.0-smoothstep(r4-0.01, r4+0.02, y))*0.85);
  float r3 = ridge(x, 0.50, 0.07, 1.8);
  col = mix(col, mix(fire, plum, 0.35), (1.0-smoothstep(r3-0.01, r3+0.02, y))*0.9);
  float r2 = ridge(x, 0.38, 0.08, 3.1);
  col = mix(col, mix(plum, pine, 0.35), (1.0-smoothstep(r2-0.01, r2+0.02, y))*0.92);
  float r1 = ridge(x, 0.26, 0.07, 4.6);
  col = mix(col, pine, (1.0-smoothstep(r1-0.01, r1+0.018, y)));
  float mist = exp(-pow((y-0.34)*7.0, 2.0));
  col = mix(col, mix(gold, fire, 0.3), mist*0.28);
  if(uTap >= 0.0 && uTap < 1.0){
    vec2 q = (uv - uFish) * vec2(asp, 1.0);
    float d = length(q);
    float fade = 1.0 - uTap;
    float rA = uRingR * (0.5 + 1.25*uTap);
    float ring = 1.0 - smoothstep(0.006, 0.016, abs(d-rA));
    col = mix(col, gold, ring * fade);
  }
  gl_FragColor = vec4(col, 1.0);
}
`

export const FIREWATCH_FISH_FRAGMENT = /* glsl */ `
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
  vec3 V = normalize(cameraPosition - vW);
  vec3 faceN = normalize(cross(dFdx(vW), dFdy(vW)));
  if(dot(faceN, V) < 0.0) faceN = -faceN;
  vec3 gold = vec3(0.961, 0.659, 0.239);
  vec3 fire = vec3(0.875, 0.345, 0.192);
  vec3 plum = vec3(0.431, 0.169, 0.259);
  vec3 pine = vec3(0.169, 0.094, 0.133);
  vec3 lit = mix(gold, fire, 0.25);
  vec3 mid = fire;
  vec3 shd = plum;
  if(uMat == 1){ lit = gold; mid = mix(gold, fire, 0.4); shd = plum; }
  else if(uMat == 2){ lit = mix(fire, plum, 0.2); mid = plum; shd = pine; }
  if(uOutline > 0.0){
    gl_FragColor = vec4(pine, 1.0);
    return;
  }
  vec3 L = normalize(vec3(-0.45, 0.55, 0.7));
  float ndl = dot(faceN, L);
  vec3 col = shd;
  if(ndl > 0.45) col = lit;
  else if(ndl > 0.05) col = mid;
  float mask = runeMask(vP, vC);
  float glow = uTap >= 0.0 ? exp(-uTap*3.0) : 0.0;
  col = mix(col, gold, mask * (0.8 + 0.2*glow));
  float cav = clamp(vC, 0.0, 1.0);
  float crease = clamp(vK, 0.0, 1.0);
  col = mix(col, pine, crease * 0.45);
  col = mix(col, pine, smoothstep(0.22, 0.58, cav));
  gl_FragColor = vec4(col, 1.0);
}
`
