import * as THREE from 'three';
import { rng, clamp, lerp, sat, smooth, vnoise, HANDY } from './util.js';
import { U, GL_LIGHT, GL_FOG, Geo } from './world.js';
import { canvas, toTex } from './tex.js';
import { Cockpit } from './cockpit.js';
import { FOTO } from './fotos.js';
import { seriendruck } from './alltagbilder.js';

const TW = 1024, TH = 512, S = 118;
const line = (a, z) => { /* Stützpunkte absteigend in z */ if (z >= a[0][0]) return a[0][1]; for (let i = 1; i < a.length; i++) if (z >= a[i][0]) return lerp(a[i - 1][1], a[i][1], (a[i - 1][0] - z) / (a[i - 1][0] - a[i][0] || 1)); return a[a.length - 1][1]; };
const PANELS = ['body', 'haube', 'heck', 'stossF', 'stossR', 'tuerL', 'tuerR'];

const VS = `
varying vec2 vUv; varying vec3 vN,vW,vL; uniform float uFlat;
void main(){ vUv=uv; vL=position; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`;
const FS = `
varying vec2 vUv; varying vec3 vN,vW,vL; uniform sampler2D map,mask,uSky; uniform vec3 uAmb,uGnd,uDirtC; uniform float uDirt,uShade,uBrake,uRev; uniform vec2 uHead; uniform float uAlpha;
${GL_LIGHT}
${GL_FOG}
float h2(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
float ns(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y); }
void main(){
  vec4 t=texture2D(map,vUv); vec3 m=texture2D(mask,vUv).rgb; vec3 n=normalize(vN); vec3 v=normalize(vW-cameraPosition);
  float nl=max(dot(n,uSun),0.0); vec3 lit=mix(uGnd,uAmb*1.12,n.y*0.5+0.5)+uSunC*nl*uShade+lamps(vW)*0.55;
  float dn=ns(vL.zy*7.0+vL.x)*0.6+ns(vL.zy*19.0)*0.4; float dirt=clamp(uDirt*(1.75-vL.y*1.25)+uDirt*0.35-(1.0-dn)*0.85,0.0,1.0)*step(0.01,uDirt); dirt*=0.90;
  vec3 c=mix(t.rgb,uDirtC*(0.8+0.4*dn),dirt)*lit;
  vec3 r=reflect(v,n); float az=atan(r.x,r.z)/3.14159; vec3 sk=r.y>0.0?texture2D(uSky,vec2(az,clamp(asin(clamp(r.y,0.0,1.0))/1.1,0.01,0.98))).rgb:mix(uFogC,uGnd*0.8,clamp(-r.y*4.0,0.0,1.0));
  float fr=0.10+0.60*pow(1.0-max(dot(-v,n),0.0),4.0); float gl=m.r*(1.0-dirt); c=mix(c,sk*mix(0.55,1.0,uShade),clamp(gl*fr*1.5,0.0,0.85));
  vec3 hv=normalize(uSun-v); c+=uSunC*pow(max(dot(n,hv),0.0),42.0)*gl*0.55*uShade;
  c+=vec3(1.0,0.10,0.05)*m.g*(uBrake*1.3+0.12*step(0.01,uHead.x+uHead.y))+vec3(1.0,0.95,0.8)*m.b*(vL.x>0.0?uHead.x:uHead.y)*(1.0-dirt*0.5);
  gl_FragColor=vec4(fogIt(c,vW,cameraPosition),uAlpha);
}`;
export function carMat(map, mask, own) { return new THREE.ShaderMaterial({ uniforms: { ...U, map: { value: map }, mask: { value: mask }, ...own }, vertexShader: VS, fragmentShader: FS }); }

const lum = c => { const n = parseInt(c.slice(1), 16); return (0.3 * (n >> 16) + 0.59 * (n >> 8 & 255) + 0.11 * (n & 255)) / 255; }, kon = c => lum(c) > 0.52 ? '#1b1c20' : '#f5f1e6';
function font(g, px, w = 800, it = true) { g.font = `${it ? 'italic ' : ''}${w} ${px}px "Saira Extra Condensed", "Arial Narrow", sans-serif`; }

export class CarModel {
  constructor(spec) {
    this.spec = spec; this.g = new THREE.Group(); this.zc = spec.wb * (1 - 2 * spec.cgF) / 2; this.dents = 0; this.R = rng(3);
    this.own = { uDirt: { value: 0 }, uDirtC: { value: new THREE.Vector3(0.45, 0.36, 0.26) }, uShade: { value: 1 }, uBrake: { value: 0 }, uRev: { value: 0 }, uHead: { value: new THREE.Vector2() }, uAlpha: { value: 1 } };
    this.foto = FOTO[spec.id] && FOTO[spec.id].bild ? FOTO[spec.id] : null;
    this.shell(); this.paint(); this.panels(); this.extras(); this.wheels(); this.interior(); this.reset();
  }
  /* ---------- Karosserie aus Längsschnitten ---------- */
  shell() {
    const sp = this.spec, s = sp.shape, F = sp.L / 2, za = sp.wb / 2, ra = sp.wr + 0.07; this.F = F; this.ra = ra;
    const fz = s.top[0][0], bz = s.top[s.top.length - 1][0]; this.fz = fz; this.bz = bz; ((this.u0 = this.foto ? 2.1695 + this.foto.z0 : F + 0.1), (this.u1 = this.foto ? 2.1695 - this.foto.z0 : F + 0.1)); 
    const doorA = za - ra - 0.05, doorB = Math.max(-za + ra + 0.06, s.doors === 4 ? -0.08 : -0.42); this.doorA = doorA; this.doorB = doorB;
    let Z = [fz, bz, s.cowl, s.ws, s.rw, s.deck, doorA, doorB, (s.cowl + s.ws) / 2, (s.rw + s.deck) / 2, 0]; for (const p of s.top) Z.push(p[0]);
    const arch = []; for (const c of [za, -za]) for (const k of [0.93, 0.72, 0.38, 0, -0.38, -0.72, -0.93]) Z.push(c + ra * k);
    for (let z = fz; z > bz; z -= 0.20) Z.push(z);
    Z = [...new Set(Z.map(z => +z.toFixed(3)))].sort((a, b) => b - a); const Q = []; for (const z of Z) if (!Q.length || Q[Q.length - 1] - z > 0.045 || [fz, bz, s.cowl, s.deck, s.ws, s.rw].includes(z)) { if (Q.length && Q[Q.length - 1] - z < 0.02) Q.pop(); Q.push(z); }
    const st = []; for (const z of Q) { let near = false; for (const c of [za, -za]) for (const e of [1, -1]) if (Math.abs(z - (c + e * ra)) < 0.055) near = true; if (!near) st.push([z, 0]); }
    for (const c of [za, -za]) { st.push([c + ra + 0.001, 0], [c + ra, 1], [c - ra, 1], [c - ra - 0.001, 0]); } st.sort((a, b) => b[0] - a[0]); this.st = st;
    const ring = (z, inA) => {
      const top = line(s.top, z), belt = Math.min(line(s.belt, z), top - 0.015), sill = line(s.sill, z); let w = line(s.wide, z), bot = sill, fl = 0;
      for (const c of [za, -za]) { const d = Math.abs(z - c); fl = Math.max(fl, smooth(ra + 0.20, ra * 0.75, d)); if (inA && d <= ra + 0.002) bot = Math.max(bot, sp.wr + Math.sqrt(Math.max(0, ra * ra - d * d)) - 0.02); }
      const cab = z <= s.cowl && z >= s.deck, up = cab ? (z > s.ws ? (s.cowl - z) / (s.cowl - s.ws) : z < s.rw ? (z - s.deck) / (s.rw - s.deck) : 1) : 0;
      const rw = lerp(w - 0.13, s.roofW, up), ye = lerp(top - 0.022, top - 0.055, up); const m1 = lerp(bot, belt, 0.36), m2 = lerp(bot, belt, 0.72);
      const f = s.flare * fl; return [[(w - s.tumble * 0.7) + f, bot], [w + f * 1.05, m1], [w + f * 0.8, m2], [w - 0.028 + f * 0.25, belt], [lerp(w - 0.075, w - 0.06, up), lerp(Math.min(belt + 0.02, ye), belt + 0.025, up)], [rw, Math.max(ye, belt + 0.022)], [rw * 0.52, top - 0.006], [0, top]];
    };
    const inArch = (z, a) => a || [za, -za].some(c => Math.abs(z - c) < ra - 0.004);
    const P = this.P = [], add = (x, y, z) => { P.push(x, y, z); return P.length / 3 - 1; }; const rows = [];
    for (const [z, a] of st) { const r = ring(z, inArch(z, a)), l = r.map(([x, y]) => add(x, y, z)), rr = r.map(([x, y], i) => i === 7 ? l[7] : add(-x, y, z)); rows.push({ z, a, l, r: rr, ring: r }); } this.rows = rows;
    const tr = this.tris = []; /* a,b,c, Projektion, Feld */
    const SEG = 7; const quad = (a, b, c, d, pr, pn) => { tr.push([a, b, c, pr, pn], [a, c, d, pr, pn]); };
    for (let i = 0; i < rows.length - 1; i++) {
      const A = rows[i], B = rows[i + 1], zm = (A.z + B.z) / 2; const inside = [za, -za].some(c => Math.abs(zm - c) < ra);
      for (let k = 0; k < SEG; k++) {
        let pr = k >= 5 ? 'T' : 'S'; if (k === 4 && !(zm < s.cowl && zm > s.deck)) pr = 'T';
        let pn = 'body'; if (k >= 4 && zm > s.cowl) pn = 'haube'; else if (k >= 4 && zm < s.deck) pn = 'heck'; else if (k <= 3 && k >= 0 && zm < doorA && zm > doorB) pn = k < 3 ? 'tuer' : 'body'; if (k <= 1 && zm > za + ra) pn = 'stossF'; if (k <= 1 && zm < -za - ra) pn = 'stossR';
        const L = pn === 'tuer' ? 'tuerL' : pn, Rr = pn === 'tuer' ? 'tuerR' : pn;
        quad(A.l[k], B.l[k], B.l[k + 1], A.l[k + 1], pr === 'S' ? 'L' : 'T', L); quad(B.r[k], A.r[k], A.r[k + 1], B.r[k + 1], pr === 'S' ? 'R' : 'T', Rr);
      }
    }
    /* Bug und Heck */
    const topY = (row, x) => { const [a, b, c] = [row.ring[5], row.ring[6], row.ring[7]]; return x > b[0] ? lerp(b[1], a[1], (x - b[0]) / (a[0] - b[0])) : lerp(c[1], b[1], x / b[0]); };
    const cap = (row, sg, pr, pB) => { const N = 6, g = []; for (let k = 0; k < 6; k++) { const [x, y] = row.ring[k], q = []; for (let j = 0; j <= N; j++) { const u = j / N * 2 - 1; q.push(j === 0 ? row.r[k] : j === N ? row.l[k] : add(x * u, k === 5 ? topY(row, Math.abs(x * u)) : y, row.z + (k === 5 ? 0 : sg * 0.07 * (1 - u * u) * (k < 2 ? 1.25 : 0.7)))); } g.push(q); }
      for (let k = 0; k < 5; k++) for (let j = 0; j < N; j++) { const a = g[k][j], b = g[k][j + 1], c = g[k + 1][j + 1], d = g[k + 1][j], pn = k < 2 ? pB : k >= 2 && sg < 0 ? 'heck' : 'body'; if (sg > 0) quad(a, b, c, d, pr, pn); else quad(b, a, d, c, pr, pn); }
      /* Überlappung unter der Oberseite */ const pt = sg > 0 ? 'body' : 'heck', un = g[5].map(v => add(P[v * 3], P[v * 3 + 1] - 0.010, P[v * 3 + 2] - sg * 0.09)); for (let j = 0; j < N; j++) { if (sg > 0) quad(g[5][j], g[5][j + 1], un[j + 1], un[j], 'T', pt); else quad(g[5][j + 1], g[5][j], un[j], un[j + 1], 'T', pt); } };
    cap(rows[0], 1, 'F', 'stossF'); cap(rows[rows.length - 1], -1, 'H', 'stossR'); this.rest = new Float32Array(P); this.cur = new Float32Array(P);
  }
  uv(pr, x, y, z) { z *= this.foto?.sz || 1; const F = this.u0, H = 1.5, W = 0.98; let u, v; switch (pr) { case 'L': u = (F - z) * S; v = (H - y) * S; break; case 'R': u = 512 + (z + this.u1) * S; v = (H - y) * S; break; case 'T': u = (F - z) * S; v = 178 + (W + x) * S; break; case 'F': u = 512 + (W + x) * S; v = 178 + (H - y) * S; break; default: u = 768 + (W - x) * S; v = 178 + (H - y) * S; } return [u / TW, 1 - v / TH]; }
  /* ---------- Lack ---------- */
  grund() {
    /* Foto + Maske auf die Leinwand; Gegner bekommen andere Hausfarben und ihre eigene Startnummer */
    const f = this.foto,
      sp = this.spec,
      g = this.cx,
      m = this.mx;
    g.globalCompositeOperation = 'source-over';
    const serie = sp.farbton && f.farben, P0 = sp.paint;
    if (serie) this.serie = serie[1 + (Math.round(sp.farbton / 5) % (serie.length - 1))];
    if (sp.farbton && !serie && 'filter' in g) {
      g.filter = `hue-rotate(${sp.farbton}deg)`;
    }
    if (serie) seriendruck(g, f.bild[0], f.bild[1], P0.base, this.serie);
    else g.drawImage(f.bild[0], 0, 0, TW, 424);
    if ('filter' in g) {
      g.filter = 'none';
    }
    m.imageSmoothingEnabled = false;
    m.drawImage(f.bild[1], 0, 0, TW, 424);
    m.imageSmoothingEnabled = true;
    if (sp.farbton)
      for (const [r, a, b, h, w, rund] of f.nr || []) {
        const [u, v] = this.uv(r, r === 'T' ? b : r === 'F' || r === 'H' ? a : 0, r === 'T' ? 0 : b, r === 'L' || r === 'R' || r === 'T' ? a : 0),
          x = u * TW,
          y = (1 - v) * TH;
        g.save();
        g.translate(x, y);
        if (r === 'T') {
          g.rotate((Math.PI / 2) * (f.dreh || 1));
        }
        g.fillStyle = '#f3f0e6';
        if (rund) {
          g.beginPath();
          g.arc(0, 0, (w * S) / 2, 0, 7);
          g.fill();
        } else {
          g.fillRect((-w * S) / 2, (-h * S) / 2, w * S, h * S);
        }
        g.fillStyle = '#141416';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        font(g, Math.min(h * S * 0.92, w * S * 0.95), 800, false);
        g.fillText(sp.num, 0, h * S * 0.04);
        g.restore();
      }
  }
  paintFoto() {
    const k = HANDY || this.spec.farbton ? 1 : 2,
      c = (this.cv = canvas(TW * k, TH * k)),
      g = (this.cx = c.getContext('2d')),
      mk2 = (this.mv = canvas(TW, TH)),
      m = (this.mx = mk2.getContext('2d')),
      P = this.spec.paint;
    g.scale(k, k);
    g.imageSmoothingQuality = 'high';
    this.rb = P.base;
    this.grund();
    this.sw = {};
    [
      ['schwarz', '#141519', '#100000'],
      ['metall', '#6f7478', '#500000'],
      ['lack', this.serie || P.base, '#5a0000'],
      ['akzent', P.a, '#5a0000'],
      ['innen', '#34373d', '#000000'],
      ['rost', '#5b4636', '#000000'],
      ['lampe', '#eef2f4', '#c000ff'],
      ['kaefig', '#b7b9bb', '#300000'],
      ['sitz', this.foto.sitz || '#7a2a20', '#000000'],
      ['gummi', '#1b1b1d', '#000000'],
      ['chrom', '#c4cace', '#ff0000'],
      ['gelb', '#f3e3a0', '#c000ff'],
      ['akzentw', P.b || '#f1f1ee', '#5a0000'],
    ].forEach((a, i) => {
      g.fillStyle = a[1];
      g.fillRect(i * 32, 425, 32, 32);
      m.fillStyle = a[2];
      m.fillRect(i * 32, 425, 32, 32);
      this.sw[a[0]] = [(i * 32 + 16) / TW, 1 - 441 / TH];
    });
    if (this.foto.schild) {
      g.fillStyle = '#15161a';
      g.fillRect(480, 425, 150, 32);
      g.fillStyle = '#f3f2ec';
      g.fillRect(482, 427, 146, 28);
      g.fillStyle = '#15161a';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      font(g, 29, 800, false);
      g.fillText(this.foto.schild, 555, 442.5);
      g.fillStyle = '#d9772a';
      g.fillRect(640, 425, 32, 32);
      m.fillStyle = '#600000';
      m.fillRect(640, 425, 32, 32);
      this.sw.orange = [656 / TW, 1 - 441 / TH];
      g.fillStyle = this.foto.stoss || '#34373d';
      g.fillRect(680, 425, 32, 32);
      m.fillStyle = '#0a0000';
      m.fillRect(680, 425, 32, 32);
      this.sw.stoss = [696 / TW, 1 - 441 / TH];
      m.fillStyle = '#200000';
      m.fillRect(480, 425, 150, 32);
      this.schild = [480 / TW, 1 - 457 / TH, 630 / TW, 1 - 425 / TH];
    }
    this.map = toTex(c, { clampS: 1, clampT: 1, aniso: 8 });
    this.mask = toTex(mk2, { clampS: 1, clampT: 1, nomip: 1 });
    this.mat = carMat(this.map, this.mask, this.own);
    this.matIn = carMat(this.map, this.mask, { ...this.own, uDirt: { value: 0 } });
  }
  paint() {
    if (this.foto) return this.paintFoto();
    const c = this.cv = canvas(TW, TH), g = this.cx = c.getContext('2d'), mk = this.mv = canvas(TW, TH), m = this.mx = mk.getContext('2d'), sp = this.spec, s = sp.shape, P = sp.paint, F = this.F + 0.1, H = 1.5, W = 0.98, za = sp.wb / 2; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = P.base; g.fillRect(0, 0, TW, TH); m.fillStyle = '#5a0000'; m.fillRect(0, 0, TW, TH);
    const poly = (cx, a, f, k) => { cx.beginPath(); a.forEach((p, i) => { const q = k(p); i ? cx.lineTo(...q) : cx.moveTo(...q); }); cx.closePath(); cx.fillStyle = f; cx.fill(); };
    const side = (right, fn) => { const k = ([z, y]) => right ? [512 + (z + F) * S, (H - y) * S] : [(F - z) * S, (H - y) * S]; for (const cx of [g, m]) { cx.save(); cx.beginPath(); cx.rect(right ? 512 : 0, 0, 512, 178); cx.clip(); } fn(k, right ? 1 : -1); g.restore(); m.restore(); };
    const lv = (k, dir) => { /* Farbflächen, eigene Muster je Wagen */
      const a = P.a, b = P.b, d = P.c, L = this.F; switch (P.style) {
        case 'schraeg': poly(g, [[0.15, .1], [0.62, .1], [1.25, 1.6], [0.78, 1.6]], a, k); poly(g, [[0.02, .1], [0.13, .1], [0.76, 1.6], [0.65, 1.6]], d, k); poly(g, [[-L - .1, .1], [-0.7, .1], [-0.1, 1.6], [-L - .1, 1.6]], b, k); poly(g, [[-0.62, .1], [-0.55, .1], [0.05, 1.6], [-0.02, 1.6]], d, k); break;
        case 'pfeil': poly(g, [[L + .1, .1], [0.9, .1], [0.2, .62], [0.9, 1.15], [L + .1, 1.15]], a, k); poly(g, [[0.75, .1], [0.55, .1], [-0.15, .62], [0.55, 1.15], [0.75, 1.15], [0.05, .62]], d, k); poly(g, [[-L - .1, .1], [-1.0, .1], [-1.35, .62], [-1.0, 1.6], [-L - .1, 1.6]], b, k); break;
        case 'keil': poly(g, [[L + .1, .1], [L + .1, .52], [-L - .1, .86], [-L - .1, .1]], a, k); poly(g, [[L + .1, .55], [L + .1, .61], [-L - .1, .97], [-L - .1, .89]], b, k); poly(g, [[-0.9, .84], [-1.2, 1.6], [-L - .1, 1.6], [-L - .1, .99]], a, k); break;
        case 'streifen': poly(g, [[L + .1, .50], [L + .1, .66], [-L - .1, .66], [-L - .1, .50]], a, k); poly(g, [[L + .1, .45], [L + .1, .475], [-L - .1, .475], [-L - .1, .45]], b, k); poly(g, [[L + .1, .685], [L + .1, .71], [-L - .1, .71], [-L - .1, .685]], b, k); break;
        case 'dach': { const zz = []; for (let i = 0; i <= 12; i++) { const z = lerp(L + .1, -L - .1, i / 12); zz.push([z, line(s.belt, z) + 0.035]); } const h = zz.filter(p => p[0] < s.cowl + 0.12 && p[0] > s.deck - 0.05); poly(g, [...h, [s.deck - .05, 1.6], [s.cowl + .12, 1.6]], a, k); poly(g, [...zz.map(([z, y]) => [z, y - .075]), ...zz.map(([z, y]) => [z, y - .100]).reverse()], a, k); break; }
        case 'band': [a, b, d].forEach((c, i) => { const y = .40 + i * .070, e = .052, z = .15 - i * .045; poly(g, [[L + .1, y], [z, y], [z - 1.02, y + 1.2], [z - 1.07, y + 1.2], [z - .045, y + e], [L + .1, y + e]], c, k); }); break;
        case 'flanke': poly(g, [[L + .1, .1], [L + .1, .44], [-L - .1, .56], [-L - .1, .1]], a, k); poly(g, [[L + .1, .46], [L + .1, .50], [-L - .1, .63], [-L - .1, .58]], b, k); poly(g, [[L + .1, .515], [L + .1, .535], [-L - .1, .672], [-L - .1, .65]], d, k); break;
        case 'haube': poly(g, [[L + .1, .1], [L + .1, 1.2], [.98, 1.2], [.42, .1]], a, k); poly(g, [[.92, 1.2], [.80, 1.2], [.24, .1], [.36, .1]], b, k); poly(g, [[.74, 1.2], [.69, 1.2], [.13, .1], [.18, .1]], d, k); poly(g, [[-L - .1, .1], [-L - .1, .30], [.1, .30], [.0, .1]], a, k); break;
        default: poly(g, [[0.55, .1], [0.55, 1.6], [-0.95, 1.6], [-0.95, .1]], a, k); poly(g, [[-0.99, .1], [-0.99, 1.6], [-1.12, 1.6], [-1.12, .1]], b, k); poly(g, [[0.59, .1], [0.59, 1.6], [0.72, 1.6], [0.72, .1]], b, k); } };
    for (const right of [false, true]) side(right, (k, dir) => {
      lv(k, dir); const gr = g.createLinearGradient(0, 0, 0, 178); gr.addColorStop(0, 'rgba(255,255,255,0.10)'); gr.addColorStop(0.42, 'rgba(255,255,255,0.12)'); gr.addColorStop(0.52, 'rgba(0,0,0,0.05)'); gr.addColorStop(0.80, 'rgba(0,0,0,0.26)'); g.fillStyle = gr; g.fillRect(right ? 512 : 0, 0, 512, 178);
      /* Seitenscheiben */
      const win = []; const zs = []; for (let i = 0; i <= 26; i++) zs.push(lerp(s.cowl - 0.10, s.deck + (s.deck > -1.2 ? 0.05 : 0.14), i / 26)); const ringY = z => { const top = line(s.top, z), up = z > s.ws ? (s.cowl - z) / (s.cowl - s.ws) : z < s.rw ? (z - s.deck) / (s.rw - s.deck) : 1, be = line(s.belt, z); return [be + 0.05, Math.max(be + 0.05, lerp(top - 0.03, top - 0.10, up))]; };
      const seg = (z0, z1) => { const a = zs.filter(z => z < z0 && z > z1); const A = [z0, ...a, z1]; const up = A.map(z => [z, ringY(z)[1]]), lo = A.map(z => [z, ringY(z)[0]]).reverse(); const pg = [...up, ...lo]; poly(g, pg.map(p => p), '#0d1116', k); const [x0, y0] = k([z0, 1.35]), [x1, y1] = k([z1, 0.95]); const q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, '#2b3845'); q.addColorStop(0.55, '#161d25'); q.addColorStop(1, '#0c1015'); const ins = pg.map(([z, y]) => [lerp(z, (z0 + z1) / 2, 0.045), lerp(y, 1.12, 0.09)]); poly(g, ins, q, k); poly(m, ins, '#ff0000', k); };
      const split = s.doors === 4 ? [s.cowl - 0.08, -0.10, -0.92, s.deck + 0.16] : [s.cowl - 0.08, this.doorB - 0.03, s.deck + 0.16]; for (let i = 0; i < split.length - 1; i++) if (split[i] - split[i + 1] > 0.15) seg(split[i] - (i ? 0.045 : 0), split[i + 1] + 0.02);
      /* Fahrer und Käfig in der Scheibe angedeutet */
      g.fillStyle = 'rgba(190,196,204,0.16)'; for (const z of [0.06, 0.12]) { const [x, y] = k([z, 1.16]); g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); }
      /* Fugen */
      g.strokeStyle = 'rgba(12,12,14,0.72)'; g.lineWidth = 1.5; const ln = (...a) => { g.beginPath(); a.forEach((p, i) => { const q = k(p); i ? g.lineTo(...q) : g.moveTo(...q); }); g.stroke(); };
      const by = line(s.belt, this.doorA), dA = this.doorA, dB = this.doorB; ln([dA, .24], [dA, by], [s.cowl - 0.12, by + 0.06]); ln([dB, .24], [dB, line(s.belt, dB) + 0.05]); if (s.doors === 4) ln([-0.90, .60], [-0.96, .98]); ln([za + this.ra, .50], [this.F, .50]); ln([-za - this.ra, .52], [-this.F, .52]); ln([s.cowl, by - 0.05], [this.F - 0.1, line(s.belt, this.F - 0.1) - 0.02]);
      g.fillStyle = '#17181b'; for (const z of s.doors === 4 ? [dB + 0.14, -0.80] : [dB + 0.14]) { const [x, y] = k([z, line(s.belt, z) - 0.09]); g.fillRect(x - 9, y - 2.5, 18, 5); }
      g.fillStyle = 'rgba(16,16,18,0.92)'; const [, sy] = k([0, .255]); g.fillRect(right ? 512 : 0, sy, 512, 40); m.fillStyle = '#120000'; m.fillRect(right ? 512 : 0, sy, 512, 40);
      for (const c0 of [za, -za]) { const [x, y] = k([c0, sp.wr]); g.strokeStyle = 'rgba(10,10,12,0.75)'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, (this.ra + 0.012) * S, 0, 7); g.stroke(); }
      /* Startnummer und erfundene Sponsoren */ const L0 = this.F;
      const [nx, ny] = k([(dA + dB) / 2 + 0.02, .60]); g.fillStyle = '#f5f1e6'; if (sp.retro) { g.beginPath(); g.arc(nx, ny - 1, 25, 0, 7); g.fill(); g.strokeStyle = '#17181c'; g.lineWidth = 1.5; g.stroke(); g.fillStyle = '#17181c'; font(g, 35, 800, false); g.fillText(sp.num, nx, ny + 1); } else { g.fillRect(nx - 27, ny - 23, 54, 46); g.fillStyle = '#17181c'; font(g, 45, 900); g.fillText(sp.num, nx - 1, ny + 2); }
      const txt = (z, y, t, px, col, w = 800) => { const [a, b] = k([z, y]); g.fillStyle = col; font(g, px, w); g.fillText(t, a, b); }; const ds = P.style, onB = { schraeg: '#f5f1e6', pfeil: '#f3efe2', keil: '#f2c230', streifen: '#1d3a25', block: '#f4efe0' }[ds], sill = sp.retro ? kon(ds === 'flanke' || ds === 'keil' ? P.a : P.base) : 0;
      if (sp.retro && s.kunst) for (const q of [1, -1]) poly(g, [[q * (L0 + .1), .42], [q * (L0 + .1), .53], [q * (za + this.ra + .03), .53], [q * (za + this.ra + .03), .42]], '#1b1c1f', k);
      if (!(sp.retro && s.scoop)) txt(-za + 0.02, .82, "PIRELLI", 22, sp.retro ? kon(P.base) : ds === 'keil' ? '#1d1d22' : onB);
      if (s.doors === 4 && !sp.retro) txt(-0.52, .52, "CASTROL", 27, '#f5f1e6'); txt((dA + dB) / 2 + 0.02, .315, "BOSCH", 17, sill ? sill : ds === 'streifen' ? '#f1ead6' : ds === 'block' ? '#c63a22' : ds === 'keil' ? '#f2c230' : ds === 'pfeil' ? '#1f6f8b' : '#d8432a');
      font(g, 9.5, 700, false); g.fillStyle = 'rgba(240,238,230,0.92)'; const [cx2, cy2] = k([s.rw + 0.06, line(s.top, s.rw) - 0.022]); g.fillText(sp.crew, k([-0.32, 0])[0], cy2 + 1);
      const [lx, ly] = k([-this.F + 0.02, line(s.belt, -this.F + .1) - 0.10]); g.fillStyle = '#8e1c16'; g.fillRect(lx - 13, ly - 9, 26, 19); m.fillStyle = '#80ff00'; m.fillRect(lx - 13, ly - 9, 26, 19);
      const [fx, fy] = k([this.F - 0.06, line(s.belt, this.F - 0.1) - 0.05]); g.fillStyle = '#d9dfe2'; g.fillRect(fx - 12, fy - 5, 24, 13); m.fillStyle = '#c000ff'; m.fillRect(fx - 12, fy - 5, 24, 13);
    });
    /* Aufsicht */
    const T = ([z, x]) => [(F - z) * S, 178 + (W + x) * S]; g.save(); g.beginPath(); g.rect(0, 178, 512, 236); g.clip(); m.save(); m.beginPath(); m.rect(0, 178, 512, 236); m.clip();
    const L = this.F, X = 1; switch (P.style) { case 'schraeg': poly(g, [[0.78, -X], [1.25, -X], [1.25, X], [0.78, X]], P.a, T); poly(g, [[0.65, -X], [0.76, -X], [0.76, X], [0.65, X]], P.c, T); poly(g, [[-0.1, -X], [-0.1, X], [-L - .1, X], [-L - .1, -X]], P.b, T); poly(g, [[0.05, -X], [0.05, X], [-0.02, X], [-0.02, -X]], P.c, T); break; case 'pfeil': poly(g, [[L + .1, -X], [0.9, -X], [0.9, X], [L + .1, X]], P.a, T); poly(g, [[-1.0, -X], [-L - .1, -X], [-L - .1, X], [-1.0, X]], P.b, T); poly(g, [[0.4, -.16], [-1.0, -.16], [-1.0, .16], [0.4, .16]], P.c, T); break; case 'keil': poly(g, [[L + .1, -.30], [0.9, -.45], [-1.2, -.6], [-L, -X], [-L, X], [-1.2, .6], [0.9, .45], [L + .1, .30]], P.a, T); poly(g, [[L + .1, -.06], [-L, -.16], [-L, .16], [L + .1, .06]], P.b, T); break; case 'streifen': for (const x of [-0.24, 0.24]) poly(g, [[L + .1, x - .13], [-L, x - .13], [-L, x + .13], [L + .1, x + .13]], P.a, T); break;
      case 'dach': poly(g, [[s.cowl, -X], [s.cowl, X], [s.deck, X], [s.deck, -X]], P.a, T); poly(g, [[L + .1, -.075], [s.cowl, -.075], [s.cowl, .075], [L + .1, .075]], P.a, T); break;
      case 'band': [P.a, P.b, P.c].forEach((c, i) => { const x = .16 + i * .085; poly(g, [[L + .1, x], [-L - .1, x], [-L - .1, x + .063], [L + .1, x + .063]], c, T); }); break;
      case 'flanke': poly(g, [[L + .1, -.20], [s.cowl, -.26], [s.cowl, .26], [L + .1, .20]], P.a, T); for (const q of [1, -1]) poly(g, [[L + .1, q * .225], [s.cowl, q * .29], [s.cowl, q * .335], [L + .1, q * .265]], P.b, T); break;
      case 'haube': poly(g, [[L + .1, -X], [.95, -X], [.95, X], [L + .1, X]], P.a, T); poly(g, [[.90, -X], [.79, -X], [.79, X], [.90, X]], P.b, T); poly(g, [[-L - .1, -X], [-L + .20, -X], [-L + .20, X], [-L - .1, X]], P.a, T); break;
      default: poly(g, [[0.55, -X], [-0.95, -X], [-0.95, X], [0.55, X]], P.a, T); for (const [a, b] of [[0.72, 0.59], [-0.99, -1.12]]) poly(g, [[a, -X], [b, -X], [b, X], [a, X]], P.b, T); poly(g, [[L + .1, -.10], [0.72, -.10], [0.72, .10], [L + .1, .10]], P.a, T); }
    const glass = (z0, z1, w0, w1) => { const o = [[z0, -w0], [z0, w0], [z1, w1], [z1, -w1]]; poly(g, o, '#0b0e12', T); const q = o.map(([z, x]) => [lerp(z, (z0 + z1) / 2, 0.07), x * 0.94]); const gr = g.createLinearGradient(T([z0, 0])[0], 0, T([z1, 0])[0], 0); gr.addColorStop(0, '#1a222b'); gr.addColorStop(1, '#33424f'); poly(g, q, gr, T); poly(m, q, '#ff0000', T); };
    const wAt = z => line(s.wide, z) - 0.15; glass(s.cowl - 0.03, s.ws + 0.02, wAt(s.cowl) - 0.02, s.roofW - 0.05); if (s.rw - s.deck > 0.2) glass(s.deck + 0.07, s.rw - 0.03, wAt(s.deck) - 0.10, s.roofW - 0.06);
    g.fillStyle = P.b; { const [a, b] = T([s.ws + 0.10, -s.roofW + 0.08]); g.save(); g.translate(a + 2, 178 + W * S); g.rotate(Math.PI / 2); g.fillStyle = '#f5f1e6'; font(g, 14, 800); g.fillText(sp.name.split(" ")[0].toUpperCase(), 0, 0); g.restore(); }
    g.strokeStyle = 'rgba(12,12,14,0.65)'; g.lineWidth = 1.5; const tl = (...a) => { g.beginPath(); a.forEach((p, i) => { const q = T(p); i ? g.lineTo(...q) : g.moveTo(...q); }); g.stroke(); }; const hw = wAt(1.3); tl([s.cowl + 0.01, -hw], [L - 0.12, -hw + 0.06]); tl([s.cowl + 0.01, hw], [L - 0.12, hw - 0.06]); tl([s.cowl + 0.012, -hw], [s.cowl + 0.012, hw]); tl([s.deck - 0.01, -wAt(-1.7)], [s.deck - 0.01, wAt(-1.7)]);
    g.fillStyle = '#141518'; if (s.gurt) for (const x of [-0.34, 0.34]) { const [a, b] = T([L, x]), [c2] = T([s.cowl, x]); g.fillStyle = '#5a3a22'; g.fillRect(a, b - 2.5, c2 - a, 5); g.fillStyle = '#c9cdd0'; g.fillRect(a + 20, b - 4, 5, 8); } if (s.lamellen) for (let z = s.deck - 0.10; z > -L + 0.24; z -= 0.085) { const [a, b] = T([z, 0]); g.fillStyle = '#141518'; g.fillRect(a, b - 0.33 * S, 5.5, 0.66 * S); g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(a + 5.5, b - 0.33 * S, 1.2, 0.66 * S); } g.fillStyle = '#141518'; if (!sp.retro) for (const x of [-0.34, 0.34]) { const [a, b] = T([1.62, x]); g.fillRect(a - 20, b - 11, 40, 22); g.fillStyle = 'rgba(255,255,255,0.10)'; for (let q = 0; q < 5; q++) g.fillRect(a - 18 + q * 8, b - 11, 2, 22); g.fillStyle = '#141518'; }
    if (s.scoop === 2) { for (const x of [-0.42, 0, 0.42]) { const [a, b] = T([-1.30, x]); g.fillRect(a - 26, b - 16, 52, 32); g.fillStyle = 'rgba(255,255,255,0.12)'; for (let q = 0; q < 7; q++) g.fillRect(a - 24 + q * 7.4, b - 16, 2, 32); g.fillStyle = '#141518'; } }
    { const [a, b] = T([(s.ws + s.rw) / 2 - 0.05, 0]); g.save(); g.translate(a, b); g.rotate(-Math.PI / 2); g.fillStyle = '#f5f1e6'; if (sp.retro) { g.beginPath(); g.arc(0, 0, 27, 0, 7); g.fill(); } else g.fillRect(-26, -23, 52, 46); g.fillStyle = '#17181c'; font(g, sp.retro ? 36 : 44, sp.retro ? 800 : 900, !sp.retro); g.fillText(sp.num, 0, 2); g.restore(); } { const [a, b] = T([sp.retro ? (s.cowl + L) / 2 : 1.42, 0]); g.save(); g.translate(a, b); g.rotate(Math.PI / 2); g.fillStyle = { schraeg: '#23313f', pfeil: '#1f6f8b', keil: '#f2c230', streifen: '#f1ead6', block: '#c63a22' }[P.style]; if (sp.retro) g.fillStyle = kon(['dach', 'flanke', 'haube', 'keil'].includes(P.style) ? P.a : P.base); font(g, 21, 900); g.fillText(P.style === 'streifen' || P.style === 'dach' ? '' : "CASTROL", 0, 0); g.restore(); }
    g.restore(); m.restore();
    /* Front */
    const FQ = ([x, y]) => [512 + (W + x) * S, 178 + (H - y) * S], RQ = ([x, y]) => [768 + (W - x) * S, 178 + (H - y) * S]; const ft = s.top[0][1], w0 = s.wide[0][1];
    g.fillStyle = 'rgba(0,0,0,0.10)'; g.fillRect(512, 178, 512, 240); poly(g, [[-.98, .10], [.98, .10], [.98, .27], [-.98, .27]], '#17181b', FQ);
    if (P.style === 'haube') poly(g, [[-1, .27], [1, .27], [1, 1.2], [-1, 1.2]], P.a, FQ); if (P.style === 'flanke') poly(g, [[-1, .27], [1, .27], [1, .44], [-1, .44]], P.a, FQ); if (P.style === 'pfeil') poly(g, [[-1, .1], [1, .1], [1, 1], [-1, 1]], P.a, FQ); if (P.style === 'keil') poly(g, [[-1, .1], [1, .1], [1, .50], [-1, .50]], P.a, FQ);
    poly(g, [[-.42, .285], [.42, .285], [.47, .41], [-.47, .41]], '#101114', FQ); poly(m, [[-.42, .285], [.42, .285], [.47, .41], [-.47, .41]], '#060000', FQ); g.fillStyle = 'rgba(255,255,255,0.10)'; for (let q = 0; q < 5; q++) { const [a, b] = FQ([-.44, .40 - q * .025]); g.fillRect(a, b, .88 * S, 1); }
    const ly = ft - 0.075, lh = 0.055, lw0 = w0 - 0.30, lw1 = w0 - 0.015; poly(g, [[-lw0, ly - .045], [lw0, ly - .045], [lw0, ly + .04], [-lw0, ly + .04]], '#15161a', FQ);
    if (s.grill || (s.lampen && s.lampen !== 'breit')) { const w = s.grill ? lw0 + (s.lampen === 'rund2' ? -0.12 : 0.02) : 0, bg = P.style === 'haube' ? P.a : P.base; poly(g, [[-lw1, ly - .06], [lw1, ly - .06], [lw1, ly + .05], [-lw1, ly + .05]], bg, FQ); if (s.grill) { const y0 = ly - .115, y1 = ly + .045, o = s.grill === 'oval' ? .06 : .012, fr = q => [[-w - q, y0 + o - q], [-w + o - q, y0 - q], [w - o + q, y0 - q], [w + q, y0 + o - q], [w + q, y1 - o + q], [w - o + q, y1 + q], [-w + o - q, y1 + q], [-w - q, y1 - o + q]]; poly(g, fr(.014), '#c9ced2', FQ); poly(m, fr(.014), '#ff0000', FQ); poly(g, fr(0), '#121316', FQ); poly(m, fr(0), '#0a0000', FQ); g.fillStyle = 'rgba(214,219,223,0.55)'; for (let q = 1; q < 6; q++) { const [a, b] = FQ([-w + .02, lerp(y0, y1, q / 6)]); g.fillRect(a, b, (2 * w - .04) * S, 1.2); } } }
    for (const sg of [1, -1]) { if (s.lampen === 'rund1' || s.lampen === 'rund2') { for (const o of s.lampen === 'rund1' ? [w0 - 0.135] : [w0 - 0.105, w0 - 0.275]) { const [a, b] = FQ([sg * o, ly - .005]), r = s.lampen === 'rund1' ? 10.5 : 9; g.fillStyle = '#17191c'; g.beginPath(); g.arc(a, b, r + 3.6, 0, 7); g.fill(); for (const [cx, c1, c2] of [[g, '#aeb5ba', '#dfe9ec'], [m, '#ff0000', '#c000ff']]) { cx.fillStyle = c1; cx.beginPath(); cx.arc(a, b, r + 1.8, 0, 7); cx.fill(); cx.fillStyle = c2; cx.beginPath(); cx.arc(a, b, r, 0, 7); cx.fill(); } g.strokeStyle = 'rgba(80,92,100,0.55)'; g.lineWidth = 1; for (const q of [-4, 0, 4]) { g.beginPath(); g.moveTo(a + q, b - 7); g.lineTo(a + q, b + 7); g.stroke(); } } } else if (sp.id === 'skarv') { for (const o of [w0 - 0.13, w0 - 0.33]) { const [a, b] = FQ([sg * o, ly]); for (const [cx, col] of [[g, '#e6ebee'], [m, '#c000ff']]) { cx.fillStyle = col; cx.beginPath(); cx.arc(a, b, 9.5, 0, 7); cx.fill(); } g.strokeStyle = '#2a2c30'; g.lineWidth = 2; g.stroke(); } } else { const q = [[sg * lw0, ly - lh], [sg * lw1, ly - lh * 0.7], [sg * lw1, ly + lh], [sg * lw0, ly + lh * 0.8]]; poly(g, q, '#dfe6ea', FQ); poly(m, q, '#c000ff', FQ); const [a, b] = FQ([sg * (lw0 + lw1) / 2, ly]); g.fillStyle = '#9fb0ba'; g.beginPath(); g.arc(a, b, 6, 0, 7); g.fill(); } const [a, b] = FQ([sg * 0.62, .34]); g.fillStyle = '#f0d58a'; g.beginPath(); g.arc(a, b, 6.5, 0, 7); g.fill(); }
    if (s.kunst) { poly(g, [[-1, .42], [1, .42], [1, .53], [-1, .53]], '#1b1c1f', FQ); g.fillStyle = 'rgba(255,255,255,0.14)'; const [a, b] = FQ([-1, .525]); g.fillRect(a, b, 2 * S, 1.2); }
    { const [a, b] = FQ([0, s.grill || s.kunst ? .34 : .47]); g.fillStyle = '#f5f1e6'; g.fillRect(a - 30, b - 7, 60, 14); g.fillStyle = '#17181c'; font(g, 13, 800, false); g.fillText("PA " + (1900 + sp.num * 7), a, b + 1); }
    /* Heck */
    const bt = s.top[s.top.length - 1][1], w1 = s.wide[s.wide.length - 1][1]; const rb = { schraeg: P.b, pfeil: P.b, keil: P.a, streifen: P.base, block: P.base }[P.style] || (P.style === 'haube' ? P.a : P.base); this.rb = rb; poly(g, [[-1, .1], [1, .1], [1, 1.5], [-1, 1.5]], rb, RQ); poly(g, [[-.98, .10], [.98, .10], [.98, .33], [-.98, .33]], '#17181b', RQ);
    if (s.kunst) poly(g, [[-1, .42], [1, .42], [1, .53], [-1, .53]], '#1b1c1f', RQ); const ry = bt - 0.13; if (s.heck === 'rund') { for (const sg of [1, -1]) for (const o of [w1 - 0.12, w1 - 0.29]) { const [a, b] = RQ([sg * o, ry]); for (const [cx, c1, c2] of [[g, '#c9ced2', o > w1 - 0.2 ? '#a3211a' : '#d98a24'], [m, '#ff0000', o > w1 - 0.2 ? '#80ff00' : '#600000']]) { cx.fillStyle = c1; cx.beginPath(); cx.arc(a, b, 9.5, 0, 7); cx.fill(); cx.fillStyle = c2; cx.beginPath(); cx.arc(a, b, 8, 0, 7); cx.fill(); } } } else for (const sg of [1, -1]) { const q = [[sg * (w1 - .30), ry - .075], [sg * (w1 - .01), ry - .075], [sg * (w1 - .01), ry + .07], [sg * (w1 - .30), ry + .07]]; poly(g, q, '#9c1f18', RQ); poly(m, q, '#80ff00', RQ); const q2 = [[sg * (w1 - .30), ry - .075], [sg * (w1 - .20), ry - .075], [sg * (w1 - .20), ry - .01], [sg * (w1 - .30), ry - .01]]; poly(g, q2, '#e9e6de', RQ); poly(m, q2, '#600000', RQ); }
    { const [a, b] = RQ([0, s.chrom || s.kunst ? 0.36 : ry - 0.02]); g.fillStyle = '#f5f1e6'; g.fillRect(a - 30, b - 8, 60, 16); g.fillStyle = '#17181c'; font(g, 14, 800, false); g.fillText("PA " + (1900 + sp.num * 7), a, b + 1); font(g, 18, 900); g.fillStyle = sp.retro ? kon(rb) : rb === P.base ? P.a : '#f5f1e6'; g.fillText(sp.name.split(' ')[0].toUpperCase(), a, RQ([0, s.chrom || s.kunst ? ry - 0.02 : ry - 0.19])[1]); }
    /* Sonstiges: Schwarz, Metall, Lackfarbe */
    const sw = (i, col, mm) => { g.fillStyle = col; g.fillRect(i * 32, 424, 32, 32); m.fillStyle = mm; m.fillRect(i * 32, 424, 32, 32); }; this.sw = {}; [['schwarz', '#141519', '#100000'], ['metall', '#6f7478', '#500000'], ['lack', P.base, '#5a0000'], ['akzent', P.a, '#5a0000'], ['innen', '#34373d', '#000000'], ['rost', '#5b4636', '#000000'], ['lampe', '#eef2f4', '#c000ff'], ['kaefig', '#b7b9bb', '#300000'], ['sitz', '#7a2a20', '#000000'], ['gummi', '#1b1b1d', '#000000'], ['chrom', '#c4cace', '#ff0000'], ['gelb', '#f3e3a0', '#c000ff'], ['akzentw', P.b || '#f1f1ee', '#5a0000']].forEach((a, i) => { sw(i, a[1], a[2]); this.sw[a[0]] = [(i * 32 + 16) / TW, 1 - 440 / TH]; });
    this.cleanC = canvas(TW, TH); this.cleanC.getContext('2d').drawImage(c, 0, 0); this.cleanM = canvas(TW, TH); this.cleanM.getContext('2d').drawImage(mk, 0, 0);
    this.map = toTex(c, { clampS: 1, clampT: 1, aniso: 8 }); this.mask = toTex(mk, { clampS: 1, clampT: 1, nomip: 1 }); this.mat = carMat(this.map, this.mask, this.own); this.matIn = carMat(this.map, this.mask, { ...this.own, uDirt: { value: 0 } });
  }
  /* ---------- Einzelne Blechteile ---------- */
  panels() {
    this.pn = {}; const uvs = [];
    for (const t of this.tris) { t.uv = [0, 1, 2].map(k => { const i = t[k] * 3; return this.uv(t[3], this.rest[i], this.rest[i + 1], this.rest[i + 2]); }); }
    const adj = this.adj = Array.from({ length: this.rest.length / 3 }, () => []); this.tris.forEach((t, i) => { for (let k = 0; k < 3; k++) adj[t[k]].push(i); });
    for (const n of PANELS) { const T = this.tris.map((t, i) => t[4] === n ? i : -1).filter(i => i >= 0), g = new THREE.BufferGeometry(), N = T.length * 3, uv = new Float32Array(N * 2); T.forEach((ti, j) => this.tris[ti].uv.forEach((q, k) => { uv[(j * 3 + k) * 2] = q[0]; uv[(j * 3 + k) * 2 + 1] = q[1]; })); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); const me = new THREE.Mesh(g, this.mat); me.frustumCulled = false; const pv = new THREE.Group(); pv.add(me); this.g.add(pv);
      const s = this.spec.shape, L = this.F, wd = 0.8, piv = { haube: [0, line(s.top, s.cowl), s.cowl], heck: [0, line(s.top, s.deck), s.deck], stossF: [-0.72, 0.40, L - 0.15], stossR: [0.72, 0.42, -L + 0.15], tuerL: [0.82, 0.6, this.doorA], tuerR: [-0.82, 0.6, this.doorA], body: [0, 0, 0] }[n]; pv.position.set(...piv); me.position.set(-piv[0], -piv[1], -piv[2]); this.pn[n] = { n, T, me, pv, piv, state: 0, hurt: 0, sw: 0, sv: 0 }; }
    this.nor = new Float32Array(this.tris.length * 3); this.refresh();
  }
  refresh() {
    const C = this.cur, T = this.tris, F = this.nor; for (let i = 0; i < T.length; i++) { const a = T[i][0] * 3, b = T[i][1] * 3, c = T[i][2] * 3, ux = C[b] - C[a], uy = C[b + 1] - C[a + 1], uz = C[b + 2] - C[a + 2], vx = C[c] - C[a], vy = C[c + 1] - C[a + 1], vz = C[c + 2] - C[a + 2]; const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; F[i * 3] = x; F[i * 3 + 1] = y; F[i * 3 + 2] = z; }
    const len = i => Math.hypot(F[i * 3], F[i * 3 + 1], F[i * 3 + 2]) || 1e-6;
    for (const n of PANELS) { const p = this.pn[n], P = p.me.geometry.attributes.position.array, N = p.me.geometry.attributes.normal.array; p.T.forEach((ti, j) => { const l0 = len(ti), fx = F[ti * 3] / l0, fy = F[ti * 3 + 1] / l0, fz = F[ti * 3 + 2] / l0; for (let k = 0; k < 3; k++) { const v = T[ti][k], o = (j * 3 + k) * 3; let x = 0, y = 0, z = 0; for (const q of this.adj[v]) { const l = len(q); if (F[q * 3] * fx + F[q * 3 + 1] * fy + F[q * 3 + 2] * fz > 0.72 * l) { x += F[q * 3]; y += F[q * 3 + 1]; z += F[q * 3 + 2]; } } const l = Math.hypot(x, y, z) || 1; N[o] = x / l; N[o + 1] = y / l; N[o + 2] = z / l; P[o] = C[v * 3]; P[o + 1] = C[v * 3 + 1]; P[o + 2] = C[v * 3 + 2]; } }); p.me.geometry.attributes.position.needsUpdate = p.me.geometry.attributes.normal.needsUpdate = true; }
  }
  solid(build, mat = this.mat) { const g = build(new Geo()); const G = g.build(), me = new THREE.Mesh(G, mat); me.frustumCulled = false; return me; }
  sq(k) { if (k === 'schild' && this.schild) return this.schild; const u = this.sw[k]; return [u[0] - 0.004, u[1] - 0.008, u[0] + 0.004, u[1] + 0.008]; }
  bx(g, a, k) { const q = this.sq(k), [x0, y0, z0, x1, y1, z1] = a, f = (A, B, C, D) => g.quad(A, B, C, D, 0, 1, q); f([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); f([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]); f([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]); f([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]); f([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]); f([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]); return g; }
  /* ---------- Anbauteile ---------- */
  extras() {
    const s = this.spec.shape, L = this.foto ? this.fz : this.F,
      LH = this.foto ? -this.bz : this.F; this.ex = []; const put = (n, at, me, r = 0.5) => { const pv = new THREE.Group(); pv.position.set(...at); pv.add(me); this.g.add(pv); let b = 0, bd = 9; for (let i = 0; i < this.rest.length; i += 3) { const d = Math.hypot(this.rest[i] - at[0], this.rest[i + 1] - at[1], this.rest[i + 2] - at[2]); if (d < bd) { bd = d; b = i; } } this.ex.push({ n, at, pv, me, anchor: b, state: 0, hurt: 0, r }); };
    const wy = line(s.belt, s.cowl - 0.2) + 0.06, wx = line(s.wide, s.cowl - 0.2); for (const sg of [1, -1]) put(sg > 0 ? 'spiegelL' : 'spiegelR', [sg * (wx - 0.04), wy, s.cowl - 0.24], this.solid(g => { const q = this.sq(s.spiegel || 'lack'), k = this.sq('schwarz'), N = 10, ring = (z, sx, sy) => Array.from({ length: N }, (_, i) => { const a = i / N * 6.2832 + 0.314, e = v => Math.sign(v) * Math.pow(Math.abs(v), 0.55); return [sg * 0.092 + e(Math.cos(a)) * sx, 0.053 + e(Math.sin(a)) * sy, z]; }), A = [ring(-0.042, 0.080, 0.047), ring(0.0, 0.082, 0.049), ring(0.035, 0.066, 0.038), ring(0.055, 0.030, 0.016)]; for (let j = 0; j < 3; j++) for (let i = 0; i < N; i++) { const m = (i + 1) % N; g.quad(A[j][m], A[j][i], A[j + 1][i], A[j + 1][m], 0, 1, q); } const c0 = [sg * 0.092, 0.053, -0.038], c1 = [sg * 0.092, 0.053, 0.058]; for (let i = 0; i < N; i++) { const m = (i + 1) % N; g.quad(A[0][i], A[0][m], c0, c0, 0, 1, k); g.quad(A[3][m], A[3][i], c1, c1, 0, 1, q); } return g; }), 0.35);
    const W = s.wing, wz = -LH + 0.08, dy = line(s.top, wz); const wing = (y0, h, w, ch, z, tilt = 0.12) => this.solid(g => { const q = this.sq('lack'), k = this.sq('akzent'); const y = h; g.quad([-w, y, ch / 2], [w, y, ch / 2], [w, y + tilt, -ch / 2], [-w, y + tilt, -ch / 2], 0, 1, q); g.quad([w, y - 0.03, ch / 2], [-w, y - 0.03, ch / 2], [-w, y + tilt - 0.02, -ch / 2], [w, y + tilt - 0.02, -ch / 2], 0, 1, this.sq('schwarz')); g.quad([w, y + tilt - 0.02, -ch / 2], [-w, y + tilt - 0.02, -ch / 2], [-w, y + tilt, -ch / 2], [w, y + tilt, -ch / 2], 0, 1, q); g.quad([-w, y - 0.03, ch / 2], [w, y - 0.03, ch / 2], [w, y, ch / 2], [-w, y, ch / 2], 0, 1, q); for (const x of [-w, w]) this.bx(g, [x - 0.012, y - 0.10, -ch / 2 - 0.02, x + 0.012, y + tilt + 0.05, ch / 2 + 0.02], 'akzent'); if (y0) for (const x of [-w * 0.6, w * 0.6]) this.bx(g, [x - 0.02, -0.02, -0.08, x + 0.02, y, 0.08], 'schwarz'); return g; });
    if (W === 'hoch') put('fluegel', [0, dy, wz + 0.06], wing(1, 0.27, 0.70, 0.27, 0), 0.6); else if (W === 'dach') put('fluegel', [0, line(s.top, s.rw + 0.02), s.rw - 0.06], wing(0, 0.035, 0.60, 0.30, 0, 0.05), 0.6); else if (W === 'gross') put('fluegel', [0, dy, wz + 0.10], wing(1, 0.36, 0.80, 0.40, 0, 0.17), 0.7); else if (W !== 'ohne') put('fluegel', [0, dy, wz + 0.03], this.solid(g => { g.quad([-0.68, 0, 0.12], [0.68, 0, 0.12], [0.66, 0.10, -0.05], [-0.66, 0.10, -0.05], 0, 1, this.sq('schwarz')); g.quad([0.68, 0, -0.06], [-0.68, 0, -0.06], [-0.66, 0.10, -0.05], [0.66, 0.10, -0.05], 0, 1, this.sq('schwarz')); return g; }), 0.6);
    if (s.scoop === 1) put('hutze', [0, line(s.top, s.ws - 0.18), s.ws - 0.28], this.solid(g => this.bx(g, [-0.13, 0, -0.14, 0.13, 0.055, 0.14], 'schwarz')), 0.5);
    if (s.scoop >= 2) for (const sg of [1, -1]) put('hutze' + sg, [sg * (line(s.wide, -0.75) - 0.02), 0.88, -0.75], this.solid(g => this.bx(g, sg > 0 ? [0, -0.12, -0.2, 0.07, 0.10, 0.16] : [-0.07, -0.12, -0.2, 0, 0.10, 0.16], 'schwarz')), 0.4);
    for (let T of s.teile || [])
      put(
        T.n,
        T.at,
        this.solid((g) => {
          for (let q of T.b || []) this.bx(g, q.slice(0, 6), q[6]);
          for (let q of T.q || [])
            (g.quad(q[0], q[1], q[2], q[3], 0, 1, this.sq(q[4])), g.quad(q[3], q[2], q[1], q[0], 0, 1, this.sq(q[5] || q[4])));
          return g;
        }),
        T.r || 0.5,
      );
    put(
      "auspuff",
      s.puff || [-0.45, 0.285, -LH + 0.09], this.solid(g => this.bx(g, s.kaefig === 0 ? [-0.026, -0.026, -0.14, 0.026, 0.026, 0.3] : [-0.045, -0.045, -0.14, 0.045, 0.045, 0.1], 'metall')), 0.4);
    for (const i of s.lappen === 0 ? [] : [0, 1, 2, 3]) { const sg = i % 2 ? -1 : 1, z = (i < 2 ? 1 : -1) * this.spec.wb / 2 - this.spec.wr - 0.09; put('lappen' + i, [sg * this.spec.tr / 2, 0.30, z], this.solid(g => { g.quad([-0.13, -0.19, 0], [0.13, -0.19, 0], [0.13, 0.04, 0], [-0.13, 0.04, 0], 0, 1, this.sq(i < 2 ? 'schwarz' : 'akzent')); g.quad([0.13, -0.19, -0.004], [-0.13, -0.19, -0.004], [-0.13, 0.04, -0.004], [0.13, 0.04, -0.004], 0, 1, this.sq('schwarz')); return g; }), 0.3); }
    if (s.chrom) for (const q of [1, -1]) { const E = q > 0 ? L : LH,  w = line(s.wide, q * (E - 0.04)) - 0.03; put(q > 0 ? 'chromV' : 'chromH', [0, q > 0 ? 0.40 : 0.43, q * (E + 0.05)], this.solid(g => { this.bx(g, [-w, -0.032, -0.03, w, 0.032, 0.03], 'chrom'); for (const x of [-0.30, 0.30]) this.bx(g, [x - 0.022, -0.055, q > 0 ? 0.02 : -0.05, x + 0.022, 0.065, q > 0 ? 0.05 : -0.02], 'chrom'); for (const x of [-w, w]) this.bx(g, [x - 0.02, -0.032, q > 0 ? -0.20 : 0.03, x + 0.02, 0.032, q > 0 ? -0.03 : 0.20], 'chrom'); return g; }), 0.7); }
    if (s.spots) { this.pod = new THREE.Group(); const y = s.spotY || line(s.top, L) - 0.185; this.pod.add(this.solid(g => { const N = 12, R = 0.088, ring = (x, z, r) => Array.from({ length: N }, (_, i) => { const a = i / N * 6.2832; return [x + Math.cos(a) * r, Math.sin(a) * r, z]; }); for (const x of s.spots) { const A = ring(x, 0.055, R), B = ring(x, 0.0, R * 0.96), C = ring(x, -0.06, R * 0.45), D = ring(x, 0.057, R * 0.88), c = [x, 0, 0.060]; for (let i = 0; i < N; i++) { const j = (i + 1) % N; g.quad(B[i], B[j], A[j], A[i], 0, 1, this.sq('chrom')); g.quad(C[i], C[j], B[j], B[i], 0, 1, this.sq('schwarz')); g.quad(A[i], A[j], D[j], D[i], 0, 1, this.sq('chrom')); g.quad(D[i], D[j], c, c, 0, 1, this.sq('gelb')); } this.bx(g, [x - 0.012, -0.15, -0.03, x + 0.012, -0.07, 0.01], 'schwarz'); } const w = Math.max(...s.spots) + 0.06; this.bx(g, [-w, -0.16, -0.03, w, -0.135, 0.01], 'schwarz'); return g; })); put('zusatz', [0, y, L + 0.13], this.pod, 0.6); return; }
    /* Zusatzscheinwerfer für die Nacht */
    const y = line(s.top, L - 0.16); this.pod = new THREE.Group(); this.pod.add(this.solid(g => { for (const x of s.nacht || [-0.42, -0.15, 0.15, 0.42]) { const R = 0.095, ring = (z, r) => Array.from({ length: 14 }, (_, i) => { const a = i / 14 * 6.2832; return [x + Math.cos(a) * r, 0.11 + Math.sin(a) * r, z]; }), A = ring(0.055, R), B = ring(-0.02, R), C = ring(-0.08, R * 0.45), D = ring(0.058, R * 0.88), c = [x, 0.11, 0.066]; for (let i = 0; i < 14; i++) { const j = (i + 1) % 14; g.quad(B[i], B[j], A[j], A[i], 0, 1, this.sq('schwarz')); g.quad(C[i], C[j], B[j], B[i], 0, 1, this.sq('schwarz')); g.quad(A[i], A[j], D[j], D[i], 0, 1, this.sq('chrom')); g.quad(D[i], D[j], c, c, 0, 1, this.sq('lampe')); } this.bx(g, [x - 0.015, -0.03, -0.03, x + 0.015, 0.03, 0.01], 'schwarz'); } return g; })); put('zusatz', [0, y - 0.03, L - 0.10], this.pod, 0.6); this.pod.visible = false;
  }
  wheels() {
    const sp = this.spec, R = sp.wr, w = 0.10, P = sp.paint, mk = blur => { const c = canvas(256, 256), g = c.getContext('2d'); g.scale(2, 2); g.fillStyle = '#1c1c1e'; g.fillRect(0, 0, 128, 128); g.translate(64, 64); g.strokeStyle = '#2c2c30'; g.lineWidth = 2; for (const r of [60, 52, 46]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); } g.fillStyle = 'rgba(230,226,214,0.8)'; if (!blur) { font(g, 8.5, 800, false); g.textAlign = 'center'; for (const a of [0, Math.PI]) { g.save(); g.rotate(a); g.fillText(this.foto?.reifen || 'MICHELIN', 0, -49); g.restore(); } }
      if (this.foto) { /* Felge aus dem Foto, für die Drehunschärfe mehrfach verdreht überlagert */
        const q = (this.foto.fr || 0.72) * 64, b = this.foto.bild[2]; g.beginPath(); g.arc(0, 0, q, 0, 7); g.clip(); g.fillStyle = '#0c0c0e'; g.fillRect(-64, -64, 128, 128);
        for (let k = blur ? 15 : 0; k >= 0; k--) { g.save(); g.rotate(k / 16 * 6.2832); g.globalAlpha = 1 / (k + 1); g.drawImage(b, -q, -q, 2 * q, 2 * q); g.restore(); }
        return toTex(c, { clampS: 1, clampT: 1 });
      }
      g.fillStyle = '#0c0c0e'; g.beginPath(); g.arc(0, 0, 41, 0, 7); g.fill(); g.fillStyle = P.rim; if (blur) { g.globalAlpha = 0.62; g.beginPath(); g.arc(0, 0, 38, 0, 7); g.arc(0, 0, 13, 0, 7, true); g.fill(); g.globalAlpha = 0.35; g.strokeStyle = '#000'; g.lineWidth = 3; for (const r of [20, 28]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); } g.globalAlpha = 1; } else if (!P.spokes) { g.beginPath(); g.arc(0, 0, 38, 0, 7); g.fill(); g.fillStyle = '#0f0f11'; for (let i = 0; i < 8; i++) { g.beginPath(); g.arc(Math.cos(i * 0.7854) * 27, Math.sin(i * 0.7854) * 27, 4.6, 0, 7); g.fill(); } g.fillStyle = '#c4cace'; g.beginPath(); g.arc(0, 0, 17, 0, 7); g.fill(); } else for (let i = 0; i < P.spokes; i++) { g.save(); g.rotate(i / P.spokes * 6.283); g.beginPath(); const t = P.spokes > 6 ? 4.5 : 7; g.moveTo(-t, -39); g.lineTo(t, -39); g.lineTo(t * 0.72, 0); g.lineTo(-t * 0.72, 0); g.fill(); g.restore(); } g.fillStyle = P.rim; g.beginPath(); g.arc(0, 0, 40, 0, 7); g.arc(0, 0, 35, 0, 7, true); g.fill(); g.beginPath(); g.arc(0, 0, 12, 0, 7); g.fill(); g.fillStyle = '#26262a'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(Math.cos(i * 1.2566) * 7, Math.sin(i * 1.2566) * 7, 1.8, 0, 7); g.fill(); } return toTex(c, { clampS: 1, clampT: 1 }); };
    const tr = canvas(32, 64), tg = tr.getContext('2d'); tg.fillStyle = '#202022'; tg.fillRect(0, 0, 32, 64); tg.fillStyle = '#0e0e10'; for (let y = 0; y < 64; y += 8) { tg.fillRect(0, y, 13, 3); tg.fillRect(18, y + 4, 14, 3); } tg.fillRect(14, 0, 3, 64); const trT = toTex(tr), blk = toTex((() => { const c = canvas(4, 4); c.getContext('2d').fillRect(0, 0, 4, 4); return c; })(), { nomip: 1 });
    const own = { ...this.own }; this.mRim = carMat(mk(false), blk, own); this.mRimB = carMat(mk(true), blk, own); this.mTread = carMat(trT, blk, own); this.mFl = carMat(mk(false), blk, own);
    const N = 26, tread = new THREE.BufferGeometry(), p = [], n = [], u = [], ix = []; for (let i = 0; i <= N; i++) { const a = i / N * 6.2832, c = Math.cos(a), s = Math.sin(a); p.push(-w, c * R, s * R, w, c * R, s * R); n.push(0, c, s, 0, c, s); u.push(0, i / N * 6, 1, i / N * 6); if (i < N) { const q = i * 2; ix.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } } tread.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); tread.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); tread.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); tread.setIndex(ix);
    const disc = sg => { const p = [], n = [], u = [], ix = []; p.push(sg * (w - 0.035), 0, 0); n.push(sg, 0, 0); u.push(0.5, 0.5); for (const [r, d] of [[0.63, 0.030], [1, 0]]) for (let i = 0; i <= N; i++) { const a = i / N * 6.2832; p.push(sg * (w - d), Math.cos(a) * R * r, Math.sin(a) * R * r); n.push(sg, 0, 0); u.push(0.5 - sg * Math.sin(a) * r * 0.5, 0.5 + Math.cos(a) * r * 0.5); } for (let i = 0; i < N; i++) { const a = 1 + i, b = 2 + i, c = N + 2 + i, d = N + 3 + i; const t = [0, a, b, a, c, b, b, c, d]; for (let k = 0; k < 9; k += 3) sg > 0 ? ix.push(t[k], t[k + 1], t[k + 2]) : ix.push(t[k], t[k + 2], t[k + 1]); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); return g; }; const D = [disc(1), disc(-1)];
    this.wh = []; for (let i = 0; i < 4; i++) { const o = new THREE.Group(), sp2 = new THREE.Group(), a = new THREE.Mesh(tread, this.mTread), b = new THREE.Mesh(D[i % 2], this.mRim), c = new THREE.Mesh(D[1 - i % 2], this.mTread); for (const q of [a, b, c]) { q.frustumCulled = false; sp2.add(q); } o.add(sp2); this.g.add(o); this.wh.push({ o, spin: sp2, face: b, gone: false }); }
  }
  interior() {
    const s = this.spec.shape, L = this.foto ? this.fz : this.F,
      LH = this.foto ? -this.bz : this.F, hw = this.spec.tr / 2 - 0.13; const inn = this.solid(g => { const b = (...a) => this.bx(g, a.slice(0, 6), a[6]); b(-hw, 0.22, -LH + 0.46, hw, 0.33, L - 0.46, 'innen'); const bf = Math.min(0.62, line(s.wide, L - 0.2) - 0.10), bh = Math.min(0.60, line(s.wide, -LH + 0.2) - 0.10), eng = this.spec.eng || 'v'; b(-bf, 0.36, L - 0.24, bf, 0.46, L - 0.17, 'metall'); b(-bh, 0.38, -LH + 0.17, bh, 0.48, -LH + 0.24, 'metall'); for (const x of [-0.42, 0.42]) { b(x - 0.05, 0.36, L - 0.9, x + 0.05, 0.48, L - 0.2, 'lack'); b(x - 0.05, 0.38, -LH + 0.2, x + 0.05, 0.50, -LH + 0.8, 'lack'); } b(-hw, 0.30, s.cowl - 0.05, hw, line(s.belt, s.cowl) - 0.06, s.cowl + 0.02, 'innen'); b(-0.36, 0.34, 1.02, 0.30, Math.min(0.72, line(s.top, Math.min(1.60, L - 0.35)) - 0.09), Math.min(1.60, L - 0.35), eng !== 'v' ? 'innen' : 'metall'); b(-0.5, 0.36, L - 0.34, 0.5, Math.min(0.64, line(s.top, L - 0.29) - 0.07), L - 0.29, 'schwarz'); for (const x of [-0.36, 0.36]) { b(x - 0.22, 0.34, -0.35, x + 0.22, 0.52, 0.12, 'sitz'); b(x - 0.22, 0.5, -0.48, x + 0.22, 1.08, -0.32, 'sitz'); } b(-hw, 0.34, s.deck > -1.08 ? s.deck : -1.05, hw, 0.80, s.deck > -1.08 ? s.deck + 0.05 : -0.98, 'innen'); if (eng === 'h') b(-0.34, 0.34, -LH + 0.28, 0.34, 0.72, -this.spec.wb / 2 + 0.12, 'metall'); if (eng === 'm') b(-0.38, 0.34, -1.5, 0.38, 0.82, -0.85, 'metall'); const rx = Math.min(0.58, s.roofW - 0.01); for (const x of s.kaefig === 0 ? [] : [-rx, rx]) b(x - 0.02, 0.34, -0.50, x + 0.02, s.top.reduce((m, p) => Math.max(m, p[1]), 0) - 0.08, -0.46, 'kaefig'); for (const c of [1, -1]) for (const x of [1, -1]) { const z = c * this.spec.wb / 2; b(x * hw - 0.01, 0.22, z - this.ra, x * hw + 0.01, Math.min(line(s.belt, z + this.ra), line(s.belt, z - this.ra), line(s.top, z + this.ra)) - 0.05, z + this.ra, 'schwarz'); } return g; }, this.matIn); this.g.add(inn); this.inner = inn; this.innRest = inn.geometry.attributes.position.array.slice();
    this.cock = new THREE.Group(); this.cock.visible = false; this.g.add(this.cock);
  }
  ensureCockpit() { if (!this.ck) { this.ck = new Cockpit(this); this.cock.add(this.ck.g); } return this.ck; }

  /* ---------- Schaden am Blech ---------- */
  reset() {
    this.cur.set(this.rest); this.inner.geometry.attributes.position.array.set(this.innRest); this.inner.geometry.attributes.position.needsUpdate = true; for (const n of PANELS) { const p = this.pn[n]; p.state = 0; p.hurt = 0; p.pv.visible = true; p.pv.rotation.set(0, 0, 0); p.sw = p.sv = 0; } for (const e of this.ex) { e.state = 0; e.hurt = 0; e.pv.visible = true; e.pv.position.set(...e.at); e.pv.rotation.set(0, 0, 0); } for (const w of this.wh) { w.gone = false; w.o.visible = true; }
    this.cx.globalCompositeOperation = 'source-over'; if (this.foto) this.grund(); else { this.cx.drawImage(this.cleanC, 0, 0); this.mx.drawImage(this.cleanM, 0, 0); } this.map.needsUpdate = this.mask.needsUpdate = true; this.glass = 0; this.rs = 0; this.refresh();
  }
  /* wendet eine Liste von Verformungen neu an, etwa nach dem Service */
  rebuild(ev, dmg) { this.reset(); for (const e of ev) this.hit(e, true); this.refresh(); this.crack(dmg.p.scheibe); for (let i = 0; i < 4; i++) if (dmg.wheelOff[i]) { this.wh[i].gone = true; this.wh[i].o.visible = false; } this.map.needsUpdate = this.mask.needsUpdate = true; }
  hit(e, quiet) {
    const R = rng(e.s + 1), p = [e.p[0], e.p[1], e.p[2] - this.zc], C = this.cur, r = e.r, d = e.d, lost = [];
    /* Hindernis drückt auf seiner Breite ein, dahinter staucht sich die Knautschzone. Gemessen an der heilen Form, wiederholte Treffer addieren sich nicht */
    const Z = Math.max(e.n[2] ** 2 > 0.5 ? 0.95 : 0.5, d * 1.6), stauche = (A, O, i) => {
      const x = O[i] - p[0], y = O[i + 1], z = O[i + 2] - p[2], l = Math.abs(x * e.n[2] - z * e.n[0]), k = 1 - smooth(e.b + 0.02, e.b + 0.42, l), t = x * e.n[0] + z * e.n[2]; if (k <= 0 || t >= Z) return;
      const q = 1 - Math.max(-0.12, t) / Z, soll = d * k * q * Math.sqrt(q) * (1 - 0.55 * smooth(0.85, 1.25, y)) * (0.88 + 0.24 * vnoise(x * 6 + e.s, y * 7 + z * 5, e.s & 255)), ist = (A[i] - O[i]) * e.n[0] + (A[i + 2] - O[i + 2]) * e.n[2], w = soll - ist; if (w <= 0) return;
      A[i] += e.n[0] * w + (vnoise(y * 13, z * 13, 3) - 0.5) * w * 0.4; A[i + 1] += (vnoise(x * 13, z * 13, 4) - 0.42) * w * 0.5; A[i + 2] += e.n[2] * w + (vnoise(x * 13, y * 13, 5) - 0.5) * w * 0.4;
    };
    const push = (A, i, k, O) => { if (e.b) return stauche(A, O, i); const dx = A[i] - p[0], dy = A[i + 1] - p[1], dz = A[i + 2] - p[2], q = (dx * dx + dy * dy * 1.4 + dz * dz) / (r * r); if (q >= 1) return 0; const f = (1 - q) * (1 - q) * d * k, n = vnoise(A[i] * 9 + e.s, A[i + 2] * 9 + A[i + 1] * 7, e.s & 255); A[i] += e.n[0] * f * (0.65 + 0.7 * n) + (vnoise(A[i + 1] * 13, A[i + 2] * 13, 3) - 0.5) * f * 0.55; A[i + 1] += e.n[1] * f * (0.65 + 0.7 * n) + (vnoise(A[i] * 13, A[i + 2] * 13, 4) - 0.46) * f * 0.55; A[i + 2] += e.n[2] * f * (0.65 + 0.7 * n) + (vnoise(A[i] * 13, A[i + 1] * 13, 5) - 0.5) * f * 0.55; return f; };
    for (let i = 0; i < C.length; i += 3) { push(C, i, 1, this.rest); const o = this.rest, x = C[i] - o[i], y = C[i + 1] - o[i + 1], z = C[i + 2] - o[i + 2], l = Math.hypot(x, y, z), m = o[i + 1] > 1.1 ? 0.26 : Math.abs(o[i + 2]) > 1.2 ? 0.80 : 0.42; if (l > m) { const s = m / l; C[i] = o[i] + x * s; C[i + 1] = o[i + 1] + y * s; C[i + 2] = o[i + 2] + z * s; } }
    const I = this.inner.geometry.attributes.position; for (let i = 0; i < I.array.length; i += 3) push(I.array, i, 1.25, this.innRest); I.needsUpdate = true;
    /* Teile lockern und abreißen */
    const near = (x, y, z, rr) => sat(1.25 - Math.hypot(x - p[0], (y - p[1]) * 0.8, z - p[2]) / rr), s = this.spec.shape, L = this.F, pow = (e.j ?? d) * 30;
    const cen = { haube: [0, .85, (L + s.cowl) / 2, 1.0], heck: [0, .95, (-L + s.deck) / 2, 0.75], stossF: [p[0] * 0.8, .4, L, 0.7], stossR: [p[0] * 0.8, .4, -L, 0.7], tuerL: [.85, .6, (this.doorA + this.doorB) / 2, 0.7], tuerR: [-.85, .6, (this.doorA + this.doorB) / 2, 0.7] };
    for (const n in cen) { const q = this.pn[n]; if (q.state === 2) continue; const k = near(...cen[n]); if (k <= 0) continue; q.hurt += k * pow * R.range(0.6, 1.4); const lim = { haube: [3.4, 9], heck: [4, 10], stossF: [2.4, 5.2], stossR: [2.6, 5.4], tuerL: [5, 11], tuerR: [5, 11] }[n]; if (q.hurt > lim[1]) { q.state = 2; q.pv.visible = false; lost.push(['panel', q]); } else if (q.hurt > lim[0]) q.state = 1; }
    for (const x of this.ex) { const a = this.anchorAt(x); if (x.state === 2) continue; const k = near(a[0], a[1], a[2], x.r + r * 0.4); if (k > 0) x.hurt += k * pow * R.range(0.6, 1.5); const lim = x.n.startsWith('spiegel') ? 0.9 : x.n.startsWith('lappen') ? 2 : x.n === 'fluegel' ? 3.6 : x.n === 'auspuff' ? 2.6 : 3; if (x.hurt > lim) { x.state = 2; x.pv.visible = false; if (x.me.visible) lost.push(['ex', x]); } else { x.pv.position.set(...a); x.pv.rotation.z += k * d * R.range(-1, 1) * 1.6; x.pv.rotation.x += k * d * R.range(-1, 1); } }
    this.scar(p, e, R); if (!quiet) { this.refresh(); this.map.needsUpdate = this.mask.needsUpdate = true; } return lost;
  }
  anchorAt(x) { const a = x.anchor; return [x.at[0] + this.cur[a] - this.rest[a], x.at[1] + this.cur[a + 1] - this.rest[a + 1], x.at[2] + this.cur[a + 2] - this.rest[a + 2]]; }
  scar(p, e, R) {
    const g = this.cx, m = this.mx, ax = Math.abs(e.n[0]), ay = Math.abs(e.n[1]), az = Math.abs(e.n[2]); const pr = []; if (ay > 0.6) pr.push('T'); else { if (p[0] > 0.45) pr.push('L'); if (p[0] < -0.45) pr.push('R'); if (p[2] > this.F - 0.5) pr.push('F', 'T'); if (p[2] < -this.F + 0.5) pr.push('H'); }
    for (const k of pr) { const [u, v] = this.uv(k, p[0], p[1], p[2]), X = u * TW, Y = (1 - v) * TH, rr = (0.10 + e.d * 1.0) * S, box = { L: [0, 0, 512, 178], R: [512, 0, 512, 178], T: [0, 178, 512, 236], F: [512, 178, 256, 236], H: [768, 178, 256, 236] }[k]; for (const c of [g, m]) { c.save(); c.beginPath(); c.rect(...box); c.clip(); }
      const gr = g.createRadialGradient(X, Y, 0, X, Y, rr); gr.addColorStop(0, 'rgba(20,18,16,0.34)'); gr.addColorStop(1, 'rgba(20,18,16,0)'); g.fillStyle = gr; g.fillRect(X - rr, Y - rr, 2 * rr, 2 * rr);
      const n = Math.round(12 + e.d * 90), dir = k === 'L' || k === 'R' ? 0 : R() * 3; for (let i = 0; i < n; i++) { const a = R() * 6.28, q = Math.sqrt(R()) * rr, x = X + Math.cos(a) * q * 1.3, y = Y + Math.sin(a) * q * 0.8, l = R.range(3, 16 + e.d * 40), t = dir + R.range(-0.25, 0.25), c = R() < 0.5 ? '176,176,172' : R() < 0.5 ? '40,36,34' : '116,96,80'; g.strokeStyle = `rgba(${c},${R.range(0.45, 0.95)})`; g.lineWidth = R.range(0.7, 2.6); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(t) * l, y + Math.sin(t) * l); g.stroke(); } m.fillStyle = `rgba(10,0,0,${Math.min(0.8, 0.2 + e.d * 2)})`; m.beginPath(); m.ellipse(X, Y, rr * 0.8, rr * 0.55, 0, 0, 7); m.fill(); g.restore(); m.restore(); }
  }
  /* Feuer schwärzt den Lack rund um den Brandherd, stufenweise */
  russ(k, z, y) {
    const st = Math.floor(k * 8); if (st <= (this.rs || 0)) return; const R = rng(st * 31 + 5), F = this.F; this.rs = st;
    for (const [q, c, box] of [['T', 0, [0, 178, 512, 236]], ['L', 0.8, [0, 0, 512, 178]], ['R', -0.8, [512, 0, 512, 178]], [z > 0 ? 'F' : 'H', 0, z > 0 ? [512, 178, 256, 236] : [768, 178, 256, 236]]]) {
      if ((q === 'F' || q === 'H') && F - Math.abs(z) > 1.1) continue; const g = this.cx, m = this.mx;
      for (const c2 of [g, m]) { c2.save(); c2.beginPath(); c2.rect(...box); c2.clip(); }
      for (let i = 0; i < 9; i++) { const [u, v] = this.uv(q, c + (q === 'T' || q === 'F' || q === 'H' ? R.range(-0.6, 0.6) : 0), y + R.range(-0.25, 0.3), z + R.range(-0.55, 0.45)), X = u * TW, Y = (1 - v) * TH, rr = R.range(0.16, 0.42) * (0.6 + k * 0.7) * S, gr = g.createRadialGradient(X, Y, 0, X, Y, rr); gr.addColorStop(0, 'rgba(12,10,9,0.42)'); gr.addColorStop(0.5, 'rgba(20,16,13,0.24)'); gr.addColorStop(1, 'rgba(30,22,16,0)'); g.fillStyle = gr; g.fillRect(X - rr, Y - rr, 2 * rr, 2 * rr); m.fillStyle = 'rgba(0,0,0,0.16)'; m.beginPath(); m.arc(X, Y, rr * 0.7, 0, 7); m.fill(); }
      g.restore(); m.restore();
    }
    this.map.needsUpdate = this.mask.needsUpdate = true;
  }
  /* Risse und Löcher in den Scheiben */
  crack(v) {
    const st = v > 0.75 ? 3 : v > 0.45 ? 2 : v > 0.18 ? 1 : 0; if (st <= this.glass) return st; const g = this.cx, m = this.mx, R = rng(17), s = this.spec.shape, F = this.u0; this.glass = st;
    const at = (x0, y0, w, h, holes, n) => { for (const c of [g, m]) { c.save(); c.beginPath(); c.rect(x0, y0, w, h); c.clip(); } for (let k = 0; k < n; k++) { const cx = x0 + w * R.range(0.2, 0.8), cy = y0 + h * R.range(0.15, 0.85), rr = Math.max(w, h) * 0.6; g.strokeStyle = 'rgba(214,226,232,0.75)'; g.lineWidth = 0.9; const A = []; for (let i = 0; i < 11; i++) { const a = i / 11 * 6.28 + R.range(-0.2, 0.2); A.push(a); g.beginPath(); g.moveTo(cx, cy); let x = cx, y = cy; for (let q = 0; q < 5; q++) { x += Math.cos(a + R.range(-0.3, 0.3)) * rr / 5; y += Math.sin(a + R.range(-0.3, 0.3)) * rr / 5; g.lineTo(x, y); } g.stroke(); } for (const q of [0.12, 0.24, 0.4]) { g.beginPath(); A.forEach((a, i) => { const x = cx + Math.cos(a) * rr * q, y = cy + Math.sin(a) * rr * q; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); g.stroke(); } g.fillStyle = 'rgba(200,212,218,0.16)'; g.beginPath(); g.arc(cx, cy, rr * 0.2, 0, 7); g.fill(); if (holes) { for (const c of [g, m]) { c.fillStyle = c === g ? '#050506' : '#000'; c.beginPath(); A.forEach((a, i) => { const q = rr * R.range(0.18, 0.42); c.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); }); c.closePath(); c.fill(); } } } g.restore(); m.restore(); };
    at((F - s.cowl) * S, 178 + 0.32 * S, (s.cowl - s.ws) * S, 1.32 * S, st > 2, st); if (st > 1) { at((F - s.cowl + 0.1) * S, 14, (s.cowl - this.doorB) * S, 52, st > 2, st - 1); at(512 + (this.doorB + this.u1) * S, 14, (s.cowl - this.doorB) * S, 52, st > 2, st - 1); } this.map.needsUpdate = this.mask.needsUpdate = true; return st;
  }
  piece(kind, o) { /* abgerissenes Teil als freies Netz */
    const src = o.me, g = src.geometry ? src.geometry.clone() : null; if (!g) { const q = new THREE.Mesh(src.children[0].geometry.clone(), this.mat); q.userData.off = o.at; return q; } if (kind === 'panel') { g.translate(-o.piv[0], -o.piv[1], -o.piv[2]); g.computeBoundingBox(); const c = g.boundingBox.getCenter(new THREE.Vector3()); g.translate(-c.x, -c.y, -c.z); const me = new THREE.Mesh(g, this.matDS || (this.matDS = Object.assign(carMat(this.map, this.mask, this.own), { side: THREE.DoubleSide }))); me.userData.off = [c.x + o.piv[0], c.y + o.piv[1], c.z + o.piv[2]]; return me; } const me = new THREE.Mesh(g, this.mat); me.userData.off = o.at; return me;
  }
  /* ---------- Bildweise Anpassung ---------- */
  pose(v, dt, t, st) {
    const D = v.dmg, sp = Math.hypot(v.v[0], v.v[2]);
    for (let i = 0; i < 4; i++) { const w = v.wh[i], m = this.wh[i]; if (D.wheelOff[i]) { m.o.visible = false; continue; } const y = w.top + w.comp + v.cgH; m.o.visible = !m.gone; m.o.position.set(w.x, y, w.z - this.zc); m.o.rotation.set(0, w.steer, (i % 2 ? 1 : -1) * -(D.camber[i] + w.c0 + (w.comp - w.sag) * w.cg)); m.spin.rotation.x = w.rot % 6.28318; m.face.material = Math.abs(w.om) > 26 ? this.mRimB : this.mRim; /* aufstehender Reifen drückt sich platt */ const f = D.tyre[i] >= 0.5 ? 0.90 : 1 - clamp(w.defl / w.R, 0, 0.12); m.o.scale.set(1, f, 1); }
    for (const n in this.pn) { const p = this.pn[n]; if (p.state !== 1) continue; const wob = Math.sin(t * (17 + p.hurt * 3)) * 0.05 + Math.sin(t * 31) * 0.03, a = v.telem; let tg; switch (n) { case 'haube': tg = 0.10 + sat(sp / 32) * 0.55 + wob * sat(sp / 8); p.sw += (tg - p.sw) * Math.min(1, dt * 6); p.pv.rotation.x = -p.sw; break; case 'heck': tg = 0.12 + Math.abs(a.lonG) * 0.2 + wob * sat(sp / 8); p.sw += (tg - p.sw) * Math.min(1, dt * 6); p.pv.rotation.x = p.sw; break; case 'stossF': case 'stossR': tg = 0.16 + Math.abs(wob) * sat(sp / 6) * 1.2; p.sw += (tg - p.sw) * Math.min(1, dt * 9); p.pv.rotation.z = n === 'stossF' ? -p.sw : p.sw; break; default: { const sg = n === 'tuerL' ? 1 : -1; p.sv += (-a.latG * sg * 5 - p.sw * 5 + sat(sp / 30) * -2 + wob * 9 + 1.2) * dt; p.sv *= 1 - dt * 1.8; p.sw += p.sv * dt; if (p.sw < 0.02) { p.sw = 0.02; p.sv = Math.abs(p.sv) * 0.3; } if (p.sw > 1.1) { p.sw = 1.1; p.sv *= -0.3; } p.pv.rotation.y = -sg * p.sw * -1 * -1; } } }
  }
}
