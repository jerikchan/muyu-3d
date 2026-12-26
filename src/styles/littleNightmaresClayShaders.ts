import { PROC_NOISE, PROC_RUNE } from './procCommon'

export const NIGHTMARES_BG_FRAGMENT = /* glsl */ `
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
  vec3 yellow = vec3(0.918, 0.725, 0.220);
  vec3 signal = vec3(0.365, 0.549, 0.612);
  vec3 plaster = vec3(0.165, 0.251, 0.290);
  vec3 attic = vec3(0.059, 0.090, 0.106);
  if(uMat == 1){ yellow = vec3(0.78, 0.82, 0.7); signal = vec3(0.28, 0.42, 0.48); }
  else if(uMat == 2){ plaster = vec3(0.22, 0.18, 0.16); attic = vec3(0.08, 0.06, 0.05); }
  float y = uv.y;
  vec3 col = mix(attic, plaster, smoothstep(0.0, 0.7, y));
  col = mix(col, mix(plaster, signal, 0.45), smoothstep(0.3, 1.0, y)*0.55);
  float fog = fbm(vec2(uv.x*asp*1.8 + uTime*0.01, y*2.8));
  col = mix(col, signal, fog*0.18);
  vec2 spot = vec2(0.5, 1.05);
  float sd = length((uv-spot)*vec2(asp*0.7, 1.0));
  col += mix(signal, yellow, 0.25) * exp(-sd*2.4) * 0.35;
  float cone = exp(-pow((uv.x-0.5)*asp*2.4, 2.0)) * smoothstep(0.15, 0.95, y);
  col += yellow * cone * 0.08;
  float wall = 0.28;
  col = mix(col, attic, (1.0-smoothstep(wall-0.02, wall+0.04, y))*0.55);
  float furniture = step(0.12, uv.x) * step(uv.x, 0.28) * step(0.18, y) * step(y, 0.42);
  col = mix(col, mix(plaster, attic, 0.4), furniture*0.7);
  if(uTap >= 0.0 && uTap < 1.0){
    vec2 q = (uv - uFish) * vec2(asp, 1.0);
    float d = length(q);
    float fade = 1.0 - uTap;
    float rA = uRingR * (0.48 + 1.25*uTap);
    float ring = 1.0 - smoothstep(0.006, 0.016, abs(d-rA));
    col = mix(col, yellow, ring * fade * 0.85);
  }
  gl_FragColor = vec4(col, 1.0);
}
`

export const NIGHTMARES_FISH_FRAGMENT = /* glsl */ `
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
  vec3 yellow = vec3(0.918, 0.725, 0.220);
  vec3 signal = vec3(0.365, 0.549, 0.612);
  vec3 plaster = vec3(0.165, 0.251, 0.290);
  vec3 attic = vec3(0.059, 0.090, 0.106);
  vec3 lit = mix(signal, yellow, 0.55);
  vec3 shd = mix(plaster, attic, 0.25);
  if(uMat == 1){ lit = mix(signal, vec3(0.7, 0.78, 0.74), 0.35); }
  else if(uMat == 2){ lit = mix(yellow, vec3(0.7, 0.5, 0.28), 0.25); shd = vec3(0.16, 0.12, 0.1); }
  if(uOutline > 0.0){
    gl_FragColor = vec4(attic, 1.0);
    return;
  }
  vec3 L = normalize(vec3(-0.08, 0.92, 0.28));
  float ndl = dot(N, L);
  float wrap = clamp(ndl*0.38 + 0.42, 0.0, 1.0);
  vec3 col = mix(shd, lit, wrap*wrap*(3.0-2.0*wrap));
  float clay = noise3(p*14.0);
  col *= 0.92 + clay*0.1;
  float felt = fbm(p.xy*9.0 + p.z*4.0);
  col = mix(col, col*0.88, felt*0.25);
  float fres = 1.0 - max(dot(N, V), 0.0);
  col = mix(col, signal, smoothstep(0.5, 0.85, fres)*0.18);
  vec3 spot = normalize(vec3(0.0, 1.0, 0.15));
  col += yellow * pow(max(dot(N, spot), 0.0), 2.2) * 0.42;
  col = mix(col, yellow, 0.18);
  float mask = runeMask(p, vC);
  float glow = uTap >= 0.0 ? exp(-uTap*3.0) : 0.0;
  col = mix(col, yellow, mask * (0.78 + 0.22*glow));
  col += yellow * mask * glow * 0.4;
  float cav = clamp(vC, 0.0, 1.0);
  float crease = clamp(vK, 0.0, 1.0);
  col = mix(col, attic, crease * 0.5);
  col = mix(col, attic, smoothstep(0.2, 0.58, cav));
  gl_FragColor = vec4(col, 1.0);
}
`
