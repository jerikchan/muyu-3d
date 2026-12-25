export const SUMI_NOISE = /* glsl */ `
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float hash3(vec3 p){p=fract(p*0.3183099+vec3(0.1,0.2,0.3));p*=17.0;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec2 p){ vec2 i=floor(p); vec2 f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float v=0.0; float a=0.5; for(int i=0;i<5;i++){ v+=a*noise(p); p=p*2.07+vec2(1.7,9.2); a*=0.5; } return v; }
float noise3(vec3 x){vec3 i=floor(x);vec3 f=fract(x);f=f*f*(3.0-2.0*f);
return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),
mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fiber(vec2 p){
  float a = fbm(p*vec2(18.0, 3.2));
  float b = fbm(p*vec2(3.4, 22.0)+7.1);
  float c = noise(p*46.0);
  return a*0.46 + b*0.34 + c*0.20;
}
`

export const SUMI_BG_VERTEX = /* glsl */ `
varying vec2 vUv;
void main(){
  vUv = uv;
  gl_Position = vec4(position.xy, 0.999, 1.0);
}
`

export const SUMI_BG_FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform vec2 uRes;
uniform float uTime;
uniform float uTap;
uniform vec2 uFish;
uniform float uRingR;
uniform int uMat;
${SUMI_NOISE}
vec3 washi(){ return vec3(0.898, 0.863, 0.780); }
vec3 ink(){ return vec3(0.110, 0.098, 0.082); }
vec3 verm(){ return vec3(0.769, 0.212, 0.157); }
vec3 azure(){ return vec3(0.180, 0.596, 0.902); }
float ridge(float x, float s, float base, float amp){
  return base + amp*(0.62*sin(x*1.7+s) + 0.28*sin(x*3.9+s*1.8) + 0.12*sin(x*8.4+s*3.2))
    + amp*0.42*(fbm(vec2(x*2.4, s))-0.5);
}
void main(){
  vec2 uv = vUv;
  float asp = uRes.x / max(uRes.y, 1.0);
  vec3 paper = washi();
  vec3 soot = ink();
  vec3 seal = verm();
  vec3 wind = azure();
  if(uMat == 1){
    paper = vec3(0.86, 0.78, 0.66);
    seal = vec3(0.78, 0.18, 0.12);
    wind = vec3(0.72, 0.52, 0.22);
  } else if(uMat == 2){
    paper = vec3(0.84, 0.88, 0.86);
    soot = vec3(0.10, 0.16, 0.16);
    seal = vec3(0.22, 0.48, 0.52);
    wind = vec3(0.28, 0.62, 0.78);
  }
  float fib = fiber(uv * vec2(asp, 1.0) * 1.35);
  paper *= 0.955 + 0.07*fib;
  paper += (hash(uv*uRes*0.37)-0.5)*0.018;
  vec3 col = paper;

  float x = uv.x * asp;
  float y = uv.y;
  float mFar = ridge(x*0.72, 1.4, 0.72, 0.07);
  float farMask = 1.0 - smoothstep(mFar-0.012, mFar+0.028, y);
  col = mix(col, mix(paper, soot, 0.22), farMask * 0.42);
  float mMid = ridge(x*0.95+2.4, 4.8, 0.61, 0.085);
  float midMask = 1.0 - smoothstep(mMid-0.01, mMid+0.024, y);
  col = mix(col, mix(paper, soot, 0.34), midMask * 0.50);
  float mNear = ridge(x*1.15+6.2, 8.3, 0.50, 0.06);
  float nearMask = 1.0 - smoothstep(mNear-0.01, mNear+0.02, y);
  col = mix(col, mix(paper, soot, 0.42), nearMask * 0.38);

  for(int i=0;i<5;i++){
    float fi = float(i);
    float t = uTime * (0.04 + fi*0.014);
    vec2 wp = vec2(uv.x*asp, uv.y);
    float wave = sin(wp.x*2.1 + t*2.4 + fi*1.7) * 0.045 + sin(wp.x*4.8 - t*1.5 + fi)*0.02;
    float band = abs(wp.y - (0.82 - fi*0.09) - wave);
    float wisp = 1.0 - smoothstep(0.002, 0.012 + fi*0.003, band);
    wisp *= 0.25 + 0.75*fbm(vec2(wp.x*3.4 + t, fi*1.3));
    vec3 wcol = mix(wind, soot, 0.12 + 0.18*mod(fi, 2.0));
    col = mix(col, wcol, wisp * (0.16 + 0.05*fi));
  }

  float blot = fbm(vec2(uv.x*asp*3.2, uv.y*3.6) + vec2(uTime*0.01, 0.0));
  col = mix(col, mix(col, soot, 0.18), smoothstep(0.72, 0.92, blot)*0.18);

  if(uTap >= 0.0 && uTap < 1.0){
    vec2 q = (uv - uFish) * vec2(asp, 1.0);
    float d = length(q);
    float fade = 1.0 - uTap;
    float ang = atan(q.y, q.x);
    float rA = uRingR * (0.42 + 1.35*uTap);
    float brush = 0.008 + 0.018*abs(sin(ang*5.0 + uTap*7.0)) + 0.01*noise(vec2(ang*6.0, uTap*4.0));
    float ring = 1.0 - smoothstep(brush, brush+0.016, abs(d - rA));
    float dry = 0.35 + 0.65*noise(vec2(ang*7.0, d*22.0));
    col = mix(col, seal, ring * fade * dry * 1.05);
    float rB = rA * 0.70;
    float swirl = sin(ang*5.0 - uTap*11.0 + d*20.0);
    float azureRing = 1.0 - smoothstep(0.003, 0.018, abs(d - rB - swirl*0.018));
    azureRing *= 0.4 + 0.6*noise(vec2(ang*8.0, uTime));
    col = mix(col, wind, azureRing * fade * 0.9);
    float sealSq = max(abs(q.x), abs(q.y*1.05));
    float stamp = (1.0 - smoothstep(0.028, 0.042, sealSq)) * fade * (1.0 - smoothstep(0.0, 0.22, uTap));
    col = mix(col, seal, stamp * 0.55);
  }

  gl_FragColor = vec4(col, 1.0);
}
`

export const SUMI_FISH_VERTEX = /* glsl */ `
attribute vec3 celPosition;
attribute float cavity;
uniform float uOutline;
uniform float uTime;
varying vec3 vP;
varying vec3 vN;
varying float vC;
varying vec3 vW;
${SUMI_NOISE}
void main(){
  vP = celPosition;
  vC = cavity;
  vec3 n = normalize(normal);
  vec3 nView = normalize(normalMatrix * n);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vec3 viewDir = normalize(-mv.xyz);
  float ndotv = abs(dot(nView, viewDir));
  float silhouette = pow(1.0 - ndotv, 0.65);
  float brush = noise3(celPosition*7.4 + vec3(uTime*0.05, 0.0, 1.7));
  float dry = noise3(celPosition*18.0);
  float width = uOutline * (0.28 + 1.45*silhouette) * (0.48 + 1.05*brush) * (0.74 + 0.42*dry);
  vec3 sp = position + n * width * (1.0 - 0.58 * cavity);
  vec4 w = modelMatrix * vec4(sp, 1.0);
  vW = w.xyz;
  vN = mat3(modelMatrix) * n;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`

export const SUMI_FISH_FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vP;
varying vec3 vN;
varying float vC;
varying vec3 vW;
uniform int uMat;
uniform float uOutline;
uniform float uTap;
uniform float uTime;
${SUMI_NOISE}
float line(float d, float w){ return 1.0 - smoothstep(w, w + 0.007, abs(d)); }
float cavSafe(float v){ return clamp(v, 0.0, 1.0); }
void main(){
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  vec3 p = vP;
  vec3 paper = vec3(0.898, 0.863, 0.780);
  vec3 soot = vec3(0.110, 0.098, 0.082);
  vec3 seal = vec3(0.769, 0.212, 0.157);
  vec3 wind = vec3(0.180, 0.596, 0.902);
  vec3 lit = vec3(0.78, 0.70, 0.56);
  vec3 mid = vec3(0.52, 0.44, 0.34);
  vec3 shd = vec3(0.28, 0.24, 0.20);
  if(uMat == 1){
    paper = vec3(0.86, 0.78, 0.66);
    lit = vec3(0.78, 0.28, 0.18);
    mid = vec3(0.58, 0.16, 0.12);
    shd = vec3(0.32, 0.10, 0.08);
    seal = vec3(0.86, 0.22, 0.14);
    wind = vec3(0.78, 0.58, 0.24);
  } else if(uMat == 2){
    paper = vec3(0.84, 0.88, 0.86);
    soot = vec3(0.10, 0.16, 0.16);
    lit = vec3(0.52, 0.72, 0.74);
    mid = vec3(0.30, 0.50, 0.54);
    shd = vec3(0.16, 0.28, 0.30);
    seal = vec3(0.22, 0.50, 0.54);
    wind = vec3(0.30, 0.64, 0.80);
  }
  if(uOutline > 0.0){
    float edgeNoise = 0.82 + 0.18*noise3(p*22.0);
    gl_FragColor = vec4(soot * edgeNoise, 1.0);
    return;
  }
  vec3 L = normalize(vec3(-0.38, 0.74, 0.58));
  float ndl = dot(N, L);
  float grain = noise3(p*6.5)*0.08 - 0.04;
  float wash = ndl + 0.06 + grain;
  float band1 = smoothstep(-0.18, -0.10, wash);
  float band2 = smoothstep(0.18, 0.28, wash);
  vec3 col = mix(shd, mid, band1);
  col = mix(col, lit, band2);
  float dry = fbm(vec2(p.x*9.0 + p.z*3.0, p.y*14.0));
  float streak = smoothstep(0.58, 0.78, dry) * (1.0 - band2);
  col = mix(col, mix(col, soot, 0.28), streak*0.55);
  float fib = fiber(vec2(p.x + p.z*0.35, p.y)*1.8);
  col = mix(col, mix(col, paper, 0.22), 0.18 + 0.22*fib);
  float fres = 1.0 - max(dot(N, V), 0.0);
  float ribbon = smoothstep(0.38, 0.62, fres) * smoothstep(-0.1, 0.55, dot(N, normalize(vec3(0.55, 0.2, -0.7))));
  col = mix(col, wind, ribbon * 0.42);
  float hi = smoothstep(0.978, 0.986, dot(N, normalize(L+V)));
  col = mix(col, paper, hi*0.55);

  float side = smoothstep(0.58, 0.80, abs(p.x));
  float vert = smoothstep(-0.68, -0.50, p.y) * (1.0 - smoothstep(0.28, 0.50, p.y));
  float frontFade = 1.0 - smoothstep(0.50, 0.82, p.z) * smoothstep(-0.05, -0.30, p.y);
  vec2 q = vec2(p.z, p.y + 0.10);
  float rr = length(q * vec2(1.0, 1.05));
  float sealMark = 0.0;
  sealMark = max(sealMark, line(rr - 0.22, 0.010));
  sealMark = max(sealMark, line(max(abs(q.x), abs(q.y))*1.15 - 0.11, 0.008));
  float glyph = step(abs(q.x), 0.055) * step(abs(q.y), 0.09);
  sealMark = max(sealMark, glyph * 0.85);
  float mask = side * vert * frontFade * (1.0 - clamp(vC, 0.0, 1.0));
  float glow = 0.0;
  if(uTap >= 0.0){ glow = exp(-uTap*3.0); }
  col = mix(col, seal, sealMark * mask * (0.78 + 0.18*glow));
  if(uMat == 1){
    float fleck = step(0.82, noise3(p*28.0));
    col = mix(col, vec3(0.86, 0.70, 0.32), fleck * 0.45 * (1.0 - cavSafe(vC)));
  }
  col += wind * ribbon * glow * 0.35;

  float cav = clamp(vC, 0.0, 1.0);
  col = mix(col, mix(soot, shd, 0.35), smoothstep(0.22, 0.62, cav));
  gl_FragColor = vec4(col, 1.0);
}
`

export const SUMI_PAPER_VERTEX = /* glsl */ `
varying vec2 vUv;
void main(){
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`

export const SUMI_PAPER_FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tScene;
uniform vec2 uRes;
uniform float uTime;
uniform int uMat;
${SUMI_NOISE}
void main(){
  vec3 src = texture2D(tScene, vUv).rgb;
  float asp = uRes.x / max(uRes.y, 1.0);
  vec2 p = vUv * vec2(asp, 1.0);
  float fib = fiber(p * 1.55 + vec2(uTime*0.004, 0.0));
  float speck = hash(vUv * uRes * 0.41);
  vec3 paper = vec3(0.898, 0.863, 0.780);
  if(uMat == 1) paper = vec3(0.86, 0.78, 0.66);
  if(uMat == 2) paper = vec3(0.84, 0.88, 0.86);
  vec3 grain = mix(vec3(0.92), paper, 0.55 + 0.45*fib);
  vec3 col = src * mix(vec3(1.0), grain, 0.16);
  col *= 0.975 + 0.04*fib;
  col += (speck - 0.5) * 0.02;
  float vignette = smoothstep(1.15, 0.35, length((vUv-0.5)*vec2(asp*0.72, 1.0)));
  col = mix(col * 0.96, col, vignette);
  gl_FragColor = vec4(col, 1.0);
}
`
