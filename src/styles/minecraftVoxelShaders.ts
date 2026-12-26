import { PROC_NOISE, PROC_RUNE } from './procCommon'

export const MINECRAFT_FISH_VERTEX = /* glsl */ `
attribute vec3 celPosition;
attribute float cavity;
attribute float crevice;
uniform float uOutline;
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
  float grid = 18.0;
  vec3 vp = floor(position * grid + 0.5) / grid;
  vec3 sp = vp + n * uOutline * 0.35;
  vec4 w = modelMatrix * vec4(sp, 1.0);
  vW = w.xyz;
  vN = mat3(modelMatrix) * n;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`

export const MINECRAFT_BG_FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform vec2 uRes;
uniform float uTime;
uniform float uTap;
uniform vec2 uFish;
uniform float uRingR;
uniform int uMat;
${PROC_NOISE}
float block(vec2 uv, float s){
  vec2 g = floor(uv * s);
  return hash(g);
}
void main(){
  vec2 uv = vUv;
  float asp = uRes.x / max(uRes.y, 1.0);
  vec3 grass = vec3(0.365, 0.608, 0.227);
  vec3 dirt = vec3(0.545, 0.353, 0.169);
  vec3 nether = vec3(0.455, 0.267, 0.769);
  vec3 lava = vec3(0.898, 0.478, 0.157);
  vec3 sky = vec3(0.52, 0.74, 0.92);
  if(uMat == 1){
    grass = vec3(0.42, 0.38, 0.28);
    dirt = vec3(0.38, 0.28, 0.20);
    sky = vec3(0.18, 0.12, 0.22);
    lava = vec3(0.95, 0.42, 0.12);
  } else if(uMat == 2){
    grass = mix(grass, nether, 0.35);
    sky = vec3(0.28, 0.18, 0.42);
  }
  float y = uv.y;
  vec3 col = mix(sky*0.72, sky, smoothstep(0.35, 1.0, y));
  vec2 buv = vec2(uv.x * asp, y);
  float cells = 18.0;
  vec2 gid = floor(buv * cells);
  float n = hash(gid);
  float horizon = 0.42;
  float ground = 1.0 - step(horizon, y);
  vec3 dirtPix = mix(dirt, dirt*0.72, step(0.55, hash(floor(buv*cells*16.0))));
  vec3 grassPix = mix(grass, grass*1.12, step(0.5, hash(floor(buv*cells*16.0)+3.1)));
  float topBand = step(horizon-0.055, y) * ground;
  col = mix(col, dirtPix, ground);
  col = mix(col, grassPix, topBand);
  float hill = horizon + 0.06*step(0.55, hash(vec2(floor(uv.x*asp*cells), 2.0)));
  hill += 0.05*step(0.78, hash(vec2(floor(uv.x*asp*cells), 5.0)));
  float blockHill = 1.0 - step(hill, y);
  col = mix(col, mix(dirtPix, grassPix, step(hill-0.05, y)), blockHill * step(horizon, y));
  float torchX = 0.18;
  float torch = step(abs(uv.x-torchX), 0.012) * step(0.28, y) * step(y, 0.46);
  col = mix(col, vec3(0.42, 0.28, 0.14), torch);
  float flame = step(abs(uv.x-torchX), 0.018) * step(0.46, y) * step(y, 0.50);
  col = mix(col, lava, flame);
  float glow = exp(-length((uv-vec2(torchX, 0.48))*vec2(asp,1.0))*8.0);
  col += lava * glow * 0.35;
  if(uMat == 1){
    float lavaPool = 1.0 - step(0.18, y);
    col = mix(col, mix(lava, nether, 0.25), lavaPool * (0.7+0.2*sin(uTime*2.0+uv.x*20.0)));
  }
  if(uTap >= 0.0 && uTap < 1.0){
    vec2 q = (uv - uFish) * vec2(asp, 1.0);
    float d = length(q);
    float fade = 1.0 - uTap;
    float rA = uRingR * (0.5 + 1.2*uTap);
    float ring = step(abs(d-rA), 0.018);
    col = mix(col, lava, ring * fade);
  }
  gl_FragColor = vec4(col, 1.0);
}
`

export const MINECRAFT_FISH_FRAGMENT = /* glsl */ `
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
  vec3 p = vP;
  vec3 grass = vec3(0.365, 0.608, 0.227);
  vec3 dirt = vec3(0.545, 0.353, 0.169);
  vec3 nether = vec3(0.455, 0.267, 0.769);
  vec3 lava = vec3(0.898, 0.478, 0.157);
  vec3 oak = vec3(0.62, 0.46, 0.26);
  vec3 ink = vec3(0.12, 0.08, 0.05);
  if(uMat == 1){
    oak = vec3(0.42, 0.32, 0.22); dirt = vec3(0.32, 0.24, 0.18); grass = vec3(0.38, 0.34, 0.26);
  } else if(uMat == 2){
    oak = mix(oak, nether, 0.28); lava = mix(lava, nether, 0.2);
  }
  if(uOutline > 0.0){
    gl_FragColor = vec4(ink, 1.0);
    return;
  }
  vec2 tuv = abs(faceN.y) > 0.65 ? p.xz : (abs(faceN.x) > 0.55 ? p.zy : p.xy);
  vec2 pix = floor(fract(tuv * 6.0) * 16.0);
  float n = hash(pix + floor(tuv * 6.0)*17.0);
  vec3 base = oak;
  if(faceN.y > 0.55){
    base = mix(grass, grass*1.15, step(0.5, n));
  } else if(faceN.y < -0.45){
    base = mix(dirt, dirt*0.75, step(0.45, n));
  } else {
    float plank = step(0.5, fract(pix.y / 4.0));
    base = mix(oak, oak*0.82, plank);
    base = mix(base, dirt, step(0.82, n)*0.35);
  }
  vec3 L = normalize(vec3(-0.35, 0.82, 0.45));
  float ndl = dot(faceN, L);
  float stepL = ndl > 0.55 ? 1.0 : (ndl > 0.15 ? 0.72 : (ndl > -0.2 ? 0.5 : 0.32));
  vec3 col = base * stepL;
  float torch = exp(-length(p - vec3(-0.55, 0.1, 0.2))*2.4);
  col += lava * torch * 0.22;
  float mask = runeMask(p, vC);
  float glow = uTap >= 0.0 ? exp(-uTap*3.0) : 0.0;
  col = mix(col, mix(lava, nether, 0.35), mask * (0.8 + 0.2*glow));
  float cav = clamp(vC, 0.0, 1.0);
  float crease = clamp(vK, 0.0, 1.0);
  col = mix(col, col*0.45, crease);
  col = mix(col, dirt*0.28, smoothstep(0.22, 0.58, cav));
  gl_FragColor = vec4(col, 1.0);
}
`
