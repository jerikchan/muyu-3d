export const PIXEL_NOISE = /* glsl */ `
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p); vec2 f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float v=0.0; float a=0.5; for(int i=0;i<4;i++){ v+=a*noise(p); p=p*2.03+vec2(1.7,9.2); a*=0.5; } return v; }
`

export const PIXEL_BG_VERTEX = /* glsl */ `
varying vec2 vUv;
void main(){
  vUv = uv;
  gl_Position = vec4(position.xy, 0.999, 1.0);
}
`

export const PIXEL_BG_FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform vec2 uRes;
uniform float uTime;
uniform float uTap;
uniform vec2 uFish;
uniform float uRingR;
uniform int uMat;
${PIXEL_NOISE}
void main(){
  vec2 uv = vUv;
  float asp = uRes.x / max(uRes.y, 1.0);
  float y = uv.y;
  vec3 skyTop; vec3 skyBot; vec3 ground; vec3 accent; vec3 glow;
  if(uMat == 1){
    skyTop = vec3(0.10, 0.16, 0.32);
    skyBot = vec3(0.16, 0.30, 0.52);
    ground = vec3(0.12, 0.20, 0.28);
    accent = vec3(0.91, 0.68, 0.20);
    glow = vec3(1.0, 0.82, 0.42);
  } else if(uMat == 2){
    skyTop = vec3(0.72, 0.84, 0.92);
    skyBot = vec3(0.86, 0.92, 0.96);
    ground = vec3(0.90, 0.93, 0.95);
    accent = vec3(0.55, 0.38, 0.24);
    glow = vec3(0.78, 0.88, 0.96);
  } else {
    skyTop = vec3(0.55, 0.78, 0.92);
    skyBot = vec3(0.93, 0.78, 0.38);
    ground = vec3(0.30, 0.56, 0.20);
    accent = vec3(0.62, 0.24, 0.13);
    glow = vec3(0.91, 0.68, 0.20);
  }
  vec3 col = mix(skyBot, skyTop, smoothstep(0.28, 1.0, y));
  float hill = 0.40 + 0.05*sin(uv.x*asp*3.2) + 0.03*sin(uv.x*asp*7.1+1.4);
  float hillMask = 1.0 - smoothstep(hill-0.01, hill+0.01, y);
  vec3 hillCol = mix(ground, skyBot, 0.18);
  col = mix(col, hillCol, hillMask);
  float floor_ = 1.0 - smoothstep(0.30, 0.36, y);
  vec3 dirt = mix(ground*0.82, ground, smoothstep(0.04, 0.32, y));
  if(uMat == 0){
    float crop = step(0.5, fract(uv.x*asp*18.0)) * step(0.08, y) * step(y, 0.28);
    dirt = mix(dirt, vec3(0.91, 0.68, 0.20)*0.85, crop*0.35);
  }
  if(uMat == 2){
    dirt = mix(dirt, vec3(0.96, 0.97, 0.98), 0.55);
  }
  col = mix(col, dirt, floor_);

  if(uMat == 1){
    float water = 1.0 - smoothstep(0.18, 0.30, y);
    vec3 sea = mix(vec3(0.08, 0.14, 0.28), vec3(0.16, 0.30, 0.52), y*2.0);
    sea += 0.04*sin(uv.x*asp*40.0 + uTime*1.6);
    col = mix(col, sea, water);
    for(int i=0;i<6;i++){
      float fi = float(i);
      vec2 lp = vec2(0.12 + fi*0.14, 0.34 + 0.02*sin(uTime*1.4 + fi));
      float d = length((uv - lp)*vec2(asp, 1.0));
      float lamp = exp(-d*38.0);
      col += glow * lamp * (0.55 + 0.45*sin(uTime*3.0 + fi*2.0));
    }
  }

  for(int i=0;i<10;i++){
    float fi = float(i);
    float rnd = hash(vec2(fi, 3.7));
    vec2 fp = vec2(fract(rnd*7.1 + uTime*(0.02+rnd*0.03)), 0.42 + rnd*0.42 + 0.03*sin(uTime*1.3+fi));
    fp.x = fract(fp.x + 0.04*sin(uTime*0.7 + fi));
    vec2 dlt = (uv - fp) * vec2(asp, 1.0);
    float spark = 1.0 - step(0.012 + rnd*0.006, max(abs(dlt.x), abs(dlt.y)));
    float tw = 0.45 + 0.55*sin(uTime*4.0 + fi*1.7);
    col = mix(col, glow, spark * tw * (uMat == 1 ? 0.95 : 0.55));
  }

  if(uTap >= 0.0 && uTap < 1.0){
    vec2 q = (uv - uFish) * vec2(asp, 1.0);
    float fade = 1.0 - uTap;
    for(int i=0;i<8;i++){
      float fi = float(i);
      float ang = fi * 0.785 + 0.2;
      float dist = uRingR * (0.25 + 1.15*uTap);
      vec2 sp = vec2(cos(ang), sin(ang)) * dist;
      vec2 dlt = q - sp;
      float sq = 1.0 - step(0.012, max(abs(dlt.x), abs(dlt.y)));
      col = mix(col, glow, sq * fade);
    }
  }

  gl_FragColor = vec4(col, 1.0);
}
`

export const PIXEL_FISH_VERTEX = /* glsl */ `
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
  vec3 sp = position + n * uOutline * (1.0 - 0.55 * cavity);
  vec4 w = modelMatrix * vec4(sp, 1.0);
  vW = w.xyz;
  vN = mat3(modelMatrix) * n;
  gl_Position = projectionMatrix * viewMatrix * w;
}
`

export const PIXEL_FISH_FRAGMENT = /* glsl */ `
precision highp float;
varying vec3 vP;
varying vec3 vN;
varying float vC;
varying float vK;
varying vec3 vW;
uniform int uMat;
uniform float uOutline;
uniform float uTap;
void main(){
  vec3 N = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  vec3 lit; vec3 shd; vec3 ink; vec3 hi;
  if(uMat == 1){
    lit = vec3(0.91, 0.70, 0.28); shd = vec3(0.62, 0.38, 0.14); ink = vec3(0.10, 0.12, 0.20);
    hi = vec3(1.0, 0.90, 0.55);
  } else if(uMat == 2){
    lit = vec3(0.72, 0.50, 0.32); shd = vec3(0.48, 0.34, 0.24); ink = vec3(0.18, 0.24, 0.32);
    hi = vec3(0.92, 0.95, 0.98);
  } else {
    lit = vec3(0.78, 0.42, 0.22); shd = vec3(0.50, 0.24, 0.14); ink = vec3(0.16, 0.10, 0.08);
    hi = vec3(0.91, 0.68, 0.20);
  }
  if(uOutline > 0.0){
    gl_FragColor = vec4(ink, 1.0);
    return;
  }
  vec3 L = normalize(vec3(-0.40, 0.74, 0.58));
  float ndl = dot(N, L);
  float band = step(0.08, ndl);
  float deep = step(ndl, -0.42);
  vec3 col = mix(shd, lit, band);
  col = mix(col, shd*0.72, deep);
  float spec = step(0.92, dot(N, normalize(L+V)));
  col = mix(col, hi, spec);
  float fres = 1.0 - max(dot(N, V), 0.0);
  col = mix(col, hi, step(0.62, fres)*0.35);
  if(uTap >= 0.0){
    col += hi * exp(-uTap*3.4) * 0.28;
  }
  float cav = clamp(vC, 0.0, 1.0);
  float crease = clamp(vK, 0.0, 1.0);
  col = mix(col, shd * 0.78, step(0.42, crease) * 0.55);
  col = mix(col, ink, step(0.35, cav));
  gl_FragColor = vec4(col, 1.0);
}
`

export const PIXEL_POST_VERTEX = /* glsl */ `
varying vec2 vUv;
void main(){
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`

export const PIXEL_POST_FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tScene;
uniform vec2 uTexel;
uniform float uLevels;
float bayer4(vec2 p){
  vec2 m = mod(floor(p), 4.0);
  int x = int(m.x);
  int y = int(m.y);
  int i = x + y*4;
  float v = 0.0;
  if(i==0) v=0.0; else if(i==1) v=8.0; else if(i==2) v=2.0; else if(i==3) v=10.0;
  else if(i==4) v=12.0; else if(i==5) v=4.0; else if(i==6) v=14.0; else if(i==7) v=6.0;
  else if(i==8) v=3.0; else if(i==9) v=11.0; else if(i==10) v=1.0; else if(i==11) v=9.0;
  else if(i==12) v=15.0; else if(i==13) v=7.0; else if(i==14) v=13.0; else v=5.0;
  return v / 16.0;
}
void main(){
  vec2 uv = (floor(vUv / uTexel) + 0.5) * uTexel;
  vec3 col = texture2D(tScene, uv).rgb;
  vec2 pix = floor(vUv / uTexel);
  float d = bayer4(pix) - 0.5;
  col += d * (1.0 / uLevels) * 0.42;
  col = floor(col * uLevels + 0.5) / uLevels;
  gl_FragColor = vec4(col, 1.0);
}
`
