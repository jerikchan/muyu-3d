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
  float a = fbm(p*vec2(22.0, 3.6));
  float b = fbm(p*vec2(3.8, 26.0)+7.1);
  float c = noise(p*58.0);
  return a*0.44 + b*0.36 + c*0.20;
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
  return base + amp*(0.58*sin(x*1.55+s) + 0.26*sin(x*3.6+s*1.7) + 0.16*sin(x*7.8+s*2.9))
    + amp*0.48*(fbm(vec2(x*2.1, s))-0.5);
}
void main(){
  vec2 uv = vUv;
  float asp = uRes.x / max(uRes.y, 1.0);
  vec3 paper = washi();
  vec3 soot = ink();
  vec3 seal = verm();
  vec3 wind = azure();
  if(uMat == 1){
    paper = vec3(0.90, 0.82, 0.70);
    seal = vec3(0.78, 0.18, 0.12);
    wind = vec3(0.74, 0.52, 0.22);
  } else if(uMat == 2){
    paper = vec3(0.84, 0.88, 0.86);
    soot = vec3(0.10, 0.16, 0.16);
    seal = vec3(0.22, 0.48, 0.52);
    wind = vec3(0.28, 0.62, 0.78);
  }
  float fib = fiber(uv * vec2(asp, 1.0) * 1.45);
  paper *= 0.94 + 0.09*fib;
  paper += (hash(uv*uRes*0.37)-0.5)*0.022;
  vec3 col = paper;

  float x = uv.x * asp;
  float y = uv.y;
  float peakL = 0.62 + 0.16*exp(-pow((uv.x-0.16)/0.13, 2.0)) + 0.08*exp(-pow((uv.x-0.34)/0.10, 2.0));
  float peakR = 0.58 + 0.18*exp(-pow((uv.x-0.84)/0.14, 2.0)) + 0.07*exp(-pow((uv.x-0.68)/0.09, 2.0));
  float ridgeLine = max(peakL, peakR) + 0.025*(fbm(vec2(x*1.8, 1.7))-0.5);
  float mountain = 1.0 - smoothstep(ridgeLine-0.01, ridgeLine+0.035, y);
  mountain *= smoothstep(0.18, 0.42, abs(uv.x-0.5)*2.0);
  float washBody = mountain * (0.48 + 0.32*fbm(vec2(x*2.2, y*3.4)));
  washBody *= smoothstep(0.16, 0.34, y);
  col = mix(col, mix(paper, soot, 0.42), washBody * 0.78);
  float crest = (1.0 - smoothstep(0.0, 0.02, abs(y - ridgeLine))) * smoothstep(0.16, 0.40, abs(uv.x-0.5)*2.0);
  col = mix(col, mix(paper, soot, 0.70), crest * 0.70);

  float nearLine = 0.22 + 0.05*sin(x*1.7+1.4) + 0.03*fbm(vec2(x*2.4, 4.2));
  float nearWash = (1.0 - smoothstep(nearLine-0.01, nearLine+0.03, y)) * (0.45 + 0.25*fbm(vec2(x*2.8, y*4.0)));
  col = mix(col, mix(paper, soot, 0.34), nearWash * 0.38);

  for(int i=0;i<5;i++){
    float fi = float(i);
    float t = uTime * (0.04 + fi*0.013);
    vec2 wp = vec2(uv.x*asp, uv.y);
    float wave = sin(wp.x*1.35 + t*2.0 + fi*1.8) * 0.09 + sin(wp.x*3.3 - t*1.3 + fi*0.7)*0.04;
    float band = abs(wp.y - (0.80 - fi*0.11) - wave);
    float width = 0.008 + 0.014*abs(sin(wp.x*2.4 + fi));
    float wisp = 1.0 - smoothstep(width, width+0.022, band);
    wisp *= 0.40 + 0.60*fbm(vec2(wp.x*2.2 + t, fi*1.5));
    vec3 wcol = mix(wind, soot, 0.06 + 0.10*mod(fi, 2.0));
    col = mix(col, wcol, wisp * (0.34 + 0.05*fi));
  }

  float blot = fbm(vec2(uv.x*asp*2.6, uv.y*3.1) + vec2(uTime*0.008, 0.0));
  col = mix(col, mix(col, soot, 0.16), smoothstep(0.74, 0.94, blot)*0.16);

  if(uTap >= 0.0 && uTap < 1.0){
    vec2 q = (uv - uFish) * vec2(asp, 1.0);
    float d = length(q);
    float fade = 1.0 - smoothstep(0.55, 1.0, uTap);
    float ang = atan(q.y, q.x);
    float rA = uRingR * (0.55 + 1.55*uTap);
    float brush = 0.010 + 0.028*abs(sin(ang*4.0 + uTap*6.0)) + 0.014*noise(vec2(ang*5.0, uTap*3.0));
    float ring = 1.0 - smoothstep(brush*0.35, brush+0.012, abs(d - rA));
    float dry = 0.42 + 0.58*noise(vec2(ang*8.0, d*26.0));
    col = mix(col, seal, ring * fade * dry);

    float rB = rA * 0.72;
    float swirl = sin(ang*4.0 - uTap*10.0 + d*16.0);
    float azureRing = 1.0 - smoothstep(0.004, 0.022, abs(d - rB - swirl*0.028));
    azureRing *= 0.45 + 0.55*noise(vec2(ang*7.0, uTime));
    col = mix(col, wind, azureRing * fade * 0.95);

    float rC = rA * 1.18;
    float outer = 1.0 - smoothstep(0.003, 0.014, abs(d - rC + 0.012*sin(ang*6.0)));
    col = mix(col, mix(seal, soot, 0.25), outer * fade * 0.55);

    vec2 sq = abs(q);
    float sealSq = max(sq.x, sq.y*1.02);
    float stamp = (1.0 - smoothstep(0.034, 0.048, sealSq)) * fade * (1.0 - smoothstep(0.0, 0.28, uTap));
    float stampEdge = (1.0 - smoothstep(0.046, 0.058, sealSq)) * step(0.034, sealSq);
    col = mix(col, seal, stamp * 0.82);
    col = mix(col, soot, stampEdge * fade * 0.35);
  }

  gl_FragColor = vec4(col, 1.0);
}
`

export const SUMI_FISH_VERTEX = /* glsl */ `
attribute vec3 celPosition;
attribute float cavity;
attribute float crevice;
uniform float uOutline;
uniform float uTime;
varying vec3 vP;
varying vec3 vN;
varying float vC;
varying float vK;
varying vec3 vW;
${SUMI_NOISE}
void main(){
  vP = celPosition;
  vC = cavity;
  vK = crevice;
  vec3 n = normalize(normal);
  vec3 nView = normalize(normalMatrix * n);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vec3 viewDir = normalize(-mv.xyz);
  float ndotv = abs(dot(nView, viewDir));
  float silhouette = pow(1.0 - ndotv, 0.42);
  float brush = noise3(celPosition*5.6 + vec3(uTime*0.04, 0.2, 1.4));
  float dry = noise3(celPosition*16.0 + vec3(2.1, 0.7, 4.4));
  float pressure = 0.22 + 1.85*silhouette;
  float hair = 0.38 + 1.25*brush;
  float skip = 0.62 + 0.70*dry;
  float width = uOutline * pressure * hair * skip;
  vec3 sp = position + n * width * (1.0 - 0.62 * cavity);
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
varying float vK;
varying vec3 vW;
uniform int uMat;
uniform float uOutline;
uniform float uTap;
uniform float uTime;
${SUMI_NOISE}
float line(float d, float w){ return 1.0 - smoothstep(w, w + 0.006, abs(d)); }
float cavSafe(float v){ return clamp(v, 0.0, 1.0); }
void main(){
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  vec3 p = vP;
  vec3 paper = vec3(0.910, 0.878, 0.800);
  vec3 soot = vec3(0.110, 0.098, 0.082);
  vec3 seal = vec3(0.769, 0.212, 0.157);
  vec3 wind = vec3(0.180, 0.596, 0.902);
  vec3 lit = vec3(0.90, 0.86, 0.76);
  vec3 mid = vec3(0.62, 0.56, 0.46);
  vec3 shd = vec3(0.28, 0.25, 0.21);
  if(uMat == 1){
    paper = vec3(0.90, 0.82, 0.70);
    lit = vec3(0.82, 0.30, 0.20);
    mid = vec3(0.62, 0.18, 0.13);
    shd = vec3(0.34, 0.10, 0.08);
    seal = vec3(0.86, 0.22, 0.14);
    wind = vec3(0.78, 0.58, 0.24);
  } else if(uMat == 2){
    paper = vec3(0.84, 0.88, 0.86);
    soot = vec3(0.10, 0.16, 0.16);
    lit = vec3(0.62, 0.78, 0.78);
    mid = vec3(0.34, 0.54, 0.56);
    shd = vec3(0.16, 0.28, 0.30);
    seal = vec3(0.22, 0.50, 0.54);
    wind = vec3(0.30, 0.64, 0.80);
  }
  if(uOutline > 0.0){
    float edgeNoise = 0.78 + 0.22*noise3(p*18.0);
    float drySkip = smoothstep(0.18, 0.42, noise3(p*11.0 + vec3(uTime*0.02)));
    vec3 inkCol = mix(soot*0.72, soot, edgeNoise);
    gl_FragColor = vec4(inkCol, 0.55 + 0.45*drySkip);
    return;
  }
  vec3 L = normalize(vec3(-0.42, 0.70, 0.56));
  float ndl = dot(N, L);
  float grain = noise3(p*7.2)*0.07 - 0.035;
  float wash = ndl + 0.04 + grain;
  float band1 = smoothstep(-0.22, -0.16, wash);
  float band2 = smoothstep(0.08, 0.14, wash);
  float band3 = smoothstep(0.38, 0.46, wash);
  vec3 col = mix(shd, mid, band1);
  col = mix(col, mix(mid, lit, 0.55), band2);
  col = mix(col, lit, band3);

  float dry = fbm(vec2(p.x*5.4 + p.z*3.2, p.y*6.5 + p.z*1.4));
  float streak = smoothstep(0.60, 0.78, dry) * (1.0 - band3*0.65);
  col = mix(col, mix(col, soot, 0.32), streak*0.42);
  float hair = smoothstep(0.66, 0.82, fbm(vec2(p.x*3.6 + p.z*4.2, p.y*7.0)));
  col = mix(col, mix(col, soot, 0.18), hair * (1.0 - band3) * 0.28);

  float fib = fiber(vec2(p.x + p.z*0.35, p.y)*2.1);
  col = mix(col, mix(col, paper, 0.28), 0.16 + 0.28*fib);

  float fres = 1.0 - max(dot(N, V), 0.0);
  float contour = smoothstep(0.62, 0.86, fres);
  col = mix(col, soot, contour * 0.55);
  float ribbon = smoothstep(0.34, 0.58, fres) * smoothstep(-0.15, 0.50, dot(N, normalize(vec3(0.55, 0.18, -0.72))));
  col = mix(col, wind, ribbon * 0.55);
  float hi = smoothstep(0.972, 0.984, dot(N, normalize(L+V)));
  col = mix(col, paper, hi*0.62);

  float side = smoothstep(0.60, 0.80, abs(p.x));
  float vert = smoothstep(-0.06, 0.08, p.y) * (1.0 - smoothstep(0.26, 0.42, p.y));
  float rearish = 1.0 - smoothstep(0.08, 0.40, p.z);
  vec2 q = vec2(p.z + 0.10, p.y - 0.14);
  float rr = length(q * vec2(1.0, 1.05));
  float sealMark = 0.0;
  sealMark = max(sealMark, line(rr - 0.13, 0.010));
  sealMark = max(sealMark, line(max(abs(q.x), abs(q.y))*1.15 - 0.065, 0.008));
  float glyph = step(abs(q.x), 0.036) * step(abs(q.y), 0.058);
  sealMark = max(sealMark, glyph * 0.9);
  float holeL = length(p - vec3(-0.448, -0.16, 0.843));
  float holeR = length(p - vec3(0.448, -0.16, 0.843));
  float holeMask = smoothstep(0.14, 0.22, min(holeL, holeR));
  float mask = side * vert * rearish * holeMask * (1.0 - clamp(vC, 0.0, 1.0));
  float glow = 0.0;
  if(uTap >= 0.0){ glow = exp(-uTap*3.0); }
  col = mix(col, seal, sealMark * mask * (0.86 + 0.14*glow));
  if(uMat == 1){
    float fleck = step(0.80, noise3(p*26.0));
    col = mix(col, vec3(0.86, 0.70, 0.32), fleck * 0.5 * (1.0 - cavSafe(vC)));
  }
  col += wind * ribbon * glow * 0.42;

  float cav = clamp(vC, 0.0, 1.0);
  float crease = clamp(vK, 0.0, 1.0);
  col = mix(col, mix(col, soot, 0.45), crease * 0.62);
  col = mix(col, mix(soot, shd, 0.28), smoothstep(0.22, 0.62, cav));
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
  float fib = fiber(p * 1.7 + vec2(uTime*0.003, 0.0));
  float speck = hash(vUv * uRes * 0.41);
  vec3 paper = vec3(0.898, 0.863, 0.780);
  if(uMat == 1) paper = vec3(0.90, 0.82, 0.70);
  if(uMat == 2) paper = vec3(0.84, 0.88, 0.86);
  vec3 grain = mix(vec3(0.94), paper, 0.48 + 0.52*fib);
  vec3 col = src * mix(vec3(1.0), grain, 0.38);
  col *= 0.94 + 0.09*fib;
  col += (speck - 0.5) * 0.034;
  float vignette = smoothstep(1.18, 0.32, length((vUv-0.5)*vec2(asp*0.70, 1.0)));
  col = mix(col * 0.94, col, vignette);
  gl_FragColor = vec4(col, 1.0);
}
`
