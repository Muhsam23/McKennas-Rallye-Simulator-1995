/* Gelände, Luftbild und Landnutzung der echten Gegend rund um die Etappen, je Gebiet 5,2 km im Quadrat.
   Daten: Bayerische Vermessungsverwaltung (www.geodaten.bayern.de, CC BY 4.0) und OpenStreetMap (ODbL). */
import * as THREE from 'three';
import linien from 'linien';
import { HANDY, clamp, lerp, vnoise } from './util.js';
import { canvas } from './tex.js';
import { RAD } from './stage.js';
import { OSTKARTEN } from './ostrallies.js';
import { ostWaende } from './osten.js';
import { fassadenLaden, fassadenFrei } from './fassaden.js';
import { rodung } from './aljoscha.js';
import { stadtturm } from './stadttor.js';
import { ohneHaus, torStellen } from './wahrzeichen.js';
import { ringMass } from './vierbau.js';

const spiegeln = v => (v > 2592 ? 5184 - v : v < -2592 ? -5184 - v : v);
import { INSELN, inselLesen, fernHoehe } from './island_strecken.js';
import { GRENZE, ATLANTIK } from './neustrecken.js';
import { VORPOMMERN } from './vorpommern.js';
import { LUNGAU, lungauFern } from './lungau.js';
import { VIERORTE } from './vierorte.js';
import { imHaus, stuetzen } from './boden.js';
import { lifte } from './berge.js';

/* Kartendaten liegen neben dem Spiel im Ordner karten, als Skript geladen laufen sie auch ohne Server */
const block = async id => {
  const D = (window.KARTENDATEN ??= {});
  for (let v = 0; D[id] === undefined; v++)
    await new Promise((ok, fehler) => {
      const s = document.createElement('script');
      s.src = `karten/${id}.js?v=${window.VERSION || ''}${v ? '.' + v : ''}`;
      s.onload = () => { s.remove(); ok(); };
      s.onerror = () => { s.remove(); v < 2 ? setTimeout(ok, 700) : fehler(new Error(id)); };
      document.head.append(s);
    });
  const t = D[id];
  delete D[id];
  return t;
};
const gebiet = (name, o = {}) => ({
  name,
  ok: 0,
  ...o,
  laden() {
    return (this.p ??= this.lesen().catch(e => {
      this.p = null;
      throw e;
    }));
  },
  frei() {
    this.t?.dispose();
    if (this.ost || this.foto) fassadenFrei();
    this.J = this.fernH = this.extra = this.W2 = this.H = this.K = this.HK = this.baeume = this.haeuser = this.img = this.t = this.p = null;
    this.ziel = undefined;
    this.ok = 0;
    this.fernT?.dispose(); this.F0 = this.F1 = this.F2 = this.fernT = this.fernBild = null;
  },
  async lesen() {
    const s = atob(await block(`${this.bin || name}-bin`)),
      b = new Uint8Array(s.length);
    for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i);
    let buf = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer(),
      jl = new DataView(buf).getUint32(0, true),
      J = (this.J = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, jl)))),
      o = 4 + jl,
      T = J.sec.map(l => ((o += l), buf.slice(o - l, o))),
      p = 0,
      u8 = () => new Uint8Array(T[p++]),
      i16 = () => new Int16Array(T[p++]),
      u16 = () => new Uint16Array(T[p++]);
    for (const e of J.st) {
      e.dq = i16();
      e.dy = i16();
      e.b = u8();
    }
    const lo = u8(),
      hi = u8(),
      { nx, nz } = J,
      H = (this.H = new Float32Array(nx * nz)),
      q = new Int32Array(nx * nz);
    for (let j = 0, k = 0; j < nz; j++)
      for (let i = 0; i < nx; i++, k++) {
        const v = lo[k] | (hi[k] << 8),
          d = (v >> 1) ^ -(v & 1);
        q[k] = d + (i ? q[k - 1] : 0) + (j ? q[k - nx] : 0) - (i && j ? q[k - nx - 1] : 0);
        H[k] = q[k] * 0.1;
      }
    this.K = u8();
    if (this.name === 'murmansk') rodung(this);
    if (this.see) {
      // vom tiefsten Punkt aus bis zum Wasserspiegel füllen
      const { x, z, y } = this.see,
        K = this.K,
        B = [1e9, -1e9, 1e9, -1e9],
        Q = [Math.round((z - J.gz0) / J.c) * nx + Math.round((x - J.gx0) / J.c)];
      while (Q.length) {
        const k = Q.pop();
        if (K[k] === 11 || H[k] >= y) continue;
        K[k] = 11;
        B[0] = Math.min(B[0], k % nx);
        B[1] = Math.max(B[1], k % nx);
        B[2] = Math.min(B[2], Math.floor(k / nx));
        B[3] = Math.max(B[3], Math.floor(k / nx));
        Q.push(k - 1, k + 1, k - nx, k + nx);
      }
      this.see.box = B.map((v, i) => (i < 2 ? J.gx0 : J.gz0) + (v + (i % 2 ? 1.5 : -1.5)) * J.c);
    }
    const cnt = u16(),
      bx = u8(),
      bz = u8(),
      ba = u8(),
      B = (this.baeume = []);
    for (let c = 0, k = 0; c < cnt.length; c++)
      for (let n = cnt[c]; n > 0; n--, k++)
        B.push({ x: J.gx0 + (c % J.tc) * 128 + bx[k] / 2, z: J.gz0 + Math.floor(c / J.tc) * 128 + bz[k] / 2, r: (ba[k] & 63) / 4, nadel: ba[k] >> 7 || (this.pan && !this.eigen && (k * 7919 + c * 104729) % 100 < 78 ? 1 : 0) });
    const hd = new DataView(T[p++]),
      pl = u8(),
      vx = i16(),
      vy = i16(),
      vz = i16(),
      tr = u8(),
      G = (this.haeuser = []);
    for (let g = 0, a = 0, f = 0, v = 0, t = 0; g < J.ng; g++, a += 18) {
      const h = {
        x: hd.getInt32(a, true) / 50,
        z: hd.getInt32(a + 4, true) / 50,
        y: hd.getInt16(a + 8, true) / 50,
        e: hd.getUint16(a + 10, true) / 50,
        art: hd.getUint8(a + 12),
        c: [hd.getUint8(a + 13) / 255, hd.getUint8(a + 14) / 255, hd.getUint8(a + 15) / 255],
        f: [],
      };
      for (let n = hd.getUint8(a + 16) + 256 * hd.getUint8(a + 17); n > 0; n--, f += 3) {
        const nv = pl[f + 1],
          nt = pl[f + 2],
          P = [];
        for (let i = 0; i < nv; i++, v++) P.push([h.x + vx[v] / 50, h.y + vy[v] / 50, h.z + vz[v] / 50]);
        h.f.push({ dach: pl[f], P, T: tr.subarray(t, t + nt * 3) });
        t += nt * 3;
      }
      let r = 0;
      for (const w of h.f) for (const q2 of w.P) r = Math.max(r, Math.hypot(q2[0] - h.x, q2[2] - h.z));
      h.r = r;
      G.push(h);
    }
    if (this.name === 'vilshofen') stadtturm(G);
    if (this.foto) ohneHaus(this.name, G);
    if (J.fern && this.pan) this.fernH = i16();
    if (J.fern && this.insel) await inselLesen(this, T.slice(p));
    if (this.foto) await fassadenLaden(this.name);
    if (this.ost) {
      this.extra = T.slice(p);
      await fassadenLaden(this.name);
    }
    if (this.lungau) this.fernbild = await lungauFern(block, this.fernluft);
    const im = new Image();
    im.src = 'data:image/webp;base64,' + (await block(`${name}-webp`));
    await im.decode();
    this.img = im;
    this.ok = 1;
  },
  tex() {
    /* nur das Luftbild des aktiven Gebiets im Grafikspeicher halten */
    for (const k in KARTEN) if (KARTEN[k] !== this && KARTEN[k].t) KARTEN[k].t.dispose();
    if (this.t) return this.t;
    let q = this.img;
    if (HANDY) {
      const c = canvas(2048, 2048);
      c.getContext('2d').drawImage(q, 0, 0, 2048, 2048);
      q = c;
    }
    const t = (this.t = new THREE.Texture(q));
    t.anisotropy = 8;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    t.needsUpdate = true;
    return t;
  },
  /* Luftbild der Berge ringsum */
  fernTextur() {
    if (!this.fernT) {
      this.fernT = new THREE.Texture(this.fernbild);
      this.fernT.colorSpace = this.tex().colorSpace;
      this.fernT.anisotropy = 4;
      this.fernT.needsUpdate = true;
    }
    return this.fernT;
  },
  /* Fernsicht: Höhen in Dezimetern und Farben, 80 m Raster */
  weit() {
    return (this.W2 ??= [new Int16Array(this.extra[0]), new Uint8Array(this.extra[1])]);
  },
  /* außerhalb des feinen Geländes weiche Überleitung ins grobe */
  aussenOst(x, z) {
    const W = this.J.ost.weit,
      [H] = this.weit(),
      f = (x, z) => {
        const u = clamp((x - W.x0) / W.c, 0, W.n - 1.001),
          v = clamp((z - W.z0) / W.c, 0, W.n - 1.001),
          a = Math.floor(u),
          b = Math.floor(v),
          k = b * W.n + a;
        return lerp(lerp(H[k], H[k + 1], u - a), lerp(H[k + W.n], H[k + W.n + 1], u - a), v - b) / 10;
      },
      X = clamp(x, -2465, 2425),
      Z = clamp(z, -2475, 2415),
      d = Math.hypot(x - X, z - Z);
    return f(x, z) + (this.hoehe(X, Z) - f(X, Z)) * Math.max(0, 1 - d / 260);
  },
  uv(x, z) {
    if (this.ost) {
      x = spiegeln(x);
      z = spiegeln(z);
    }
    const h = this.halb || 2600;
    return [(h - x) / (2 * h), (h + z) / (2 * h)];
  },
  hoehe(x, z) {
    if (this.ost && (x < -2466 || x > 2426 || z < -2476 || z > 2416)) return this.aussenOst(x, z);
    const m = this.F1 ? Math.max(Math.abs(x), Math.abs(z)) : 0;
    if (m > 2495) return fernHoehe(this, x, z);
    return m > 2400 ? lerp(this.hoehe0(x, z), fernHoehe(this, x, z), (m - 2400) / 95) : this.hoehe0(x, z);
  },
  hoehe0(x, z) {
    const { gx0, gz0, c, nx, nz } = this.J,
      u = clamp((x - gx0) / c, 0, nx - 1.001),
      v = clamp((z - gz0) / c, 0, nz - 1.001),
      a = Math.floor(u),
      b = Math.floor(v),
      k = b * nx + a,
      H = this.H,
      fx = u - a,
      fz = v - b;
    return lerp(lerp(H[k], H[k + 1], fx), lerp(H[k + nx], H[k + nx + 1], fx), fz);
  },
  // 0 Feld 1 Wiese 2 Nadelwald 3 Laubwald 4 Strasse 5 Weg 6 Siedlung 7 Steinbruch 8 Solar 9 Wasser 10 Gewerbe 11 See im Steinbruch
  klasse(x, z) {
    if (this.ost && Math.max(Math.abs(x), Math.abs(z)) > 2592) {
      const k = this.klasse(spiegeln(x), spiegeln(z));
      return k === 9 || k === 4 || k === 6 ? 1 : k;
    }
    const { gx0, gz0, c, nx, nz } = this.J,
      a = Math.round((x - gx0) / c),
      b = Math.round((z - gz0) / c);
    return a < 0 || b < 0 || a >= nx || b >= nz ? (this.insel ? this.aussen(x, z) : 0) : this.K[b * nx + a];
  },
  wald(x, z) {
    const k = this.klasse(x, z);
    return k === 2 || k === 3 ? 1 : 0;
  },
  // Hof- und Marktflächen grau statt erdig
  hof(x, z) {
    if (!this.pflaster) return 0;
    const { gx0, gz0, c, nx, nz } = this.J;
    if (!this.HK) {
      const F = (this.HK = new Uint8Array(nx * nz));
      for (let k = 0; k < F.length; k++) F[k] = this.K[k] === 6 || this.K[k] === 10 ? 1 : 0;
      for (const h of this.haeuser) {
        const r = Math.min(h.r, 25) + 9;
        for (let b = Math.ceil((h.z - r - gz0) / c); b <= (h.z + r - gz0) / c; b++)
          for (let a = Math.ceil((h.x - r - gx0) / c); a <= (h.x + r - gx0) / c; a++) if (a >= 0 && b >= 0 && a < nx && b < nz && Math.hypot(gx0 + a * c - h.x, gz0 + b * c - h.z) < r) F[b * nx + a] = 1;
      }
      // Straßenrand zwischen Pflasterflächen
      if (this.norden || this.lungau)
        for (let l = 0; l < 2; l++)
          for (let k = nx; k < F.length - nx; k++) if (this.K[k] === 4 && !F[k] && (F[k - 1] === 1) + (F[k + 1] === 1) + (F[k - nx] === 1) + (F[k + nx] === 1) > 1) F[k] = 1;
    }
    const a = Math.round((x - gx0) / c),
      b = Math.round((z - gz0) / c);
    return a < 0 || b < 0 || a >= nx || b >= nz ? 0 : this.HK[b * nx + a];
  },
  // Blickachse zum Schloss: Baum der Höhe h würde es verdecken
  sperrt(st, x, z, h) {
    const b = this.blick;
    if (!b) return false;
    this.ziel ??= st.height(b.x, b.z, -1) + b.h;
    const y = st.height(x, z, -1) + h;
    for (const i of b.von) {
      const ex = b.x - st.x[i],
        ez = b.z - st.z[i],
        l = Math.hypot(ex, ez),
        t = ((x - st.x[i]) * ex + (z - st.z[i]) * ez) / l;
      if (t < 4 || t > l - 8) continue;
      const q = Math.abs((x - st.x[i]) * ez - (z - st.z[i]) * ex) / l;
      if (q < 3 + (b.r * t) / l && y > st.y[i] + 1.4 + ((this.ziel - st.y[i] - 1.4) * t) / l) return true;
    }
    return false;
  },
  // breite Baumgruppe in der Sichtachse zum Denkmal
  lichtung(st, x, z, h) {
    return !!this.ost && !!this.blick && [0, 10, -10].some(a => [0, 10, -10].some(b => this.sperrt(st, x + a, z + b, h)));
  },
  // Etappe: Weg, Kurvenliste, Breite, Belag
  weg(def) {
    let e = this.J.st.find(q => q.k === def.geo),
      n = e.n,
      x = new Float32Array(n),
      z = new Float32Array(n),
      h = new Float32Array(n),
      k = new Float32Array(n),
      y = new Float32Array(n),
      w = new Float32Array(n),
      al = new Float32Array(n),
      X = e.x,
      Z = e.z,
      q = e.h,
      Y = e.ya || 0,
      hs = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      x[i] = X;
      z[i] = Z;
      hs[i] = q / 2e4;
      X += Math.sin(q / 2e4);
      Z += Math.cos(q / 2e4);
      if (i < n - 2) {
        q += e.dq[i];
      }
      Y += e.dy[i];
      y[i] = Y / 100;
      w[i] = (e.b[i] & 127) / 20;
      al[i] = e.b[i] >> 7;
    }
    for (let i = 0; i < n; i++) h[i] = i ? (hs[i] + hs[i - 1]) / 2 : hs[0];
    // Messfehler im Hoehenmodell (Durchlaesse, Bruecken) ausrunden, sonst wirkt die Senke wie eine Bordkante
    for (let t = 0, neu = 1; t < 600 && neu; t++) {
      neu = 0;
      for (let i = 4; i < n - 4; i++) {
        const c = y[i + 4] - 2 * y[i] + y[i - 4],
          g = c > 0 ? 0.16 : 0.2;
        if (Math.abs(c) > g) {
          y[i] += (c - Math.sign(c) * g) * 0.3;
          neu = 1;
        }
      }
    }
    const roh = new Float32Array(n);
    for (let i = 0; i < n - 1; i++) roh[i] = h[i + 1] - h[i];
    for (let i = 0; i < n; i++) {
      let s = 0;
      for (let j = -2; j <= 2; j++) s += roh[clamp(i + j, 0, n - 1)];
      k[i] = s / 5;
    }
    const sm = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let s = 0;
      for (let j = -5; j <= 5; j++) s += k[clamp(i + j, 0, n - 1)];
      sm[i] = s / 11;
    }
    let C = [],
      c = null;
    for (let i = 0; i < n; i++) {
      const sg = Math.abs(sm[i]) > 1 / 210 ? Math.sign(sm[i]) : 0;
      if (sg && c && c.dir === sg && i - c.b < 9) {
        c.b = i;
      } else {
        if (sg) {
          C.push((c = { dir: sg, a: i, b: i }));
        }
      }
    }
    let els = [],
      s = 0;
    for (const q2 of C) {
      let a = 0,
        m = 0,
        l = q2.b - q2.a + 1,
        h1 = 0;
      for (let i = q2.a; i <= q2.b; i++) {
        a += k[i];
        m = Math.max(m, Math.abs(k[i]));
        if (i < (q2.a + q2.b) / 2) {
          h1 += k[i];
        }
      }
      a = Math.abs(a);
      if (a < 0.17 || l < 6) continue;
      let r = 1 / (0.6 * m + (0.4 * a) / l),
        g = 1;
      for (let j = 1; j < RAD.length; j++)
        if (Math.abs(Math.log(RAD[j] / r)) < Math.abs(Math.log(RAD[g] / r))) {
          g = j;
        }
      if (a > 2.3 && r < 15) {
        g = 0;
      }
      if (g < 5 && a < 0.4) {
        g++;
      }
      const v = Math.abs(h1) / a;
      if (q2.a > s) {
        els.push({ t: 's', len: q2.a - s, s0: s, s1: q2.a });
      }
      els.push({ t: 'c', dir: q2.dir, g, r, a, len: l, mod: l > 24 && a > 0.5 ? (v < 0.36 ? 1 : v > 0.64 ? -1 : 0) : 0, s0: q2.a, s1: q2.b + 1 });
      s = q2.b + 1;
    }
    els.push({ t: 's', len: n - s, s0: s, s1: n });
    return { path: { n, k, x, z, h }, els, y, w, al, e };
  },
});

const STADT = { pflaster: 1, stadt: 1, fest: 1, fluss: 1 },
  WINTER = { pflaster: 1, fest: 1 };
export const KARTEN = Object.fromEntries(
  Object.entries({
    // Steinbruch Neustift: See auf der tiefsten Sohle
    nicklgut: { fluss: 2, see: { x: 700, z: -35, y: -68 } },
    hausbach: { pflaster: 1, fluss: 2 },
    schloss: { pflaster: 1, stadt: 1, fluss: 2, blick: { x: -112, z: -1179, h: 9, r: 26, von: [262, 280, 300, 340, 400, 470, 540, 610, 680, 860, 890, 920] } },
    vilshofen: STADT,
    windorf: STADT,
    passau: STADT,
    kelheim: STADT,
    landshut: STADT,
    bogen: STADT,
    ...GRENZE,
    ...ATLANTIK,
    ...VORPOMMERN,
    ...LUNGAU,
    ...VIERORTE,
    rusel: WINTER,
    arber: WINTER,
    dreisessel: WINTER,
    brotjackl: WINTER,
    ...OSTKARTEN,
    ...INSELN,
    /* pan: Berge bis zum Horizont, berg: über der Baumgrenze, kalk: nackter Fels und Geröll, bin: Gelände einer anderen Karte */
    zugspitze: { ...WINTER, berg: 1, pan: 1 },
    zugspitze_s: { ...WINTER, bin: 'zugspitze', berg: 1, pan: 1, kalk: 1 },
    eibsee: { ...WINTER, fluss: 1, pan: 1, kies: 1 },
    eibsee_w: { ...WINTER, bin: 'eibsee', pan: 1 },
  }).map(([k, o]) => [k, gebiet(k, o)]),
);
export const karteVon = def => KARTEN[def.karte || 'nicklgut'];
/* Speicher anderer Gebiete freigeben */
export const behalte = n => {
  for (const k in KARTEN) if (KARTEN[k] !== n && KARTEN[k].ok) KARTEN[k].frei();
};
/* Streckenverlauf einer Etappe ohne Gelände, für die Karte im Menü */
export const linie = def => {
  const L = linien[`${karteVon(def).bin || karteVon(def).name}.${def.geo}`],
    n = L.P.length / 2,
    start = def.race ? 80 : 34,
    finish = L.n - 95,
    x = new Float32Array(L.n),
    z = new Float32Array(L.n),
    alt = new Float32Array(L.n);
  for (let i = 0; i < L.n; i++) {
    const k = Math.min(n - 1, Math.floor(i / 6)),
      m = Math.min(n - 1, k + 1),
      t = (i % 6) / 6;
    x[i] = lerp(L.P[k * 2], L.P[m * 2], t);
    z[i] = lerp(L.P[k * 2 + 1], L.P[m * 2 + 1], t);
    alt[i] = def.schnee ? 0 : +L.A[k];
  }
  return { n: L.n, x, z, alt, start, finish, length: finish - start, splits: [0.27, 0.52, 0.77].map(q => Math.round(start + (finish - start) * q)) };
};

/* Hausecken, die in die Fahrbahn ragen, bis neben den Rand eindrücken */
const ecken = (st, h) => {
  if (h.passt || st.distAt(h.x, h.z) > 12 + h.r) return h;
  let neu = 0;
  const M = new Map(),
    q = {},
    m = {};
  st.project(h.x, h.z, st.nearest(h.x, h.z), m);
  const f = h.f.map(f => ({
    ...f,
    P: f.P.map(p => {
      const k = p[0].toFixed(2) + ',' + p[2].toFixed(2);
      let v = M.get(k);
      if (v === undefined) {
        v = null;
        if (st.distAt(p[0], p[2]) < 14) {
          st.project(p[0], p[2], st.nearest(p[0], p[2]), q);
          const i = q.i,
            r = st.hw[i] + 0.75,
            c = Math.cos(st.h[i]),
            s = Math.sin(st.h[i]),
            seite = Math.sign((h.x - st.x[i]) * c - (h.z - st.z[i]) * s) || 1;
          if (q.d * seite < r && q.d * seite > -3 && !st.tor?.[i] && !st.br?.[i]) {
            const w = seite * (r + 0.05) - q.d;
            v = [c * w, -s * w];
            neu = 1;
          }
        }
        M.set(k, v);
      }
      return v ? [p[0] + v[0], p[1], p[2] + v[1]] : p;
    }),
  }));
  return neu ? { ...h, f } : h;
};
/* Wandfläche unterhalb von y wegschneiden, das Mauerwerk darüber bleibt stehen */
const kappen = (f, y) => {
  const P = [],
    T = [],
    N = [0, 0, 0];
  f.P.forEach((a, i) => {
    const b = f.P[(i + 1) % f.P.length];
    N[0] += (a[1] - b[1]) * (a[2] + b[2]);
    N[1] += (a[2] - b[2]) * (a[0] + b[0]);
    N[2] += (a[0] - b[0]) * (a[1] + b[1]);
  });
  const l = Math.hypot(...N) || 1;
  for (let i = 0; i < f.T.length; i += 3) {
    const v = [f.P[f.T[i]], f.P[f.T[i + 1]], f.P[f.T[i + 2]]],
      o = [];
    v.forEach((a, k) => {
      const b = v[(k + 1) % 3];
      if (a[1] >= y) o.push(a);
      if (a[1] >= y !== b[1] >= y) {
        const t = (y - a[1]) / (b[1] - a[1]);
        o.push([lerp(a[0], b[0], t), y, lerp(a[2], b[2], t)]);
      }
    });
    if (o.length < 3) continue;
    const k = P.length;
    P.push(...o);
    for (let j = 2; j < o.length; j++) T.push(k, k + j - 1, k + j);
  }
  return T.length ? { ...f, P, T, N: N.map(v => v / l), offen: 1 } : null;
};
export const nickProps = (st, P, R, add, at, clear, mark, free, wall) => {
  const NICK = st.nick,
    J = NICK.J,
    n = st.n;
  // Haeuser: Grundriss freihalten, Waende als Hindernisse
  st.waende = [];
  st.haeuser = [];
  const X0 = st.gx0 - 700,
    X1 = st.gx0 + st.nx * 4 + 700,
    Z0 = st.gz0 - 700,
    Z1 = st.gz0 + st.nz * 4 + 700;
  for (let h of NICK.haeuser) {
    if (!NICK.berg && (h.x < X0 || h.x > X1 || h.z < Z0 || h.z > Z1)) continue;
    if (NICK.fest) h = ecken(st, h);
    let nah = st.distAt(h.x, h.z) < 90 + h.r,
      eng = 0,
      tor = 0,
      W = [];
    const im = new Map();
    // zu nahe Häuser bis 3 m von der Fahrbahn abrücken
    if (nah && NICK.pflaster && !NICK.fest && !h.ger) {
      h.ger = 1;
      for (let k = 0; k < 4; k++) {
        let m = 2.1,
          vx = 0,
          vz = 0;
        for (const f of h.f)
          f.P.forEach((p, i) => {
            const q = f.P[(i + 1) % f.P.length],
              l = Math.hypot(q[0] - p[0], q[2] - p[2]);
            for (let t = 0; t < 1; t += Math.min(1, 1.5 / (l + 0.01))) {
              const x = lerp(p[0], q[0], t),
                z = lerp(p[2], q[2], t),
                j = st.nearest(x, z),
                dx = x - st.x[j],
                dz = z - st.z[j],
                e = Math.hypot(dx, dz) || 1;
              if (e - st.hw[j] < m) {
                m = e - st.hw[j];
                vx = dx / e;
                vz = dz / e;
              }
            }
          });
        const w = 2.1 - m;
        if (w < 0.02 || w > 3) break;
        h.x += vx * w;
        h.z += vz * w;
        for (const f of h.f)
          for (const p of f.P) {
            p[0] += vx * w;
            p[2] += vz * w;
          }
      }
    }
    const nurDach = h.f.every(f => f.dach);
    // offenes Dach über der Fahrbahn: hoch genug zum Durchfahren oder weg
    if (
      nah &&
      nurDach &&
      h.f.some(f =>
        f.P.some((p, i) => {
          const q = f.P[(i + 1) % f.P.length];
          return [0, 0.25, 0.5, 0.75].some(t => {
            const x = lerp(p[0], q[0], t),
              z = lerp(p[2], q[2], t);
            return !clear(x, z, 0.2) && lerp(p[1], q[1], t) < st.y[st.nearest(x, z)] + 4;
          });
        }),
      )
    )
      continue;
    // kleines Dach auf Höhe des ersten Stocks oder über einem Haus: gehört zum Gebäude daneben, frei stehend wäre es ein Dach auf Stelzen
    if (nurDach) {
      let A = 0,
        yu = 1e9;
      for (const f of h.f) {
        for (let i = 0; i < f.T.length; i += 3) {
          const [a, b, c] = [f.P[f.T[i]], f.P[f.T[i + 1]], f.P[f.T[i + 2]]];
          A += Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2])) / 2;
        }
        for (const p of f.P) yu = Math.min(yu, p[1]);
      }
      if (yu - st.height(h.x, h.z, -1) > 4.2 && (A < 80 || NICK.haeuser.some(g => g !== h && Math.hypot(g.x - h.x, g.z - h.z) < g.r + 1.5 && g.f.some(f => !f.dach)))) continue;
    }
    if (nah)
      for (const f of h.f) {
        if (f.dach && (nurDach || h.art !== 3)) continue;
        let fuss = h.y,
          neig = 0.6;
        if (NICK.fest) {
          // am Hang steht jede Wand auf eigener Höhe
          fuss = Math.min(...f.P.map(p => p[1]));
          neig += 0.22 * Math.max(...f.P.map(p => Math.hypot(p[0] - f.P[0][0], p[2] - f.P[0][2])));
          const i = st.nearest(f.P[0][0], f.P[0][2]);
          if (Math.hypot(f.P[0][0] - st.x[i], f.P[0][2] - st.z[i]) < 30 ? fuss > st.y[i] + 3 : fuss > h.y + 0.6) continue;
        }
        const u = f.P.filter(q => q[1] < fuss + neig);
        if (u.length < 2) continue;
        let a = u[0],
          b = u[0],
          m = -1;
        for (const p of u)
          for (const q of u)
            if (Math.hypot(p[0] - q[0], p[2] - q[2]) > m) {
              m = Math.hypot(p[0] - q[0], p[2] - q[2]);
              a = p;
              b = q;
            }
        if (m < 0.3) continue;
        let zu = 0;
        for (let t = 0; t <= 1.001; t += Math.min(1, 2 / m)) clear(lerp(a[0], b[0], t), lerp(a[2], b[2], t), 0.45) || zu++;
        if (zu) {
          eng += Math.min(m, zu * 2);
          im.set(f, NICK.fest ? kappen(f, st.y[st.nearest((a[0] + b[0]) / 2, (a[2] + b[2]) / 2)] + 4) : null);
          tor ||= [-6, 0, 6].some(o => st.tor?.[clamp(st.nearest((a[0] + b[0]) / 2, (a[2] + b[2]) / 2) + o, 0, n - 1)]);
        } else W.push([a, b, m, fuss]);
      }
    // Wände in der Fahrbahn erst über der Durchfahrt stehen lassen, sonst das ganze Haus weg
    if (eng) {
      if (!NICK.fest || eng > (tor ? 80 : 40)) {
        (st.eng ||= []).push([Math.round(h.x), Math.round(h.z), st.nearest(h.x, h.z), Math.round(eng)]);
        continue;
      }
      h = { ...h, f: h.f.map(f => (im.has(f) ? im.get(f) : f)).filter(Boolean) };
    }
    st.haeuser.push(h);
    for (const [a, b, m, fuss] of W)
      if (st.distAt((a[0] + b[0]) / 2, (a[2] + b[2]) / 2) < 60) {
        st.waende.push({ t: 's', ax: a[0], az: a[2], bx: b[0], bz: b[2], y: fuss, h: Math.max(2.5, h.e + h.y - fuss), hard: 1 });
        for (let t = 0; t <= 1.001; t += Math.min(1, 3 / m)) mark(lerp(a[0], b[0], t), lerp(a[2], b[2], t), 1.6);
      }
  }
  // Wilhelmsbrücke bei Kuventhal: Brüstung aus Sandstein statt Geländer
  if (NICK.leine && st.def.geo === 'e2') st.steinbr = st.geo.e.br[0];
  if (NICK.foto) torStellen(st, mark);
  stuetzen(st, clear, mark);
  if (NICK.pan) lifte(st, clear, mark);
  ostWaende(st);
  // Brückengeländer, Leitplanken und Ufergeländer
  const { br = [], rail = [] } = st.geo.e;
  for (const [a, b] of br) if (!st.steinbr) for (const s of [1, -1]) wall('gelaender', Math.max(4, a), Math.min(n - 4, b), i => s * (st.hw[i] + 0.6), 1.05);
  if (st.geo.e.ring) {
    const { A } = ringMass(st);
    for (const [q, s] of [[0, 1], [1, -1]]) wall('planke', 4, n - 4, i => s * (st.hw[i] + A[q][i]), 0.9);
  }
  for (const [a, b, s, wasser] of rail) {
    const m = (a + b) >> 1,
      k = NICK.klasse(...at(m, -s * (st.hw[m] + 9)));
    if (NICK.pan) {
      // Pisten haben Fangnetze, die Eibseestraße Leitplanken, Forstwege und das Platt im Sommer nichts
      if (st.schnee ? !NICK.berg && !st.def.piste && !st.fest[m] : !st.fest[m]) continue;
    }
    if (st.schnee && (NICK.berg || st.def.piste)) wall('netz', Math.max(4, a), Math.min(n - 4, b), i => s * (st.hw[i] + 2.4), 1.7);
    else wall(wasser && (k === 6 || k === 10) ? 'gelaender' : 'planke', Math.max(4, a), Math.min(n - 4, b), i => s * (st.hw[i] + 1.15), 0.9);
  }
  // andere Brücken der Gegend: über der Strecke genug Durchfahrt lassen
  st.stege = [];
  for (const [w, ...L] of J.bk || []) {
    if (!L.some(p => st.distAt(p[0], p[2]) < 200)) continue;
    let hoch = 0;
    for (const p of L) {
      const i = st.nearest(p[0], p[2]);
      if (Math.hypot(st.x[i] - p[0], st.z[i] - p[2]) < st.hw[i] + 7) hoch = Math.max(hoch, st.y[i] + 5.6 - p[1]);
    }
    if (hoch > 5) continue;
    st.stege.push({ w, L: L.map(p => [p[0], p[1] + hoch, p[2]]) });
  }
  const setz = (type, x, z, o = {}) => {
    if (!o.frei && !clear(x, z, o.m ?? 0.9)) return null;
    if (!o.frei && !free(x, z, o.occ ?? 0.6)) return null;
    if (imHaus(st, x, z, 0.3)) return null;
    const p = { type, x, y: st.height(x, z, -1), z, ry: o.ry ?? 0, s: o.s ?? 1, i: st.nearest(x, z), d: 0, v: o.v ?? R(), ...(o.x || {}) };
    P.push(p);
    mark(x, z, o.occ ?? 0.6);
    return p;
  };
  st.setz = setz;
  // Strommasten und Leitungen (OSM)
  st.poles = [];
  for (const l of J.lei) {
    let v = null;
    l.forEach((q, i) => {
      const a = l[Math.max(0, i - 1)],
        b = l[Math.min(l.length - 1, i + 1)],
        p = st.distAt(q[0], q[1]) < 200 ? setz('mast', q[0], q[1], { ry: Math.atan2(b[0] - a[0], b[1] - a[1]), m: 0.6 }) : null;
      if (p && v && Math.hypot(p.x - v.x, p.z - v.z) < 130) {
        st.poles.push([v, p]);
      }
      v = p;
    });
  }
  // Ortsschilder: rechts, kurz vor dem Ort, je Richtung der Fahrt
  st.schilder = [];
  const schild = (o, i, d, ry) => {
    const [x, z] = at(i, d);
    if (!clear(x, z, 0.7) || imHaus(st, x, z, 0.5)) return;
    st.schilder.push({ ...o, x, z, y: st.height(x, z, -1), ry: st.h[i] + (ry || 0), i });
    mark(x, z, 1);
  };
  for (const [name, x, z, zeile, kreis, gelb, nah, vor] of J.orte) {
    let b = -1,
      bd = 1e9;
    for (let i = 0; i < n; i += 4) {
      const d = Math.hypot(st.x[i] - x, st.z[i] - z);
      if (d < bd) {
        bd = d;
        b = i;
      }
    }
    if (bd > (nah ?? (/Neustift|Blindham|Isarhofen|Holzkirchen/.test(name) ? 230 : 115))) continue;
    let i = b;
    for (; i > 60 && Math.hypot(st.x[i] - x, st.z[i] - z) < Math.max(bd + 25, vor || 120);) i -= 2;
    if (vor && i <= 60) continue;
    i = Math.max(st.start + 20, i);
    schild({ art: 'ort', name, zeile, kreis, gross: vor ? gelb : /Neustift|Blindham|Holzkirchen|Hausbach/.test(name) }, i, -(st.hw[i] + 1.5));
  }
  for (const [x, z] of J.halt) {
    if (st.distAt(x, z) > 30) continue;
    const i = st.nearest(x, z),
      q = {};
    st.project(x, z, i, q);
    const s = q.d >= 0 ? 1 : -1;
    schild({ art: 'halt' }, i, s * Math.max(st.hw[i] + 1.4, Math.abs(q.d)), s > 0 ? Math.PI : 0);
  }
  st.kreuze = [];
  for (let [x, z] of J.kreuz) {
    const p = {};
    if (st.distAt(x, z) < 40 && !clear(x, z, 1.4)) {
      st.project(x, z, st.nearest(x, z), p);
      [x, z] = at(p.i, Math.sign(p.d || 1) * (st.hw[p.i] + 1.8));
    }
    // nicht mitten im Ortsschild oder im Haus
    if (st.distAt(x, z) < 40) {
      st.project(x, z, st.nearest(x, z), p);
      for (const e of [0, 4, -4, 8, -8]) {
        const [a, b] = e ? at(p.i + e, p.d) : [x, z];
        if (!clear(a, b, 1.2) || imHaus(st, a, b, 0.8) || st.schilder.some(s => Math.hypot(s.x - a, s.z - b) < 3)) continue;
        [x, z] = [a, b];
        break;
      }
    }
    st.kreuze.push([x, st.height(x, z, -1), z, st.h[st.nearest(x, z)] + Math.PI / 2]);
    mark(x, z, 1.2);
  }
  // Leitpfosten an den Asphaltstrassen ausserorts
  for (let i = st.geo.e.ring ? n : 60; i < n - 40; i += 1) {
    const kr = Math.abs(st.k[i]) > 0.012;
    if (i % (st.schnee ? 25 : kr ? 20 : 50) || (!st.fest[i] && !NICK.insel) || NICK.sued) continue;
    for (const s of [1, -1]) {
      const [x, z] = at(i, s * (st.hw[i] + 0.75)),
        [x2, z2] = at(i, s * (st.hw[i] + 9)),
        k = NICK.klasse(x2, z2);
      if (k === 6 || k === 10 || k === 9 || st.br?.[i] || !clear(x, z, 0.5) || !free(x, z, 0.4)) continue;
      setz(NICK.insel ? 'stika' : st.schnee ? 'stange' : 'pfosten', x, z, { ry: st.h[i], m: 0.5, occ: 0.4, v: s > 0 ? 1 : 0 });
    }
  }
};

const WEISS = { fichte: 'fichteS', kiefer: 'fichteS', busch: 'buschS' };
export const schneeArt = t => WEISS[t] || 'birkeS';
export const nickArt = (b, schnee, nick) => {
  const [t, s] = nick?.arten && b.r >= 1.4 ? [nick.arten(b.nadel ? 2 : 3, vnoise(b.x / 60, b.z / 60, 91), () => vnoise(b.x * 3.1, b.z * 2.7, 5)), clamp((0.42 + b.r * 0.14) * (nick.wuchs || 1), 0.3, nick.hoch || 1.35)] : sorte(b);
  return [schnee ? schneeArt(t) : t, s];
};
const sorte = b =>
  b.r < 1.4
    ? ['busch', clamp(0.75 + b.r * 0.6, 0.7, 1.7)]
    : b.nadel
      ? ['fichte', clamp(0.55 + b.r * 0.12, 0.6, 1.35)]
      : [vnoise(b.x / 40, b.z / 40, 7) > 0.76 ? 'birke' : vnoise(b.x / 9, b.z / 9, 8) > 0.72 ? 'eiche' : 'linde', clamp(0.42 + b.r * 0.14, 0.5, 1.35)];

export const nickBaeume = (st, P, R, clear, mark, free) => {
  const NICK = st.nick;
  st.fern = new Map();
  for (const b of NICK.baeume) {
    const d = st.distAt(b.x, b.z),
      [tt, s] = nickArt(b, st.schnee, NICK), ty = NICK.insel && !NICK.sued && !b.nadel && tt !== 'busch' ? 'birke' : tt;
    if (NICK.blick && NICK.sperrt(st, b.x, b.z, 15 * s)) continue;
    if (NICK.klasse(b.x, b.z) === 9 || imHaus(st, b.x, b.z, b.r < 1.4 ? 0.5 : 0.9)) continue;
    if (d < 62) {
      if (!clear(b.x, b.z, b.r < 1.4 ? 1 : 1.2) || !free(b.x, b.z, 0.5)) continue;
      P.push({ type: ty, x: b.x, y: st.height(b.x, b.z, -1), z: b.z, ry: R() * 3, s, i: st.nearest(b.x, b.z), d: 0, v: R() });
      mark(b.x, b.z, 0.8);
    } else {
      const k = Math.floor((b.x - st.gx0) / 128) + ',' + Math.floor((b.z - st.gz0) / 128);
      st.fern.has(k) || st.fern.set(k, []);
      st.fern.get(k).push(b);
    }
  }
};
