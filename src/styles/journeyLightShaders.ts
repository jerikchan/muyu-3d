import { PROC_NOISE } from './procCommon'

export const JOURNEY_BG_FRAGMENT = /* glsl */ `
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
  vec3 sand = vec3(0.847, 0.635, 0.404);
  vec3 ochre = vec3(0.749, 0.404, 0.212);
  vec3 crimson = vec3(0.620, 0.169, 0.145);
  vec3 dawn = vec3(0.953, 0.894, 0.808);
  vec3 skyHi = dawn;
  vec3 skyLo = mix(sand, ochre, 0.28);
  if(uMat == 1){
    sand = vec3(0.72, 0.42, 0.26);
    ochre = vec3(0.62, 0.28, 0.18);
    crimson = vec3(0.70, 0.16, 0.14);
    dawn = vec3(0.92, 0.74, 0.58);
    skyHi = vec3(0.86, 0.52, 0.36);
    skyLo = vec3(0.58, 0.26, 0.18);
  } else if(uMat == 2){
    sand = vec3(0.78, 0.70, 0.62);
    ochre = vec3(0.62, 0.50, 0.42);
    crimson = vec3(0.58, 0.22, 0.20);
    dawn = vec3(0.96, 0.95, 0.93);
    skyHi = vec3(0.90, 0.92, 0.94);
    skyLo = vec3(0.74, 0.70, 0.66);
  }
  float y = uv.y;
  vec3 col = mix(skyLo, skyHi, smoothstep(0.18, 0.96, y));
  vec2 sunP = uMat == 1 ? vec2(0.78, 0.62) : vec2(0.74, 0.82);
  float sd = length((uv - sunP) * vec2(asp, 1.0));
  col = mix(col, mix(dawn, vec3(1.0, 0.92, 0.72), 0.45), exp(-sd*2.2)*0.62);
  col = mix(col, vec3(1.0, 0.96, 0.86), exp(-sd*8.0)*0.55);
  float haze = fbm(vec2(uv.x*asp*1.6 + uTime*0.01, y*2.4));
  col = mix(col, mix(col, dawn, 0.45), haze*0.22);

  float x = uv.x * asp;
  float peak = 0.58 + 0.22*exp(-pow((uv.x-0.70)/0.11, 2.0));
  peak += 0.04*fbm(vec2(x*2.2, 1.4));
  float mountain = 1.0 - smoothstep(peak-0.012, peak+0.03, y);
  vec3 peakCol = uMat == 2 ? mix(dawn, sand, 0.18) : mix(ochre, crimson, 0.22);
  col = mix(col, peakCol, mountain * 0.88);
  float beam = exp(-pow((uv.x-0.70)*asp*3.4, 2.0)) * smoothstep(peak-0.02, peak+0.28, y);
  col += mix(dawn, vec3(1.0, 0.90, 0.62), 0.4) * beam * 0.28;

  float d3 = 0.46 + 0.07*sin(x*1.4+0.6) + 0.03*sin(x*3.3+1.8) + 0.02*fbm(vec2(x*1.8, 2.2));
  float m3 = 1.0 - smoothstep(d3-0.018, d3+0.03, y);
  col = mix(col, mix(sand, skyLo, 0.28), m3*0.82);
  float d2 = 0.36 + 0.08*sin(x*1.7+2.4) + 0.035*sin(x*4.1) + 0.02*fbm(vec2(x*2.2, 3.4));
  float m2 = 1.0 - smoothstep(d2-0.016, d2+0.028, y);
  col = mix(col, mix(sand, ochre, 0.22), m2*0.90);
  float d1 = 0.26 + 0.07*sin(x*2.0+4.1) + 0.03*sin(x*5.2+1.1);
  float m1 = 1.0 - smoothstep(d1-0.014, d1+0.024, y);
  vec3 dune = mix(sand, ochre, 0.18 + 0.12*fbm(vec2(x*3.0, y*6.0)));
  col = mix(col, dune, m1);
  float floor_ = 1.0 - smoothstep(0.18, 0.28, y);
  col = mix(col, mix(ochre, sand, 0.45), floor_);

  for(int i=0;i<18;i++){
    float fi = float(i);
    float rnd = hash(vec2(fi, 4.2));
    vec2 mp = vec2(fract(rnd*5.7 + uTime*(0.018+rnd*0.03)), 0.18 + rnd*0.62 + 0.04*sin(uTime*0.7+fi));
    mp.x = fract(mp.x + 0.03*sin(uTime*0.4+fi*1.7));
    float d = length((uv-mp)*vec2(asp,1.0));
    float mote = (1.0 - smoothstep(0.004, 0.016+rnd*0.01, d)) * (0.45+0.55*sin(uTime*1.6+fi));
    col = mix(col, mix(dawn, sand, 0.2), mote*0.7);
  }

  if(uTap >= 0.0 && uTap < 1.0){
    vec2 q = (uv - uFish) * vec2(asp, 1.0);
    float d = length(q);
    float fade = 1.0 - uTap;
    float ang = atan(q.y, q.x);
    float rA = uRingR * (0.48 + 1.35*uTap);
    float scarf = 0.010 + 0.018*abs(sin(ang*2.0 + uTap*4.0));
    float ring = 1.0 - smoothstep(scarf*0.4, scarf+0.012, abs(d-rA));
    col = mix(col, mix(crimson, vec3(0.95, 0.72, 0.32), 0.35), ring * fade * 0.95);
    float rB = rA * 0.78;
    float gold = 1.0 - smoothstep(0.004, 0.012, abs(d-rB));
    col = mix(col, vec3(0.96, 0.78, 0.38), gold * fade * 0.8);
  }
  col += (hash(uv*uRes*0.45)-0.5)*0.016;
  gl_FragColor = vec4(col, 1.0);
}
`

export const JOURNEY_FISH_FRAGMENT = /* glsl */ `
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
float line(float d, float w){ return 1.0 - smoothstep(w, w+0.007, abs(d)); }
void main(){
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  vec3 p = vP;
  vec3 lit = vec3(0.90, 0.70, 0.44);
  vec3 shd = vec3(0.62, 0.38, 0.22);
  vec3 ink = vec3(0.32, 0.16, 0.10);
  vec3 rune = vec3(0.72, 0.18, 0.14);
  vec3 rimC = vec3(0.98, 0.82, 0.48);
  if(uMat == 1){
    lit = vec3(0.78, 0.46, 0.30); shd = vec3(0.48, 0.24, 0.16); ink = vec3(0.28, 0.10, 0.08);
    rune = vec3(0.78, 0.20, 0.16); rimC = vec3(0.96, 0.62, 0.34);
  } else if(uMat == 2){
    lit = vec3(0.86, 0.82, 0.76); shd = vec3(0.58, 0.52, 0.46); ink = vec3(0.28, 0.24, 0.22);
    rune = vec3(0.62, 0.22, 0.20); rimC = vec3(0.96, 0.94, 0.90);
  }
  if(uOutline > 0.0){
    gl_FragColor = vec4(ink, 1.0);
    return;
  }
  vec3 L = normalize(vec3(-0.28, 0.62, 0.72));
  float ndl = dot(N, L);
  float wrap = clamp(ndl*0.55 + 0.48, 0.0, 1.0);
  float silk = wrap*wrap*(3.0-2.0*wrap);
  vec3 col = mix(shd, lit, silk);
  float grain = noise3(p*4.2)*0.04;
  col += grain;
  vec3 H = normalize(L+V);
  float spec = pow(max(dot(N,H), 0.0), 28.0);
  col = mix(col, mix(lit, vec3(1.0, 0.94, 0.82), 0.45), spec*0.28);
  vec3 R = normalize(vec3(0.55, 0.28, -0.78));
  float fres = 1.0 - max(dot(N, V), 0.0);
  float back = smoothstep(-0.2, 0.55, dot(N, R) + 0.3*fres);
  float rim = smoothstep(0.28, 0.72, fres) * back;
  col += rimC * rim * 0.85;
  col = mix(col, rimC, smoothstep(0.55, 0.82, fres) * back * 0.55);

  float side = smoothstep(0.60, 0.80, abs(p.x));
  float vert = smoothstep(-0.08, 0.06, p.y) * (1.0 - smoothstep(0.28, 0.44, p.y));
  float rearish = 1.0 - smoothstep(0.10, 0.42, p.z);
  vec2 q = vec2(p.z + 0.10, p.y - 0.14);
  float rr = length(q * vec2(1.0, 1.08));
  float an = atan(q.y, q.x);
  float pat = 0.0;
  pat = max(pat, line(rr - 0.16, 0.007));
  pat = max(pat, line(rr - 0.11, 0.004));
  float ticks = step(0.62, cos(an*8.0)) * step(0.132, rr) * step(rr, 0.152);
  pat = max(pat, ticks);
  float scarf = smoothstep(0.02, 0.08, q.x) * (1.0-smoothstep(0.16, 0.22, abs(q.y))) * step(rr, 0.20);
  pat = max(pat, scarf * 0.55);
  float holeL = length(p - vec3(-0.448, -0.16, 0.843));
  float holeR = length(p - vec3(0.448, -0.16, 0.843));
  float holeMask = smoothstep(0.14, 0.22, min(holeL, holeR));
  float mask = side * vert * rearish * holeMask * (1.0 - clamp(vC, 0.0, 1.0));
  float glow = 0.0;
  if(uTap >= 0.0){ glow = exp(-uTap*3.0); }
  vec3 runeCol = mix(rune, mix(rune, rimC, 0.55), glow);
  col = mix(col, runeCol, pat * mask * (0.78 + 0.22*glow));
  col += rimC * pat * mask * glow * 0.55;

  float cav = clamp(vC, 0.0, 1.0);
  float crease = clamp(vK, 0.0, 1.0);
  col = mix(col, col * 0.74, crease * 0.5);
  col = mix(col, mix(ink, shd*0.5, 0.4), smoothstep(0.25, 0.62, cav));
  gl_FragColor = vec4(col, 1.0);
}
`
