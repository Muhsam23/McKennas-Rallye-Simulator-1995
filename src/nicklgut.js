/* Nicklgut (94496 Ortenburg): Gelände, Luftbild und Landnutzung der echten Gegend rund um die vier Etappen.
   Daten: Bayerische Vermessungsverwaltung (www.geodaten.bayern.de, CC BY 4.0) und OpenStreetMap (ODbL). */
import * as THREE from 'three';
import binUrl from './nicklgut.bin';
import bildUrl from './nicklgut.webp';
import { HANDY, clamp, lerp, vnoise } from './util.js';
import { canvas } from './tex.js';
import { RAD } from './stage.js';

export const NICK = {
  roh: binUrl,
  bild: bildUrl,
  ok: 0,
  async laden() {
    const s = atob(this.roh.slice(this.roh.indexOf(',') + 1)),
      b = new Uint8Array(s.length);
    for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i);
    this.roh = null;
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
    const cnt = u16(),
      bx = u8(),
      bz = u8(),
      ba = u8(),
      B = (this.baeume = []);
    for (let c = 0, k = 0; c < cnt.length; c++)
      for (let n = cnt[c]; n > 0; n--, k++)
        B.push({ x: J.gx0 + (c % J.tc) * 128 + bx[k] / 2, z: J.gz0 + Math.floor(c / J.tc) * 128 + bz[k] / 2, r: (ba[k] & 63) / 4, nadel: ba[k] >> 7 });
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
    const im = new Image();
    im.src = this.bild;
    await im.decode();
    this.bild = null;
    this.img = im;
    this.ok = 1;
  },
  tex() {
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
  uv(x, z) {
    return [(2600 - x) / 5200, (2600 + z) / 5200];
  },
  hoehe(x, z) {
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
  // 0 Feld 1 Wiese 2 Nadelwald 3 Laubwald 4 Strasse 5 Weg 6 Siedlung 7 Steinbruch 8 Solar 9 Wasser 10 Gewerbe
  klasse(x, z) {
    const { gx0, gz0, c, nx, nz } = this.J,
      a = Math.round((x - gx0) / c),
      b = Math.round((z - gz0) / c);
    return a < 0 || b < 0 || a >= nx || b >= nz ? 0 : this.K[b * nx + a];
  },
  wald(x, z) {
    const k = this.klasse(x, z);
    return k === 2 || k === 3 ? 1 : 0;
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
      Y = 0,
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
    return { path: { n, k, x, z, h }, els, y, w, al };
  },
};

export const nickProps = (st, P, R, add, at, clear, mark, free, put) => {
  const J = NICK.J,
    n = st.n;
  // Haeuser: Grundriss freihalten, Waende als Hindernisse
  st.waende = [];
  st.haeuser = [];
  const X0 = st.gx0 - 700,
    X1 = st.gx0 + st.nx * 4 + 700,
    Z0 = st.gz0 - 700,
    Z1 = st.gz0 + st.nz * 4 + 700;
  for (const h of NICK.haeuser) {
    if (h.x < X0 || h.x > X1 || h.z < Z0 || h.z > Z1) continue;
    let nah = st.distAt(h.x, h.z) < 90 + h.r,
      eng = 0,
      W = [];
    if (nah)
      for (const f of h.f) {
        if (f.dach && h.art !== 3) continue;
        const u = f.P.filter(q => q[1] < h.y + 0.6);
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
        for (let t = 0; t <= 1.001; t += Math.min(1, 2 / m)) clear(lerp(a[0], b[0], t), lerp(a[2], b[2], t), 0.45) || eng++;
        W.push([a, b, m]);
      }
    if (eng) {
      st.eng = (st.eng || 0) + 1;
      continue;
    }
    st.haeuser.push(h);
    for (const [a, b, m] of W)
      if (st.distAt((a[0] + b[0]) / 2, (a[2] + b[2]) / 2) < 60) {
        st.waende.push({ t: 's', ax: a[0], az: a[2], bx: b[0], bz: b[2], y: h.y, h: Math.max(2.5, h.e), hard: 1 });
        for (let t = 0; t <= 1.001; t += Math.min(1, 3 / m)) mark(lerp(a[0], b[0], t), lerp(a[2], b[2], t), 1.6);
      }
  }
  const setz = (type, x, z, o = {}) => {
    if (!o.frei && !clear(x, z, o.m ?? 0.9)) return null;
    if (!o.frei && !free(x, z, o.occ ?? 0.6)) return null;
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
    if (!clear(x, z, 0.7)) return;
    st.schilder.push({ ...o, x, z, y: st.height(x, z, -1), ry: st.h[i] + (ry || 0), i });
    mark(x, z, 1);
  };
  for (const [name, x, z] of J.orte) {
    let b = -1,
      bd = 1e9;
    for (let i = 0; i < n; i += 4) {
      const d = Math.hypot(st.x[i] - x, st.z[i] - z);
      if (d < bd) {
        bd = d;
        b = i;
      }
    }
    if (bd > (/Neustift|Blindham|Isarhofen/.test(name) ? 230 : 115)) continue;
    let i = b;
    for (; i > 60 && Math.hypot(st.x[i] - x, st.z[i] - z) < Math.max(bd + 25, 120);) i -= 2;
    i = Math.max(st.start + 20, i);
    schild({ art: 'ort', name, gross: /Neustift|Blindham/.test(name) }, i, -(st.hw[i] + 1.5));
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
    st.kreuze.push([x, st.height(x, z, -1), z, st.h[st.nearest(x, z)] + Math.PI / 2]);
    mark(x, z, 1.2);
  }
  // Leitpfosten an den Asphaltstrassen ausserorts
  for (let i = 60; i < n - 40; i += 1) {
    const kr = Math.abs(st.k[i]) > 0.012;
    if (i % (kr ? 20 : 50) || st.alt[i] < 0.5) continue;
    for (const s of [1, -1]) {
      const [x, z] = at(i, s * (st.hw[i] + 0.75)),
        [x2, z2] = at(i, s * (st.hw[i] + 9)),
        k = NICK.klasse(x2, z2);
      if (k === 6 || k === 10 || !clear(x, z, 0.5) || !free(x, z, 0.4)) continue;
      setz('pfosten', x, z, { ry: st.h[i], m: 0.5, occ: 0.4, v: s > 0 ? 1 : 0 });
    }
  }
};

export const nickArt = b =>
  b.r < 1.4
    ? ['busch', clamp(0.75 + b.r * 0.6, 0.7, 1.7)]
    : b.nadel
      ? ['fichte', clamp(0.55 + b.r * 0.12, 0.6, 1.35)]
      : [vnoise(b.x / 40, b.z / 40, 7) > 0.76 ? 'birke' : vnoise(b.x / 9, b.z / 9, 8) > 0.72 ? 'eiche' : 'linde', clamp(0.42 + b.r * 0.14, 0.5, 1.35)];

export const nickBaeume = (st, P, R, clear, mark, free) => {
  st.fern = new Map();
  for (const b of NICK.baeume) {
    const d = st.distAt(b.x, b.z);
    if (d < 62) {
      const [ty, s] = nickArt(b);
      if (!clear(b.x, b.z, ty === 'busch' ? 1 : 1.2) || !free(b.x, b.z, 0.5)) continue;
      P.push({ type: ty, x: b.x, y: st.height(b.x, b.z, -1), z: b.z, ry: R() * 3, s, i: st.nearest(b.x, b.z), d: 0, v: R() });
      mark(b.x, b.z, 0.8);
    } else {
      const k = Math.floor((b.x - st.gx0) / 128) + ',' + Math.floor((b.z - st.gz0) / 128);
      st.fern.has(k) || st.fern.set(k, []);
      st.fern.get(k).push(b);
    }
  }
};
