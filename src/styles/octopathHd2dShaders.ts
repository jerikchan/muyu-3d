import { PROC_NOISE, PROC_RUNE } from './procCommon'

export const OCTOPATH_BG_FRAGMENT = /* glsl */ `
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
  vec3 gold = vec3(0.910, 0.682, 0.298);
  vec3 dusk = vec3(0.478, 0.298, 0.180);
  vec3 harbor = vec3(0.290, 0.467, 0.557);
  vec3 timber = vec3(0.149, 0.118, 0.098);
  if(uMat == 1){
    gold = vec3(0.72, 0.78, 0.86); harbor = vec3(0.22, 0.34, 0.48); dusk = vec3(0.28, 0.24, 0.22);
  } else if(uMat == 2){
    gold = vec3(0.95, 0.62, 0.28); dusk = vec3(0.42, 0.22, 0.14);
  }
  float y = uv.y;
  vec3 col = mix(timber, mix(dusk, gold, 0.35), smoothstep(0.1, 0.7, y));
  col = mix(col, mix(harbor, gold, 0.25), smoothstep(0.45, 1.0, y)*0.55);
  vec2 sun = vec2(0.7, 0.78);
  float sd = length((uv-sun)*vec2(asp,1.0));
  col += gold * exp(-sd*3.2) * 0.45;
  float x = uv.x * asp;
  float roof = 0.40 + 0.05*sin(x*2.4) + 0.03*fbm(vec2(x*3.0, 1.0));
  col = mix(col, dusk, (1.0-smoothstep(roof-0.02, roof+0.05, y))*0.7);
  float water = 1.0 - smoothstep(0.22, 0.30, y);
  float ripple = 0.5 + 0.5*sin(x*28.0 + uTime*1.6 + y*10.0);
  col = mix(col, mix(harbor, gold, ripple*0.35), water*0.75);
  for(int i=0;i<8;i++){
    float fi = float(i);
    vec2 lp = vec2(0.12+fi*0.11, 0.46 + 0.04*sin(fi));
    float d = length((uv-lp)*vec2(asp,1.0));
    col += gold * exp(-d*22.0) * 0.55;
  }
  if(uTap >= 0.0 && uTap < 1.0){
    vec2 q = (uv - uFish) * vec2(asp, 1.0);
    float d = length(q);
    float fade = 1.0 - uTap;
    float rA = uRingR * (0.48 + 1.3*uTap);
    float ring = 1.0 - smoothstep(0.006, 0.014, abs(d-rA));
    col = mix(col, gold, ring * fade);
  }
  gl_FragColor = vec4(col, 1.0);
}
`

export const OCTOPATH_FISH_FRAGMENT = /* glsl */ `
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
  vec3 gold = vec3(0.910, 0.682, 0.298);
  vec3 dusk = vec3(0.478, 0.298, 0.180);
  vec3 harbor = vec3(0.290, 0.467, 0.557);
  vec3 timber = vec3(0.149, 0.118, 0.098);
  vec3 lit = mix(dusk, gold, 0.45);
  vec3 shd = timber;
  vec3 ink = timber;
  if(uMat == 1){ lit = mix(harbor, vec3(0.78, 0.82, 0.88), 0.4); shd = vec3(0.12, 0.14, 0.18); }
  else if(uMat == 2){ lit = mix(gold, vec3(0.95, 0.55, 0.22), 0.35); }
  if(uOutline > 0.0){
    gl_FragColor = vec4(ink, 1.0);
    return;
  }
  vec3 L = normalize(vec3(-0.32, 0.7, 0.62));
  float ndl = dot(N, L);
  float band = step(0.05, ndl);
  float deep = step(ndl, -0.35);
  vec3 col = mix(shd, lit, band);
  col = mix(col, shd*0.7, deep);
  float grain = hash(floor(p.xy*48.0));
  col *= 0.92 + grain*0.12;
  float fres = 1.0 - max(dot(N, V), 0.0);
  col = mix(col, gold, smoothstep(0.45, 0.75, fres)*0.35);
  float mask = runeMask(p, vC);
  float glow = uTap >= 0.0 ? exp(-uTap*3.0) : 0.0;
  col = mix(col, gold, mask * (0.8 + 0.2*glow));
  float cav = clamp(vC, 0.0, 1.0);
  float crease = clamp(vK, 0.0, 1.0);
  col = mix(col, timber, crease * 0.55);
  col = mix(col, timber*0.6, smoothstep(0.22, 0.58, cav));
  gl_FragColor = vec4(col, 1.0);
}
`

export const OCTOPATH_POST_FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tScene;
uniform vec2 uRes;
uniform float uTime;
vec3 samplePix(vec2 uv){
  float shortEdge = min(uRes.x, uRes.y);
  float pix = max(4.0, floor(shortEdge / 150.0));
  vec2 grid = uRes / pix;
  vec2 snapped = (floor(uv * grid) + 0.5) / grid;
  return texture2D(tScene, snapped).rgb;
}
void main(){
  vec2 uv = vUv;
  vec3 sharp = samplePix(uv);
  vec3 blur = vec3(0.0);
  blur += samplePix(uv + vec2(0.004, 0.0));
  blur += samplePix(uv - vec2(0.004, 0.0));
  blur += samplePix(uv + vec2(0.0, 0.006));
  blur += samplePix(uv - vec2(0.0, 0.006));
  blur += samplePix(uv + vec2(0.008, 0.004));
  blur += samplePix(uv - vec2(0.008, 0.004));
  blur /= 6.0;
  float tilt = abs(uv.y - 0.48);
  float dof = smoothstep(0.12, 0.38, tilt);
  vec3 col = mix(sharp, blur, dof * 0.92);
  col += vec3(0.08, 0.05, 0.02) * smoothstep(0.55, 0.95, sharp.r + sharp.g*0.4);
  gl_FragColor = vec4(col, 1.0);
}
`
