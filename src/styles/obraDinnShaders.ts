import { PROC_NOISE } from './procCommon'

export const OBRA_BG_FRAGMENT = /* glsl */ `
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
  float y = uv.y;
  vec3 col = mix(vec3(0.42), vec3(0.86), smoothstep(0.12, 0.95, y));
  float x = uv.x * asp;
  float sea = 0.34 + 0.015*sin(x*8.0 + uTime*0.6) + 0.01*sin(x*17.0);
  float water = 1.0 - smoothstep(sea-0.01, sea+0.02, y);
  col = mix(col, vec3(0.28 + 0.08*sin(x*22.0 + uTime)), water);
  float horizon = 0.46;
  col = mix(col, vec3(0.74), smoothstep(horizon-0.01, horizon+0.02, y)*0.0);
  float seaMask = 1.0 - smoothstep(horizon-0.02, horizon+0.01, y);
  col = mix(col, vec3(0.34 + 0.10*sin(x*14.0 + uTime*0.5)), seaMask);
  float hull = 0.28 + 0.08*smoothstep(0.08, 0.5, uv.x)*(1.0-smoothstep(0.5, 0.94, uv.x));
  float ship = (1.0-smoothstep(hull-0.008, hull+0.016, y)) * step(0.10, uv.x) * step(uv.x, 0.92) * seaMask;
  col = mix(col, vec3(0.14), ship);
  float mast = 1.0 - smoothstep(0.003, 0.008, abs(uv.x-0.62));
  mast *= step(0.28, y) * step(y, 0.82);
  col = mix(col, vec3(0.10), mast);
  float sail = step(0.62, uv.x) * step(uv.x, 0.80) * step(0.48, y) * step(y, 0.78);
  sail *= 1.0 - smoothstep(0.0, 0.18, (uv.x-0.62) - (0.78-y)*0.5);
  col = mix(col, vec3(0.86), sail);
  float deck = 1.0 - smoothstep(0.18, 0.24, y);
  col = mix(col, vec3(0.18), deck*0.7);
  float plank = step(0.0, sin(uv.x*asp*28.0)) * deck;
  col = mix(col, vec3(0.10), plank*0.25);
  float rail = 1.0 - smoothstep(0.004, 0.010, abs(y-0.24));
  col = mix(col, vec3(0.08), rail*0.8);

  if(uTap >= 0.0 && uTap < 1.0){
    vec2 q = (uv - uFish) * vec2(asp, 1.0);
    float d = length(q);
    float fade = 1.0 - uTap;
    float rA = uRingR * (0.5 + 1.4*uTap);
    float ring = 1.0 - smoothstep(0.006, 0.014, abs(d-rA));
    col = mix(col, vec3(0.95), ring * fade);
    float rB = rA * 0.78;
    float ringB = 1.0 - smoothstep(0.004, 0.010, abs(d-rB));
    col = mix(col, vec3(0.08), ringB * fade);
  }
  gl_FragColor = vec4(col, 1.0);
}
`

export const OBRA_FISH_FRAGMENT = /* glsl */ `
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
  vec3 L = normalize(vec3(-0.42, 0.70, 0.58));
  float ndl = dot(N, L);
  float lum = clamp(ndl*0.55 + 0.42, 0.0, 1.0);
  lum = mix(lum, lum*lum, 0.25);
  float fres = 1.0 - max(dot(N, V), 0.0);
  lum *= 1.0 - smoothstep(0.55, 0.92, fres)*0.55;
  if(uOutline > 0.0){
    gl_FragColor = vec4(vec3(0.04), 1.0);
    return;
  }
  float cav = clamp(vC, 0.0, 1.0);
  float crease = clamp(vK, 0.0, 1.0);
  lum = mix(lum, lum*0.45, crease);
  lum = mix(lum, 0.08, smoothstep(0.22, 0.58, cav));
  if(uTap >= 0.0){
    lum += exp(-uTap*3.4)*0.18;
  }
  gl_FragColor = vec4(vec3(lum), 1.0);
}
`

export const OBRA_POST_FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D tScene;
uniform vec2 uRes;
uniform float uTime;
uniform float uTap;
uniform vec2 uFish;
uniform float uRingR;
uniform int uMat;
float bayer8(vec2 p){
  vec2 m = mod(floor(p), 8.0);
  int x = int(m.x);
  int y = int(m.y);
  int i = x + y*8;
  float v = 0.0;
  if(i==0) v=0.0; else if(i==1) v=32.0; else if(i==2) v=8.0; else if(i==3) v=40.0;
  else if(i==4) v=2.0; else if(i==5) v=34.0; else if(i==6) v=10.0; else if(i==7) v=42.0;
  else if(i==8) v=48.0; else if(i==9) v=16.0; else if(i==10) v=56.0; else if(i==11) v=24.0;
  else if(i==12) v=50.0; else if(i==13) v=18.0; else if(i==14) v=58.0; else if(i==15) v=26.0;
  else if(i==16) v=12.0; else if(i==17) v=44.0; else if(i==18) v=4.0; else if(i==19) v=36.0;
  else if(i==20) v=14.0; else if(i==21) v=46.0; else if(i==22) v=6.0; else if(i==23) v=38.0;
  else if(i==24) v=60.0; else if(i==25) v=28.0; else if(i==26) v=52.0; else if(i==27) v=20.0;
  else if(i==28) v=62.0; else if(i==29) v=30.0; else if(i==30) v=54.0; else if(i==31) v=22.0;
  else if(i==32) v=3.0; else if(i==33) v=35.0; else if(i==34) v=11.0; else if(i==35) v=43.0;
  else if(i==36) v=1.0; else if(i==37) v=33.0; else if(i==38) v=9.0; else if(i==39) v=41.0;
  else if(i==40) v=51.0; else if(i==41) v=19.0; else if(i==42) v=59.0; else if(i==43) v=27.0;
  else if(i==44) v=49.0; else if(i==45) v=17.0; else if(i==46) v=57.0; else if(i==47) v=25.0;
  else if(i==48) v=15.0; else if(i==49) v=47.0; else if(i==50) v=7.0; else if(i==51) v=39.0;
  else if(i==52) v=13.0; else if(i==53) v=45.0; else if(i==54) v=5.0; else if(i==55) v=37.0;
  else if(i==56) v=63.0; else if(i==57) v=31.0; else if(i==58) v=55.0; else if(i==59) v=23.0;
  else if(i==60) v=61.0; else if(i==61) v=29.0; else if(i==62) v=53.0; else v=21.0;
  return (v + 0.5) / 64.0;
}
void main(){
  vec3 src = texture2D(tScene, vUv).rgb;
  float lum = dot(src, vec3(0.299, 0.587, 0.114));
  lum = clamp((lum - 0.08) * 1.18, 0.0, 1.0);
  vec2 pix = floor(vUv * uRes);
  float bit = step(bayer8(pix), lum);
  vec3 paper = vec3(0.937, 0.937, 0.886);
  vec3 ink = vec3(0.110, 0.118, 0.106);
  if(uMat == 1){
    paper = vec3(1.0, 0.72, 0.28);
    ink = vec3(0.12, 0.06, 0.02);
  } else if(uMat == 2){
    paper = vec3(0.42, 0.95, 0.48);
    ink = vec3(0.02, 0.08, 0.03);
  }
  vec3 col = mix(ink, paper, bit);
  gl_FragColor = vec4(col, 1.0);
}
`
