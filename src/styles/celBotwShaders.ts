export const CEL_NOISE = /* glsl */ `
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float hash3(vec3 p){p=fract(p*0.3183099+vec3(0.1,0.2,0.3));p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec2 p){ vec2 i=floor(p); vec2 f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float v=0.0; float a=0.5; for(int i=0;i<4;i++){ v+=a*noise(p); p=p*2.03+vec2(1.7,9.2); a*=0.5; } return v; }
float noise3(vec3 x){vec3 i=floor(x);vec3 f=fract(x);f=f*f*(3.0-2.0*f);
return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),
mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z);}
`

export const CEL_BG_VERTEX = /* glsl */ `
varying vec2 vUv;
void main(){
  vUv = uv;
  gl_Position = vec4(position.xy, 0.999, 1.0);
}
`

export const CEL_BG_FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform vec2 uRes;
uniform float uTime;
uniform float uTap;
uniform vec2 uFish;
uniform float uRingR;
${CEL_NOISE}
const vec3 HAZE = vec3(0.867, 0.910, 0.816);
const vec3 MEADOW = vec3(0.439, 0.651, 0.314);
const vec3 GOLD = vec3(0.776, 0.616, 0.282);
const vec3 BLUE = vec3(0.216, 0.471, 0.710);
float ridge(float x, float s, float base, float amp){
  return base + amp*(0.55*sin(x*2.3+s) + 0.3*sin(x*5.1+s*2.3) + 0.15*sin(x*11.0+s*4.1)) + amp*0.35*(fbm(vec2(x*3.0, s))-0.5);
}
void main(){
  vec2 uv = vUv;
  float asp = uRes.x / max(uRes.y, 1.0);
  float y = uv.y;
  vec3 sky = mix(HAZE*0.985, vec3(0.80, 0.875, 0.80), smoothstep(0.35, 1.0, y));
  sky = mix(sky, vec3(0.93, 0.93, 0.84), smoothstep(0.62, 0.2, y)*0.5);
  vec2 sunP = vec2(0.80, 0.86);
  float sd = length((uv - sunP)*vec2(asp, 1.0));
  sky = mix(sky, vec3(1.0, 0.93, 0.72), exp(-sd*2.6)*0.55);
  sky = mix(sky, vec3(1.0, 0.97, 0.86), exp(-sd*7.0)*0.45);
  float cl = fbm(vec2(uv.x*asp*2.2 + uTime*0.006, y*4.0));
  float cloud = smoothstep(0.52, 0.72, cl) * smoothstep(0.55, 0.8, y) * (1.0 - smoothstep(0.9, 1.0, y));
  sky = mix(sky, vec3(0.97, 0.96, 0.90), cloud*0.35);
  vec3 col = sky;
  float x = uv.x*asp;
  float r3 = ridge(x*0.9, 1.3, 0.62, 0.09);
  float m3 = 1.0 - smoothstep(r3-0.012, r3+0.012, y);
  vec3 c3 = mix(vec3(0.62, 0.73, 0.78), HAZE, 0.25);
  col = mix(col, c3, m3*0.75);
  float r2 = ridge(x*1.1+3.0, 4.7, 0.52, 0.075);
  float m2 = 1.0 - smoothstep(r2-0.01, r2+0.01, y);
  vec3 c2 = mix(vec3(0.60, 0.73, 0.66), HAZE, 0.25);
  col = mix(col, c2, m2*0.8);
  float r1 = ridge(x*1.3+7.0, 8.1, 0.43, 0.06);
  float m1 = 1.0 - smoothstep(r1-0.008, r1+0.008, y);
  vec3 c1 = mix(MEADOW, HAZE, 0.42);
  col = mix(col, c1, m1*0.85);
  float floor_ = 1.0 - smoothstep(0.30, 0.40, y);
  vec3 ground = mix(MEADOW*0.92, mix(MEADOW, HAZE, 0.55), smoothstep(0.05, 0.36, y));
  ground *= 0.94 + 0.08*fbm(vec2(x*6.0, y*10.0));
  col = mix(col, ground, floor_);
  for(int L=0; L<3; L++){
    float fl = float(L);
    float dens = 46.0 + fl*22.0;
    float gx = uv.x*dens*max(asp, 0.6);
    float id = floor(gx);
    float fx = fract(gx) - 0.5;
    float h = (0.10 + 0.10*hash(vec2(id, fl*3.1))) * (1.0 - fl*0.18);
    float base = -0.02 + fl*0.015;
    float t = clamp((y - base)/h, 0.0, 1.0);
    float wind = sin(uTime*1.3 + id*0.7 + fl*2.0)*0.22 + sin(uTime*2.7 + id*1.9)*0.06;
    float lean = (hash(vec2(id, 7.0+fl)) - 0.5)*0.5 + wind;
    float cx = lean * t * t;
    float wdt = 0.42*(1.0 - t) + 0.02;
    float blade = (1.0 - smoothstep(wdt*0.7, wdt, abs(fx - cx))) * step(y, base + h) * step(base - 0.05, y);
    vec3 gc = mix(MEADOW*vec3(0.62, 0.72, 0.62), MEADOW*1.08, t);
    gc = mix(gc, GOLD, t*t*0.18*(0.5+0.5*sin(id)));
    if(L==0) gc *= 0.86;
    col = mix(col, gc, blade * 0.92);
  }
  for(int i=0;i<2;i++){
    float fi = float(i);
    vec2 gp = vec2(uv.x*asp, y) * (9.0 + fi*6.0);
    gp.y -= uTime*(0.05 + fi*0.03);
    gp.x += sin(uTime*0.4 + fi)*0.3 + uTime*0.02;
    vec2 cell = floor(gp);
    vec2 fp = fract(gp) - 0.5;
    float rnd = hash(cell + fi*13.0);
    vec2 off = vec2(hash(cell+1.3), hash(cell+2.7)) - 0.5;
    float d = length(fp - off*0.6);
    float tw = 0.55 + 0.45*sin(uTime*2.0 + rnd*30.0);
    float mote = (1.0 - smoothstep(0.02, 0.07 + fi*0.03, d)) * step(0.72, rnd) * tw;
    col = mix(col, vec3(1.0, 0.86, 0.5), mote*0.55);
  }
  if(uTap >= 0.0 && uTap < 1.0){
    vec2 q = (uv - uFish) * vec2(asp, 1.0);
    q.y *= 1.35;
    float d = length(q);
    float fade = (1.0 - uTap);
    float rA = uRingR * (0.55 + 1.25*uTap);
    float rB = rA * 0.82;
    float ringA = 1.0 - smoothstep(0.006, 0.010, abs(d - rA));
    float ringB = 1.0 - smoothstep(0.003, 0.006, abs(d - rB));
    col = mix(col, GOLD*1.15, ringA * fade * 0.9);
    col = mix(col, BLUE, ringB * fade * 0.75);
  }
  col += (hash(uv*uRes*0.5) - 0.5) * 0.018;
  gl_FragColor = vec4(col, 1.0);
}
`

export const CEL_FISH_VERTEX = /* glsl */ `
attribute vec3 celPosition;
attribute float cavity;
uniform float uOutline;
varying vec3 vP;
varying vec3 vN;
varying float vC;
varying vec3 vW;
void main(){
  vP = celPosition;
  vC = cavity;
  vec3 n = normalize(normal);
  vec3 sp = position + n * uOutline * (1.0 - 0.6 * cavity);
  vec4 w = modelMatrix * vec4(sp, 1.0);
  vW = w.xyz;
  vN = mat3(modelMatrix) * n;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`

export const CEL_FISH_FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vP;
varying vec3 vN;
varying float vC;
varying vec3 vW;
uniform int uMat;
uniform float uOutline;
uniform float uTap;
${CEL_NOISE}
const vec3 GOLD = vec3(0.776, 0.616, 0.282);
const vec3 BLUE = vec3(0.216, 0.471, 0.710);
const vec3 HAZE = vec3(0.867, 0.910, 0.816);
float line(float d, float w){ return 1.0 - smoothstep(w, w + 0.006, abs(d)); }
void main(){
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  vec3 p = vP;
  vec3 lit; vec3 shd; vec3 ink; vec3 rune; vec3 hi;
  if(uMat == 1){
    lit = vec3(0.30, 0.55, 0.78); shd = vec3(0.16, 0.34, 0.56); ink = vec3(0.07, 0.15, 0.27);
    rune = GOLD*1.12; hi = HAZE;
  } else if(uMat == 2){
    lit = vec3(0.86, 0.70, 0.36); shd = vec3(0.70, 0.60, 0.40); ink = vec3(0.30, 0.21, 0.08);
    rune = vec3(0.20, 0.62, 0.66); hi = vec3(1.0, 0.95, 0.78);
  } else {
    lit = vec3(0.74, 0.50, 0.28); shd = vec3(0.50, 0.31, 0.19); ink = vec3(0.20, 0.12, 0.07);
    rune = BLUE; hi = vec3(1.0, 0.93, 0.76);
  }
  if(uOutline > 0.0){
    gl_FragColor = vec4(ink, 1.0);
    return;
  }
  vec3 L = normalize(vec3(-0.42, 0.72, 0.62));
  float ndl = dot(N, L);
  float grain = noise3(p*5.0)*0.06 - 0.03;
  float band = smoothstep(-0.035, 0.035, ndl + 0.08 + grain);
  vec3 col = mix(shd, lit, band);
  float deep = 1.0 - smoothstep(-0.62, -0.56, ndl);
  col = mix(col, shd*0.82, deep*0.7);
  if(uMat == 0){
    float warp = noise3(p*2.2)*1.4;
    float g = sin((p.y*1.0 + p.z*0.25)*16.0 + warp*3.0);
    float stripe = smoothstep(0.55, 0.62, g) * (1.0 - smoothstep(0.86, 0.93, g));
    col = mix(col, col*vec3(0.86, 0.82, 0.80), stripe*0.55);
  }
  vec3 H = normalize(L + V);
  float sp = smoothstep(0.982, 0.986, dot(N, H));
  col = mix(col, hi, sp*0.85);
  vec3 R = normalize(vec3(0.62, 0.42, -0.66));
  float fres = 1.0 - max(dot(N, V), 0.0);
  float back = smoothstep(-0.35, 0.35, dot(N, R) + 0.25*fres);
  float rim = smoothstep(0.42, 0.50, fres) * back;
  float rimSoft = smoothstep(0.22, 0.55, fres) * back;
  vec3 rimCol = mix(GOLD, vec3(1.0, 0.88, 0.55), 0.45);
  col += rimCol * rimSoft * 0.22;
  col = mix(col, rimCol, rim*0.95);
  float side = smoothstep(0.60, 0.80, abs(p.x));
  float vert = smoothstep(-0.70, -0.52, p.y) * (1.0 - smoothstep(0.30, 0.50, p.y));
  float frontFade = 1.0 - smoothstep(0.50, 0.82, p.z) * smoothstep(-0.05, -0.30, p.y);
  vec2 q = vec2(p.z, (p.y + 0.10));
  float rr = length(q * vec2(1.0, 1.05));
  float an = atan(q.y, q.x);
  float pat = 0.0;
  pat = max(pat, line(rr - 0.30, 0.007));
  pat = max(pat, line(rr - 0.255, 0.004));
  float ticks = step(0.55, cos(an*12.0)) * step(0.262, rr) * step(rr, 0.296);
  pat = max(pat, ticks);
  pat = max(pat, line(rr - 0.17, 0.006));
  float tri = max(max(dot(q, vec2(0.866, 0.5)), dot(q, vec2(-0.866, 0.5))), -q.y);
  pat = max(pat, line(tri - 0.105, 0.006) * step(rr, 0.16));
  pat = max(pat, 1.0 - smoothstep(0.022, 0.030, rr));
  float dots = (1.0 - smoothstep(0.018, 0.026, length(vec2(abs(mod(an + 3.14159, 1.0472) - 0.5236)*rr, rr - 0.215))));
  pat = max(pat, dots*0.0);
  float mask = side * vert * frontFade * (1.0 - clamp(vC, 0.0, 1.0));
  float glow = 0.0;
  if(uTap >= 0.0){ glow = exp(-uTap*3.2); }
  vec3 runeCol = mix(rune, mix(rune, vec3(1.0), 0.55), glow);
  col = mix(col, runeCol, pat * mask * (0.82 + 0.18*glow));
  col += rune * pat * mask * glow * 0.6;
  float gr = length(vec2(p.z*0.95, p.y - 0.62));
  float groove = smoothstep(0.86, 0.97, 0.5 + 0.5*sin(gr*30.0));
  col = mix(col, col*0.78, groove * side * vert * frontFade * 0.6);
  float cav = clamp(vC, 0.0, 1.0);
  vec3 inner = mix(ink, shd*0.45, 0.35);
  col = mix(col, inner, smoothstep(0.25, 0.6, cav));
  gl_FragColor = vec4(col, 1.0);
}
`
