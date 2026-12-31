/* Isländische Landschaft: Bodentexturen, Fernsicht bis 64 km, Bäche und Wasserfälle, Dampf, Eis, Basalt, Bauten, Schafe */
import * as THREE from 'three';
import { rng, fbm, vnoise, clamp, lerp, sat, smooth, HANDY } from './util.js';
import * as T from './tex.js';
import { SUEDPFLANZE, suedGruppe } from './suedatlantik.js';
import { mat, U, GL_FOG, GL_LIGHT } from './world.js';

/* ---------- Texturen ---------- */
const px = c => [c >> 16 & 255, c >> 8 & 255, c & 255];
/* alle Böden auf gleiche mittlere Helligkeit 0,5, die Farbe kommt aus dem Luftbild */
const boden = (S, f) => {
  const c = T.canvas(S, S), g = c.getContext('2d'); f(g, S);
  const im = g.getImageData(0, 0, S, S), d = im.data; let m = 0; for (let i = 0; i < d.length; i += 4) m += d[i] * 0.33 + d[i + 1] * 0.5 + d[i + 2] * 0.17;
  m /= d.length / 4; const k = 127.5 / m; for (let i = 0; i < d.length; i += 4) for (let j = 0; j < 3; j++) d[i + j] *= k; g.putImageData(im, 0, 0);
  return T.toTex(c, { aniso: 8 });
};
const um = (g, S, x, y, r, f) => { for (const a of [0, -S, S]) for (const b of [0, -S, S]) if (x + a > -r && x + a < S + r && y + b > -r && y + b < S + r) { g.save(); g.translate(x + a, y + b); f(); g.restore(); } };
const grund = (g, S, col, amp, seed, f) => { const im = g.createImageData(S, S), d = im.data, a = px(col); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const n = (fbm(x / S * f, y / S * f, seed, 5, f, f) - 0.5) * 2 * amp, i = (y * S + x) * 4; for (let j = 0; j < 3; j++) d[i + j] = a[j] + n; d[i + 3] = 255; } g.putImageData(im, 0, 0); };
const stein = (g, R, r, v, w = 1) => { const k = 5 + Math.floor(R() * 3), P = []; for (let i = 0; i < k; i++) { const a = (i + R.range(-0.3, 0.3)) / k * 6.283; P.push([Math.cos(a) * r * R.range(0.75, 1.1), Math.sin(a) * r * R.range(0.55, 0.85)]); } const pf = o => { g.beginPath(); P.forEach((p, i) => i ? g.lineTo(p[0] + o, p[1] + o) : g.moveTo(p[0] + o, p[1] + o)); g.closePath(); }; g.fillStyle = `rgba(20,18,18,${0.5 * w})`; pf(r * 0.28); g.fill(); g.fillStyle = `rgb(${v},${v * 0.97},${v * 0.94})`; pf(0); g.fill(); g.fillStyle = 'rgba(255,255,255,0.13)'; g.beginPath(); g.moveTo(...P[0]); for (const p of P.slice(Math.floor(k / 2))) g.lineTo(...p); g.fill(); };
const kies = () => boden(512, (g, S) => { const R = rng(41); grund(g, S, 0x7c7874, 20, 3, 8); for (let i = 0; i < 5200; i++) { const r = R.range(0.8, 2.6) * (R() < 0.05 ? 2.6 : 1); um(g, S, R() * S, R() * S, 9, () => stein(g, R, r, R.range(82, 176), 0.8)); } });
const moos = () => boden(512, (g, S) => {
  const R = rng(43); grund(g, S, 0x70745a, 34, 5, 5);
  for (let i = 0; i < 150; i++) { const r = R.range(18, 60), v = R() < 0.5 ? '34,36,26' : '166,170,128'; um(g, S, R() * S, R() * S, r, () => { const q = g.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, `rgba(${v},0.20)`); q.addColorStop(1, `rgba(${v},0)`); g.fillStyle = q; g.fillRect(-r, -r, 2 * r, 2 * r); }); }
  for (let i = 0; i < 9000; i++) { const x = R() * S, y = R() * S, n = vnoise(x / 26, y / 26, 8), v = lerp(66, 178, clamp(n * 0.75 + R() * 0.4 - 0.05, 0, 1)); um(g, S, x, y, 7, () => { g.strokeStyle = `rgba(${v},${v * 1.02},${v * 0.76},0.6)`; g.lineWidth = R.range(0.6, 1.5); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(R.range(-2, 2), -2, R.range(-4, 4), -R.range(2, 6.5)); g.stroke(); }); }
  for (let i = 0; i < 90; i++) um(g, S, R() * S, R() * S, 8, () => stein(g, R, R.range(1.6, 4.4), R.range(96, 150), 0.6));
});
const lava = () => boden(512, (g, S) => {
  const R = rng(47); grund(g, S, 0x5e5b59, 46, 7, 9);
  for (let i = 0; i < 3400; i++) { const x = R() * S, y = R() * S, r = R.range(1.6, 8) * (R() < 0.06 ? 1.9 : 1), n = vnoise(x / 34, y / 34, 12); um(g, S, x, y, 18, () => { g.rotate(R() * 6); stein(g, R, r, lerp(52, 158, clamp(n * 0.7 + R() * 0.45, 0, 1))); }); }
  for (let i = 0; i < 4200; i++) um(g, S, R() * S, R() * S, 5, () => { g.fillStyle = R() < 0.62 ? 'rgba(14,13,14,0.6)' : 'rgba(200,194,186,0.25)'; g.beginPath(); g.ellipse(0, 0, R.range(0.5, 2.2), R.range(0.5, 1.6), R() * 3, 0, 7); g.fill(); });
});
/* Lupine: blaue Kerzen über handförmigem Laub */
const lupine = seed => { const R = rng(seed), c = T.canvas(128, 128), g = c.getContext('2d'); for (let i = 0; i < 74; i++) { const x = R.range(14, 114), l = R.range(22, 56), v = R.range(0.75, 1.2); g.strokeStyle = `rgb(${72 * v},${104 * v},${62 * v})`; g.lineWidth = R.range(1.4, 3); g.beginPath(); g.moveTo(64 + (x - 64) * 0.6, 128); g.quadraticCurveTo(x, 128 - l * 0.5, x + R.range(-9, 9), 128 - l); g.stroke(); } for (let i = 0; i < 13; i++) { const x = R.range(16, 112), h = R.range(34, 58), y0 = R.range(56, 78); for (let t = 0; t < 1; t += 0.035) { const w = 5.6 * (1 - t * 0.75), v = R.range(0.75, 1.2); g.fillStyle = `rgb(${(92 + 60 * t) * v},${(84 + 50 * t) * v},${(172 + 30 * t) * v})`; g.beginPath(); g.ellipse(x + R.range(-1, 1) * w * 0.5, y0 - t * h, w * 0.6, 2.2, 0, 0, 7); g.fill(); } } return c; };

export const inselTexturen = (w, cache) => {
  const st = w.st, get = (k, f) => cache[k] || (cache[k] = f());
  w.tx = { g: get('iKies', kies), f: get('iMoos', moos), r: get('iLava', lava) };
  w.road = [get('iWeg' + st.def.weg, () => T.roadTex('schotter', 21, st.def.weg)), get('sasphaltL', () => T.roadTex('asphaltL', 22))];
  w.ortho = () => ({ ortho: st.nick.tex(), wmap: get('wasser', () => T.waterTex()), road3: get('spflaster', () => T.roadTex('pflaster', 23)), fernT: fernTex(st.nick) });
  w.atlas = get('iAtlas', () => {
    const c = T.atlasCanvas('bayern'), g = c.getContext('2d'), R = rng(5), basalt = (r, a, b) => { g.save(); g.beginPath(); g.rect(...r); g.clip(); g.fillStyle = '#4b4847'; g.fillRect(...r); for (let i = 0; i < 420; i++) { const v = R.range(a, b); g.fillStyle = `rgba(${v},${v * 0.97},${v * 0.95},0.55)`; g.fillRect(r[0] + R() * r[2], r[1] + R() * r[3], R.range(2, 13), R.range(1.5, 7)); } for (let i = 0; i < 150; i++) { g.fillStyle = `rgba(16,15,16,${R.range(0.2, 0.6)})`; g.beginPath(); g.arc(r[0] + R() * r[2], r[1] + R() * r[3], R.range(0.5, 1.7), 0, 7); g.fill(); } g.restore(); };
    basalt(T.ATLAS.fels, 52, 118); basalt(T.ATLAS.mauer, 48, 112); return T.toTex(c, { aniso: 8 });
  });
  w.plants = {}; for (const k of ['fichte', 'birke', 'busch']) w.plants[k] = [0, 1].map(v => get('p' + k + v, () => T.toTex(T.plantCanvas(k, 31 + v * 17), { pre: 1, clampS: 1, clampT: 1 })));
  w.plants.gras = [0, 1].map(v => get('iGras' + v, () => { const c = T.plantCanvas('gras', 31 + v * 17), g = c.getContext('2d'); g.globalCompositeOperation = 'source-atop'; g.fillStyle = v ? 'rgba(84,78,44,0.45)' : 'rgba(58,72,38,0.45)'; g.fillRect(0, 0, c.width, c.height); return T.toTex(c, { pre: 1, clampS: 1, clampT: 1 }); }));
  if (st.nick.sued) {
    const N = st.nick, tex = (k, v) => get('p' + k + v, () => T.toTex(T.plantCanvas(k, 31 + v * 17), { pre: 1, clampS: 1, clampT: 1 }));
    for (const k of Object.keys(SUEDPFLANZE)) w.plants[k] = [tex(k, 0), tex(k, 1)];
    /* Sträucher, Farn und Gras dieser Insel */
    w.plants.busch = N.strauch.map((k, v) => tex(k, v)); w.plants.farn = [tex('farn', 0), tex('farn', 1)]; w.plants.gras = [tex(N.gras, 0), tex(N.gras, 1)];
    w.plants.gruppe = [0, 1].map(v => get('gr' + st.def.karte + v, () => T.toTex(suedGruppe(N.arten, N.wuchs, (k, i) => T.plantCanvas(k, 31 + i * 17), 51 + v * 9), { pre: 1, clampS: 1, clampT: 1 })));
  }
  w.lupT = get('iLup', () => T.toTex(lupine(9), { pre: 1, clampS: 1, clampT: 1 }));
  w.fanT = get('fan', () => T.toTex(T.fanCanvas(8), { pre: 1, clampS: 1, clampT: 1 })); w.puff = get('puff', () => T.puffTex());
};
const fernTex = N => { if (N.fernT) return N.fernT; const t = N.fernT = new THREE.Texture(N.fernBild); t.flipY = false; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 8; t.needsUpdate = true; return t; };
/* Boden: Farbe aus dem Luftbild, außerhalb aus der Fernsicht, nahe Kies, Moos und Lava */
export const GL_INSEL = `
  { vec3 o=texture2D(ortho,vO).rgb; vec2 e=abs(vO-0.5)*2.0; vec2 fu=clamp((vec2(-vW.x,vW.z)+6000.0)/12000.0,0.002,0.998); o=mix(o,texture2D(fernT,vec2(fu.x*0.66667,fu.y)).rgb,smoothstep(0.955,0.995,max(e.x,e.y)));
    /* Hänge, die im Luftbild im Schlagschatten liegen, nicht schwarz lassen; schwarzer Sand in der Ebene bleibt */ { float od=dot(o,vec3(0.33,0.5,0.17)), st=1.0-smoothstep(0.84,0.95,abs(normalize(cross(dFdx(vW),dFdy(vW))).y)); vec3 h=mix(o/max(od,0.02),vec3(0.96,1.0,0.86),0.82)*(0.25+0.32*od); o=mix(o,h,st*(1.0-smoothstep(0.20,0.36,od))); }
    float di=distance(vW,cameraPosition); vec3 a=mix(texture2D(map,vUv*0.9).rgb,texture2D(mapB,vUv*1.05).rgb,vMix.x); a=mix(a,texture2D(mapC,vUv*0.8).rgb,vMix.y);
    float dg=dot(a,vec3(0.33,0.5,0.17))/0.5; vec3 b=mix(texture2D(map,vUv*0.17).rgb,texture2D(mapC,vUv*0.13).rgb,vMix.y); float g2=dot(b,vec3(0.33,0.5,0.17))/0.5;
    float ol=dot(o,vec3(0.33,0.5,0.17)); vec3 na=mix(o,a*(ol/0.5)*vec3(1.02,1.0,0.98),0.30*(1.0-smoothstep(12.0,110.0,di)));
    c=na*mix(dg,1.0,smoothstep(30.0,190.0,di)*0.72)*mix(g2,1.0,0.5); }`;

/* ---------- Fernsicht ---------- */
const FERNLICHT = `vec3 lichtF(vec3 n){ return mix(uGnd,uAmb,n.y*0.5+0.5)+uSunC*max(dot(n,uSun),0.0); }`;
const fernMat = (map, weit, u) => new THREE.ShaderMaterial({
  defines: weit ? { WEIT: 1 } : {}, uniforms: { ...U, map: { value: map }, uRand: u },
  vertexShader: `uniform vec3 uAmb,uGnd,uSun,uSunC; attribute float was; varying vec2 vUv; varying vec3 vW,vL; varying float vS; ${FERNLICHT}
    void main(){ vec3 p=position; vec2 d=p.xz-cameraPosition.xz; p.y-=dot(d,d)*6.9e-8; vUv=uv; vW=p; vS=was; vL=lichtF(normalize(normal)); vec4 q=viewMatrix*vec4(p,1.0); gl_Position=projectionMatrix*q;
    #ifdef WEIT
    gl_Position.z=-q.z*1.00401-300.6;
    #endif
    }`,
  fragmentShader: `varying vec2 vUv; varying vec3 vW,vL; varying float vS; uniform sampler2D map,uSky; uniform float uRand; ${GL_FOG}
    void main(){
    #ifndef WEIT
    if(distance(vW.xz,cameraPosition.xz)<uRand) discard;
    #endif
    vec3 o=texture2D(map,vUv).rgb, c=o*vL; c=mix(c,vec3(0.80)+0.18*(1.0-exp(-(c-0.80)/0.3)),step(vec3(0.80),c));
    if(vS>0.3){ vec3 v=normalize(vW-cameraPosition); vec3 r=texture2D(uSky,vec2(atan(v.x,v.z)/3.14159,clamp(abs(v.y)*0.9+0.03,0.02,0.9))).rgb; c=mix(c,mix(c,r,0.30+0.45*pow(1.0-abs(v.y),4.0)),smoothstep(0.3,0.7,vS)); }
    gl_FragColor=vec4(fogIt(c,vW,cameraPosition),1.0); }`,
});
/* quadratisches Netz aus Höhenpunkten, innen auf Wunsch offen, in Felder geteilt, damit nur der Blickwinkel gezeichnet wird */
const netz = (n, r, y, uv, was, loch = 0) => {
  const nv = n * n, p = new Float32Array(nv * 3), nn = new Float32Array(nv * 3), u = new Float32Array(nv * 2), w = new Float32Array(nv), c = (2 * r) / (n - 1), TL = 6, ix = Array.from({ length: TL * TL }, () => []), H = new Float32Array(nv);
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) H[k] = y(-r + i * c, -r + j * c, i, j);
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
    const x = -r + i * c, z = -r + j * c, gx = (H[k + (i < n - 1 ? 1 : 0)] - H[k - (i ? 1 : 0)]) / ((i && i < n - 1 ? 2 : 1) * c), gz = (H[k + (j < n - 1 ? n : 0)] - H[k - (j ? n : 0)]) / ((j && j < n - 1 ? 2 : 1) * c), l = 1 / Math.hypot(gx, 1, gz), t = uv(x, z);
    p[k * 3] = x; p[k * 3 + 1] = H[k]; p[k * 3 + 2] = z; nn[k * 3] = -gx * l; nn[k * 3 + 1] = l; nn[k * 3 + 2] = -gz * l; u[k * 2] = t[0]; u[k * 2 + 1] = t[1]; w[k] = was(x, z);
    if (i < n - 1 && j < n - 1 && !(loch && Math.max(Math.abs(x), Math.abs(x + c)) < loch && Math.max(Math.abs(z), Math.abs(z + c)) < loch)) ix[Math.floor((j * TL) / (n - 1)) * TL + Math.floor((i * TL) / (n - 1))].push(k, k + n, k + 1, k + 1, k + n, k + n + 1);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); g.setAttribute('was', new THREE.BufferAttribute(w, 1));
  return ix.filter(l => l.length).map(l => { const t = new THREE.BufferGeometry(), a = new THREE.Vector3(1e9, 1e9, 1e9), b = new THREE.Vector3(-1e9, -1e9, -1e9), v = new THREE.Vector3(); for (const k in g.attributes) t.setAttribute(k, g.attributes[k]); t.setIndex(l); for (const k of l) { v.set(p[k * 3], p[k * 3 + 1], p[k * 3 + 2]); a.min(v); b.max(v); } b.y += 5; a.y -= Math.min(700, r * r * 1.4e-7); t.boundingSphere = new THREE.Sphere(a.clone().add(b).multiplyScalar(0.5), a.distanceTo(b) / 2); return t; });
};
const leerG = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3)); return g; }, leerM = () => new THREE.ShaderMaterial({ depthTest: false, depthWrite: true, vertexShader: 'void main(){ gl_Position=vec4(2.0,2.0,2.0,1.0); }', fragmentShader: 'void main(){ gl_FragColor=vec4(0.0); }' });
const fernsicht = w => {
  const N = w.st.nick, q = HANDY ? 2 : 1, [n0, r0, n1, r1, n2, r2] = N.J.fern, tf = fernTex(N), rand = (w.fernRand = { value: 800 }), meer = 0.6 - N.J.y0, zu = (G, m, o, leer) => { const L = G.map(g => { const me = new THREE.Mesh(g, m); me.renderOrder = o; me.matrixAutoUpdate = false; w.group.add(me); return me; }); if (leer) { /* nach jedem Ring die Tiefe leeren, der nächste liegt immer davor */ const e = new THREE.Mesh(leerG(), leerM()); e.frustumCulled = false; e.renderOrder = o + 0.02; e.onAfterRender = r => r.clearDepth(); w.group.add(e); L.push(e); } return L; };
  /* Bildteil der Fernsicht: links 6 km, rechts oben 16 km, rechts unten 64 km */
  const ring = (F, n, r, loch, uv, o) => zu(netz((n - 1) / q + 1, r, (x, z, i, j) => { const y = F[j * q * n + i * q]; return y < meer ? -N.J.y0 : y; }, (x, z) => uv(clamp((r - x) / (2 * r), 0.002, 0.998), clamp((z + r) / (2 * r), 0.002, 0.998)), (x, z) => (F[Math.round((z + r) / ((2 * r) / (n - 1))) * n + Math.round((x + r) / ((2 * r) / (n - 1)))] < meer ? 1 : 0), loch), fernMat(tf, 1, rand), o, 1);
  w.fern = [ring(N.F2, n2, r2, r1 - 1600, (u, v) => [(2 + u) / 3, v / 2], -9.7), ring(N.F1, n1, r1, r0 - 380, (u, v) => [(2 + u) / 3, 0.5 + v / 2], -9.6), ring(N.F0, n0, r0, 2300, (u, v) => [(u * 2) / 3, v], -9.5)].flat();
  const n = HANDY ? 126 : 251, tief = (x, z) => (Math.max(Math.abs(x), Math.abs(z)) > 2470 ? 14 : 1.4);
  w.nahF = zu(netz(n, 2500, (x, z) => N.hoehe(x, z) - tief(x, z), (x, z) => N.uv(x, z), (x, z) => (N.klasse(x, z) === 9 ? 1 : 0)), fernMat(N.tex(), 0, rand), -9.4);
};

/* ---------- Bauteile mit Eckfarben ---------- */
export class Bau {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; }
  tri(a, b, c, f, uf) { const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], d = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], m = [e[1] * d[2] - e[2] * d[1], e[2] * d[0] - e[0] * d[2], e[0] * d[1] - e[1] * d[0]], l = Math.hypot(...m) || 1; for (const [i, q] of [a, b, c].entries()) { this.p.push(...q); this.n.push(m[0] / l, m[1] / l, m[2] / l); this.u.push(...(uf ? uf[i] : [(q[0] + q[2]) / 2.4, q[1] / 2.4])); this.c.push(...f); } }
  quad(a, b, c, d, f) { this.tri(a, b, c, f); this.tri(a, c, d, f); return this; }
  box(x0, y0, z0, x1, y1, z1, f, top = f) { const q = (a, b, c, d, k) => this.quad(a, b, c, d, k); q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], f); q([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], f); q([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], f); q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], f); q([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], top); return this; }
  stab(a, b, r, f) { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), s = new THREE.Vector3().crossVectors(d, u).normalize().multiplyScalar(r), t = new THREE.Vector3().crossVectors(s, d).normalize().multiplyScalar(r), E = (q, i, j) => [q[0] + s.x * i + t.x * j, q[1] + s.y * i + t.y * j, q[2] + s.z * i + t.z * j]; for (const [i, j, k, l] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) this.quad(E(a, k, l), E(a, i, j), E(b, i, j), E(b, k, l), f); return this; }
  dreh(ry, x = 0, y = 0, z = 0, ab = 0) { const c = Math.cos(ry), s = Math.sin(ry); for (let i = ab; i < this.p.length; i += 3) { const a = this.p[i], b = this.p[i + 2]; this.p[i] = a * c + b * s + x; this.p[i + 1] += y; this.p[i + 2] = -a * s + b * c + z; const e = this.n[i], f = this.n[i + 2]; this.n[i] = e * c + f * s; this.n[i + 2] = -e * s + f * c; } return this; }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('farbe', new THREE.Float32BufferAttribute(this.c, 3)); return g; }
}
let glattT, blechT; const glatt = () => glattT ??= (() => { const c = T.canvas(64, 64), g = c.getContext('2d'), R = rng(3); g.fillStyle = '#e4e4e4'; g.fillRect(0, 0, 64, 64); for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},${R() * 0.07})`; g.fillRect(R() * 64, R() * 64, 2, 2); } return T.toTex(c); })();
const blech = () => blechT ??= (() => { const c = T.canvas(128, 128), g = c.getContext('2d'); g.fillStyle = '#dcdcdc'; g.fillRect(0, 0, 128, 128); for (let x = 0; x < 128; x += 8) { g.fillStyle = 'rgba(0,0,0,0.15)'; g.fillRect(x, 0, 3, 128); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x + 4, 0, 2, 128); } return T.toTex(c, { aniso: 8 }); })();
export const setze = (w, b, weit = 2600, tex = glatt()) => { if (!b.p.length) return null; const m = new THREE.Mesh(b.geo(), mat(['VFARBE'], { map: tex }, { side: THREE.DoubleSide })); w.addMesh(m); m.userData.weit = weit; return m; };

/* Dorfkirche: Schiff mit steilem Dach, Turm mit Spitzhelm, Rundbogenfenster */
const KIRCHE = { 'Seyðisfjarðarkirkja': { wand: [0.42, 0.66, 0.84], dach: [0.50, 0.52, 0.54], putz: [0.96, 0.96, 0.94], helm: [0.44, 0.47, 0.50], h: 5.2 }, 'Víkurkirkja': { wand: [0.97, 0.97, 0.95], dach: [0.62, 0.15, 0.12], putz: [0.97, 0.97, 0.95], helm: [0.62, 0.15, 0.12], h: 4.8 }, 'Reyniskirkja': { wand: [0.95, 0.95, 0.92], dach: [0.55, 0.16, 0.13], putz: [0.9, 0.9, 0.88], helm: [0.55, 0.16, 0.13], h: 4.0 } };
const kirche = (w, k) => {
  const f = KIRCHE[k.name] || KIRCHE['Reyniskirkja'], b = new Bau(), a = k.w / 2, l = k.l / 2, t = Math.min(a * 0.52, 2.1), h = f.h, r = a * 1.12, z1 = l - t * 1.6, dk = [0.12, 0.13, 0.15];
  b.box(-a, -1.6, -l, a, 0.35, z1, [0.55, 0.54, 0.52]); b.box(-a, 0.35, -l, a, h, z1, f.wand);
  for (const [z, s] of [[-l, -1], [z1, 1]]) s < 0 ? b.tri([a, h, z], [-a, h, z], [0, h + r, z], f.wand) : b.tri([-a, h, z], [a, h, z], [0, h + r, z], f.wand);
  const o = 0.35, e = (o * r) / a; b.quad([a + o, h - e, z1 + o], [a + o, h - e, -l - o], [0, h + r, -l - o], [0, h + r, z1 + o], f.dach); b.quad([-a - o, h - e, -l - o], [-a - o, h - e, z1 + o], [0, h + r, z1 + o], [0, h + r, -l - o], f.dach);
  for (let i = 0, n = Math.max(3, Math.round((l + z1) / 3)); i < n; i++) { const z = lerp(-l + 1.4, z1 - 1.4, i / (n - 1)); for (const s of [1, -1]) { b.box(s * (a + 0.05) - 0.06, 1.5, z - 0.62, s * (a + 0.05) + 0.06, h - 0.75, z + 0.62, f.putz); b.box(s * (a + 0.1) - 0.06, 1.65, z - 0.46, s * (a + 0.1) + 0.06, h - 0.9, z + 0.46, dk); } }
  for (const s of [1, -1]) for (const z of [-l, z1]) b.box(s * a - 0.12, 0.35, z - 0.12, s * a + 0.12, h, z + 0.12, f.putz);
  const zt = z1 + t * 0.2, H = h + r + 1.6; b.box(-t, -1.6, zt, t, H, zt + 2 * t, f.wand); for (const s of [1, -1]) for (const q of [zt, zt + 2 * t]) b.box(s * t - 0.13, 0, q - 0.13, s * t + 0.13, H, q + 0.13, f.putz);
  b.box(-t - 0.22, H, zt - 0.22, t + 0.22, H + 0.3, zt + 2 * t + 0.22, f.putz); const s = [0, H + 0.3 + t * 3.1, zt + t], E = [[-t - 0.1, zt - 0.1], [t + 0.1, zt - 0.1], [t + 0.1, zt + 2 * t + 0.1], [-t - 0.1, zt + 2 * t + 0.1]].map(([x, z]) => [x, H + 0.3, z]); E.forEach((q, i) => b.tri(E[(i + 1) % 4], q, s, f.helm));
  b.box(-0.05, s[1] - 0.2, s[2] - 0.05, 0.05, s[1] + 1.3, s[2] + 0.05, f.putz); b.box(-0.4, s[1] + 0.65, s[2] - 0.05, 0.4, s[1] + 0.77, s[2] + 0.05, f.putz);
  const zf = zt + 2 * t; b.box(-0.8, 0.3, zf, 0.8, 2.9, zf + 0.12, f.putz); b.box(-0.62, 0.35, zf + 0.05, 0.62, 2.7, zf + 0.18, [0.34, 0.24, 0.17]); b.box(-0.5, H - 2.5, zf, 0.5, H - 0.7, zf + 0.1, f.putz); b.box(-0.36, H - 2.35, zf + 0.04, 0.36, H - 0.85, zf + 0.14, dk);
  setze(w, b.dreh(k.ry, k.x, k.y, k.z), 2600, blech());
};
/* Hängebrücke über den Abfluss der Gletscherlagune */
const haengebruecke = (w, a, b) => {
  const st = w.st, G = new Bau(), n = [0.80, 0.80, 0.78], k = [0.34, 0.35, 0.36], P = (i, d, y) => { i = clamp(Math.round(i), 0, st.n - 1); return [st.x[i] + Math.cos(st.h[i]) * d, y, st.z[i] - Math.sin(st.h[i]) * d]; }, m = (a + b) / 2, ya = st.y[a], yb = st.y[b], ym = st.y[Math.round(m)], Ht = 12.5, B = st.hw[Math.round(m)] + 1.3;
  for (const i of [a + 3, b - 3]) { const y = st.y[i]; for (const s of [1, -1]) { const u = P(i, s * (B + 0.5), y - 9), o = P(i, s * B, y + Ht); G.stab(u, o, 0.42, n); } for (const h of [5.6, Ht - 0.5]) G.stab(P(i, -B, y + h), P(i, B, y + h), 0.34, n); }
  for (const s of [1, -1]) {
    const y = t => lerp(ya, yb, t) + 1.5 + (Ht - 1.7) * (2 * t - 1) ** 2, A = a + 3, E = b - 3, M = 26; let v = null;
    for (let j = 0; j <= M; j++) { const t = j / M, q = P(lerp(A, E, t), s * B, y(t)); if (v) G.stab(v, q, 0.09, k); if (j && j < M) G.stab([q[0], q[1], q[2]], P(lerp(A, E, t), s * B, st.y[Math.round(lerp(A, E, t))] + 0.1), 0.025, k); v = q; }
    G.stab(P(A, s * B, ya + Ht), P(a - 26, s * B, st.y[Math.max(0, a - 26)] - 0.4), 0.09, k); G.stab(P(E, s * B, yb + Ht), P(b + 26, s * B, st.y[Math.min(st.n - 1, b + 26)] - 0.4), 0.09, k);
  }
  setze(w, G);
};
/* Basaltnadeln im Meer */
const nadeln = (w, L) => {
  const b = new Bau(), y0 = -w.st.nick.J.y0; L.forEach(([x, z, r, h], q) => {
    const R = rng(q * 77 + 5), n = 11, m = 9, P = [], phi = R() * 6; for (let j = 0; j <= m; j++) { const t = j / m, o = []; for (let i = 0; i < n; i++) { const a = i / n * 6.283, k = (1 - t * 0.94) ** 0.72 * (0.78 + 0.44 * vnoise(i * 0.9 + q * 7, j * 0.6, 3)) * (1 + 0.28 * Math.cos(2 * (a - phi))); o.push([x + Math.cos(a) * r * k + Math.sin(phi) * t * r * 0.25, y0 - 4 + t * (h + 4) + (vnoise(i * 1.7, j * 1.3, q) - 0.5) * h * 0.09 * (t > 0 ? 1 : 0), z + Math.sin(a) * r * k]); } P.push(o); }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const e = (i + 1) % n, v = 0.15 + 0.13 * vnoise(i * 1.3, j * 2.1, q + 9) + (j > m - 3 ? 0.10 : 0), f = j > m - 3 && R() < 0.5 ? [v * 1.05, v * 1.2, v * 0.8] : [v, v * 0.97, v * 0.96]; b.quad(P[j][e], P[j][i], P[j + 1][i], P[j + 1][e], f); }
  }); setze(w, b, 6000);
};
const rohre = (w, L) => { const st = w.st, b = new Bau(); for (const P of L) for (let i = 1; i < P.length; i++) { const [p, q] = [P[i - 1], P[i]], l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(l / 9)); for (let j = 0; j < n; j++) { const e = t => { const x = lerp(p[0], q[0], t / n), z = lerp(p[1], q[1], t / n); return [x, st.height(x, z, -1) + 0.75, z]; }, c = e(j), d = e(j + 1); if (st.distAt((c[0] + d[0]) / 2, (c[2] + d[2]) / 2) < 11) continue; b.stab(c, d, 0.34, [0.74, 0.76, 0.77]); b.box(c[0] - 0.12, c[1] - 1.2, c[2] - 0.12, c[0] + 0.12, c[1], c[2] + 0.12, [0.4, 0.4, 0.4]); } } setze(w, b, 1500); };

/* ---------- Wasser, Dampf, Eis ---------- */
const baeche = (w, L, fall = []) => {
  const st = w.st, N = st.nick, p = [], u = [], s = [], ix = [];
  for (const [b0, P] of L) {
    let v = null, lauf = 0, alt = null; const Q = [];
    for (let i = 1; i < P.length; i++) { const [a, b] = [P[i - 1], P[i]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4)); for (let j = i === 1 ? 0 : 1; j <= n; j++) Q.push([lerp(a[0], b[0], j / n), lerp(a[1], b[1], j / n)]); }
    const Y = Q.map(q => st.gridT(...q)); for (let i = 0; i < Q.length; i++) {
      const [x, z] = Q[i], a = Q[Math.max(0, i - 1)], b = Q[Math.min(Q.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, g = Math.abs(Y[Math.min(Q.length - 1, i + 1)] - Y[Math.max(0, i - 1)]) / l, D = st.distAt(x, z);
      if (Math.max(Math.abs(x), Math.abs(z)) > 2480 || D < 7.5 || (alt && Math.hypot(x - alt[0], z - alt[1]) < 0.01)) { v = null; continue; } alt = [x, z];
      let br = b0 * 0.5 * (1 + 0.5 * vnoise(i * 0.4, b0, 3)); for (const [fx, fz, fb, fr] of fall) { const d = Math.hypot(x - fx, z - fz); if (d < fr) br = Math.max(br, fb * 0.5 * smooth(fr, fr * 0.5, d) * smooth(0.18, 0.55, g)); }
      const nx = (b[1] - a[1]) / l, nz = -(b[0] - a[0]) / l, k = p.length / 3, m = 3; for (let j = 0; j < m; j++) { const e = (j / (m - 1) * 2 - 1) * br, X = x + nx * e, Z = z + nz * e; p.push(X, Math.max(st.gridT(X, Z), j === 1 ? Y[i] : -1e9) + 0.10 + 0.45 * smooth(0.25, 0.8, g), Z); u.push(j / (m - 1), lauf); s.push(smooth(0.10, 0.55, g)); }
      lauf += 4 / Math.max(1.2, br); if (v !== null) for (let j = 0; j < m - 1; j++) ix.push(v + j, k + j, v + j + 1, v + j + 1, k + j, k + j + 1); v = k;
    }
  }
  if (!ix.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('sturz', new THREE.Float32BufferAttribute(s, 1)); g.setIndex(ix);
  const m = new THREE.ShaderMaterial({ uniforms: { ...U, map: { value: T.waterTex() } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'attribute float sturz; varying vec2 vUv; varying float vS; varying vec3 vW; void main(){ vUv=uv; vS=sturz; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); }', fragmentShader: `varying vec2 vUv; varying float vS; varying vec3 vW; uniform sampler2D map,uSky; uniform float uTime; uniform vec3 uAmb; ${GL_LIGHT} ${GL_FOG}
    void main(){ float t=uTime*(0.35+0.9*vS); float a=texture2D(map,vec2(vUv.x*0.7,vUv.y*0.13-t*0.32)).r, b=texture2D(map,vec2(vUv.x*1.7+0.3,vUv.y*0.22-t*0.55)).g; float sch=smoothstep(0.40,0.60,(a+b)*0.5+vS*0.17); vec3 v=normalize(vW-cameraPosition); vec3 sk=texture2D(uSky,vec2(atan(v.x,v.z)/3.14159,0.35)).rgb; vec3 l=uAmb*1.25+uSunC*0.45+lamps(vW)*0.4; vec3 c=mix(mix(vec3(0.15,0.19,0.20)*l,sk,0.30),vec3(0.90,0.94,0.97)*min(l,vec3(1.08)),max(sch*(0.35+0.65*vS),vS*0.62)); float r=smoothstep(0.0,0.22,vUv.x)*smoothstep(1.0,0.78,vUv.x); gl_FragColor=vec4(fogIt(c,vW,cameraPosition),r*mix(0.80,0.97,vS)); }` });
  const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = 1; me.matrixAutoUpdate = false; w.group.add(me);
};
const dampf = (w, L) => {
  const st = w.st, k = HANDY ? 9 : 16, n = L.length * k, q = new THREE.InstancedBufferGeometry(), R = rng(8), a = new Float32Array(n * 4), b = new Float32Array(n * 2); q.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]);
  L.forEach(([x, z, s], i) => { const y = st.gridT(x, z); for (let j = 0; j < k; j++) { a.set([x + R.range(-0.5, 0.5) * s, y, z + R.range(-0.5, 0.5) * s, s], (i * k + j) * 4); b.set([(j + R() * 0.7) / k, R()], (i * k + j) * 2); } }); q.setAttribute('ort', new THREE.InstancedBufferAttribute(a, 4)); q.setAttribute('ph', new THREE.InstancedBufferAttribute(b, 2)); q.instanceCount = n;
  const m = new THREE.ShaderMaterial({ uniforms: { ...U, map: { value: w.puff } }, transparent: true, depthWrite: false, vertexShader: `attribute vec4 ort; attribute vec2 ph; uniform float uTime; uniform vec3 uWind; varying vec2 vUv; varying float vA; varying vec3 vW; void main(){ float s=ort.w, t=fract(uTime*(0.10+0.05*ph.y)/sqrt(s)+ph.x); vec3 p=ort.xyz+vec3(uWind.x*3.5+sin(uTime*0.5+ph.y*9.0)*0.35,0.0,uWind.z*3.5+cos(uTime*0.4+ph.y*7.0)*0.35)*t*s*3.0; p.y+=(1.0-(1.0-t)*(1.0-t))*11.0*s*(0.7+0.5*ph.y); float g=s*mix(0.7,4.6,t)*(0.8+0.5*ph.y); vec4 q=viewMatrix*vec4(p,1.0); float c=cos(ph.y*6.3+t*1.2), e=sin(ph.y*6.3+t*1.2); q.xy+=mat2(c,e,-e,c)*position.xy*g; vUv=position.xy*0.5+0.5; vA=smoothstep(0.0,0.10,t)*pow(1.0-t,1.25)*0.62*smoothstep(1.0,6.0,-q.z); vW=p; gl_Position=projectionMatrix*q; }`, fragmentShader: `varying vec2 vUv; varying float vA; varying vec3 vW; uniform sampler2D map; uniform vec3 uAmb; ${GL_FOG} void main(){ vec4 t=texture2D(map,vUv); vec3 c=min(vec3(1.0),(uAmb*1.05+uSunC*0.55))*t.r; gl_FragColor=vec4(fogIt(c,vW,cameraPosition),t.a*vA); }` });
  const me = new THREE.Mesh(q, m); me.frustumCulled = false; me.renderOrder = 4; w.group.add(me);
};
const eisberge = (w, L) => {
  const st = w.st, N = st.nick, G = [0, 1, 2, 3].map(v => { const R = rng(v * 31 + 7), g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, c = new Float32Array(p.count * 3), f = v * 9.7; for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = 0.62 + 0.75 * vnoise(x * 1.7 + f, z * 1.7 + y * 1.3 + f, 4); x *= k; z *= k; y = (y > 0 ? y ** 0.8 : y * 0.35) * (0.45 + 1.1 * vnoise(x * 1.5 + f, z * 1.5 + f, 6)); p.setXYZ(i, x * 0.55, y, z * 0.55); const t = sat(y * 1.1 + 0.12), s = vnoise(y * 7 + f, x * 2 + z, 2) > 0.74 ? 0.55 : 1; c.set([lerp(0.42, 0.95, t) * s, lerp(0.74, 0.98, t) * s, lerp(0.90, 1.02, t) * s], i * 3); } g.computeVertexNormals(); g.setAttribute('farbe', new THREE.BufferAttribute(c, 3)); return g; }), m = mat(['VFARBE'], { map: glatt() });
  const by = [[], [], [], []]; L.forEach(([x, z, a, b, r], i) => by[i % 4].push({ x, z, a, b, r, h: Math.min(13, 0.9 + Math.min(a, b) * (0.20 + 0.22 * vnoise(i * 3.1, 2, 5))), y: N.hoehe(x, z) })); const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(), n0 = w.meshes.length;
  by.forEach((l, v) => l.length && w.instance(l, G[v], m, (o, M, c) => { q.setFromAxisAngle(up, -o.r); M.compose(p.set(o.x, o.y - 0.1, o.z), q, s.set(o.a, o.h, o.b)); c.setRGB(1, 1, 1); }, 640)); for (const e of w.meshes.slice(n0)) e.userData.weit = 3600;
};

/* ---------- Schafe, Warten, gelbe Stangen, Lupinen ---------- */
/* unregelmäßiger Klumpen: Fell, Köpfe, Feldsteine */
const klumpen = (b, x, y, z, rx, ry, rz, f, d = 1, q = 0, wirr = 0.16) => { const g = new THREE.IcosahedronGeometry(1, d), P = g.attributes.position, e = i => { const u = P.getX(i), v = P.getY(i), w = P.getZ(i), k = 1 - wirr / 2 + wirr * vnoise(u * 3.1 + q * 7, v * 3.1 + w * 2.3 + q, 5); return [x + u * rx * k, y + v * ry * k, z + w * rz * k]; }; for (let i = 0; i < P.count; i += 3) { const m = (P.getY(i) + P.getY(i + 1) + P.getY(i + 2)) / 3, l = 0.86 + 0.16 * m; b.tri(e(i), e(i + 1), e(i + 2), f.map(v => v * l)); } };
const schaf = () => { const b = new Bau(), W = [1, 1, 1], D = [0.24, 0.22, 0.21]; klumpen(b, 0, 0.62, -0.04, 0.35, 0.34, 0.54, W, 2, 1, 0.3); klumpen(b, 0, 0.82, 0.40, 0.20, 0.22, 0.22, W, 1, 2, 0.3); klumpen(b, 0, 0.88, 0.60, 0.10, 0.12, 0.19, D, 1, 3); for (const s of [1, -1]) { b.stab([s * 0.09, 0.98, 0.50], [s * 0.24, 0.95, 0.47], 0.03, D); b.stab([s * 0.05, 1.01, 0.55], [s * 0.15, 1.12, 0.42], 0.022, [0.72, 0.66, 0.54]); for (const z of [-0.36, 0.28]) b.stab([s * 0.16, 0.42, z], [s * 0.16, -0.04, z], 0.032, D); } return b.geo(); };
const varda = () => { const b = new Bau(), R = rng(12); for (let j = 0; j < 9; j++) { const n = 8 - (j >> 1) - (j > 6 ? 2 : 0), r = 0.80 - j * 0.078; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + j * 0.7, v = R.range(0.26, 0.48), g = R.range(0.17, 0.28); klumpen(b, Math.cos(a) * r * 0.72, j * 0.185, Math.sin(a) * r * 0.72, g * 1.2, g * 0.62, g, [v, v * 0.97, v * 0.94], 1, i + j * 9, 0.5); } } klumpen(b, 0.02, 1.72, 0, 0.13, 0.20, 0.11, [0.4, 0.39, 0.38], 1, 77, 0.5); return b.geo(); };
const stika = () => { const b = new Bau(), G = [0.96, 0.78, 0.10]; b.box(-0.045, -0.3, -0.03, 0.045, 1.02, 0.03, G); b.box(-0.05, 0.76, -0.036, 0.05, 0.90, 0.036, [0.95, 0.95, 0.95]); return b.geo(); };
const kleinteile = w => {
  const st = w.st, by = {}; for (const p of st.props) (by[p.type] ??= []).push(p); const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), pos = new THREE.Vector3(), sc = new THREE.Vector3(), m = (w.kleinM = mat(['VFARBE'], { map: glatt() })), std = (o, M, c) => { q.setFromAxisAngle(up, o.ry); M.compose(pos.set(o.x, o.y, o.z), q, sc.setScalar(o.s)); const l = w.lum(o.x, o.z); c.setRGB(l, l, l); };
  if (by.varda) w.instance(by.varda, varda(), m, std, 128); if (by.stika) w.instance(by.stika, stika(), m, std, 192, null, 420);
  if (by.lupine) { const g = new THREE.BufferGeometry(), P = [], uv = [], n = [], ix = []; for (let k = 0; k < 2; k++) { const a = k * 1.571, c = Math.cos(a) * 0.62, s = Math.sin(a) * 0.62, i = P.length / 3; P.push(-c, -0.05, -s, c, -0.05, s, c, 0.98, s, -c, 0.98, -s); for (let j = 0; j < 4; j++) n.push(0, 1, 0); uv.push(0, 0, 1, 0, 1, 1, 0, 1); ix.push(i, i + 1, i + 2, i, i + 2, i + 3); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); w.instance(by.lupine, g, mat(['PLANT', 'CUT'], { map: w.lupT }, { side: THREE.DoubleSide }), std, 128, null, 260); }
  if (st.schafe?.length) { const g = schaf(), S = (w.schafM = new THREE.InstancedMesh(g, m, st.schafe.length)); S.frustumCulled = false; const F = [[0.93, 0.91, 0.85], [0.26, 0.22, 0.20], [0.56, 0.44, 0.34]], c = new THREE.Color(); st.schafe.forEach((o, i) => S.setColorAt(i, c.setRGB(...F[o.f]))); w.group.add(S); schafe(w, 0, null, true); }
};
const schafe = (w, dt, cam, alle) => {
  const S = w.schafM; if (!S) return; const st = w.st, M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3(), a = U.uCar.value; let neu = alle;
  st.schafe.forEach((o, i) => { const dx = o.x - a.x, dz = o.z - a.z, d = Math.hypot(dx, dz); if (!alle && (dt <= 0 || d > 34)) return; const v = alle ? 0 : 5.5 * smooth(34, 14, d); if (v > 0.05) { o.ry = Math.atan2(dx, dz) + 0.5 * Math.sin(i * 2.4); const nx = o.x + Math.sin(o.ry) * v * dt, nz = o.z + Math.cos(o.ry) * v * dt; if (st.distAt(nx, nz) > 6 && st.nick.klasse(nx, nz) !== 9) { o.x = nx; o.z = nz; } o.t = (o.t || 0) + dt * v * 2.2; } const y = st.height(o.x, o.z, -1) + (v > 0.05 ? Math.abs(Math.sin(o.t)) * 0.10 : 0); q.setFromAxisAngle(up, o.ry); M.compose(p.set(o.x, y, o.z), q, s.setScalar(o.s)); S.setMatrixAt(i, M); neu = 1; });
  if (neu) S.instanceMatrix.needsUpdate = true;
};

/* Aufbau nach Gelände, Häusern und Wasser */
export const inselBauen = w => {
  const st = w.st, I = st.nick.J.isl || {}; fernsicht(w); for (const m of w.meshes) if (Object.values(w.nickM || {}).includes(m.material)) m.userData.weit = 2600;
  if (I.bach) baeche(w, I.bach, I.fall); if (I.dampf) dampf(w, I.dampf); if (I.eis) eisberge(w, I.eis); if (I.nadeln) nadeln(w, I.nadeln); if (I.rohr) rohre(w, I.rohr); if (I.haenge) for (const [a, b] of st.geo.e.br) haengebruecke(w, a, b);
  for (const k of st.kirchen || []) kirche(w, k); kleinteile(w);
};
/* je Bild: Sichtweite der Kamera, Übergang zur Fernsicht, Schafe */
export const inselBild = (w, dt, cam) => {
  if (cam.far < 7000) { cam.far = 95000; cam.updateProjectionMatrix(); } const y = U.uFog.value.y; w.fernRand.value = Math.min(800, y - 30); for (const m of w.fern) m.visible = y > 2300; schafe(w, dt, cam);
};
