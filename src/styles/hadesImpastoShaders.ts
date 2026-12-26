import { PROC_NOISE } from './procCommon'

export const HADES_BG_FRAGMENT = /* glsl */ `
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
  vec3 ink = vec3(0.094, 0.063, 0.086);
  vec3 crimson = vec3(0.851, 0.204, 0.169);
  vec3 gold = vec3(0.910, 0.663, 0.294);
  vec3 jade = vec3(0.192, 0.722, 0.537);
  vec3 accent = crimson;
  if(uMat == 1){
    accent = jade;
    crimson = mix(jade, crimson, 0.25);
  } else if(uMat == 2){
    accent = gold;
    crimson = mix(gold, crimson, 0.28);
  }
  float y = uv.y;
  vec3 col = mix(ink, vec3(0.16, 0.08, 0.10), smoothstep(0.0, 0.7, y));
  col = mix(col, mix(ink, accent, 0.18), smoothstep(0.55, 1.0, y)*0.45);
  float x = uv.x * asp;
  float coln = 0.0;
  for(int i=0;i<5;i++){
    float fi = float(i);
    float cx = 0.12 + fi*0.18;
    float shaft = 1.0 - smoothstep(0.018, 0.032, abs(uv.x-cx));
    shaft *= step(0.18, y) * step(y, 0.78);
    coln = max(coln, shaft);
    float cap = 1.0 - smoothstep(0.03, 0.05, abs(uv.x-cx));
    cap *= 1.0 - smoothstep(0.0, 0.03, abs(y-0.78));
    coln = max(coln, cap);
  }
  col = mix(col, ink*0.55, coln*0.85);
  float floorCut = step(y, 0.22);
  col = mix(col, mix(ink, accent, 0.08), floorCut);
  float ember = fbm(vec2(x*3.0, y*4.0 + uTime*0.08));
  col += accent * smoothstep(0.72, 0.92, ember) * 0.12 * (1.0-y);
  float lava = 1.0 - smoothstep(0.10, 0.16, y);
  col = mix(col, mix(crimson, gold, 0.35), lava * (0.35 + 0.15*sin(uTime*1.4 + x*4.0)));

  for(int i=0;i<8;i++){
    float fi = float(i);
    float rnd = hash(vec2(fi, 8.2));
    vec2 fp = vec2(fract(rnd*4.7 + uTime*0.02), 0.18 + rnd*0.5);
    float d = length((uv-fp)*vec2(asp,1.0));
    col += gold * (1.0-smoothstep(0.004, 0.014, d)) * 0.35;
  }

  if(uTap >= 0.0 && uTap < 1.0){
    vec2 q = (uv - uFish) * vec2(asp, 1.0);
    float d = length(q);
    float fade = 1.0 - uTap;
    float ang = atan(q.y, q.x);
    float rA = uRingR * (0.5 + 1.3*uTap);
    float sig = 1.0 - smoothstep(0.006, 0.014, abs(d-rA));
    float ticks = step(0.55, cos(ang*10.0)) * (1.0-smoothstep(0.01, 0.03, abs(d-rA*0.86)));
    col = mix(col, gold, sig * fade * 0.95);
    col = mix(col, crimson, ticks * fade * 0.9);
    float flash = exp(-d*8.0) * (1.0-smoothstep(0.0, 0.28, uTap));
    col += mix(gold, crimson, 0.4) * flash * 0.55;
  }
  gl_FragColor = vec4(col, 1.0);
}
`

export const HADES_FISH_FRAGMENT = /* glsl */ `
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
  vec3 ink = vec3(0.094, 0.063, 0.086);
  vec3 crimson = vec3(0.851, 0.204, 0.169);
  vec3 gold = vec3(0.910, 0.663, 0.294);
  vec3 jade = vec3(0.192, 0.722, 0.537);
  vec3 lit = vec3(0.62, 0.20, 0.16);
  vec3 shd = vec3(0.16, 0.08, 0.09);
  vec3 rimC = crimson;
  vec3 accent = gold;
  if(uMat == 1){
    lit = vec3(0.18, 0.48, 0.38);
    shd = vec3(0.08, 0.14, 0.13);
    rimC = jade;
    accent = gold;
  } else if(uMat == 2){
    lit = vec3(0.62, 0.44, 0.18);
    shd = vec3(0.16, 0.12, 0.08);
    rimC = gold;
    accent = crimson;
  }
  if(uOutline > 0.0){
    gl_FragColor = vec4(ink, 1.0);
    return;
  }
  vec3 L = normalize(vec3(-0.52, 0.58, 0.62));
  float ndl = dot(N, L);
  float band = step(0.08, ndl);
  float mid = step(-0.18, ndl);
  vec3 col = mix(ink, shd, mid);
  col = mix(col, lit, band);
  float crush = 1.0 - step(-0.22, ndl);
  col = mix(col, ink, crush);
  float fres = 1.0 - max(dot(N, V), 0.0);
  vec3 R = normalize(vec3(0.62, 0.18, -0.74));
  float rim = step(0.46, fres) * step(-0.05, dot(N, R));
  col = mix(col, rimC, rim * 0.95);
  float rim2 = step(0.68, fres);
  col = mix(col, accent, rim2 * 0.42);
  float spec = step(0.975, dot(N, normalize(L+V)));
  col = mix(col, gold, spec * 0.55);
  float hatch = step(0.62, fract((p.x+p.y)*22.0)) * (1.0-band);
  col = mix(col, ink, hatch * 0.22);

  float side = smoothstep(0.60, 0.80, abs(p.x));
  float vert = smoothstep(-0.08, 0.06, p.y) * (1.0 - smoothstep(0.28, 0.44, p.y));
  float rearish = 1.0 - smoothstep(0.10, 0.42, p.z);
  vec2 q = vec2(p.z + 0.10, p.y - 0.14);
  float rr = length(q);
  float an = atan(q.y, q.x);
  float pat = line(rr - 0.16, 0.007);
  pat = max(pat, line(max(abs(q.x), abs(q.y))*1.1 - 0.07, 0.006));
  pat = max(pat, step(0.5, cos(an*6.0)) * step(0.12, rr) * step(rr, 0.15));
  float holeL = length(p - vec3(-0.448, -0.16, 0.843));
  float holeR = length(p - vec3(0.448, -0.16, 0.843));
  float holeMask = smoothstep(0.14, 0.22, min(holeL, holeR));
  float mask = side * vert * rearish * holeMask * (1.0 - clamp(vC, 0.0, 1.0));
  float glow = 0.0;
  if(uTap >= 0.0){ glow = exp(-uTap*3.2); }
  col = mix(col, mix(gold, crimson, 0.35), pat * mask * (0.82 + 0.18*glow));
  col += gold * pat * mask * glow * 0.7;

  float cav = clamp(vC, 0.0, 1.0);
  float crease = clamp(vK, 0.0, 1.0);
  col = mix(col, ink, crease * 0.7);
  col = mix(col, ink, smoothstep(0.20, 0.55, cav));
  gl_FragColor = vec4(col, 1.0);
}
`
