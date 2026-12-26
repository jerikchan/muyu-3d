import { PROC_NOISE, PROC_RUNE } from './procCommon'

export const MONUMENT_BG_FRAGMENT = /* glsl */ `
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
  vec3 coral = vec3(0.875, 0.420, 0.455);
  vec3 teal = vec3(0.294, 0.659, 0.690);
  vec3 lilac = vec3(0.494, 0.482, 0.780);
  vec3 stone = vec3(0.886, 0.910, 0.933);
  if(uMat == 1){ coral = teal; teal = lilac; }
  else if(uMat == 2){ coral = lilac; teal = coral; }
  vec3 col = stone;
  float y = uv.y;
  col = mix(mix(stone, lilac, 0.12), stone, smoothstep(0.1, 0.9, y));
  float x = uv.x * asp;
  for(int i=0;i<5;i++){
    float fi = float(i);
    float base = 0.18 + fi*0.1;
    float stepH = base + 0.04*step(0.5, fract(x*2.2 + fi*0.3));
    float band = step(stepH, y) * step(y, stepH+0.08);
    vec3 c = fi < 1.0 ? coral : (fi < 2.0 ? teal : (fi < 3.0 ? lilac : mix(coral, teal, 0.4)));
    col = mix(col, mix(c, stone, 0.25), band*0.55);
  }
  float iso = step(0.0, sin((uv.x*asp + uv.y)*18.0)) * 0.04;
  col -= iso;
  if(uTap >= 0.0 && uTap < 1.0){
    vec2 q = (uv - uFish) * vec2(asp, 1.0);
    float d = length(q);
    float fade = 1.0 - uTap;
    float rA = uRingR * (0.5 + 1.2*uTap);
    float ring = 1.0 - smoothstep(0.006, 0.014, abs(d-rA));
    col = mix(col, coral, ring * fade * 0.8);
  }
  gl_FragColor = vec4(col, 1.0);
}
`

export const MONUMENT_FISH_FRAGMENT = /* glsl */ `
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
  vec3 coral = vec3(0.875, 0.420, 0.455);
  vec3 teal = vec3(0.294, 0.659, 0.690);
  vec3 lilac = vec3(0.494, 0.482, 0.780);
  vec3 stone = vec3(0.886, 0.910, 0.933);
  vec3 base = coral;
  if(uMat == 1) base = teal;
  else if(uMat == 2) base = lilac;
  if(uOutline > 0.0){
    gl_FragColor = vec4(mix(base, vec3(0.2), 0.45), 1.0);
    return;
  }
  vec3 L = normalize(vec3(-0.55, 0.7, 0.45));
  float ndl = dot(faceN, L);
  vec3 col = base * 0.62;
  if(ndl > 0.45) col = mix(base, stone, 0.28);
  else if(ndl > 0.05) col = base;
  float mask = runeMask(vP, vC);
  float glow = uTap >= 0.0 ? exp(-uTap*3.0) : 0.0;
  col = mix(col, stone, mask * (0.7 + 0.3*glow));
  float cav = clamp(vC, 0.0, 1.0);
  float crease = clamp(vK, 0.0, 1.0);
  col = mix(col, base*0.55, crease * 0.4);
  col = mix(col, mix(base, lilac, 0.3)*0.55, smoothstep(0.22, 0.58, cav));
  gl_FragColor = vec4(col, 1.0);
}
`
