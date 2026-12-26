import { PROC_NOISE } from './procCommon'

export const GRIS_BG_FRAGMENT = /* glsl */ `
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
  vec3 paper = vec3(0.949, 0.925, 0.882);
  vec3 wash = vec3(0.851, 0.549, 0.588);
  vec3 mist = vec3(0.416, 0.659, 0.722);
  vec3 ink = vec3(0.259, 0.290, 0.337);
  if(uMat == 1){
    wash = vec3(0.42, 0.66, 0.72);
    mist = vec3(0.62, 0.78, 0.80);
  } else if(uMat == 2){
    wash = vec3(0.62, 0.60, 0.62);
    mist = vec3(0.50, 0.54, 0.58);
    paper = vec3(0.93, 0.92, 0.90);
  }
  vec2 p = uv * vec2(asp, 1.0);
  float fiber = fbm(p * vec2(18.0, 3.4)) * 0.5 + fbm(p * vec2(3.2, 20.0) + 4.1) * 0.5;
  vec3 col = paper * (0.96 + 0.06*fiber);
  col += (hash(uv*uRes*0.33)-0.5)*0.018;

  for(int i=0;i<7;i++){
    float fi = float(i);
    float rnd = hash(vec2(fi, 2.8));
    vec2 c = vec2(0.12 + rnd*0.76, 0.18 + hash(vec2(fi, 6.1))*0.68);
    c += 0.012*vec2(sin(uTime*0.18+fi), cos(uTime*0.14+fi*1.3));
    float rad = 0.08 + rnd*0.16;
    float d = length((uv-c)*vec2(asp,1.0));
    float bloom = 1.0 - smoothstep(rad*0.15, rad, d);
    float edge = smoothstep(rad*0.62, rad*0.92, d) * (1.0-smoothstep(rad*0.92, rad*1.08, d));
    vec3 wc = mix(wash, mist, hash(vec2(fi, 9.0)));
    col = mix(col, mix(paper, wc, 0.42), bloom * 0.38);
    col = mix(col, wc, edge * 0.22);
  }

  float geo = 0.0;
  for(int i=0;i<4;i++){
    float fi = float(i);
    vec2 c = vec2(0.22 + fi*0.18, 0.34 + 0.08*sin(fi*1.7));
    float d = length((uv-c)*vec2(asp,1.0));
    geo = max(geo, 1.0 - smoothstep(0.0016, 0.0034, abs(d - (0.10+fi*0.035))));
  }
  float tri = abs((uv.x-0.78)*asp) + abs(uv.y-0.70);
  geo = max(geo, 1.0 - smoothstep(0.0015, 0.0032, abs(tri-0.12)));
  float rule = 1.0 - smoothstep(0.0012, 0.0028, abs(uv.y - 0.22));
  geo = max(geo, rule * 0.55);
  col = mix(col, ink, geo * 0.42);

  float hill = 0.30 + 0.04*sin(uv.x*asp*2.4) + 0.02*fbm(vec2(uv.x*asp*3.0, 1.2));
  float washHill = (1.0 - smoothstep(hill-0.02, hill+0.05, uv.y)) * 0.28;
  col = mix(col, mix(paper, wash, 0.35), washHill);

  if(uTap >= 0.0 && uTap < 1.0){
    vec2 q = (uv - uFish) * vec2(asp, 1.0);
    float d = length(q);
    float fade = 1.0 - smoothstep(0.45, 1.0, uTap);
    float rA = uRingR * (0.42 + 1.45*uTap);
    float wet = 0.018 + 0.03*noise(vec2(atan(q.y,q.x)*3.0, uTap*4.0));
    float bloom = 1.0 - smoothstep(rA-wet, rA+wet*1.4, d);
    float ring = 1.0 - smoothstep(0.01, 0.04, abs(d-rA));
    col = mix(col, mix(paper, wash, 0.55), bloom * fade * 0.28);
    col = mix(col, wash, ring * fade * 0.72);
    float rB = rA * 0.7;
    float inner = 1.0 - smoothstep(0.008, 0.03, abs(d-rB));
    col = mix(col, mist, inner * fade * 0.45);
  }
  gl_FragColor = vec4(col, 1.0);
}
`

export const GRIS_FISH_FRAGMENT = /* glsl */ `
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
void main(){
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  vec3 p = vP;
  vec3 paper = vec3(0.949, 0.925, 0.882);
  vec3 wash = vec3(0.851, 0.549, 0.588);
  vec3 mist = vec3(0.416, 0.659, 0.722);
  vec3 ink = vec3(0.259, 0.290, 0.337);
  vec3 lit = mix(paper, wash, 0.42);
  vec3 shd = mix(wash, ink, 0.28);
  if(uMat == 1){
    wash = vec3(0.42, 0.66, 0.72);
    mist = vec3(0.62, 0.78, 0.80);
    lit = mix(paper, wash, 0.48);
    shd = mix(wash, ink, 0.32);
  } else if(uMat == 2){
    wash = vec3(0.62, 0.60, 0.62);
    mist = vec3(0.50, 0.54, 0.58);
    lit = mix(paper, wash, 0.38);
    shd = mix(ink, wash, 0.45);
  }
  if(uOutline > 0.0){
    float fade = 0.55 + 0.45*noise3(p*14.0);
    gl_FragColor = vec4(ink, 0.42 + 0.28*fade);
    return;
  }
  vec3 L = normalize(vec3(-0.38, 0.70, 0.60));
  float ndl = dot(N, L);
  float wet = fbm(vec2(p.x*3.4 + p.z*2.1, p.y*3.8)) ;
  float washN = ndl + 0.06 + (wet-0.5)*0.18;
  float b1 = smoothstep(-0.28, 0.02, washN);
  float b2 = smoothstep(0.08, 0.42, washN);
  vec3 col = mix(shd, mix(shd, lit, 0.55), b1);
  col = mix(col, lit, b2);
  col = mix(col, paper, 0.22 + 0.18*wet);
  float edgeBleed = smoothstep(0.45, 0.85, 1.0-max(dot(N,V),0.0));
  col = mix(col, mix(col, wash, 0.45), edgeBleed * 0.55);
  float fres = 1.0 - max(dot(N, V), 0.0);
  col = mix(col, ink, smoothstep(0.70, 0.92, fres)*0.28);
  float hi = smoothstep(0.90, 0.96, dot(N, normalize(L+V)));
  col = mix(col, paper, hi*0.35);
  if(uTap >= 0.0){
    float glow = exp(-uTap*2.8);
    col = mix(col, mix(wash, mist, 0.4), glow*0.28);
  }
  float cav = clamp(vC, 0.0, 1.0);
  float crease = clamp(vK, 0.0, 1.0);
  col = mix(col, mix(col, ink, 0.28), crease * 0.5);
  col = mix(col, mix(ink, shd, 0.4), smoothstep(0.22, 0.60, cav));
  gl_FragColor = vec4(col, 1.0);
}
`
