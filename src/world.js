import * as THREE from 'three';
import { rng, fbm, vnoise, clamp, lerp, sat, smooth, hex, HANDY } from './util.js';
import * as T from './tex.js';
import { Weather } from './weather.js';
import { vanGeo, VANS } from './vans.js';
import { nickHaeuser, nickBruecken } from './nicklhaus.js';
import { roadTex } from './tex.js';
import { nickArt, schneeArt } from './nicklgut.js';
import { ostBau, plattenTex } from './osten.js';
import { inselTexturen, inselBauen, inselBild, GL_INSEL } from './island.js';
import { SUEDPFLANZE } from './suedatlantik.js';
import { wahrBauen } from './wahrzeichen.js';
import { windDrehen } from './nordbau.js';
import { hang, imHaus } from './boden.js';
import { bergwelt, felsAn, netzGeo, netzMat } from './berge.js';

export const LIGHT = {
  morgen: { sun: [0.80, 0.73, 0.64], amb: [0.50, 0.56, 0.65], gnd: [0.32, 0.33, 0.32], over: [0.70, 0.74, 0.80], sky: 'dicht' }, tag: { sun: [0.76, 0.75, 0.72], amb: [0.51, 0.57, 0.65], gnd: [0.34, 0.35, 0.34], over: [0.73, 0.77, 0.82], sky: 'dicht' },
  polar: { sun: [1.08, 0.90, 0.74], amb: [0.52, 0.55, 0.62], gnd: [0.36, 0.35, 0.34], over: [0.68, 0.68, 0.70], sky: 'dicht' },
  abend: { sun: [0.94, 0.70, 0.54], amb: [0.45, 0.49, 0.61], gnd: [0.30, 0.30, 0.31], over: [0.56, 0.59, 0.68], sky: 'dichtA' }, nacht: { sun: [0.05, 0.07, 0.13], amb: [0.13, 0.16, 0.26], gnd: [0.06, 0.07, 0.11], over: [0.135, 0.155, 0.225], sky: 'dichtN' },
};
export const U = {   /* gemeinsame Uniforms */
  uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Vector3() }, uAmb: { value: new THREE.Vector3() }, uGnd: { value: new THREE.Vector3() },
  uFogC: { value: new THREE.Vector3() }, uFog: { value: new THREE.Vector2(50, 400) }, uTime: { value: 0 }, uSky: { value: null }, uSkyA: { value: null }, uSkyB: { value: null }, uSkyK: { value: new THREE.Vector3() },
  uHP: { value: new THREE.Vector3() }, uHD: { value: new THREE.Vector3(0, 0, 1) }, uHS: { value: new THREE.Vector3(1, 0, 0) }, uHI: { value: new THREE.Vector2() }, uCar: { value: new THREE.Vector3() }, uWet: { value: 0 }, uFire: { value: new THREE.Vector4(0, 0, 0, 0) }, uWind: { value: new THREE.Vector3() },
};
export const GL_LIGHT = `
uniform vec3 uHP, uHD, uHS; uniform vec2 uHI; uniform vec4 uFire;
vec3 lamps(vec3 wp){
  vec3 s=vec3(0.0);
  /* Feuerschein */
  if(uFire.w>0.0){ vec3 f=uFire.xyz-wp; float q=dot(f,f); s=vec3(1.0,0.46,0.13)*uFire.w/(0.6+q*0.30)*smoothstep(900.0,100.0,q); }
  if(uHI.x+uHI.y<=0.0) return s;
  for(int i=0;i<2;i++){
    float k=i==0?uHI.x:uHI.y; vec3 p=uHP+uHS*(i==0?0.62:-0.62);
    vec3 l=wp-p; float d=length(l); l/=max(d,0.01); vec3 dir=normalize(uHD+uHS*(i==0?0.05:-0.05));
    float c=dot(l,dir); float a=smoothstep(0.72,0.96,c)*0.42+smoothstep(0.95,0.997,c)*0.38;
    s+=k*a*vec3(1.0,0.95,0.80)*(1.0/(1.0+d*0.018+d*d*0.00042))*smoothstep(0.2,3.0,d);
  }
  return s*0.80;
}`;
export const GL_FOG = `
uniform vec3 uFogC; uniform vec2 uFog; uniform vec3 uSun,uSunC,uSkyK; uniform sampler2D uSkyA,uSkyB;
/* Dunst nimmt die Farbe des Himmels dahinter an, sonst stünden ferne Hänge hell vor den Bergketten */
vec3 himmel(vec3 d){ if(uSkyK.z<0.5) return uFogC; vec2 q=vec2(atan(d.x,d.z)/3.14159265,clamp(asin(clamp(d.y,-1.0,1.0))/1.1,0.004,0.996)); vec3 a=texture2D(uSkyA,q).rgb; if(uSkyK.x>0.01){ vec3 h=texture2D(uSkyB,q).rgb; a=mix(a,h,smoothstep(0.0,1.0,uSkyK.x*1.6-0.6*(1.0-h.g))); } return mix(uFogC,a,smoothstep(-0.17,0.07,d.y)*(1.0-uSkyK.y*(1.0-0.75*smoothstep(0.12,0.75,d.y)))); }
vec3 fogIt(vec3 c, vec3 wp, vec3 cam){ vec3 v=wp-cam; float d=length(v); float f=clamp((d-uFog.x)/(uFog.y-uFog.x),0.0,1.0); f=f*f*(3.0-2.0*f)*0.55+f*0.45; if(f<=0.004) return c; vec3 fc=himmel(v/d)+uSunC*0.16*pow(max(dot(v/d,uSun),0.0),6.0); return mix(c,fc,f); }`;

const VS = `
uniform vec3 uSun,uSunC,uAmb,uGnd,uCar,uWind; uniform float uTime;
varying vec2 vUv; varying vec3 vC; varying vec3 vW;
#ifdef TERRAIN
attribute vec3 color; attribute vec3 mixw; varying vec2 vMix;
#endif
#ifdef ORTHO
varying vec2 vO; varying float vWas;
#endif
#ifdef VFARBE
attribute vec3 farbe;
#endif
#ifdef ROAD
attribute vec3 ruv; varying vec3 vR;
#endif
#ifdef FAN
attribute float phase;
#endif
void main(){
  vec3 p=position; vec3 n=normal;
  #ifdef USE_INSTANCING
  mat4 im=instanceMatrix;
  #ifdef FAN
  vec3 o=im[3].xyz; vec2 a=o.xz-uCar.xz; float dd=length(a); float push=max(0.0,7.5-dd)*0.85*step(-0.2,-abs(o.y-uCar.y)+4.0); p.y+=abs(sin(uTime*(4.0+phase*3.0)+phase*40.0))*0.055*step(0.55,phase)+min(push,1.0)*0.12*abs(sin(uTime*14.0+phase*9.0));
  im[3].xz+=a/max(dd,0.01)*push;
  #endif
  vec4 w=modelMatrix*im*vec4(p,1.0); n=normalize(mat3(im)*n);
  #ifdef PLANT
  #ifndef FAN
  { float q=uv.y*uv.y, ph=im[3].x*0.21+im[3].z*0.17; float hh=length(im[1].xyz)*max(p.y,0.0); w.xyz+=(uWind*(0.55+0.45*sin(uTime*1.9+ph))+vec3(sin(uTime*2.7+ph*2.3),0.0,cos(uTime*2.2+ph))*(0.10+0.5*uWind.y))*q*min(hh,9.0)*0.045*vec3(1.0,0.0,1.0); }
  #endif
  #endif
  #else
  vec4 w=modelMatrix*vec4(p,1.0);
  #endif
  #ifdef FERN
  w.y-=2.0+60.0*(1.0-smoothstep(690.0,870.0,distance(w.xz,cameraPosition.xz)));
  #endif
  float l=max(dot(n,uSun),0.0);
  #ifdef PLANT
  #ifdef FAN
  vC=uAmb*0.90+uSunC*0.50;
  #else
  vC=uAmb*0.92+uSunC*(0.40+0.45*uv.y);
  #endif
  #else
  vC=mix(uGnd,uAmb,n.y*0.5+0.5)+uSunC*l;
  #endif
  #ifdef TERRAIN
  vC=(mix(uGnd,uAmb,n.y*0.5+0.5)*(1.0-0.42*mixw.z)+uSunC*l*(1.0-min(1.0,mixw.z*1.75)))
  #ifdef ORTHO
  ; vWas=color.z-1.0; vO=color.xy;
  #else
  *color;
  #endif
  vMix=mixw.xy;
  #endif
  #ifdef VFARBE
  vC*=farbe;
  #endif
  #ifdef USE_INSTANCING_COLOR
  vC*=instanceColor;
  #endif
  #ifdef ROAD
  vR=ruv;
  #endif
  vUv=uv;
  #ifdef FAN
  vUv.x=(uv.x+floor(fract(phase*7.31)*8.0))/8.0;
  #endif
  vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;
}`;
const FS = `
varying vec2 vUv; varying vec3 vC; varying vec3 vW; uniform sampler2D map;
${GL_LIGHT}
${GL_FOG}
#ifdef TERRAIN
uniform sampler2D mapB,mapC; varying vec2 vMix; uniform float uWet;
#endif
#ifdef ORTHO
uniform sampler2D ortho,wmap,road3,fernT; varying vec2 vO; varying float vWas; uniform float uTime; uniform vec3 uAmb;
#ifndef ROAD
uniform sampler2D uSky;
#endif
#endif
#ifdef ROAD
uniform sampler2D road1,road2; varying vec3 vR; uniform sampler2D uSky;
#endif
void main(){
  #ifdef FERN
  if(distance(vW.xz,cameraPosition.xz)<float(FERN)) discard;
  #endif
  vec4 t=texture2D(map,vUv);
  #ifdef CUT
  if(t.a<0.42) discard; t.rgb/=t.a;
  #endif
  vec3 c=t.rgb;
  #if defined(INSEL)${GL_INSEL}
  #elif defined(ORTHO) && defined(FELS)
  { vec3 o=min(texture2D(ortho,vO).rgb*vec3(1.17,1.18,1.20),vec3(0.97)); float di=distance(vW,cameraPosition), dg=dot(t.rgb,vec3(0.33,0.5,0.17))/0.93; vec3 fe=mix(texture2D(mapC,vUv*0.55,2.5).rgb,texture2D(mapC,vUv*0.21,2.0).rgb,0.5)*texture2D(mapC,vUv*0.093,1.5).g*1.75;
    float f=clamp(max(vMix.y,1.0-smoothstep(0.50,0.72,o.g)),0.0,1.0)*(1.0-smoothstep(150.0,650.0,di)); c=mix(max(o,vec3(0.74,0.79,0.85)*(1.0-smoothstep(150.0,650.0,di)))*mix(dg,1.0,smoothstep(25.0,140.0,di)*0.75),fe*clamp(o.g*1.35,0.75,1.15),f); }
  #elif defined(ORTHO) && defined(SCHNEE)
  { vec3 o=min(texture2D(ortho,vO).rgb*vec3(1.16,1.17,1.19),vec3(0.97)); float di=distance(vW,cameraPosition); o=mix(max(o,vec3(0.79,0.835,0.89)*(0.80+0.5*clamp(o.g,0.2,0.6))),o,smoothstep(70.0,420.0,di)); float dg=dot(t.rgb,vec3(0.33,0.5,0.17))/0.93;
    c=mix(o*mix(dg,1.0,smoothstep(25.0,140.0,di)*0.75),texture2D(mapB,vUv*1.13).rgb*0.94,vMix.x*(1.0-smoothstep(90.0,260.0,di))); }
  #elif defined(ORTHO) && defined(KALK)
  { vec3 o=texture2D(ortho,vO).rgb; float di=distance(vW,cameraPosition), na=1.0-smoothstep(40.0,420.0,di), fn=1.0-smoothstep(10.0,70.0,di), we=smoothstep(0.68,0.80,o.g), gr=smoothstep(0.012,0.055,o.g-max(o.r*0.985,o.b))*(1.0-we);
    /* Wände im Schatten des Flugs nicht schwarz lassen */ { float ol=dot(o,vec3(0.3,0.59,0.11)), wa=(1.0-smoothstep(0.64,0.82,abs(normalize(cross(dFdx(vW),dFdy(vW))).y)))*smoothstep(120.0,400.0,di); o=mix(o,vec3(1.02,1.0,0.965)*(0.21+0.60*ol),wa*0.85); }
    float a=texture2D(mapC,vUv*0.093,1.0).g/0.60, b=texture2D(mapC,vUv*0.41).g/0.60, d=texture2D(mapC,vUv.yx*2.3).g/0.60, w=1.0-we*0.75;
    /* Schutt: helle und dunkle Steine in mehreren Größen, aus dem Grasbild nur die Helligkeit */
    float s1=dot(t.rgb,vec3(0.33,0.5,0.17))/0.40, s2=dot(texture2D(map,vUv.yx*0.31).rgb,vec3(0.33,0.5,0.17))/0.40, s3=dot(texture2D(map,vUv*2.7).rgb,vec3(0.33,0.5,0.17))/0.40;
    float k=mix(1.0,a,na*0.45*w)*mix(1.0,b,na*(0.15+0.50*vMix.y)*w)*mix(1.0,d,fn*(0.10+0.35*vMix.y)*w)*mix(1.0,s1*s1,na*0.62*w)*mix(1.0,s2,na*0.60*w)*mix(1.0,s3*s3,fn*0.55*w);
    c=mix(mix(o*vec3(0.90,0.865,0.81),o*1.2,we)*k,mix(o*1.15,t.rgb*0.85,0.45*na),gr*0.85); }
  #elif defined(ORTHO)
  { vec3 o=texture2D(ortho,vO).rgb; float ol=dot(o,vec3(0.3,0.59,0.11)); float os=(max(o.r,max(o.g,o.b))-min(o.r,min(o.g,o.b)))/max(ol,0.08);
    #ifdef SEE
    /* Kalkwände und Schuttreißen über dem Bergwald: grau statt Ackerbraun, Schatten nicht blaugrün */
    float hc=smoothstep(60.0,220.0,vW.y), wa=(1.0-smoothstep(0.66,0.82,abs(normalize(cross(dFdx(vW),dFdy(vW))).y)))*hc, sr=smoothstep(0.24,0.36,ol)*(1.0-smoothstep(0.30,0.50,os))*hc; vec3 fe=vec3(1.03,1.0,0.955)*(0.13+0.62*ol);
    #endif
    float ok=smoothstep(0.26,0.42,ol)*(1.0-smoothstep(0.42,0.66,os));
    #ifdef ALM
    /* helle Wiesenstreifen nicht mintgrün, Waldboden moosig */
    ok*=vMix.y; o*=mix(ol>0.22?(0.22+0.30*(ol-0.22))/ol:1.0,1.0,vMix.y)*mix(vec3(1.03,1.0,0.80),vec3(1.0),vMix.y);
    #endif
    #ifdef OST
    ok*=vMix.y; o*=ol>0.24?(0.24+0.34*(ol-0.24))/ol:1.0;
    #endif
    o=mix(o*vec3(mix(1.0,0.84,smoothstep(0.25,0.5,os)),1.0,1.0),mix((0.17+0.34*ol)*vec3(1.17,0.95,0.71),(0.13+0.32*ol)*vec3(1.0,0.99,0.95),vMix.y),ok)*1.5;
    #ifdef SEE
    o=mix(o,fe*1.35,max(wa*0.9,sr));
    #endif
    float di=distance(vW,cameraPosition); float dg=dot(t.rgb,vec3(0.33,0.5,0.17))/0.40; float g2=dot(texture2D(map,vUv*0.19).rgb,vec3(0.33,0.5,0.17))/0.40;
    float kk=mix(dg,1.0,smoothstep(25.0,140.0,di)*0.75)*mix(g2,1.0,0.55); vec3 wb=texture2D(mapB,vUv*1.13).rgb; 
    #ifdef ALM
    c=mix(o*kk,wb*vec3(0.80,0.98,0.72),vMix.x*0.72*(1.0-smoothstep(80.0,240.0,di))); }
    #else
    c=mix(o*kk,wb,vMix.x*(1.0-smoothstep(120.0,300.0,di))); }
    #endif
  #elif defined(TERRAIN)
  c=mix(c,texture2D(mapB,vUv*1.13).rgb,vMix.x); c=mix(c,texture2D(mapC,vUv*0.7).rgb,vMix.y);
  #endif
  #ifdef TERRAIN
  c*=1.0-0.13*uWet;
  #endif
  vec3 lit=vC+lamps(vW);
  #ifdef ROAD
  vec4 a=texture2D(road1,vR.xy), b=texture2D(road2,vR.xy); vec4 r=mix(a,b,min(vR.z,1.0));
  #ifdef ORTHO
  if(vR.z>1.001) r=mix(r,texture2D(road3,vR.xy),smoothstep(0.35,0.65,vR.z-1.0));
  #endif
  c=mix(c,r.rgb*(1.0-0.32*uWet),r.a);
  #endif
  c*=lit;
  #ifdef SCHNEE
  c=mix(c,vec3(0.70)+0.28*(1.0-exp(-(c-0.70)/0.42)),step(vec3(0.70),c));
  #endif
  #ifdef ROAD
  if(uWet>0.0){ vec3 e=normalize(vW-cameraPosition); float g=uWet*r.a*(0.10+0.55*pow(1.0-abs(e.y),5.0))*(0.35+0.65*smoothstep(0.45,0.25,r.g)); c=mix(c,uFogC*1.02,clamp(g,0.0,0.6)); }
  #endif
  #ifdef ORTHO
  if(vWas>0.01){ vec2 n=texture2D(wmap,vW.xz*0.05+vec2(uTime*0.012,uTime*0.008)).rg+texture2D(wmap,vW.xz*0.11-vec2(uTime*0.014,0.0)).rg-0.75; vec3 v=normalize(vW-cameraPosition); float fe=1.0-smoothstep(60.0,420.0,distance(vW,cameraPosition))*0.75; vec3 r=vec3(v.x+n.x*0.22*fe,abs(v.y)+0.02,v.z+n.y*0.22*fe); vec3 sk=texture2D(uSky,vec2(atan(r.x,r.z)/3.14159,clamp(asin(clamp(normalize(r).y,0.0,1.0))/1.1,0.01,0.98))).rgb;
    #ifdef SEE
    vec3 g=texture2D(ortho,vO).rgb*vec3(1.05,1.35,1.35)*
    #else
    
    #ifdef INSEL
    vec3 g=texture2D(ortho,vO).rgb
    #else
    vec3 g=mix(vec3(0.13,0.17,0.15),texture2D(ortho,vO).rgb,0.35)
    #endif
    *
    #endif
      (uAmb*1.3+uSunC*0.25); c=mix(c,mix(g,sk,
    #ifdef INSEL
    0.10+0.55*pow(1.0-abs(v.y),4.0)
    #else
    0.16+0.62*pow(1.0-abs(v.y),3.0)
    #endif
    )+lamps(vW)*0.12,smoothstep(0.35,0.62,vWas)); }
  #endif
  gl_FragColor=vec4(fogIt(c,vW,cameraPosition),1.0);
}`;
/* Bodenart im Luftbild */
export const boden = st => (st.nick.insel ? ['INSEL'] : st.schnee ? (st.nick.berg ? ['SCHNEE', 'FELS'] : ['SCHNEE']) : st.nick.kalk ? ['KALK'] : st.nick.kies ? ['SEE'] : st.nick.lungau ? ['ALM'] : []);
export function mat(def, tex, o = {}) {
  const u = { ...U }; for (const k in tex) u[k] = { value: tex[k] };
  return new THREE.ShaderMaterial({ defines: Object.fromEntries(def.map(d => [d, 1])), uniforms: u, vertexShader: VS, fragmentShader: FS, side: o.side ?? THREE.FrontSide, polygonOffset: !!o.po, polygonOffsetFactor: o.po || 0, polygonOffsetUnits: o.po || 0 });
}

/* Quadersammler mit Ausschnitten aus dem Bauteilbogen */
export class Geo {
  constructor() { this.p = []; this.n = []; this.u = []; this.i = []; }
  uv(k) { const r = T.ATLAS[k], S = T.ATLAS.size; return [(r[0] + 0.6) / S, 1 - (r[1] + r[3] - 0.6) / S, (r[0] + r[2] - 0.6) / S, 1 - (r[1] + 0.6) / S]; }
  quad(a, b, c, d, k, rx = 1, uvs) {
    const q = this.p.length / 3, e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]; let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const l = Math.hypot(...n) || 1; n = n.map(v => v / l);
    const r = uvs || this.uv(k); this.p.push(...a, ...b, ...c, ...d); for (let j = 0; j < 4; j++) this.n.push(...n); const x1 = r[0] + (r[2] - r[0]) * rx; this.u.push(r[0], r[1], x1, r[1], x1, r[3], r[0], r[3]); this.i.push(q, q + 1, q + 2, q, q + 2, q + 3); return this;
  }
  tri(a, b, c, k) { return this.quad(a, b, c, c, k); }
  box(x0, y0, z0, x1, y1, z1, k, top, end) {
    top = top || k; end = end || k;
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], end); this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], end);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], k); this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], k); this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top); return this;
  }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(this.i); return g; }
}
function crossed(w, h, n = 2, sink = 0.05) {
  const p = [], nn = [], u = [], ix = []; for (let k = 0; k < n; k++) { const a = k * Math.PI / n, c = Math.cos(a) * w / 2, s = Math.sin(a) * w / 2, q = p.length / 3; p.push(-c, -sink, -s, c, -sink, s, c, h, s, -c, h, -s); for (let j = 0; j < 4; j++) nn.push(0, 1, 0); u.push(0, 0, 1, 0, 1, 1, 0, 1); ix.push(q, q + 1, q + 2, q, q + 2, q + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); return g;
}
/* Pflanzenflächen dem Hang anschmiegen: Fuß folgt dem Boden, Stämme bleiben senkrecht */
const neigen = (M, [gx, gz]) => { const e = M.elements; e[1] += gx * e[0] + gz * e[2]; e[9] += gx * e[8] + gz * e[10]; };
/* breite Baumreihe: Gefälle entlang der Fläche und so tief, dass kein Rand schwebt */
const reihe = (st, M, w, flach) => { const e = M.elements, H = [], R = flach ? [[e[0], e[2]]] : [[e[0], e[2]], [e[8], e[10]]]; let sink = 0; for (const [cx, cz] of R) { const l = Math.hypot(cx, cz) || 1, ux = cx / l, uz = cz / l, r = w * l / 2, y = [-1, -0.5, 0, 0.5, 1].map(t => st.gridT(e[12] + ux * r * t, e[14] + uz * r * t)), g = (y[4] - y[0]) / (2 * r); H.push(g * l); y.forEach((v, i) => { sink = Math.min(sink, v - (y[2] + g * r * (i / 2 - 1))); }); } e[1] += H[0]; if (!flach) e[9] += H[1]; e[13] += Math.max(-3.5, sink); };
function fanGeo() { const w = 0.604, h = 2.208, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-w, 0, 0.02, w, 0, 0.02, w, h, 0.02, -w, h, 0.02, w, 0, -0.02, -w, 0, -0.02, -w, h, -0.02, w, h, -0.02], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(8).fill([0, 1, 0]).flat(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0.502, 1, 0.502, 1, 1, 0, 1, 0, 0.002, 1, 0.002, 1, 0.498, 0, 0.498], 2)); g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]); return g; }
const PLANT = { fichte: [5.0, 10.5], laerche: [5.2, 11], fichteS: [5.0, 10.5], kiefer: [5.4, 11], birke: [5.8, 9.4], birkeS: [5.6, 9.2], eiche: [8.8, 9.6], linde: [8.6, 10.6],  olive: [6.6, 6.0], pinie: [8.6, 8.8], zypresse: [2.5, 9.2], busch: [2.4, 1.6], buschS: [2.2, 1.5], farn: [1.7, 0.95], gras: [1.25, 0.6], weideros: [1.0, 1.15], wollgras: [0.9, 0.6], ...SUEDPFLANZE };

function houseGeo(th, v) {
  const g = new Geo(), w = 4.2, l = 5.6, h = th === 'sued' ? 4.4 : 2.9, r = th === 'sued' ? 1.2 : th === 'moor' ? 2.0 : 2.5, a = v ? 'wandB' : 'wandA', o = 0.45, y0 = -1.4;
  const wl = (A, B) => { g.quad([A[0], y0, A[1]], [B[0], y0, B[1]], [B[0], 0, B[1]], [A[0], 0, A[1]], 'mauer'); g.quad([A[0], 0, A[1]], [B[0], 0, B[1]], [B[0], h, B[1]], [A[0], h, A[1]], a); };
  wl([-w, l], [w, l]); wl([w, -l], [-w, -l]); wl([w, l], [w, -l]); wl([-w, -l], [-w, l]);
  g.quad([-w, h, l], [w, h, l], [0, h + r, l], [0, h + r, l], 'wandB', 1, g.uv(th === 'sued' || th === 'moor' ? 'mauer' : 'brett')); g.quad([w, h, -l], [-w, h, -l], [0, h + r, -l], [0, h + r, -l], 'wandB', 1, g.uv(th === 'sued' || th === 'moor' ? 'mauer' : 'brett'));
  const e = o * r / w; g.quad([w + o, h - e, l + o], [w + o, h - e, -l - o], [0, h + r, -l - o], [0, h + r, l + o], 'dach'); g.quad([-w - o, h - e, -l - o], [-w - o, h - e, l + o], [0, h + r, l + o], [0, h + r, -l - o], 'dach');
  g.quad([-w - o, h - e - 0.02, l + o], [0, h + r - 0.02, l + o], [0, h + r - 0.02, -l - o], [-w - o, h - e - 0.02, -l - o], 'dunkel'); g.quad([w + o, h - e - 0.02, -l - o], [0, h + r - 0.02, -l - o], [0, h + r - 0.02, l + o], [w + o, h - e - 0.02, l + o], 'dunkel');
  g.quad([w + 0.03, 0, 0.7], [w + 0.03, 0, -0.7], [w + 0.03, 2.1, -0.7], [w + 0.03, 2.1, 0.7], 'tuer'); g.box(1.2, h + r * 0.3, -2.6, 1.9, h + r + 0.7, -1.9, 'mauer', 'dunkel'); return g.build();
}
function rockGeo(seed) {
  const R = rng(seed), g = new THREE.IcosahedronGeometry(0.72, 1), p = g.attributes.position, m = new Map();
  for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(2)).join(); if (!m.has(k)) m.set(k, R.range(0.72, 1.18)); const s = m.get(k); p.setXYZ(i, p.getX(i) * s * 1.1, p.getY(i) * s * 0.78 + 0.18, p.getZ(i) * s); }
  g.computeVertexNormals(); const u = g.attributes.uv, r = T.ATLAS.fels, S = 512; for (let i = 0; i < u.count; i++) { const a = p.getX(i) + p.getZ(i), y = p.getY(i); u.setXY(i, (r[0] + 6 + (a + 1.6) / 3.2 * (r[2] - 12)) / S, 1 - (r[1] + 6 + (0.95 - y) / 1.5 * (r[3] - 12)) / S); } return g;
}
const GEOS = {
  arrow: v => { const g = new Geo(); g.box(-0.05, -0.2, -0.05, 0.05, 1.0, 0.05, 'dunkel'); g.quad([-0.62, 0.55, 0.06], [0.62, 0.55, 0.06], [0.62, 1.3, 0.06], [-0.62, 1.3, 0.06], v ? 'pfeilR' : 'pfeilL'); g.quad([0.62, 0.55, 0.05], [-0.62, 0.55, 0.05], [-0.62, 1.3, 0.05], [0.62, 1.3, 0.05], 'brett'); return g.build(); },
  board: () => { const g = new Geo(); g.box(-0.05, -0.2, -0.05, 0.05, 1.0, 0.05, 'dunkel'); g.quad([0.55, 0.7, -0.06], [-0.55, 0.7, -0.06], [-0.55, 1.55, -0.06], [0.55, 1.55, -0.06], 'tafel'); g.quad([-0.55, 0.7, -0.05], [0.55, 0.7, -0.05], [0.55, 1.55, -0.05], [-0.55, 1.55, -0.05], 'brett'); return g.build(); },
  bale: () => { const g = new Geo(); g.box(-0.62, -0.05, -0.45, 0.62, 0.95, 0.45, 'heu'); return g.build(); },
  holz: () => { const g = new Geo(); g.box(-1.1, -0.3, -2.2, 1.1, 1.25, 2.2, 'holz', 'holz', 'enden'); return g.build(); },
  mast: () => { const g = new Geo(); g.box(-0.09, -0.6, -0.09, 0.09, 8.2, 0.09, 'holz'); g.box(-0.95, 7.35, -0.07, 0.95, 7.5, 0.07, 'holz'); for (const x of [-0.85, 0, 0.85]) g.box(x - 0.05, 7.5, -0.05, x + 0.05, 7.72, 0.05, 'weiss'); return g.build(); }, pfosten: () => {
      let g = new Geo();
      return (
        g.box(-0.06, -0.3, -0.05, 0.06, 0.98, 0.05, "weiss"),
        g.box(-0.063, 0.62, -0.053, 0.063, 0.84, 0.053, "dunkel"),
        g.box(-0.03, 0.66, -0.058, 0.03, 0.8, 0.058, "weiss"),
        g.build()
      );
    }, 
  /* Schneestangen an der Winterstraße */
  stange: () => { const g = new Geo(); g.box(-0.028, -0.4, -0.028, 0.028, 2.15, 0.028, 'holz'); g.box(-0.031, 1.75, -0.031, 0.031, 2.05, 0.031, 'band'); return g.build(); },
};
/* Punkt im Maß eines Aufbaus auf die Karte umrechnen, Bodenhöhe relativ zum Aufbau */
const grund = (st, p) => (a, b) => st.height(p.x + a * Math.cos(p.ry) + b * Math.sin(p.ry), p.z - a * Math.sin(p.ry) + b * Math.cos(p.ry), -1) - p.y;
/* Zelt: jede Stange und jedes Tischbein reicht bis zum Boden */
const zeltGeo = (st, p) => {
  const g = new Geo(), G = grund(st, p), w = 2.2, l = 2.6, E = [[-w, -l], [-w, l], [w, -l], [w, l]].map(([x, z]) => [x, z, G(x, z)]), h = Math.max(...E.map(e => e[2]), G(0, 0)) + 2.2;
  g.quad([w, h, l], [w, h, -l], [0, h + 1.1, -l], [0, h + 1.1, l], 'plane'); g.quad([-w, h, -l], [-w, h, l], [0, h + 1.1, l], [0, h + 1.1, -l], 'plane'); g.quad([w, h, -l], [w, h, l], [0, h + 1.1, l], [0, h + 1.1, -l], 'dunkel'); g.quad([-w, h, l], [-w, h, -l], [0, h + 1.1, -l], [0, h + 1.1, l], 'dunkel'); g.quad([-w, h, l], [w, h, l], [0, h + 1.1, l], [0, h + 1.1, l], 'plane'); g.quad([w, h, -l], [-w, h, -l], [0, h + 1.1, -l], [0, h + 1.1, -l], 'plane');
  for (const [x, z, y] of E) g.box(x - 0.05, y - 0.3, z - 0.05, x + 0.05, h, z + 0.05, 'metall');
  const B = [[-1.3, -0.42], [-1.3, 0.42], [1.3, -0.42], [1.3, 0.42]].map(([x, z]) => [x, z, G(x, z)]), t = Math.max(...B.map(e => e[2]), G(0, 0)) + 0.72;
  for (const [x, z, y] of B) g.box(x - 0.03, y - 0.2, z - 0.03, x + 0.03, t, z + 0.03, 'metall'); for (const x of [-1.3, 1.3]) g.box(x - 0.02, t - 0.3, -0.42, x + 0.02, t - 0.25, 0.42, 'metall');
  g.box(-1.4, t, -0.5, 1.4, t + 0.06, 0.5, 'weiss'); g.quad([-1.4, t, 0.5], [-1.4, t, -0.5], [1.4, t, -0.5], [1.4, t, 0.5], 'dunkel'); g.box(-0.5, t + 0.06, -0.2, 0.3, t + 0.38, 0.25, 'dunkel'); return g.build();
};
/* Fahrzeug auf alle vier Räder stellen */
const stellen = (st, p, M) => {
  const G = grund(st, p), vl = G(0.8, 1.2), vr = G(-0.8, 1.2), hl = G(0.8, -1.2), hr = G(-0.8, -1.2), X = new THREE.Vector3(1.6, (vl + hl - vr - hr) / 2, 0).normalize(), Z = new THREE.Vector3(0, (vl + vr - hl - hr) / 2, 2.4).normalize(), Y = new THREE.Vector3().crossVectors(Z, X).normalize(); X.crossVectors(Y, Z);
  M.multiply(new THREE.Matrix4().makeBasis(X, Y, Z)); M.elements[13] += (vl + vr + hl + hr) / 4;
};
const bande = k => () => { const g = new Geo(), r = g.uv(k), m = r[0] + (r[2] - r[0]) * (k === 'bandeB' ? 0.42 : 0.03), e = [m, r[1] + 0.022, m + 0.002, r[1] + 0.03]; for (const s of [1, -1]) { const z = 0.04 * s, q = (y0, y1, uv) => s > 0 ? g.quad([0, y0, z], [1, y0, z], [1, y1, z], [0, y1, z], k, 1, uv) : g.quad([1, y0, z], [0, y0, z], [0, y1, z], [1, y1, z], k, 1, uv); q(0.42, 1.05); q(-0.4, 0.42, e); } g.quad([0, 1.05, 0.04], [1, 1.05, 0.04], [1, 1.05, -0.04], [0, 1.05, -0.04], 'weiss'); g.box(-0.012, -0.4, -0.07, 0.012, 1.10, 0.07, 'metall'); return g.build(); };
const WALLG = {
  bandeA: bande('bandeA'), bandeB: bande('bandeB'),
  mauer: () => { const g = new Geo(); g.quad([0, -0.7, 0.24], [1, -0.7, 0.24], [1, 0.85, 0.17], [0, 0.85, 0.17], 'mauer'); g.quad([1, -0.7, -0.24], [0, -0.7, -0.24], [0, 0.85, -0.17], [1, 0.85, -0.17], 'mauer'); g.quad([0, 0.85, 0.17], [1, 0.85, 0.17], [1, 0.85, -0.17], [0, 0.85, -0.17], 'mauer', 1, (r => [r[0], r[3] - 0.026, r[2], r[3]])(g.uv('mauer'))); g.quad([1, -0.7, 0.24], [1, -0.7, -0.24], [1, 0.85, -0.17], [1, 0.85, 0.17], 'mauer', 0.2); g.quad([0, -0.7, -0.24], [0, -0.7, 0.24], [0, 0.85, 0.17], [0, 0.85, -0.17], 'mauer', 0.2); return g.build(); },
  planke: () => { const g = new Geo(); for (const s of [1, -1]) { const q = (a, b) => s > 0 ? g.quad([0, a, 0.05], [1, a, 0.05], [1, b, 0.05], [0, b, 0.05], 'metall') : g.quad([1, a, -0.05], [0, a, -0.05], [0, b, -0.05], [1, b, -0.05], 'metall'); q(0.36, 0.70); } g.quad([0, 0.7, 0.05], [1, 0.7, 0.05], [1, 0.7, -0.05], [0, 0.7, -0.05], 'metall'); g.box(0.10, -0.5, -0.09, 0.125, 0.62, 0.0, 'dunkel'); return g.build(); },
  gelaender: () => { const g = new Geo(); for (const y of [0.12, 0.98]) g.box(0, y, -0.035, 1, y + 0.07, 0.035, 'metall'); for (let k = 0; k < 16; k++) g.box(k / 16 + 0.028, 0.15, -0.012, k / 16 + 0.032, 1.0, 0.012, 'metall'); g.box(0, -0.35, -0.05, 0.016, 1.08, 0.05, 'metall'); return g.build(); },
  zaun: () => { const g = new Geo(); g.box(0.0, -0.5, -0.06, 0.03, 1.05, 0.06, 'holz'); g.box(0.5, -0.5, -0.06, 0.53, 1.05, 0.06, 'holz'); for (const y of [0.42, 0.82]) g.box(0, y, 0.06, 1, y + 0.12, 0.10, 'brett'); return g.build(); },
};

export class World {
  constructor(st, texCache) {
    this.st = st; this.group = new THREE.Group(); this.meshes = []; this.inst = new Map(); this.debris = []; this.time = 0;
    this.licht();
    this.initTex(texCache); this.weather = new Weather(st, st.wxKind || 'klar'); this.buildSky(); this.buildTerrain(); this.buildStrip(); this.buildProps(); this.buildWalls(); this.buildWires(); if (st.geo) nickHaeuser(this); if (st.nick?.ost) ostBau(this); if (st.nick?.pan) bergwelt(this); if (st.nick?.foto) wahrBauen(this); this.buildKontakt(); this.buildWater(); this.buildFx(); if (st.nick?.insel) inselBauen(this);
  }
  licht() {
    const st = this.st, L = (this.L = LIGHT[st.def.tod]), sd = st.tod.sun, sl = Math.hypot(...sd);
    U.uSun.value.set(sd[0] / sl, sd[1] / sl, sd[2] / sl); U.uSunC.value.set(...L.sun); U.uAmb.value.set(...L.amb); U.uGnd.value.set(...L.gnd); U.uFog.value.set(...st.tod.fog); U.uWet.value = 0;
  }
  /* andere Tageszeit: neues Licht, neuer Himmel */
  zeit() {
    this.licht();
    this.group.remove(this.sky);
    for (const q of [this.sky.geometry, this.sky.material, this.sky1.t, this.sky2.t]) q.dispose();
    this.buildSky();
  }
  initTex(cache) {
    if (this.st.nick?.insel) return inselTexturen(this, cache);
    const th = this.st.theme, get = (k, f) => cache[k] || (cache[k] = f());
    const G = { wald: [0x5c7c44, 0x4d703c, 0x708a52, 0x7e8c5c], sued: [0x949a6e, 0x80895a, 0xaaa884, 0x6d7a50], moor: [0x68764e, 0x566742, 0x7a7c5c, 0x5a5648], schnee: [0xe9f0f8, 0xdde7f2, 0xf5f9fd, 0xcfdcea], bayern: [0x687740, 0x577039, 0x7c8d4d, 0x859646], zone: [0x6c7648, 0x5c6e3e, 0x86895a, 0x7c8650], tundra: [0x737549, 0x656e40, 0x8b8356, 0x7d7a5a] }[th];
    const F = { wald: [0x5f5e4a, 0x4e6040, 0x6b6450, 0x454a36], sued: [0x968c74, 0x807a5e, 0xa89c86, 0x68644e], moor: [0x5e5848, 0x4b473a, 0x6e6654, 0x3e3a30], schnee: [0xdce6f0, 0xeef3f9, 0xc9d6e4, 0x9a948c], bayern: [0x5a4b30, 0x4a4526, 0x675a36, 0x434530], zone: [0x6a5c40, 0x565032, 0x7a6c4a, 0x474a30], tundra: [0x5f5a40, 0x55583a, 0x6d6448, 0x4a4a34] }[th];
    this.tx = { g: get('g' + th, () => th === 'schnee' ? T.floorTex([...G, 0xc2d0e0], 5) : T.grassTex(G, 3)), f: get('f' + th, () => T.floorTex(F, 7)), r: get('r' + th, () => T.rockTex({ wald: 0x86847b, sued: 0xa89c8a, moor: 0x73746a, schnee: 0x8f97a3 , bayern: 11050122, zone: 0xa69f92, tundra: 0x8d8b86 }[th], 9)) };
    const kg = this.st.nick?.kalk || this.st.nick?.kies ? 'kalk' : this.st.rally.surf; this.road = [get('s' + kg, () => T.roadTex(kg, 21)), this.st.geo
            ? get(this.st.nick.risse ? "sasphalt" : "sasphaltL", () => roadTex(this.st.nick.risse ? "asphalt" : "asphaltL", 22))
            : get('s' + (this.st.rally.alt || this.st.rally.surf), () => T.roadTex(this.st.rally.alt || this.st.rally.surf, 22))];
    if (this.st.geo) this.ortho = () => ({ ortho: this.st.nick.tex(), wmap: get('wasser', () => T.waterTex()), road3: this.st.nick.platten ? get('splatten', plattenTex) : get('spflaster', () => roadTex('pflaster', 23)) });
    this.atlas = get('a' + th, () => T.toTex(T.atlasCanvas(th), { aniso: 8 }));
    const kinds = { wald: ['fichte', 'kiefer', 'birke', 'busch', 'farn', 'gras'], sued: ['zypresse', 'olive', 'pinie', 'busch', 'farn', 'gras'], moor: ['kiefer', 'eiche', 'birke', 'busch', 'farn', 'gras'], bayern: ["fichte", "kiefer", "linde", "eiche", "birke", "busch", "farn", "gras"], zone: ["kiefer", "birke", "linde", "eiche", "fichte", "busch", "farn", "gras"], tundra: ["birke", "fichte", "kiefer", "busch", "farn", "gras", "weideros", "wollgras"],  schnee: ['fichteS', 'birkeS', 'buschS'] }[th];
    if (this.st.nick?.lungau && !this.st.schnee) kinds.push('laerche'); this.plants = {}; for (const k of kinds) this.plants[k] = [0, 1].map(v => get('p' + k + v, () => T.toTex(T.plantCanvas(k, 31 + v * 17), { pre: 1, clampS: 1, clampT: 1 })));
    this.plants.gruppe = [0, 1].map(v => get('gr' + (this.st.nick?.lungau && !this.st.schnee ? this.st.nick.gruppe || 'alpen' : th) + v, () => T.toTex(T.groupCanvas(this.st.nick?.lungau && !this.st.schnee ? this.st.nick.gruppe || 'alpen' : th, 51 + v * 9), { pre: 1, clampS: 1, clampT: 1 }))); this.fanT = get('fan', () => T.toTex(T.fanCanvas(8), { pre: 1, clampS: 1, clampT: 1 }));
    this.puff = get('puff', () => T.puffTex());
  }
  buildSky() {
    const st = this.st, th = st.nick?.insel ? 'insel' : st.nick?.norden ? 'flach' : st.theme, s = T.skyCanvas(th, st.def.tod, st.def.seed % 91 + 3, st.nick?.pan), t = T.toTex(s.c, { clampT: 1, nomip: 1 }); const s2 = T.skyCanvas(th, st.theme === 'schnee' && !st.tod.night ? 'dichtS' : this.L.sky, st.def.seed % 77 + 5, st.nick?.pan), t2 = T.toTex(s2.c, { clampT: 1, nomip: 1 }); this.sky1 = { t, s }; this.sky2 = { t: t2, s: s2 }; this.skyU = { over: { value: 0 }, flash: { value: 0 }, off: { value: 0 }, mist: { value: 0 } }; this.skyInfo = s; U.uSky.value = U.uSkyA.value = t; U.uSkyB.value = t2; U.uSkyK.value.z = 1; U.uFogC.value.set(...s.hor);
    const N = 32, E = [-0.5, -0.03, 0.0, 0.10, 0.2, 0.34, 0.5, 0.75, 1.05, 1.57], p = [], u = [], ix = [];
    E.forEach((e, j) => { for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2; p.push(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); u.push(i / N * 2, clamp(e / 1.1, 0.004, 0.996)); } }); for (let j = 0; j < E.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix);
    const m = new THREE.ShaderMaterial({ uniforms: { map: { value: t }, map2: { value: t2 }, uOver: this.skyU.over, uFlash: this.skyU.flash, uOff: this.skyU.off, uMist: this.skyU.mist, uFogC: U.uFogC, uSun: U.uSun, uSunC: U.uSunC }, side: THREE.DoubleSide, depthWrite: false, depthTest: false, vertexShader: 'varying vec2 vUv; varying vec3 vP; void main(){ vUv=uv; vP=position; vec4 q=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*100.0,1.0); gl_Position=q; }', fragmentShader: 'varying vec2 vUv; varying vec3 vP; uniform sampler2D map,map2; uniform vec3 uFogC,uSun,uSunC; uniform float uOver,uFlash,uOff,uMist; void main(){ vec4 hi=texture2D(map2,vUv+vec2(uOff*smoothstep(0.12,0.4,vUv.y),0.0)); vec3 c=mix(texture2D(map,vUv).rgb,hi.rgb,smoothstep(0.0,1.0,uOver*1.6-0.6*(1.0-hi.g))*step(0.01,uOver)); c+=uFlash*vec3(0.42,0.46,0.56)*(0.4+hi.r); vec3 d=normalize(vP); c=mix(uFogC,c,smoothstep(-0.17,0.07,d.y)*(1.0-uMist*(1.0-0.75*smoothstep(0.12,0.75,d.y)))); float s=max(dot(d,uSun),0.0); float k=smoothstep(0.35,0.7,max(uSunC.r,uSunC.g)); c+=k*uSunC*(pow(s,900.0)*1.6+pow(s,60.0)*0.35+pow(s,8.0)*0.14); gl_FragColor=vec4(c,1.0); }' });
    const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = -10; this.group.add(me); this.sky = me;
  }
  mixAt(x, z, ny) { if (this.st.nick?.insel) return this.st.nick.mix(x, z); if (this.st.nick?.berg) return [0, felsAn(vnoise(x / 9, z / 9, 5) * 0.6 + vnoise(x / 31, z / 31, 15) * 0.4, ny)]; if (this.st.geo) return [this.st.nick.wald(x, z) * 0.92, this.st.nick.hof(x, z)]; 
    const st = this.st, th = st.theme, f = st.forest(x, z), n = vnoise(x / 14, z / 14, 5), m = vnoise(x / 47, z / 47, 15);
    return [th === 'schnee' ? sat(n * 1.4 - 0.7) * 0.6 : sat(f * 0.85 + (n - 0.55) * 1.3 - 0.25 + (m - 0.5) * 0.5), smooth(th === 'sued' ? 0.86 : 0.80, th === 'sued' ? 0.70 : 0.62, ny + (n - 0.5) * 0.12) * (th === 'schnee' ? 0.8 : 1)];
  }
  tint(x, z) { if (this.st.geo) return [...this.st.nick.uv(x, z), this.st.nick.insel ? 1 + this.st.nick.nass(x, z) : this.st.nass(x, z) ? 2 : 1];  const a = vnoise(x / 23, z / 23, 61), b = vnoise(x / 90, z / 90, 62); const k = 0.84 + 0.26 * a, s = this.st.theme === 'schnee' ? 0.25 : 1; return [lerp(1, k * (0.94 + 0.16 * b), s), lerp(1, k, s), lerp(1, k * (0.90 + 0.10 * (1 - b)), s)]; }
  buildTerrain() {
    const st = this.st, { nx, nz, cell: C, T: H, D, keep } = st, N = nx * nz, Y = this.rY = new Float32Array(N), br = st.br, W = st.tief;
    for (let q = 0; q < N; q++) { const d = D[q]; if (W && W[q]) Y[q] = H[q] + W[q]; else if (d < 14 && !br?.[st.I[q]]) { const i = st.I[q], u = smooth(st.hw[i] + 2.6, st.hw[i] + 6.8, d); Y[q] = lerp(Math.min(H[q], st.y[i]) - 0.7, H[q], u); } else Y[q] = H[q]; }
    const B = 16, m = mat(st.geo ? ["TERRAIN", "ORTHO", ...(st.nick.ost ? ['OST'] : []), ...boden(st)] : ["TERRAIN"], { map: this.tx.g, mapB: this.tx.f, mapC: this.tx.r , ...(st.geo ? this.ortho() : {}) }); this.terrMat = m;
    for (let bz = 0; bz < nz - 1; bz += B) for (let bx = 0; bx < nx - 1; bx += B) {
      const w = Math.min(B, nx - 1 - bx), h = Math.min(B, nz - 1 - bz); let any = false; for (let j = 0; j <= h && !any; j += 4) for (let i = 0; i <= w; i += 4) if (keep[(bz + j) * nx + bx + i]) { any = true; break; } if (!any) continue;
      const nv = (w + 1) * (h + 1), p = new Float32Array(nv * 3), nn = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), col = new Float32Array(nv * 3), mx = new Float32Array(nv * 3), ix = [];
      for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) {
        const k = j * (w + 1) + i, a = bx + i, b = bz + j, q = b * nx + a, x = st.gx0 + a * C, z = st.gz0 + b * C;
        p[k * 3] = x; p[k * 3 + 1] = Y[q]; p[k * 3 + 2] = z;
        const h = W ? k => H[k] + W[k] : k => H[k], gx = (h(b * nx + Math.min(nx - 1, a + 1)) - h(b * nx + Math.max(0, a - 1))) / (2 * C), gz = (h(Math.min(nz - 1, b + 1) * nx + a) - h(Math.max(0, b - 1) * nx + a)) / (2 * C), l = 1 / Math.hypot(gx, 1, gz); nn[k * 3] = -gx * l; nn[k * 3 + 1] = l; nn[k * 3 + 2] = -gz * l;
        uv[k * 2] = x / 7; uv[k * 2 + 1] = z / 7; const t = this.tint(x, z), sh = Math.min(0.55, st.shade[q] * 0.85); col[k * 3] = t[0]; col[k * 3 + 1] = t[1]; col[k * 3 + 2] = t[2]; const mm = this.mixAt(x, z, l); mx[k * 3] = mm[0]; mx[k * 3 + 1] = mm[1]; mx[k * 3 + 2] = sh;
      }
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = j * (w + 1) + i, b = a + 1, c = a + w + 1, d = c + 1, q = (bz + j) * nx + bx + i; if (!(keep[q] || keep[q + 1] || keep[q + nx])) continue; const lim = Math.max(D[q], D[q + 1], D[q + nx], D[q + nx + 1]); if (lim < 5.2 && !(br && (br[st.I[q]] || br[st.I[q + 1]] || br[st.I[q + nx]] || br[st.I[q + nx + 1]]))) continue; ix.push(a, c, b, b, c, d); }
      if (!ix.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('mixw', new THREE.BufferAttribute(mx, 3)); g.setIndex(ix); this.addMesh(new THREE.Mesh(g, m));
    }
  }
  addMesh(me) { if (me.isInstancedMesh) me.computeBoundingSphere(); else me.geometry.computeBoundingSphere(); const s = me.isInstancedMesh ? me.boundingSphere : me.geometry.boundingSphere; me.userData.c = s.center.clone(); me.userData.r = s.radius; me.matrixAutoUpdate = false; this.group.add(me); this.meshes.push(me); }
  buildStrip() {
    const st = this.st, m = mat(st.geo ? ["TERRAIN", "ROAD", "ORTHO", ...(st.nick.ost ? ['OST'] : []), ...boden(st)] : ["TERRAIN", "ROAD"], { map: this.tx.g, mapB: this.tx.f, mapC: this.tx.r, road1: this.road[0], road2: this.road[1] , ...(st.geo ? this.ortho() : {}) }, { po: -1 }), CH = 96, n = st.n;
    const off = hw => [-hw - 7, -hw - 5, -hw - 3.6, -hw - 2.4, -hw - 1.5, -hw - 0.8, -hw - 0.3, -hw * 0.98, -hw * 0.6, -hw * 0.25, hw * 0.1, hw * 0.45, hw * 0.75, hw * 0.98, hw + 0.3, hw + 0.8, hw + 1.5, hw + 2.4, hw + 3.6, hw + 5, hw + 7], W = 21;
    for (let s0 = 2; s0 < n - 3; s0 += CH) {
      const s1 = Math.min(n - 3, s0 + CH), rows = []; for (let i = s0; i < s1; i += 2) rows.push(i); rows.push(s1); const nv = rows.length * W, p = new Float32Array(nv * 3), nn = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), col = new Float32Array(nv * 3), mx = new Float32Array(nv * 3), ru = new Float32Array(nv * 3), ix = [], P = {};
      rows.forEach((i, r) => {
        const hw = st.hw[i], ch = Math.cos(st.h[i]), sh = Math.sin(st.h[i]), k = st.k[i], O = off(hw), B = st.br?.[i], y0 = (x, z, P) => (B ? st.y[i] + st.profile(i, P.d) : st.heightP(x, z, P)); if (B) for (let c = 0; c < W; c++) O[c] = clamp(O[c], -hw - 0.85, hw + 0.85);
        for (let c = 0; c < W; c++) {
          let d = O[c]; if (Math.abs(k) > 0.02 && d * k > 0) d = Math.sign(d) * Math.min(Math.abs(d), 0.93 / Math.abs(k)); const x = st.x[i] + ch * d, z = st.z[i] - sh * d, v = r * W + c; P.i = i; P.s = i; P.d = d; P.t = 0;
          const y = y0(x, z, P); p[v * 3] = x; p[v * 3 + 1] = y; p[v * 3 + 2] = z; uv[v * 2] = x / 7; uv[v * 2 + 1] = z / 7;
          const e = 0.35; P.d = d + e; const yl = y0(x + ch * e, z - sh * e, P); P.d = d - e; const yr = y0(x - ch * e, z + sh * e, P); const gd = (yl - yr) / (2 * e), gs = Math.abs(d) < hw + 5 ? st.g[i] : (st.gridT(x + sh, z + ch) - st.gridT(x - sh, z - ch)) / 2; let X = -(gd * ch + gs * sh), Z = -(-gd * sh + gs * ch); const l = 1 / Math.hypot(X, 1, Z); nn[v * 3] = X * l; nn[v * 3 + 1] = l; nn[v * 3 + 2] = Z * l;
          const t = this.tint(x, z), sd = st.shadeAt(x, z); const nr = sat(Math.abs(d) - hw + 0.5);
          if (st.geo) { /* Luftbild: Fahrbahn der echten Straße im Bankett ausblenden, Farbe von weiter außen */
            const a = Math.abs(d), e = hw + 4.2, q = a < e ? Math.sign(d || 1) * (e + (e - a) * 0.35) : d, o = this.st.nick.uv(st.x[i] + ch * q, st.z[i] - sh * q); col[v * 3] = o[0]; col[v * 3 + 1] = o[1]; col[v * 3 + 2] = 1;
          } else { col[v * 3] = lerp(1, t[0], nr); col[v * 3 + 1] = lerp(1, t[1], nr); col[v * 3 + 2] = lerp(1, t[2], nr); }
          const mm = this.mixAt(x, z, l); mx[v * 3] = mm[0]; mx[v * 3 + 1] = mm[1]; mx[v * 3 + 2] = sd; const wd = hw + 0.75; ru[v * 3] = B ? O[c] / (hw + 0.85) * 0.41 + 0.5 : clamp(O[c] / wd * 0.5 + 0.5, -0.2, 1.2); ru[v * 3 + 1] = i / 7.5; ru[v * 3 + 2] = st.alt[i] + (st.pf ? st.pf[i] : 0);
        }
        if (r) for (let c = 0; c < W - 1; c++) { const a = (r - 1) * W + c, b = a + 1, e = a + W, f = e + 1; ix.push(a, e, b, b, e, f); }
      });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('mixw', new THREE.BufferAttribute(mx, 3)); g.setAttribute('ruv', new THREE.BufferAttribute(ru, 3)); g.setIndex(ix); this.addMesh(new THREE.Mesh(g, m));
    }
    this.stripMat = m;
  }
  /* Umland: Geländestücke und Bewuchs entstehen rund um die Kamera, beliebig weit */
  farTile(ia, ib) {
    const st = this.st, C = st.cell, B = 32, W = B + 1, { nx, nz, keep } = st, W0 = st.tief, hoch = (a, b) => st.node(a, b) + (W0 && a >= 0 && b >= 0 && a < nx && b < nz ? W0[b * nx + a] : 0), drawn = (a, b) => { if (a < 0 || b < 0 || a >= nx - 1 || b >= nz - 1) return false; const q = b * nx + a; return !!(keep[q] || keep[q + 1] || keep[q + nx]); };
    const J = st.nick?.eigen && st.nick.J, frei = (a, b) => { if (!J) return true; const x = st.gx0 + (a + 0.5) * C, z = st.gz0 + (b + 0.5) * C; return x > J.gx0 && z > J.gz0 && x < J.gx0 + (J.nx - 1) * J.c && z < J.gz0 + (J.nz - 1) * J.c; }; /* jenseits der Karte zeichnet die Fernsicht */
    const ix = []; for (let j = 0; j < B; j++) for (let i = 0; i < B; i++) if (!drawn(ia * B + i, ib * B + j) && frei(ia * B + i, ib * B + j)) { const a = j * W + i, c = a + W; ix.push(a, c, a + 1, a + 1, c, c + 1); } if (!ix.length) return null;
    const nv = W * W, p = new Float32Array(nv * 3), nn = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), col = new Float32Array(nv * 3), mx = new Float32Array(nv * 3);
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const k = j * W + i, a = ia * B + i, b = ib * B + j, x = st.gx0 + a * C, z = st.gz0 + b * C, gx = (hoch(a + 1, b) - hoch(a - 1, b)) / (2 * C), gz = (hoch(a, b + 1) - hoch(a, b - 1)) / (2 * C), l = 1 / Math.hypot(gx, 1, gz); p[k * 3] = x; p[k * 3 + 1] = hoch(a, b); p[k * 3 + 2] = z; nn[k * 3] = -gx * l; nn[k * 3 + 1] = l; nn[k * 3 + 2] = -gz * l; uv[k * 2] = x / 7; uv[k * 2 + 1] = z / 7; const t = this.tint(x, z), m = this.mixAt(x, z, l); col.set(t, k * 3); mx[k * 3] = m[0]; mx[k * 3 + 1] = m[1]; mx[k * 3 + 2] = a >= 0 && b >= 0 && a < nx && b < nz ? Math.min(0.55, st.shade[b * nx + a] * 0.85) : 0; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('mixw', new THREE.BufferAttribute(mx, 3)); g.setIndex(ix); const me = new THREE.Mesh(g, this.terrMat); this.addMesh(me); return me;
  }
  farWald(ia, ib) {
    const st = this.st,
      R = rng(((ia * 83492791) ^ (ib * 39916801) ^ 5) >>> 0),
      x0 = st.gx0 + ia * 128,
      z0 = st.gz0 + ib * 128,
      L = [[], []],
      N = HANDY ? 5 : 7,
      w = 128 / N;
    for (let i = 0; i < N; i++)
      for (let j = 0; j < N; j++) {
        const x = x0 + (i + R.range(0.15, 0.85)) * w,
          z = z0 + (j + R.range(0.15, 0.85)) * w;
        if (!this.st.nick.wald(x, z) || st.distAt(x, z) < 58 || this.st.nick.sperrt(st, x, z, 17) || this.st.nick.lichtung(st, x, z, 14) || imHaus(st, x, z, 8)) continue;
        const e = [
          [14, 0],
          [-14, 0],
          [0, 14],
          [0, -14],
        ].filter(([a, b]) => this.st.nick.wald(x + a, z + b)).length;
        if (e < 2) continue;
        L[R() < 0.5 ? 0 : 1].push({ x, y: st.gridT(x, z) - 0.5, z, s: R.range(0.85, 1.15), ry: R() * 3.1, v: R(), q: R.range(1, 1.35) });
      }
    const n0 = this.meshes.length,
      q = new THREE.Quaternion(),
      up = new THREE.Vector3(0, 1, 0),
      pos = new THREE.Vector3(),
      sc = new THREE.Vector3();
    L.forEach((l, v) => {
      if (!l.length) return;
      this.wg ??= [0, 1].map(k => ({ g: crossed(20, 11, 2, 0.6), m: mat(['PLANT', 'CUT'], { map: this.plants.gruppe[k] }, { side: THREE.DoubleSide }) }));
      this.instance(
        l,
        this.wg[v].g,
        this.wg[v].m,
        (o, M, c) => {
          q.setFromAxisAngle(up, o.ry);
          M.compose(pos.set(o.x, o.y, o.z), q, sc.set(o.s, o.s * o.q, o.s));
          reihe(st, M, 20);
          const k = 0.84 + 0.2 * o.v;
          c.setRGB(k, k, k);
        },
        1e7,
      );
      for (const o of l) this.inst.delete(o);
    });
    return this.meshes.slice(n0);
  } 
  farPlants(ia, ib) {
    const st = this.st, S = 128, th = st.theme, R = rng((ia * 73856093 ^ ib * 19349663 ^ st.def.seed) >>> 0), x0 = st.gx0 + ia * S, z0 = st.gz0 + ib * S, L = {}, cols = [], K = { wald: ['fichte', 'kiefer', 'birke'], sued: ['zypresse', 'olive', 'pinie'], moor: ['kiefer', 'eiche', 'birke'], schnee: ['fichteS', 'birkeS', 'fichteS'], bayern: ['fichte', 'eiche', 'birke'], zone: ['kiefer', 'birke', 'linde'], tundra: ['birke', 'birke', 'fichte'] }[th], wx = t => (st.schnee ? schneeArt(t) : t);
    const put = (ty, x, z, s, v) => { const y = st.gridT(x, z); if (y < st.water + 0.3 || (st.geo && imHaus(st, x, z, 0.8)) || (st.nick?.ost && st.nick.blick && st.nick.sperrt(st, x, z, (PLANT[ty]?.[1] || 0) * s))) return; const o = { type: ty, x, y, z, s, v, ry: R() * 3.1, far: 1 }; (L[ty] = L[ty] || []).push(o); const r = st.CR[ty] ? st.CR[ty] * s : ty === 'fels' && s > 0.5 ? 0.62 * s : 0; if (r) { const c = ty === 'fels' ? { t: 'c', r, h: 0.75 * s, hard: 1, m: 1100 * s * s * s, rock: 1 } : { t: 'c', r, h: 6, hard: 1, m: Infinity }; Object.assign(c, { x, y, z, p: o }); st.addCol(c); cols.push(c); } };
    const out = (x, z) => st.distAt(x, z) > 62, k0 = K[Math.floor(R() * 3)], k1 = K[Math.floor(R() * 3)]; let near = [];
    for (let i = 0; i < (st.geo ? 260 : 95); i++) { const x = x0 + R() * S, z = z0 + R() * S, a = R(), s = R.range(0.72, 1.3), v = R(), F = st.forest(x, z); if (a > (st.geo ? 0 : 0.1) + F * 0.80 || !out(x, z) || near.some(q => Math.hypot(q[0] - x, q[1] - z) < 3.4)) continue; near.push([x, z]); put( st.geo
              ? this.st.nick.arten ? this.st.nick.arten(this.st.nick.klasse(x, z), vnoise(x / 60, z / 60, 91), R) : wx(this.st.nick.klasse(x, z) === 2 || (st.nick.pan && R() < 0.8) ? "fichte" : R() < 0.07 ? "birke" : R() < 0.15 ? "fichte" : R() < 0.15 ? "eiche" : "linde")
              : vnoise(x / 60, z / 60, 91) + R() * 0.3 > 0.62 ? k1 : k0, x, z, s * (st.nick?.wuchs || 1), v , ); }
    for (let b of st.fern?.get(ia + "," + ib) || []) {
        let [ty, s] = nickArt(b, st.schnee, st.nick); if (st.nick.insel && !st.nick.sued && !b.nadel && ty !== 'busch') ty = 'birke';
        put(ty, b.x, b.z, s, R());
      }
      for (let  i = 0; i < 46; i++) { const x = x0 + R() * S, z = z0 + R() * S; if (out(x, z) && (!st.geo || st.forest(x, z))) put(th === 'schnee' ? 'buschS' : 'busch', x, z, R.range(0.6, 1.3), R()); } if (th !== 'schnee' && !st.nick?.kalk) for (let i = 0; i < 90; i++) { const x = x0 + R() * S, z = z0 + R() * S; if (out(x, z) && (!st.geo || st.forest(x, z) || this.st.nick.klasse(x, z) === 1)) put('gras', x, z, R.range(0.7, 1.4), R()); }
    for (let i = 0; i < ( st.nick?.insel ? (HANDY ? 26 : 60) : st.geo ? (st.nick.kalk ? 12 : st.nick.felsen || 0) : th === 'sued' ? 14 : 5); i++) { const x = x0 + R() * S, z = z0 + R() * S; if (out(x, z) && (!st.nick?.insel || st.nick.brocken(x, z, R()))) put('fels', x, z, R.range(0.4, 1.5), R()); }
    const n0 = this.meshes.length, q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), pos = new THREE.Vector3(), sc = new THREE.Vector3(), V = this.vg || (this.vg = {});
    for (const ty in L) { const v = (ia + ib) & 1, fe = ty === 'fels', G = V[ty + v] || (V[ty + v] = fe ? { g: rockGeo(5 + v * 3), m: this.atMat } : { g: crossed(...PLANT[ty], ty === 'gras' ? 1 : 2, PLANT[ty][1] < 2 ? 0.08 : 0.25), m: mat(['PLANT', 'CUT'], { map: this.plants[ty][v] }, { side: THREE.DoubleSide }) }); this.instance(L[ty], G.g, G.m, (o, M, c) => { q.setFromAxisAngle(up, o.ry); M.compose(pos.set(o.x, o.y - (fe ? 0.08 : 0), o.z), q, sc.set(o.s, o.s * (fe ? 1 : 0.9 + 0.2 * o.v), o.s)); if (PLANT[ty]?.[1] < 2) neigen(M, hang(st, o.x, o.z, 0.7)); const k = 0.86 + 0.24 * ((o.v * 7.3) % 1); c.setRGB(k, k, k); }, 1e7, null, st.geo ? { gras: 130, farn: 130, busch: 260 }[ty] : 0); }
    const ms = this.meshes.slice(n0); for (const l of Object.values(L)) for (const o of l) this.inst.delete(o); return { ms, cols };
  }
  dropMesh(m, geo) { const i = this.meshes.indexOf(m); if (i >= 0) this.meshes.splice(i, 1); this.group.remove(m); if (geo) m.geometry.dispose(); else m.dispose(); }
  farUpdate(x, z, all) {
    const F = this.farM || (this.farM = new Map()), st = this.st, S = 128, O = [[x, z]]; if (this.zweit) O.push(this.zweit); const moved = !this.fp || this.fp.length !== O.length || O.some((o, i) => Math.hypot(o[0] - this.fp[i][0], o[1] - this.fp[i][1]) > 14); const R1 = Math.min( st.geo ? (HANDY && st.nick.fern ? 600 : 890) : 560, U.uFog.value.y + 30), R2 = 235;
    if (moved || all) {
      this.fp = O.map(o => [...o]); const Q = this.fq = [], n = Math.ceil(R1 / S), D = (a, b) => Math.min(...O.map(([x, z]) => Math.hypot(Math.max(0, Math.abs(st.gx0 + (a + 0.5) * S - x) - S / 2), Math.max(0, Math.abs(st.gz0 + (b + 0.5) * S - z) - S / 2)))), da = new Set();
      for (const o of O) { const ca = Math.floor((o[0] - st.gx0) / S), cb = Math.floor((o[1] - st.gz0) / S); for (let a = ca - n; a <= ca + n; a++) for (let b = cb - n; b <= cb + n; b++) { const d = D(a, b), k = a + ',' + b, e = F.get(k); if (da.has(k)) continue; da.add(k); if (d < R1 && !e) Q.push([d, a, b, 0]); if (st.geo && d < R1 && !e?.w) Q.push([d + 1, a, b, 2]); if (d < R2 && !e?.v) Q.push([d + 40, a, b, 1]); } } Q.sort((p, q) => p[0] - q[0]);
      for (const [k, e] of F) { const [a, b] = k.split(',').map(Number), d = D(a, b); if (e.v && d > R2 + 130) { for (const m of e.v.ms) this.dropMesh(m); for (const c of e.v.cols) st.dropCol(c); e.v = null; } if (d > R1 + 200 && !e.v) { if (e.m) this.dropMesh(e.m, true); F.delete(k); for (const m of e.w || []) this.dropMesh(m); } }
    }
    let n = all ? 1e4 : O.length; while (n-- > 0 && this.fq?.length) { const [, a, b, t] = this.fq.shift(), k = a + ',' + b; let e = F.get(k); if (!e) F.set(k, e = { m: this.farTile(a, b), v: null, w: null }); if (t === 2 && !e.w) e.w = this.farWald(a, b); if (t === 1 && !e.v) e.v = this.farPlants(a, b); }
    this.see(x, z);
  }
  see(x, z) {
    const st = this.st;
    if (this.lake) { const lx = Math.round(x / 16) * 16, lz = Math.round(z / 16) * 16; if (this.lake.position.x !== lx || this.lake.position.z !== lz) { this.lake.position.set(lx, st.water, lz); this.lake.updateMatrix(); this.lake.matrixWorldNeedsUpdate = true; } }
  }
  lum(x, z) { return 1 - 0.55 * this.st.shadeAt(x, z); }
  instance(list, geo, material, place, cell = 128, extra, weit) {
    const by = new Map(); for (const o of list) { const k = Math.floor(o.x / cell) + ',' + Math.floor(o.z / cell); if (!by.has(k)) by.set(k, []); by.get(k).push(o); }
    const M = new THREE.Matrix4(), c = new THREE.Color();
    for (const l of by.values()) { const g = extra ? geo.clone() : geo, me = new THREE.InstancedMesh(g, material, l.length); l.forEach((o, i) => { place(o, M, c); me.setMatrixAt(i, M); me.setColorAt(i, c); this.inst.set(o, [me, i]); }); if (extra) extra(g, l); if (weit) me.userData.weit = weit; this.addMesh(me); }
  }
  buildProps() {
    const st = this.st, by = {}; for (const p of st.props) { const v = p.type === 'fels' ? Math.floor(p.v * 2.99) : ['arrow', 'gate'].includes(p.type) ? p.v : p.type === "van" ? Math.min(3, Math.floor(p.v * 4)) : p.v > 0.5 ? 1 : 0, k = p.type + '|' + v; (by[k] = by[k] || []).push(p); }
    const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), pos = new THREE.Vector3(), sc = new THREE.Vector3(), am = this.atMat = mat([], { map: this.atlas });
    const std = (sx = 1, sy = 1) => (o, M, c) => { q.setFromAxisAngle(up, o.ry); M.compose(pos.set(o.x, o.y, o.z), q, sc.set(o.s * sx, o.s * sy, o.s * sx)); const l = this.lum(o.x, o.z); c.setRGB(l, l, l); };
    for (const key in by) {
      const [ty, vs] = key.split('|'), v = +vs, l = by[key];
      if (PLANT[ty]) { const [w, h] = PLANT[ty], small = h < 2; this.instance(l, crossed(w, h, ty === 'gras' ? 1 : 2, small ? 0.08 : 0.25), mat(['PLANT', 'CUT'], { map: this.plants[ty][v] }, { side: THREE.DoubleSide }), (o, M, c) => { q.setFromAxisAngle(up, o.ry); M.compose(pos.set(o.x, o.y, o.z), q, sc.set(o.s, o.s * (0.9 + 0.2 * o.v), o.s)); if (small) neigen(M, hang(st, o.x, o.z, 0.5)); const k = (small ? this.lum(o.x, o.z) : 1) * (0.86 + 0.24 * ((o.v * 7.3) % 1)); c.setRGB(k * (0.96 + 0.1 * ((o.v * 3.7) % 1)), k, k * 0.97); }, st.geo ? (small ? 128 : 192) : small ? 72 : 128, null, st.geo && small ? (ty === 'gras' || ty === 'farn' ? 130 : 260) : 0); }
      else if (ty === 'gruppe') this.instance(l, crossed(24, 12, 1, 0.6), mat(['PLANT', 'CUT'], { map: this.plants.gruppe[v] }, { side: THREE.DoubleSide }), (o, M, c) => { std()(o, M, c); reihe(st, M, 24, 1); }, 160);
      else if (ty === 'fan') this.instance(l, fanGeo(), mat(['PLANT', 'CUT', 'FAN'], { map: this.fanT }), std(), 128, (g, a) => g.setAttribute('phase', new THREE.InstancedBufferAttribute(new Float32Array(a.map(o => o.v)), 1)));
      else if (ty === 'haus') this.instance(l, houseGeo(st.theme, v), am, std());
      else if (ty === 'fels') this.instance(l, rockGeo(5 + v * 3), am, (o, M, c) => { q.setFromAxisAngle(up, o.ry); M.compose(pos.set(o.x, o.y - 0.08, o.z), q, sc.setScalar(o.s)); const k = this.lum(o.x, o.z), h = st.nick?.kalk ? 1.07 : 1; c.setRGB(k * h, k * h * h, k * h * h * h); });
      else if (ty === 'gate') { const p = l[0], hw = st.hw[p.i] + 1.5, g = new Geo(); for (const s of [1, -1]) { g.box(s * hw - 0.22, -0.5, -0.22, s * hw + 0.22, 4.3, 0.22, 'band'); g.box(s * hw - 0.4, -0.3, -0.4, s * hw + 0.4, 0.3, 0.4, 'heu'); } const k = v ? 'ziel' : 'start'; g.quad([hw, 4.2, -0.2], [-hw, 4.2, -0.2], [-hw, 5.2, -0.2], [hw, 5.2, -0.2], k); g.quad([-hw, 4.2, 0.2], [hw, 4.2, 0.2], [hw, 5.2, 0.2], [-hw, 5.2, 0.2], k); g.quad([-hw, 4.2, -0.2], [hw, 4.2, -0.2], [hw, 4.2, 0.2], [-hw, 4.2, 0.2], 'dunkel'); g.quad([-hw, 5.2, 0.2], [hw, 5.2, 0.2], [hw, 5.2, -0.2], [-hw, 5.2, -0.2], 'weiss'); this.instance(l, g.build(), am, std()); }
      else if (ty === 'tent') for (const p of l) this.instance([p], zeltGeo(st, p), am, std());
      else if (ty === 'van') this.instance(l, vanGeo(v), VANS.tex ? (this.vanMat ??= mat([], { map: VANS.tex })) : am, (o, M, c) => { std()(o, M, c); stellen(st, o, M); });
      else if (GEOS[ty]) this.instance(l, GEOS[ty](v), am, std());
    }
  }
  buildWalls() {
    if (this.st.geo) nickBruecken(this);
    const by = {}; for (const w of this.st.walls) { w.x = (w.ax + w.bx) / 2; w.z = (w.az + w.bz) / 2; (by[w.kind] = by[w.kind] || []).push(w); }
    for (const k in by) this.instance(by[k], k === 'netz' ? netzGeo() : WALLG[k](), k === 'netz' ? netzMat() : this.atMat, (w, M, c) => { const dx = w.bx - w.ax, dy = w.by - w.ay, dz = w.bz - w.az, l = Math.hypot(dx, dz) || 1; const s = w.d > 0 ? 1 : -1; /* Schauseite zur Fahrbahn */ if (s > 0) M.set(dx, 0, -dz / l, w.ax, dy, 1, 0, w.ay, dz, 0, dx / l, w.az, 0, 0, 0, 1); else M.set(-dx, 0, dz / l, w.bx, -dy, 1, 0, w.by, -dz, 0, -dx / l, w.bz, 0, 0, 0, 1); const q = this.lum(w.x, w.z); c.setRGB(q, q, q); });
  }
  /* Dunkler Saum am Boden, wo Autos, Zelte und Hauswände stehen */
  buildKontakt() {
    const st = this.st, E = {}, m = new THREE.ShaderMaterial({ uniforms: { ...U }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'attribute float al; varying float vA; varying vec3 vW; void main(){ vA=al; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); }', fragmentShader: 'varying float vA; varying vec3 vW; uniform vec2 uFog; void main(){ gl_FragColor=vec4(0.02,0.02,0.03,vA*(1.0-smoothstep(uFog.x*0.6,uFog.x+(uFog.y-uFog.x)*0.35,distance(vW,cameraPosition)))); }' });
    const netz = (x, z) => (E[Math.floor(x / 160) + ',' + Math.floor(z / 160)] ??= { p: [], a: [], i: [] }), pkt = (e, x, z, a) => { e.p.push(x, st.height(x, z, -1) + 0.035, z); e.a.push(a); return e.a.length - 1; };
    const fleck = (p, b, l, k, r) => { const e = netz(p.x, p.z), NX = 7, NZ = 9, q = []; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const u = (i / (NX - 1) - 0.5) * 2, v = (j / (NZ - 1) - 0.5) * 2, a = u * b, c = v * l; q.push(pkt(e, p.x + a * Math.cos(p.ry) + c * Math.sin(p.ry), p.z - a * Math.sin(p.ry) + c * Math.cos(p.ry), k * (1 - smooth(1 - r / b, 1, Math.abs(u))) * (1 - smooth(1 - r / l, 1, Math.abs(v))))); if (i && j) { const t = q.length - 1; e.i.push(t - NX - 1, t - 1, t - NX, t - NX, t - 1, t); } } const o = e.a.length - NX * NZ; for (let i = e.i.length - (NX - 1) * (NZ - 1) * 6; i < e.i.length; i++) e.i[i] += o; };
    for (const p of st.props) if (p.type === 'van') fleck(p, 1.35, 2.75, 0.62, 0.65); else if (p.type === 'tent') fleck(p, 2.7, 3.1, 0.34, 0.9);
    for (const [A, B, N] of this.kontakt || []) {
      const l = Math.hypot(B[0] - A[0], B[2] - A[2]), n = Math.max(1, Math.round(l / 4)), e = netz(A[0], A[2]), mx = (A[0] + B[0]) / 2, mz = (A[2] + B[2]) / 2, s = imHaus(st, mx + N[0] * 0.7, mz + N[2] * 0.7, 0) ? -1 : 1; if (s < 0 && imHaus(st, mx - N[0] * 0.7, mz - N[2] * 0.7, 0)) continue;
      let v; for (let i = 0; i <= n; i++) { const x = lerp(A[0], B[0], i / n), z = lerp(A[2], B[2], i / n), q = [[-0.05, 0.5], [0.35, 0.3], [1.3, 0]].map(([d, a]) => pkt(e, x + N[0] * s * d, z + N[2] * s * d, a)); if (v) for (const j of [0, 1]) e.i.push(v[j], v[j + 1], q[j], q[j], v[j + 1], q[j + 1]); v = q; }
    }
    this.kontakt = null; m.side = THREE.DoubleSide;
    for (const e of Object.values(E)) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(e.p, 3)); g.setAttribute('al', new THREE.Float32BufferAttribute(e.a, 1)); g.setIndex(e.i); const me = new THREE.Mesh(g, m); me.renderOrder = 1; me.userData.weit = 330; this.addMesh(me); }
  }
  buildWires() {
    const p = []; for (const [a, b] of this.st.poles) for (const o of [-0.85, 0, 0.85]) { const A = [a.x + Math.cos(a.ry) * o, a.y + 7.7, a.z - Math.sin(a.ry) * o], B = [b.x + Math.cos(b.ry) * o, b.y + 7.7, b.z - Math.sin(b.ry) * o]; let L = A; for (let k = 1; k <= 6; k++) { const t = k / 6, q = [lerp(A[0], B[0], t), lerp(A[1], B[1], t) - 4 * t * (1 - t) * 0.8, lerp(A[2], B[2], t)]; p.push(...L, ...q); L = q; } }
    if (!p.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const m = new THREE.LineBasicMaterial({ color: 0x1c1f22, transparent: true, opacity: 0.55 }); m.onBeforeCompile = null; const me = new THREE.LineSegments(g, new THREE.ShaderMaterial({ uniforms: { ...U }, transparent: true, vertexShader: 'varying vec3 vW; void main(){ vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0);} ', fragmentShader: `varying vec3 vW; ${GL_FOG} void main(){ vec3 c=fogIt(vec3(0.10,0.11,0.12),vW,cameraPosition); gl_FragColor=vec4(c,0.6);} ` })); me.frustumCulled = false; this.group.add(me);
  }
  buildWater() {
    const st = this.st, tex = T.waterTex(), m = new THREE.ShaderMaterial({ uniforms: { ...U, map: { value: tex } }, transparent: true, vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: `varying vec3 vW; uniform sampler2D map,uSky; uniform float uTime; uniform vec3 uAmb; ${GL_LIGHT} ${GL_FOG} void main(){ vec2 n=texture2D(map,vW.xz*0.09+vec2(uTime*0.02,uTime*0.013)).rg+texture2D(map,vW.xz*0.13-vec2(uTime*0.017,0.0)).rg-0.75; vec3 v=normalize(vW-cameraPosition); vec3 r=vec3(v.x+n.x*0.25,abs(v.y),v.z+n.y*0.25); float az=atan(r.x,r.z)/3.14159; vec3 sk=texture2D(uSky,vec2(az,clamp(asin(clamp(normalize(r).y,0.0,1.0))/1.1,0.01,0.98))).rgb; float f=0.25+0.70*pow(1.0-abs(v.y),3.0); vec3 c=mix(vec3(0.16,0.20,0.19)*(uAmb*1.4),sk,f)+lamps(vW)*0.12; gl_FragColor=vec4(fogIt(c,vW,cameraPosition),0.90); }` });
    if (st.water > -1e3) { const w = st.nx * 4 + 900, h = st.nz * 4 + 900, me = new THREE.Mesh(new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2), m); me.position.set(st.gx0 + st.nx * 2, st.water, st.gz0 + st.nz * 2); me.updateMatrix(); me.matrixAutoUpdate = false; me.frustumCulled = false; this.group.add(me); this.lake = me; }
    if (st.geo && st.nick.see) { const { box: [a, b, c, d], y } = st.nick.see, me = new THREE.Mesh(new THREE.PlaneGeometry(b - a, d - c).rotateX(-Math.PI / 2), m); me.position.set((a + b) / 2, y, (c + d) / 2); me.updateMatrix(); me.matrixAutoUpdate = false; this.group.add(me); }
    for (const f of st.fords) { const g = new THREE.PlaneGeometry(26, f.half * 2 + 3, 1, 1).rotateX(-Math.PI / 2), me = new THREE.Mesh(g, m); me.position.set(st.x[f.s], f.y, st.z[f.s]); me.rotation.y = st.h[f.s]; me.updateMatrix(); this.group.add(me); }
  }
  buildFx() {
    /* Partikel */
    const N = this.pN = 1700; this.pt = { p: new Float32Array(N * 3), v: new Float32Array(N * 3), c: new Float32Array(N * 4), s: new Float32Array(N), life: new Float32Array(N), max: new Float32Array(N), g: new Float32Array(N), gr: new Float32Array(N), a: new Float32Array(N), i: 0 };
    const g = this.pg = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pt.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('pc', new THREE.BufferAttribute(this.pt.c, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('ps', new THREE.BufferAttribute(this.pt.s, 1).setUsage(THREE.DynamicDrawUsage));
    this.uScale = { value: 400 };
    const pm = new THREE.ShaderMaterial({ uniforms: { ...U, map: { value: this.puff }, uScale: this.uScale }, transparent: true, premultipliedAlpha: true, depthWrite: false, vertexShader: 'attribute vec4 pc; attribute float ps; varying vec4 vC; varying vec3 vW; varying float vS; uniform float uScale; void main(){ vC=pc; vW=position; vS=ps; vec4 q=viewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*q; gl_PointSize=ps<0.11?clamp(ps*uScale*0.55/max(0.3,-q.z),1.0,uScale*0.0085):min(ps*uScale/max(0.3,-q.z),400.0); vC.a*=smoothstep(0.5,2.4,-q.z); if(pc.a<=0.001) gl_Position=vec4(2.0,2.0,2.0,1.0); }', fragmentShader: `varying vec4 vC; varying vec3 vW; varying float vS; uniform sampler2D map; uniform vec3 uAmb; uniform float uTime; ${GL_LIGHT} ${GL_FOG} void main(){ if(vC.r>2.5){ /* Flammenzunge: unten breit, oben spitz, züngelt */ vec2 q=gl_PointCoord; float h=1.0-q.y, p=vC.g*6.28; q.x+=(sin(h*7.0-uTime*13.0+p)*0.10+sin(h*15.0-uTime*21.0+p*2.0)*0.04)*h; float b=0.36*smoothstep(0.0,0.22,h)*pow(1.0-h,0.65), f=1.0-smoothstep(0.0,1.0,abs(q.x-0.5)/max(b,0.004)), a=smoothstep(0.0,0.45,f)*vC.a; vec3 c=mix(vec3(0.95,0.20,0.03),mix(vec3(1.0,0.52,0.10),vec3(1.0,0.90,0.55),smoothstep(0.55,1.0,f)),smoothstep(0.05,0.75,f)*(1.0-0.45*h)); gl_FragColor=vec4(fogIt(c,vW,cameraPosition)*a,a*0.35); return; } vec4 t=vS<0.11?vec4(1.0):texture2D(map,gl_PointCoord); vec3 l=vC.r>1.5?vec3(1.0):min(vec3(1.15),uAmb*1.05+uSunC*0.62+lamps(vW)*0.55); vec3 c=(vC.r>1.5?vec3(1.0,0.72,0.32):vC.rgb)*l*(vS<0.11?1.0:t.r); float a=t.a*vC.a; gl_FragColor=vec4(fogIt(c,vW,cameraPosition)*a,a); }` });
    const pts = new THREE.Points(g, pm); pts.frustumCulled = false; pts.renderOrder = 5; this.group.add(pts);
    /* Reifenspuren */
    const S = this.sN = 3000; this.sk = { p: new Float32Array(S * 12), a: new Float32Array(S * 4), i: 0, last: [null, null, null, null] }; const sg = this.sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(this.sk.p, 3).setUsage(THREE.DynamicDrawUsage)); sg.setAttribute('al', new THREE.BufferAttribute(this.sk.a, 1).setUsage(THREE.DynamicDrawUsage)); const ix = new Uint32Array(S * 6); for (let k = 0; k < S; k++) ix.set([k * 4, k * 4 + 1, k * 4 + 2, k * 4 + 1, k * 4 + 3, k * 4 + 2], k * 6); sg.setIndex(new THREE.BufferAttribute(ix, 1));
    this.trackC = { value: new THREE.Vector3(...({ schotter: [0.33, 0.30, 0.27], staub: [0.48, 0.43, 0.36], schlamm: [0.22, 0.19, 0.16], schnee: [0.60, 0.68, 0.79] }[this.st.rally.surf])) };
    const sm = new THREE.ShaderMaterial({ uniforms: { ...U, uC: this.trackC }, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, vertexShader: 'attribute float al; varying float vA; varying vec3 vW; void main(){ vA=al; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0);} ', fragmentShader: `varying float vA; varying vec3 vW; uniform vec3 uC,uAmb; ${GL_LIGHT} ${GL_FOG} void main(){ vec3 c=uC*(uAmb+uSunC*0.6+lamps(vW)); gl_FragColor=vec4(fogIt(c,vW,cameraPosition),vA*0.62);} ` }); const sm2 = new THREE.Mesh(sg, sm); sm2.frustumCulled = false; sm2.renderOrder = 1; this.group.add(sm2);
    /* Niederschlag, Stärke folgt dem Wetter */
    this.uVel = { value: new THREE.Vector3() }; this.uOff = { value: new THREE.Vector3() }; this.uK = { value: 0 }; this.uFall = { value: new THREE.Vector3(0, -9, 0) }; this.off = new THREE.Vector3(); const rain = this.st.theme !== 'schnee'; this.isRain = rain;
    const K = this.pK = rain ? 1500 : 1700, R = rng(5), a = new Float32Array(K * (rain ? 6 : 3)), e = new Float32Array(K * 2); for (let i = 0; i < K; i++) { const x = R(), y = R(), z = R(); if (rain) { a.set([x, y, z, x, y, z], i * 6); e[i * 2 + 1] = 1; } else a.set([x, y, z], i * 3); }
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.BufferAttribute(a, 3)); if (rain) wg.setAttribute('e', new THREE.BufferAttribute(e, 1));
    const wm = new THREE.ShaderMaterial({ uniforms: { ...U, uVel: this.uVel, uOff: this.uOff, uK: this.uK, uFall: this.uFall, uScale: this.uScale }, transparent: true, depthWrite: false, vertexShader: `${rain ? 'attribute float e;' : ''} uniform vec3 uVel,uOff,uFall; uniform float uScale; varying float vA; varying vec3 vW; void main(){ vec3 b=vec3(30.0,16.0,30.0); vec3 q=mod(position*b-uOff,b)-b*0.5+cameraPosition; ${rain ? 'q+=e*(uFall-uVel*0.8)*0.045;' : ''} vW=q; vec4 v=viewMatrix*vec4(q,1.0); vA=smoothstep(17.0,5.0,-v.z)*smoothstep(0.3,1.5,-v.z); gl_Position=projectionMatrix*v; gl_PointSize=clamp(0.060*uScale/max(0.5,-v.z),1.5,uScale*0.045); }`, fragmentShader: `varying float vA; varying vec3 vW; uniform vec3 uAmb; uniform float uK; ${GL_LIGHT} void main(){ vec3 l=min(vec3(1.0),uAmb*1.35+lamps(vW)*0.7); ${rain ? 'gl_FragColor=vec4(l*vec3(0.92,0.97,1.0)+0.06,vA*(0.26+0.28*uK));' : 'float r=length(gl_PointCoord-0.5); if(r>0.5) discard; gl_FragColor=vec4(l+0.12,vA*0.9*smoothstep(0.5,0.2,r));'} }` });
    const w = rain ? new THREE.LineSegments(wg, wm) : new THREE.Points(wg, wm); w.frustumCulled = false; w.renderOrder = 9; w.visible = false; this.group.add(w); this.precip = w;
    /* Blitz als gezacktes Band am Himmel */ this.bg = new THREE.BufferGeometry(); this.bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(600 * 3), 3)); const bm = new THREE.Mesh(this.bg, new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthWrite: false, depthTest: false, transparent: true, blending: THREE.AdditiveBlending, vertexShader: 'void main(){ gl_Position=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.0); }', fragmentShader: 'void main(){ gl_FragColor=vec4(0.86,0.90,1.0,0.95); }' })); bm.frustumCulled = false; bm.renderOrder = -9; bm.visible = false; this.group.add(bm); this.boltM = bm;
  }
  drawBolt(b) {
    const R = rng(b.seed), P = this.bg.attributes.position.array; let n = 0; const seg = (a0, y0, a1, y1, w) => { if (n > 5380 / 3) return; const D = 90, q = (a, y) => [Math.sin(a) * D, y, Math.cos(a) * D], A = q(a0, y0), B = q(a1, y1), k = w / D, C = q(a0 + k, y0), E = q(a1 + k, y1); for (const v of [A, B, C, C, B, E]) { P[n++] = v[0]; P[n++] = v[1]; P[n++] = v[2]; } }; const run = (a, y, end, w, d) => { while (y > end && n < 1680) { const y2 = y - R.range(2.2, 5.5), a2 = a + R.range(-0.035, 0.035); seg(a, y, a2, y2, w); if (d < 2 && R() < 0.2) run(a2, y2, Math.max(end, y2 - R.range(9, 22)), w * 0.5, d + 1); a = a2; y = y2; } }; run(b.a, 62, -2, 0.55 + b.near * 0.5, 0); this.bg.setDrawRange(0, Math.floor(n / 3)); this.bg.attributes.position.needsUpdate = true;
  }
  /* überträgt das Wetter auf Licht, Himmel, Sicht und Straße */
  applyWeather(dt, cam, camVel, car) {
    const W = this.weather, s = W.s, L = this.L, c = sat(s.cloud), n = this.st.tod.night; W.update(dt); const sk = 1 - 0.93 * smooth(0.15, 0.85, c), fl = W.flash, mixc = (a, b, k) => a + (b - a) * k, dk = 1 - 0.30 * s.storm; U.uSunC.value.set(L.sun[0] * sk, L.sun[1] * sk, L.sun[2] * sk); U.uAmb.value.set(...[0, 1, 2].map(i => mixc(L.amb[i], L.over[i] * dk, c) + fl * [0.55, 0.60, 0.72][i])); U.uGnd.value.set(...[0, 1, 2].map(i => mixc(L.gnd[i], L.over[i] * 0.62 * dk, c) + fl * 0.3)); const h1 = this.sky1.s.hor, h2 = this.sky2.s.hor; U.uFogC.value.set(...[0, 1, 2].map(i => mixc(h1[i], h2[i] * (1 - 0.16 * s.storm), smooth(0.2, 0.9, c)) + fl * 0.22));
    const f = this.st.tod.fog, bg = this.st.nick?.pan, wk = ((1 - 0.52 * s.rain) * (1 - 0.55 * s.snow)) ** (bg ? 3.2 : 1), fg = (1 - 0.80 * smooth(0, 1, s.fog)) ** (bg ? 2.3 : 1); U.uFog.value.set(f[0] * wk * fg * (1 - 0.6 * s.fog), Math.max(58, f[1] * (this.st.nick?.insel ? (wk * fg) ** 4 : wk * fg))); U.uWet.value = this.st.theme === 'schnee' ? 0 : this.st.wet; const g = W.wx; U.uWind.value.set(g[0], W.gust, g[1]); this.skyU.over.value = smooth(0.12, 0.95, c); this.skyU.flash.value = fl; this.skyU.mist.value = sat(s.fog * 1.25 + s.rain * 0.35 + s.snow * 0.55); U.uSkyK.value.x = this.skyU.over.value; U.uSkyK.value.y = this.skyU.mist.value; this.skyU.off.value += dt * 0.0022 * (0.4 + s.wind * 2); this.skyInfo = c > 0.5 ? this.sky2.s : this.sky1.s; U.uSky.value = c > 0.5 ? this.sky2.t : this.sky1.t;
    const pr = this.isRain ? s.rain : Math.max(s.snow, n ? 0.12 : 0); this.precip.visible = pr > 0.02; this.precip.geometry.setDrawRange(0, Math.floor(this.pK * sat(pr)) * (this.isRain ? 2 : 1)); this.uK.value = pr; const v = this.uFall.value.set(g[0] * (this.isRain ? 4.5 : 9), this.isRain ? -10 - 2 * pr : -1.5 - s.wind, g[1] * (this.isRain ? 4.5 : 9)), t = this.time; if (!this.isRain) { v.x += Math.sin(t * 0.7) * 0.6; v.z += Math.cos(t * 0.5) * 0.6; } this.off.addScaledVector(v, -dt); if (camVel) { this.off.addScaledVector(camVel, dt); this.uVel.value.copy(camVel); } this.uOff.value.copy(this.off);
    if (W.bolt) { if (this.boltS !== W.bolt.seed) { this.boltS = W.bolt.seed; this.drawBolt(W.bolt); } this.boltM.visible = fl > 0.25; } else this.boltM.visible = false;
    this.umKamera(dt, cam);
  }
  /* Spritzer und Böen entstehen rund um die Kamera */
  umKamera(dt, cam) {
    const W = this.weather, s = W.s, g = W.wx;
    if (dt <= 0) return; const R = Math.random, th = this.st.theme; cam.getWorldDirection(this._d || (this._d = new THREE.Vector3())); const near = (a, b) => { const d = a + R() * (b - a), q = Math.atan2(this._d.x, this._d.z) + (R() - 0.5) * 1.5; return [cam.position.x + Math.sin(q) * d, cam.position.z + Math.cos(q) * d]; };
    if (this.isRain && s.rain > 0.05) { let k = s.rain * dt * 420; while (R() < k) { k--; const [x, z] = near(3, 17), y = this.st.height(x, z, -1); this.puffAt(x, y + 0.03, z, (R() - 0.5) * 0.7, 0.7 + R() * 0.8, (R() - 0.5) * 0.7, { c: [0.80, 0.85, 0.90], a: 0.6, s: 0.035 + R() * 0.02, g: 9, t: 0.17 }); } }
    if (W.gust > 0.32 && R() < dt * 26 * W.gust) { const [x, z] = near(5, 26), y = this.st.height(x, z, -1), gx = g[0] * 11, gz = g[1] * 11; if (th === 'schnee') this.puffAt(x, y + 0.15, z, gx, 0.2, gz, { c: [0.93, 0.96, 1], a: 0.20 * W.gust, s: 0.5, gr: 1.8, t: 1.5 }); else if (th === 'sued' && this.st.wet < 0.25) this.puffAt(x, y + 0.2, z, gx, 0.3, gz, { c: [0.76, 0.72, 0.65], a: 0.15 * W.gust, s: 0.6, gr: 2, t: 1.8 }); else { const q = R(); this.puffAt(x, y + 0.6 + R() * 3, z, gx * (0.8 + R() * 0.5), 0.6 + R(), gz * (0.8 + R() * 0.5), { c: q < 0.4 ? [0.50, 0.55, 0.28] : q < 0.75 ? [0.62, 0.50, 0.26] : [0.45, 0.33, 0.20], a: 1, s: 0.075, g: 0.7, t: 2.4 }); } }
  }
  puffAt(x, y, z, vx, vy, vz, o) { const P = this.pt, i = P.i; P.i = (i + 1) % this.pN; P.p[i * 3] = x; P.p[i * 3 + 1] = y; P.p[i * 3 + 2] = z; P.v[i * 3] = vx; P.v[i * 3 + 1] = vy; P.v[i * 3 + 2] = vz; P.c[i * 4] = o.c[0]; P.c[i * 4 + 1] = o.c[1]; P.c[i * 4 + 2] = o.c[2]; P.a[i] = P.c[i * 4 + 3] = o.a; P.s[i] = o.s; P.gr[i] = o.gr ?? 0; P.g[i] = o.g ?? 0; P.max[i] = P.life[i] = o.t; }
  track(w, x, y, z, nx, nz, a) {
    const L = this.sk.last[w]; if (a <= 0.02) { this.sk.last[w] = null; return; } const hw = 0.10, c = [x + nx * hw, y + 0.015, z + nz * hw, x - nx * hw, y + 0.015, z - nz * hw];
    if (L) { const d = Math.hypot(L.x - x, L.z - z); if (d < 0.45) return; if (d < 3) { const i = this.sk.i; this.sk.i = (i + 1) % this.sN; this.sk.p.set([...L.c, ...c], i * 12); this.sk.a.set([L.a, L.a, a, a], i * 4); this.sg.attributes.position.addUpdateRange(i * 12, 12); this.sg.attributes.al.addUpdateRange(i * 4, 4); this.sg.attributes.position.needsUpdate = this.sg.attributes.al.needsUpdate = true; } }
    this.sk.last[w] = { x, z, c, a };
  }
  hide(o) { const r = this.inst.get(o); if (!r) return; const M = new THREE.Matrix4().makeScale(0, 0, 0); M.setPosition(o.x, -999, o.z); r[0].setMatrixAt(r[1], M); r[0].instanceMatrix.needsUpdate = true; }
  throw(mesh, pos, vel, ang, life = 14) { this.group.add(mesh); mesh.position.set(...pos); this.debris.push({ m: mesh, v: vel, w: ang, t: life, rest: 0 }); if (this.debris.length > 46) { const d = this.debris.shift(); this.group.remove(d.m); } }
  breakProp(o, v) {
    const R = Math.random, t = o.p ? o.p.type : 'zaun', src = o.p || o.w; this.hide(src);
    if (!this.dbg) { const g = (x, y, z, k) => new Geo().box(-x, -y, -z, x, y, z, k).build(); this.dbg = { brett: g(0.5, 0.06, 0.03, 'brett'), holz: g(0.05, 0.4, 0.05, 'holz'), heu: g(0.22, 0.16, 0.2, 'heu'), schild: g(0.6, 0.36, 0.02, 'pfeilL'), tafel: g(0.5, 0.4, 0.02, 'tafel') }; }
    const list = t === 'bale' ? ['heu', 'heu', 'heu', 'heu', 'heu'] : t === 'arrow' ? ['schild', 'holz'] : t === 'board' ? ['tafel', 'holz'] : ['brett', 'brett', 'brett', 'holz', 'holz']; const x = src.x, z = src.z, y = (o.y ?? src.y) + 0.5;
    for (const k of list) this.throw(new THREE.Mesh(this.dbg[k], this.atMat), [x + R() * 0.8 - 0.4, y + R() * 0.5, z + R() * 0.8 - 0.4], [v[0] * (0.35 + R() * 0.5) + R() * 3 - 1.5, 1.5 + R() * 3.5, v[2] * (0.35 + R() * 0.5) + R() * 3 - 1.5], [R() * 10 - 5, R() * 10 - 5, R() * 10 - 5]);
    if (t === 'bale') for (let i = 0; i < 24; i++) this.puffAt(x, y, z, v[0] * 0.3 + R() * 5 - 2.5, 1 + R() * 3, v[2] * 0.3 + R() * 5 - 2.5, { c: [0.85, 0.72, 0.38], a: 1, s: 0.05 + R() * 0.05, g: 5, t: 1.4 });
  }
  update(dt, cam, camVel) {
    this.time += dt; U.uTime.value = this.time; this.farUpdate(cam.position.x, cam.position.z); if (this.fern) inselBild(this, dt, cam); if (this.rotoren) windDrehen(this, dt); this.sichtbar(cam);
    const P = this.pt; let live = false; for (let i = 0; i < this.pN; i++) { if (P.life[i] <= 0) continue; live = true; P.life[i] -= dt; const k = i * 3, u = P.life[i] / P.max[i]; if (P.life[i] <= 0) { P.c[i * 4 + 3] = 0; continue; } P.v[k + 1] -= P.g[i] * dt; const dr = P.g[i] > 1 ? 0.4 : 1.6; P.v[k] *= 1 - dr * dt; P.v[k + 2] *= 1 - dr * dt; if (P.g[i] <= 1) P.v[k + 1] *= 1 - dr * dt; P.p[k] += P.v[k] * dt; P.p[k + 1] += P.v[k + 1] * dt; P.p[k + 2] += P.v[k + 2] * dt; P.s[i] += P.gr[i] * dt; P.c[i * 4 + 3] = P.a[i] * (u < 0.7 ? u / 0.7 : 1); }
    if (live || this._wl) for (const k of ['position', 'pc', 'ps']) this.pg.attributes[k].needsUpdate = true; this._wl = live;
    for (let i = this.debris.length - 1; i >= 0; i--) { const d = this.debris[i], m = d.m; if (d.rest > 0.6) continue; d.v[1] -= 9.81 * dt; m.position.x += d.v[0] * dt; m.position.y += d.v[1] * dt; m.position.z += d.v[2] * dt; m.rotation.x += d.w[0] * dt; m.rotation.y += d.w[1] * dt; m.rotation.z += d.w[2] * dt; const g = this.st.height(m.position.x, m.position.z, -1) + (d.h ?? 0.08); if (m.position.y < g) { m.position.y = g; d.v[1] = Math.abs(d.v[1]) * 0.32; d.v[0] *= 0.62; d.v[2] *= 0.62; for (let q = 0; q < 3; q++) d.w[q] *= 0.6; if (Math.hypot(...d.v) < 0.7) d.rest += 0.2; } }
    this.applyWeather(dt, cam, camVel);
  }
  sichtbar(cam) {
    const weit = U.uFog.value.y + 6, far = this.st.nick?.pan ? Math.min(weit, 1300) : this.fern || this.st.nick?.fern ? Math.min(weit, HANDY && this.st.nick.fern ? 600 : 900) : weit, cx = cam.position.x, cz = cam.position.z;
    for (const m of this.meshes) { const c = m.userData.c, d = Math.hypot(c.x - cx, c.z - cz) - m.userData.r; m.visible = m.userData.berg ? weit > 760 && d < weit : d < Math.min(m.userData.weit || far, this.fern || m.userData.weit > 900 ? weit : 1e9); }
  }
  /* zweite Bildhälfte: alles, was an der Kamera hängt, Zeit und Wetter laufen nur einmal */
  sicht2(dt, cam, camVel) {
    if (this.fern) inselBild(this, 0, cam);
    this.sichtbar(cam); this.see(cam.position.x, cam.position.z); const o = this.off2 || (this.off2 = new THREE.Vector3()); o.addScaledVector(this.uFall.value, -dt).addScaledVector(camVel, dt); this.uVel.value.copy(camVel); this.uOff.value.copy(o); this.umKamera(dt, cam);
  }
  dispose() { const gs = new Set(), ms = new Set(); this.group.traverse(o => { if (o.geometry) gs.add(o.geometry); if (o.material) ms.add(o.material); if (o.isInstancedMesh) o.dispose(); }); gs.forEach(g => g.dispose()); ms.forEach(m => m.dispose()); this.sky1.t.dispose(); this.sky2.t.dispose(); }
}
