import { PROC_NOISE } from './procCommon'

export const ORI_BG_FRAGMENT = /* glsl */ `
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
  vec3 glow = vec3(0.796, 0.961, 0.933);
  vec3 teal = vec3(0.184, 0.663, 0.702);
  vec3 deep = vec3(0.106, 0.365, 0.333);
  vec3 gold = vec3(0.941, 0.722, 0.353);
  vec3 canopy = vec3(0.05, 0.16, 0.16);
  if(uMat == 1){
    gold = vec3(0.98, 0.78, 0.38);
    teal = vec3(0.22, 0.70, 0.62);
    deep = vec3(0.08, 0.28, 0.24);
  } else if(uMat == 2){
    glow = vec3(0.70, 0.86, 0.96);
    teal = vec3(0.16, 0.42, 0.62);
    deep = vec3(0.06, 0.16, 0.28);
    gold = vec3(0.72, 0.82, 0.92);
    canopy = vec3(0.03, 0.08, 0.14);
  }
  float y = uv.y;
  vec3 col = mix(canopy*0.7, deep, smoothstep(0.0, 0.42, y));
  col = mix(col, mix(deep, teal, 0.55), smoothstep(0.28, 0.78, y)*0.72);
  float mist = fbm(vec2(uv.x*asp*2.0 + uTime*0.02, y*3.0));
  col = mix(col, mix(deep, teal, 0.5), mist*0.18);

  vec2 sunP = vec2(0.58, 1.02);
  vec2 dir = uv - sunP;
  float rays = 0.0;
  for(int i=0;i<7;i++){
    float fi = float(i);
    float ang = -0.72 + fi*0.18 + 0.025*sin(uTime*0.28+fi);
    vec2 rd = vec2(sin(ang), -cos(ang));
    float proj = max(dot(dir, rd), 0.0);
    float dist = length(dir - rd*proj);
    float shaft = exp(-dist*11.0) * smoothstep(0.02, 0.62, proj) * (1.0-smoothstep(0.55, 1.15, proj));
    rays += shaft * (0.55+0.2*sin(uTime*0.6+fi));
  }
  col += mix(glow, gold, 0.22) * rays * 0.55;
  col += glow * exp(-length((uv-sunP)*vec2(asp*0.8,1.0))*2.4) * 0.42;

  float x = uv.x * asp;
  float canopyLine = 0.70 + 0.08*sin(x*1.8) + 0.05*fbm(vec2(x*2.6, 1.1));
  float top = smoothstep(canopyLine-0.06, canopyLine+0.10, y);
  col = mix(col, canopy*0.55, top*0.82);
  float leaf = 0.0;
  for(int i=0;i<8;i++){
    float fi = float(i);
    vec2 c = vec2(0.06+fi*0.12, 0.86 + 0.04*sin(fi*1.7));
    float d = length((uv-c)*vec2(asp*0.7, 1.4));
    leaf = max(leaf, 1.0-smoothstep(0.06, 0.16, d));
  }
  col = mix(col, canopy*0.4, leaf*0.7);
  float ridge = 0.36 + 0.08*sin(x*1.5+1.2) + 0.04*fbm(vec2(x*2.2, 2.8));
  float mid = 1.0 - smoothstep(ridge-0.02, ridge+0.06, y);
  col = mix(col, mix(deep, canopy, 0.45), mid*0.78);
  float floor_ = 1.0 - smoothstep(0.14, 0.26, y);
  col = mix(col, mix(canopy, deep, 0.25), floor_);

  for(int i=0;i<16;i++){
    float fi = float(i);
    float rnd = hash(vec2(fi, 5.5));
    vec2 fp = vec2(fract(rnd*6.3 + uTime*(0.012+rnd*0.02)), 0.22 + rnd*0.62 + 0.05*sin(uTime*(0.6+rnd)+fi));
    fp.x = fract(fp.x + 0.04*sin(uTime*0.35+fi));
    float d = length((uv-fp)*vec2(asp,1.0));
    float fire = (1.0 - smoothstep(0.004, 0.018, d)) * (0.4+0.6*sin(uTime*3.0+fi*1.7));
    vec3 pc = (mod(fi, 2.0) < 0.5) ? gold : mix(glow, teal, 0.35);
    col += pc * fire * (uMat == 1 ? 1.05 : 0.85);
  }

  if(uTap >= 0.0 && uTap < 1.0){
    vec2 q = (uv - uFish) * vec2(asp, 1.0);
    float d = length(q);
    float fade = 1.0 - uTap;
    float rA = uRingR * (0.4 + 1.5*uTap);
    float burst = exp(-abs(d-rA)*28.0);
    col += mix(glow, gold, 0.35) * burst * fade * 1.1;
    float core = exp(-d*10.0) * (1.0-smoothstep(0.0, 0.35, uTap));
    col += glow * core * 0.55;
  }
  gl_FragColor = vec4(col, 1.0);
}
`

export const ORI_FISH_FRAGMENT = /* glsl */ `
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
float line(float d, float w){ return 1.0 - smoothstep(w, w+0.006, abs(d)); }
void main(){
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  vec3 p = vP;
  vec3 glow = vec3(0.796, 0.961, 0.933);
  vec3 teal = vec3(0.184, 0.663, 0.702);
  vec3 deep = vec3(0.106, 0.365, 0.333);
  vec3 gold = vec3(0.941, 0.722, 0.353);
  vec3 lit = mix(teal, glow, 0.28);
  vec3 shd = mix(deep, vec3(0.04, 0.10, 0.10), 0.35);
  vec3 ink = vec3(0.04, 0.12, 0.12);
  if(uMat == 1){
    lit = mix(vec3(0.22, 0.70, 0.62), glow, 0.22);
    shd = vec3(0.08, 0.26, 0.22);
    gold = vec3(0.98, 0.78, 0.38);
  } else if(uMat == 2){
    glow = vec3(0.70, 0.86, 0.96);
    teal = vec3(0.16, 0.42, 0.62);
    deep = vec3(0.06, 0.16, 0.28);
    gold = vec3(0.72, 0.82, 0.92);
    lit = mix(teal, glow, 0.30);
    shd = vec3(0.04, 0.10, 0.18);
    ink = vec3(0.03, 0.07, 0.12);
  }
  if(uOutline > 0.0){
    gl_FragColor = vec4(ink, 1.0);
    return;
  }
  vec3 L = normalize(vec3(-0.36, 0.74, 0.56));
  float ndl = dot(N, L);
  float wrap = clamp(ndl*0.5 + 0.5, 0.0, 1.0);
  vec3 col = mix(shd, lit, wrap);
  float moss = noise3(p*6.0)*0.08;
  col += moss * teal;
  float fres = 1.0 - max(dot(N, V), 0.0);
  float spirit = pow(fres, 1.35);
  float pulse = 0.78 + 0.22*sin(uTime*2.2);
  col += glow * spirit * 0.72 * pulse;
  col = mix(col, glow, smoothstep(0.42, 0.78, fres)*0.45);
  vec3 R = normalize(vec3(0.58, 0.22, -0.76));
  float rim = smoothstep(0.30, 0.70, fres) * smoothstep(-0.15, 0.5, dot(N, R));
  col += mix(glow, gold, 0.35) * rim * 0.55;
  float spec = pow(max(dot(N, normalize(L+V)), 0.0), 36.0);
  col += glow * spec * 0.35;

  float side = smoothstep(0.60, 0.80, abs(p.x));
  float vert = smoothstep(-0.08, 0.06, p.y) * (1.0 - smoothstep(0.28, 0.44, p.y));
  float rearish = 1.0 - smoothstep(0.10, 0.42, p.z);
  vec2 q = vec2(p.z + 0.10, p.y - 0.14);
  float rr = length(q);
  float pat = line(rr - 0.15, 0.006);
  pat = max(pat, line(rr - 0.10, 0.004));
  pat = max(pat, 1.0 - smoothstep(0.018, 0.028, rr));
  float holeL = length(p - vec3(-0.448, -0.16, 0.843));
  float holeR = length(p - vec3(0.448, -0.16, 0.843));
  float holeMask = smoothstep(0.14, 0.22, min(holeL, holeR));
  float mask = side * vert * rearish * holeMask * (1.0 - clamp(vC, 0.0, 1.0));
  float tapGlow = 0.0;
  if(uTap >= 0.0){ tapGlow = exp(-uTap*3.1); }
  col = mix(col, mix(glow, gold, 0.3), pat * mask * (0.7 + 0.3*tapGlow));
  col += glow * (spirit*0.25 + pat*mask) * tapGlow;

  float cav = clamp(vC, 0.0, 1.0);
  float crease = clamp(vK, 0.0, 1.0);
  col = mix(col, col * 0.62, crease * 0.55);
  col = mix(col, mix(ink, deep, 0.4), smoothstep(0.22, 0.60, cav));
  gl_FragColor = vec4(col, 1.0);
}
`
