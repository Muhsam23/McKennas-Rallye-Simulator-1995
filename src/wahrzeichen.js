/* Wahrzeichen von Graz, Laufen und den Südatlantikinseln an ihrer echten Stelle, nach Fotos gebaut.
   Durchfahrten: Uhrturm, Glockenturm, Kunsthaus, Murinsel, Burgtor, Paulustor, Stadttor, Länderbrücke, Jacob's Ladder, High Knoll Fort */
import { Bau, setze } from './island.js';
import { clamp, lerp } from './util.js';
import { nordBauen, nordStellen, steintor } from './nordbau.js';
import { LUNGAUERSATZ } from './lungaubau.js';
import { vierBauen, vierStellen } from './vierbau.js';

/* Häuser aus den Gebäudedaten, an deren Stelle ein Wahrzeichen steht [x, z] */
const ERSETZT = {
  graz: [[375.8, -760.3], [544.3, -338.7], [780, -607.3], [820.5, -336.7], [1062.2, -856.1], [1019, -649.4]],
  /* dazu Bauwerke des Katasters, die quer über der Straße stünden */
  laufen: [[-822, 1822.1], [-978.5, 1634.1], [-888.1, 1885.2], [-613.4, -888.7], [-580.7, -508.4]],
  loitz: [[2220.8, -608.7]],
  goermin: [[580.6, -2143.3]],
  ...LUNGAUERSATZ,
};
export const ohneHaus = (name, G) => {
  for (const [x, z] of ERSETZT[name] || []) {
    const i = G.findIndex(h => Math.hypot(h.x - x, h.z - z) < 1.6);
    if (i >= 0) G.splice(i, 1);
  }
};

const WEISS = [0.93, 0.92, 0.87],
  STEIN = [0.7, 0.66, 0.57],
  GLAS = [0.13, 0.15, 0.17],
  ZIEGEL = [0.42, 0.22, 0.17],
  HOLZ = [0.2, 0.15, 0.12];

/* Tore: c Mitte, u Richtung der Durchfahrt, T Tiefe, B Breite, H Traufe über der Straße, F Firsthöhe */
const TORE = {
  graz: [
    { c: [375.6, -760.2], u: [1, 0], T: 12.4, B: 15, H: 12.2, F: 15.6, art: 'burg' },
    { c: [544.7, -338.9], u: [-0.556, 0.831], T: 25.2, B: 33, H: 10.4, F: 17, art: 'paulus' },
  ],
  laufen: [{ c: [-821.98, 1822.1], u: [0.896, 0.444], T: 8.2, B: 8.4, H: 13.9, F: 17.6, art: 'stadt' }],
  loitz: [{ c: [2220.8, -608.7], u: [0.87, -0.49], T: 6.9, B: 6.95, H: 7.4, F: 11.4, art: 'steintor' }],
};
const lage = t => {
  const [ux, uz] = t.u,
    l = Math.hypot(ux, uz),
    a = ux / l,
    b = uz / l;
  /* u längs der Durchfahrt, v nach links */
  t.P = (u, v, y) => [t.c[0] + a * u + b * v, y, t.c[1] + b * u - a * v];
  t.lok = (x, z) => [(x - t.c[0]) * a + (z - t.c[1]) * b, (x - t.c[0]) * b - (z - t.c[1]) * a];
  return t;
};
/* Durchfahrt nach der Fahrbahn ausrichten, Wände als Hindernis */
export const torStellen = (st, mark) => {
  st.tore = [];
  if (st.nick.norden) nordStellen(st, mark);
  if (st.nick.lungau) vierStellen(st, mark);
  for (const q of TORE[st.nick.name] || []) {
    const t = lage({ ...q });
    let o0 = 1e9,
      o1 = -1e9,
      y0 = 1e9,
      y1 = -1e9;
    for (let i = 0; i < st.n; i++) {
      const [u, v] = t.lok(st.x[i], st.z[i]);
      if (Math.abs(u) > t.T / 2 + 1 || Math.abs(v) > t.B / 2) continue;
      o0 = Math.min(o0, v - st.hw[i] - 0.45);
      o1 = Math.max(o1, v + st.hw[i] + 0.45);
      y0 = Math.min(y0, st.y[i]);
      y1 = Math.max(y1, st.y[i]);
    }
    if (o0 > o1) {
      o0 = -2.6;
      o1 = 2.6;
      y0 = y1 = st.height(...t.c, -1);
    }
    Object.assign(t, { o0, o1, y0, y1, ks: y1 + 2.9, hs: Math.min((o1 - o0) / 2, 2.9) });
    st.tore.push(t);
    const h = t.T / 2,
      b = t.B / 2,
      W = [[-h, o0, h, o0], [-h, o1, h, o1]];
    for (const s of [-h, h]) W.push([s, -b, s, o0], [s, o1, s, b]);
    W.push([-h, -b, h, -b], [-h, b, h, b]);
    for (const [u0, v0, u1, v1] of W) {
      const A = t.P(u0, v0, 0),
        B = t.P(u1, v1, 0),
        l = Math.hypot(A[0] - B[0], A[2] - B[2]);
      if (l < 0.2) continue;
      st.waende.push({ t: 's', ax: A[0], az: A[2], bx: B[0], bz: B[2], y: y0 - 1, h: t.H + 1, hard: 1 });
      for (let k = 0; k <= 1.001; k += Math.min(1, 2.5 / l)) mark(lerp(A[0], B[0], k), lerp(A[2], B[2], k), 1.6);
    }
  }
};

/* Lichtseite ab Punkt i nach außen drehen: von der Mitte c weg oder in Richtung r */
const aussen = (b, i, c, r) => {
  for (const { p, n } = b; i < p.length; i += 9) {
    const m = r || [0, 1, 2].map(k => (p[i + k] + p[i + k + 3] + p[i + k + 6]) / 3 - c[k]);
    if (n[i] * m[0] + n[i + 1] * m[1] + n[i + 2] * m[2] < 0) for (let k = 0; k < 9; k++) n[i + k] *= -1;
  }
};
/* Fläche mit Bogenöffnung bei u, Blick nach außen */
const bogenwand = (b, t, u, v0, v1, unten, oben, f) => {
  const ab = b.p.length;
  const { P, o0, o1, ks, hs } = t,
    q = (a, c, y0, y1) => c - a > 0.02 && b.quad(P(u, a, y0), P(u, c, y0), P(u, c, y1), P(u, a, y1), f);
  q(v0, Math.max(v0, o0), unten, oben);
  q(Math.min(v1, o1), v1, unten, oben);
  const n = 18,
    m = (o0 + o1) / 2,
    r = (o1 - o0) / 2,
    B = i => [m - Math.cos((i / n) * Math.PI) * r, ks + Math.sin((i / n) * Math.PI) * hs];
  for (let i = 0; i < n; i++) {
    const [a, y] = B(i),
      [c, z] = B(i + 1);
    b.quad(P(u, a, y), P(u, c, z), P(u, c, oben), P(u, a, oben), f);
  }
  aussen(b, ab, P(0, m, (unten + oben) / 2));
  return B;
};
/* Quader in Torkoordinaten */
const kiste = (b, t, u0, u1, v0, v1, y0, y1, f) => {
  const { P } = t,
    ab = b.p.length,
    E = (y, k) => [P(u0, v0, y), P(u1, v0, y), P(u1, v1, y), P(u0, v1, y)][k];
  for (let k = 0; k < 4; k++) b.quad(E(y0, k), E(y0, (k + 1) % 4), E(y1, (k + 1) % 4), E(y1, k), f);
  b.quad(E(y1, 0), E(y1, 1), E(y1, 2), E(y1, 3), f);
  b.quad(E(y0, 0), E(y0, 1), E(y0, 2), E(y0, 3), f);
  aussen(b, ab, P((u0 + u1) / 2, (v0 + v1) / 2, (y0 + y1) / 2));
};
const fenster = (b, t, u, s, v, y, w, h, rahmen = WEISS, glas = GLAS) => {
  kiste(b, t, u, u + s * 0.08, v - w / 2 - 0.18, v + w / 2 + 0.18, y - 0.18, y + h + 0.18, rahmen);
  kiste(b, t, u, u + s * 0.11, v - w / 2, v + w / 2, y, y + h, glas);
  kiste(b, t, u, u + s * 0.13, v - 0.04, v + 0.04, y, y + h, rahmen);
  kiste(b, t, u, u + s * 0.13, v - w / 2, v + w / 2, y + h * 0.6, y + h * 0.6 + 0.08, rahmen);
};
/* Walm- oder Zeltdach, first in Prozent der Länge */
const dach = (b, t, T, B, y0, y1, first, laengs, f) => {
  const { P } = t,
    ab = b.p.length,
    h = T / 2,
    w = B / 2,
    k = laengs ? [first * h, 0] : [0, first * w],
    E = [P(-h, -w, y0), P(h, -w, y0), P(h, w, y0), P(-h, w, y0)],
    A = P(-k[0], -k[1], y1),
    Z = P(k[0], k[1], y1);
  if (laengs) {
    b.quad(E[0], E[1], Z, A, f);
    b.quad(E[2], E[3], A, Z, f);
    b.tri(E[1], E[2], Z, f);
    b.tri(E[3], E[0], A, f);
  } else {
    b.quad(E[1], E[2], Z, A, f);
    b.quad(E[3], E[0], A, Z, f);
    b.tri(E[0], E[1], A, f);
    b.tri(E[2], E[3], Z, f);
  }
  b.quad(E[0], E[1], E[2], E[3], f.map(v => v * 0.6));
  aussen(b, ab, P(0, 0, lerp(y0, y1, 0.3)));
};
const torbau = (w, t) => {
  const b = new Bau(),
    { P, T, B, o0, o1, y0, y1, ks, hs } = t,
    h = T / 2,
    v = B / 2,
    u0 = y0 - 1.5,
    o = y1 + t.H,
    m = (o0 + o1) / 2,
    r = (o1 - o0) / 2,
    F = { burg: [0.92, 0.9, 0.84], paulus: [0.9, 0.89, 0.85], stadt: [0.84, 0.62, 0.27] }[t.art];
  for (const s of [-1, 1]) {
    const u = s * h,
      zone = t.art === 'paulus' ? y1 + ks - y1 + hs + 1.1 : 0;
    let bogen;
    if (t.art === 'paulus') {
      /* Ziegelflanken, steinernes Portal, weißes Obergeschoss */
      bogen = bogenwand(b, t, u, -v, v, u0, zone, [0.46, 0.3, 0.24]);
      const ab = b.p.length;
      b.quad(P(u, -v, zone), P(u, v, zone), P(u, v, o), P(u, -v, o), F);
      aussen(b, ab, P(0, 0, zone));
      const p = { ...t };
      bogenwand(b, p, u + s * 0.35, m - 6.8, m + 6.8, u0, zone, STEIN);
      for (const q of [-6.8, 6.8]) b.quad(P(u, m + q, u0), P(u + s * 0.35, m + q, u0), P(u + s * 0.35, m + q, zone), P(u, m + q, zone), STEIN);
      kiste(b, t, u, u + s * 0.75, m - 7.2, m + 7.2, zone - 0.35, zone + 0.15, [0.62, 0.58, 0.5]);
      for (let y = y1 + 0.5; y < zone - 0.6; y += 0.62) for (const q of [-6.3, -3.6, 3.6, 6.3]) if (Math.abs(q) > r + 0.5) kiste(b, t, u + s * 0.35, u + s * 0.5, m + q - 0.45, m + q + 0.45, y, y + 0.46, [0.66, 0.62, 0.53]);
      /* Wappentafeln und Nebenpforten */
      for (const q of [-4.95, 4.95]) {
        kiste(b, t, u + s * 0.35, u + s * 0.55, m + q - 0.62, m + q + 0.62, y1 + 3.3, y1 + 5.3, [0.8, 0.79, 0.75]);
        kiste(b, t, u + s * 0.35, u + s * 0.68, m + q - 0.4, m + q + 0.4, y1 + 3.7, y1 + 4.8, [0.7, 0.69, 0.66]);
        kiste(b, t, u + s * 0.35, u + s * 0.4, m + q - 0.6, m + q + 0.6, y1, y1 + 2.3, [0.2, 0.17, 0.15]);
      }
      for (let i = 0; i < 9; i++) fenster(b, t, u, s, lerp(-v + 2.4, v - 2.4, i / 8), zone + 0.75, 1.05, 1.5, [0.8, 0.72, 0.5]);
    } else {
      bogen = bogenwand(b, t, u, -v, v, u0, o, F);
      if (t.art === 'burg') {
        /* zwei Reihen Bogenfenster über der Durchfahrt */
        for (const [y, n] of [[ks + hs + 0.9, 7], [ks + hs + 3.4, 7]]) {
          for (let i = 0; i < n; i++) {
            const a = lerp(-v + 1.3, v - 1.3, i / (n - 1)),
              e = 0.72;
            kiste(b, t, u, u + s * 0.07, a - e, a + e, y, y + 1.1, GLAS);
            for (let k = 0; k < 8; k++) {
              const g = j => P(u + s * 0.07, a - Math.cos((j / 8) * Math.PI) * e, y + 1.1 + Math.sin((j / 8) * Math.PI) * 0.6);
              b.tri(P(u + s * 0.07, a, y + 1.1), g(k), g(k + 1), GLAS);
            }
            kiste(b, t, u, u + s * 0.1, a - 0.04, a + 0.04, y, y + 1.65, WEISS);
          }
          kiste(b, t, u, u + s * 0.16, -v, v, y - 0.35, y - 0.18, [0.78, 0.75, 0.68]);
        }
      } else {
        /* Stadttor: weiße Eckquader, Uhr, Fenster mit gestreiften Läden */
        for (const q of [-1, 1]) kiste(b, t, u, u + s * 0.05, q > 0 ? v - 0.75 : -v, q > 0 ? v : -v + 0.75, u0, o, WEISS);
        kiste(b, t, u, u + s * 0.25, -v, v, o - 0.4, o, WEISS);
        for (const [y, a] of [[ks + hs + 1.1, 0], [ks + hs + 4.2, 0], [o - 3.1, -1.9], [o - 3.1, 1.9]]) {
          fenster(b, t, u, s, a, y, 0.62, 0.95);
          for (const k of [-1, 1]) for (let j = 0; j < 5; j++) kiste(b, t, u, u + s * 0.09, a + k * 0.52 - 0.17, a + k * 0.52 + 0.17, y + j * 0.19, y + j * 0.19 + 0.19, j & 1 ? WEISS : [0.5, 0.14, 0.12]);
        }
        scheibe(b, P(u + s * 0.12, 0, o - 1.35), t.u, s, 0.8);
      }
    }
    /* Bogeneinfassung */
    for (let i = 0; i < 18; i++) {
      const w0 = (i / 18) * Math.PI,
        w1 = ((i + 1) / 18) * Math.PI,
        g = (a, d) => P(u + s * (t.art === 'paulus' ? 0.42 : 0.1), m - Math.cos(a) * (r + d), ks + Math.sin(a) * (hs + d));
      b.quad(g(w0, 0), g(w1, 0), g(w1, 0.5), g(w0, 0.5), i & 1 ? [0.76, 0.72, 0.63] : [0.68, 0.64, 0.55]);
      aussen(b, b.p.length - 18, P(0, m, ks));
    }
    for (const q of [-1, 1]) kiste(b, t, u, u + s * (t.art === 'paulus' ? 0.42 : 0.1), q < 0 ? o0 - 0.5 : o1, q < 0 ? o0 : o1 + 0.5, u0, ks, [0.7, 0.66, 0.58]);
    t.bogen = bogen;
  }
  /* Durchfahrt mit Tonnengewölbe und Außenseiten */
  const e = t.art === 'paulus' ? 0.35 : 0,
    I = F.map(q => q * 0.86);
  const innen = b.p.length;
  for (const q of [o0, o1]) b.quad(P(-h - e, q, u0), P(h + e, q, u0), P(h + e, q, ks), P(-h - e, q, ks), I);
  for (let i = 0; i < 18; i++) {
    const [a, y] = t.bogen(i),
      [c, z] = t.bogen(i + 1);
    b.quad(P(-h - e, a, y), P(h + e, a, y), P(h + e, c, z), P(-h - e, c, z), I);
  }
  aussen(b, innen, P(0, m, ks));
  for (let i = innen; i < b.n.length; i++) b.n[i] *= -1;
  const seite = b.p.length;
  for (const q of [-v, v]) b.quad(P(-h, q, u0), P(h, q, u0), P(h, q, o), P(-h, q, o), F);
  aussen(b, seite, P(0, 0, y1 + 4));
  if (t.art === 'stadt') {
    dach(b, t, T + 1.1, B + 1.1, o, y1 + t.F, 0, 1, [0.24, 0.22, 0.21]);
    turmhaube(b, [t.c[0], y1 + t.F - 0.5, t.c[1]], 0.95, 2.3, [0.3, 0.27, 0.24], [0.2, 0.2, 0.2]);
  } else {
    const d = new Bau();
    dach(d, t, T + 1, B + 1, o, y1 + t.F, 0.62, 0, ZIEGEL);
    setze(w, d, 900, w.nickM?.dach?.uniforms?.map?.value);
  }
  setze(w, b, 900);
};
/* Laterne mit Zwiebel und Spitze */
const vieleck = (b, [x, y, z], r0, r1, h, n, f, w0 = 0) => {
  const ab = b.p.length;
  const E = (i, r, k) => [x + Math.cos(w0 + (i / n) * 6.2832) * r, y + k, z + Math.sin(w0 + (i / n) * 6.2832) * r];
  for (let i = 0; i < n; i++) r1 > 0.01 ? b.quad(E(i, r0, 0), E(i + 1, r0, 0), E(i + 1, r1, h), E(i, r1, h), f) : b.tri(E(i, r0, 0), E(i + 1, r0, 0), [x, y + h, z], f);
  aussen(b, ab, [x, y - 0.01, z]);
};
const profil = (b, [x, y, z], P, n, f, w0 = 0) => {
  for (let i = 1; i < P.length; i++) vieleck(b, [x, y + P[i - 1][1], z], P[i - 1][0], P[i][0], P[i][1] - P[i - 1][1], n, f, w0);
};
const turmhaube = (b, c, r, h, f, d) => {
  vieleck(b, c, r, r, h, 8, f);
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * 6.2832,
      k = r * 0.96;
    b.stab([c[0] + Math.cos(a) * k, c[1] + h * 0.3, c[2] + Math.sin(a) * k], [c[0] + Math.cos(a) * k, c[1] + h * 0.85, c[2] + Math.sin(a) * k], r * 0.2, GLAS);
  }
  profil(b, [c[0], c[1] + h, c[2]], [[r * 1.35, 0], [r * 1.1, r * 0.35], [r * 0.55, r * 0.8], [r * 0.8, r * 1.3], [r * 0.75, r * 1.7], [r * 0.25, r * 2.3], [0.05, r * 3.6]], 8, d);
};
/* Zifferblatt: s Blickrichtung längs u */
const scheibe = (b, c, u, s, r, gross) => {
  const l = Math.hypot(...u),
    nx = (u[0] / l) * s,
    nz = (u[1] / l) * s,
    tx = nz,
    tz = -nx,
    Q = (a, q, d) => [c[0] + tx * Math.cos(a) * q + nx * d, c[1] + Math.sin(a) * q, c[2] + tz * Math.cos(a) * q + nz * d],
    ring = (r0, r1, d, f) => {
      for (let i = 0; i < 32; i++) b.quad(Q((i / 32) * 6.2832, r0, d), Q(((i + 1) / 32) * 6.2832, r0, d), Q(((i + 1) / 32) * 6.2832, r1, d), Q((i / 32) * 6.2832, r1, d), f);
    };
  const ab = b.p.length;
  ring(0, r, 0.02, gross ? [0.86, 0.8, 0.68] : [0.93, 0.92, 0.88]);
  ring(r * 0.94, r, 0.05, [0.24, 0.2, 0.17]);
  if (gross) ring(r * 0.6, r * 0.66, 0.05, [0.35, 0.3, 0.24]);
  const zeig = (a, q, k, f, d = 0.09) => {
    const e = Math.sin(a + 1.571) * 0;
    b.tri(Q(a - k / q, q * 0.12 + e, d), Q(a, q, d), Q(a + k / q, q * 0.12, d), f);
    b.quad(Q(a + 0.05 / 1, q * 0.98, d), Q(a - 0.05, q * 0.98, d), Q(a - 0.4, q * 0.1, d), Q(a + 0.4, q * 0.1, d), f);
  };
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.2832,
      k = gross ? 0.05 : 0.07;
    b.quad(Q(a - k, r * 0.72, 0.06), Q(a + k, r * 0.72, 0.06), Q(a + k * 0.9, r * 0.9, 0.06), Q(a - k * 0.9, r * 0.9, 0.06), gross ? [0.62, 0.45, 0.14] : [0.2, 0.18, 0.16]);
  }
  /* am Uhrturm zeigt der große Zeiger die Stunden */
  zeig(1.571 - 5.45, r * (gross ? 0.9 : 0.55), 0.1, gross ? [0.72, 0.53, 0.16] : [0.15, 0.13, 0.12]);
  zeig(1.571 - 1.05, r * (gross ? 0.55 : 0.85), 0.1, gross ? [0.72, 0.53, 0.16] : [0.15, 0.13, 0.12], 0.11);
  aussen(b, ab, 0, [nx, 0, nz]);
};

const uhrturm = w => {
  const st = w.st,
    b = new Bau(),
    t = lage({ c: [780, -607.3], u: [0.95, 0.31] }),
    y = st.height(...t.c, -1),
    r = 4.55,
    q = 4.2,
    { P } = t,
    E = (a, k) => [P(-a, -a, k), P(a, -a, k), P(a, a, k), P(-a, a, k)],
    ring = (a, ya, c, yc, f) => {
      const A = E(a, ya),
        C = E(c, yc);
      const ab = b.p.length;
      for (let i = 0; i < 4; i++) b.quad(A[i], A[(i + 1) % 4], C[(i + 1) % 4], C[i], f);
      aussen(b, ab, P(0, 0, Math.min(ya, yc)));
    };
  /* Böschung, Turm, hölzerner Wehrgang auf Balken, steiles Dach mit zwei Spitzen */
  ring(r + 0.9, y - 5, r, y + 2.5, [0.62, 0.55, 0.45]);
  ring(r, y + 2.5, q, y + 15.2, [0.91, 0.87, 0.78]);
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) {
    const a = lerp(-q, q, i / 8);
    b.stab(P(s * q, a, y + 14), P(s * (q + 1.5), a, y + 15.3), 0.12, HOLZ);
    b.stab(P(a, s * q, y + 14), P(a, s * (q + 1.5), y + 15.3), 0.12, HOLZ);
  }
  const g = q + 1.6;
  ring(q, y + 15.2, g, y + 15.35, HOLZ);
  ring(g, y + 15.35, g, y + 16.7, [0.24, 0.18, 0.14]);
  ring(g - 0.1, y + 16.7, g - 0.1, y + 17.5, [0.08, 0.07, 0.07]);
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) {
    const a = lerp(-g, g, i / 8);
    b.stab(P(s * g, a, y + 16.6), P(s * g, a, y + 17.6), 0.09, HOLZ);
    b.stab(P(a, s * g, y + 16.6), P(a, s * g, y + 17.6), 0.09, HOLZ);
  }
  ring(g + 0.45, y + 17.4, q - 0.2, y + 18.9, [0.17, 0.13, 0.11]);
  ring(q - 0.2, y + 18.9, q - 0.2, y + 20, [0.88, 0.84, 0.75]);
  for (const s of [-1, 1]) for (const a of [-1.6, 1.6]) {
    kiste(b, t, s * (q - 0.2), s * (q - 0.12), a - 0.4, a + 0.4, y + 19, y + 19.8, GLAS);
    kiste(b, t, a - 0.4, a + 0.4, s * (q - 0.2), s * (q - 0.12), y + 19, y + 19.8, GLAS);
  }
  dach(b, t, 2 * q + 0.7, 2 * q + 0.7, y + 19.9, y + 28.6, 0.3, 1, [0.17, 0.13, 0.12]);
  for (const s of [-1, 1]) {
    const k = P(s * 1.3, 0, y + 28.4);
    b.stab(k, [k[0], k[1] + 2.6, k[2]], 0.06, [0.5, 0.42, 0.2]);
    vieleck(b, [k[0], k[1] + 1, k[2]], 0.02, 0.26, 0.25, 6, [0.7, 0.55, 0.2]);
    vieleck(b, [k[0], k[1] + 1.25, k[2]], 0.26, 0.02, 0.25, 6, [0.7, 0.55, 0.2]);
  }
  /* Erker am Wehrgang */
  for (const [u, v] of [[g, -g], [-g, g], [-g, -g]]) {
    const c = P(u, v, y + 15);
    vieleck(b, c, 0.9, 0.9, 2.6, 6, [0.22, 0.17, 0.13]);
    vieleck(b, [c[0], c[1] + 2.6, c[2]], 1.2, 0, 2.4, 6, [0.17, 0.13, 0.11]);
  }
  for (const s of [-1, 1]) {
    scheibe(b, P(s * (q + 0.22), 0, y + 10.3), t.u, s, 2.7, 1);
    scheibe(b, P(0, s * (q + 0.22), y + 10.3), [t.u[1], -t.u[0]], s, 2.7, 1);
  }
  setze(w, b, 5000);
};
const glockenturm = w => {
  const st = w.st,
    b = new Bau(),
    c = [820.5, -336.7],
    y = st.height(...c, -1),
    f = [0.9, 0.87, 0.79],
    r = 6;
  profil(b, [c[0], y - 4, c[1]], [[r + 0.5, 0], [r + 0.3, 6], [r - 0.3, 22]], 8, f, 0.39);
  for (const k of [6.2, 11, 16, 20.6]) vieleck(b, [c[0], y + k - 0.6, c[1]], r + 0.15, r + 0.15, 0.3, 8, [0.8, 0.76, 0.68], 0.39);
  for (let i = 0; i < 8; i++) {
    const a = 0.39 + ((i + 0.5) / 8) * 6.2832,
      t = lage({ c: [c[0] + Math.cos(a) * 5.35, c[1] + Math.sin(a) * 5.35], u: [Math.cos(a), Math.sin(a)] });
    for (const q of [-0.85, 0.85]) {
      kiste(b, t, 0, 0.3, q - 0.55, q + 0.55, y + 15, y + 17.2, GLAS);
      for (let k = 0; k < 6; k++) b.tri(t.P(0.3, q, y + 17.2), t.P(0.3, q - Math.cos((k / 6) * 3.1416) * 0.55, y + 17.2 + Math.sin((k / 6) * 3.1416) * 0.55), t.P(0.3, q - Math.cos(((k + 1) / 6) * 3.1416) * 0.55, y + 17.2 + Math.sin(((k + 1) / 6) * 3.1416) * 0.55), GLAS);
    }
    if (i & 1) for (const k of [2.5, 7.5]) kiste(b, t, 0, 0.75, -0.4, 0.4, y + k, y + k + 1, GLAS);
  }
  const d = [0.36, 0.17, 0.12];
  profil(b, [c[0], y + 18, c[1]], [[6.5, 0], [5.9, 1.4], [5.1, 3.4], [4.1, 5.2], [2.7, 6.6], [1.5, 7.3]], 8, d, 0.39);
  vieleck(b, [c[0], y + 25.3, c[1]], 1.3, 1.3, 2.3, 8, f, 0.39);
  profil(b, [c[0], y + 27.6, c[1]], [[1.7, 0], [1.1, 0.5], [0.6, 0.9], [1.15, 1.7], [0.9, 2.5], [0.15, 3.4], [0.05, 5.6]], 8, d, 0.39);
  setze(w, b, 5000);
};
/* Kunsthaus: blaue Blase mit Düsen über gläsernem Erdgeschoss */
const BLASE = [[1045, -871], [1048, -876], [1055, -877], [1059, -871.5], [1060, -864], [1066, -858.5], [1070, -853], [1071, -846], [1076, -843], [1085, -838.6], [1087, -833], [1085, -826], [1079, -822.5], [1068, -820], [1056, -819.8], [1047, -821], [1043.4, -826.5], [1044, -837], [1044, -848], [1044, -860]];
const kunsthaus = w => {
  const st = w.st,
    b = new Bau(),
    y = Math.min(...BLASE.map(([x, z]) => st.gridT(x, z))),
    m = [1060, -845],
    /* Umriss fein geteilt */
    U = BLASE.flatMap(([x, z], i) => {
      const [a, c] = BLASE[(i + 1) % BLASE.length];
      return [0, 1, 2].map(k => [lerp(x, a, k / 3), lerp(z, c, k / 3)]);
    }),
    n = U.length,
    /* zur Mittellinie der Bohnenform hin zusammenziehen */
    kern = ([x, z]) => {
      const t = clamp((z + 872) / 46, 0, 1);
      return [lerp(1051.5, 1066, t * t), lerp(-868, -832, t)];
    },
    R = [[0.62, 5.2], [0.84, 6.1], [0.96, 7.8], [1, 10.2], [0.98, 13], [0.9, 16], [0.76, 18.8], [0.56, 21], [0.3, 22.4], [0.02, 22.9]],
    p = (i, j) => {
      const q = U[i % n],
        k = kern(q),
        [s, h] = R[j];
      return [lerp(k[0], q[0], s), y + h, lerp(k[1], q[1], s)];
    };
  for (let j = 0; j + 1 < R.length; j++)
    for (let i = 0; i < n; i++) {
      const v = 0.92 + 0.1 * ((i >> 1) & 1) + 0.08 * (j & 1);
      b.quad(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), [0.13 * v, 0.24 * v, 0.42 * v]);
    }
  aussen(b, 0, [1060, y + 10, -845]);
  for (let i = 0; i < n; i++) {
    const g = (k, h) => {
      const q = U[k % n],
        c = kern(q);
      return [lerp(c[0], q[0], 0.8), y + h, lerp(c[1], q[1], 0.8)];
    };
    b.quad(g(i, -1), g(i + 1, -1), g(i + 1, 6.2), g(i, 6.2), i % 4 ? [0.24, 0.3, 0.33] : [0.62, 0.63, 0.62]);
  }
  /* Düsen, nach Norden geneigt */
  for (let k = 0; k < 14; k++) {
    const t = Math.floor(k / 2) / 6,
      s = k & 1 ? 1 : -1,
      x = lerp(1051.5, 1067, t * t) + s * 4,
      z = lerp(-866, -831, t),
      h = y + 19.6 + (k & 1 ? 0.3 : 0),
      d = [0, 0.62, 0.78],
      e = [0.16, 0.27, 0.45];
    const E = (a, r, q) => [x + Math.cos(a) * r + d[0] * q, h + Math.sin(a) * r * 0.78 + d[1] * q, z - Math.sin(a) * r * 0.62 + d[2] * q];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * 6.2832,
        c = ((i + 1) / 10) * 6.2832;
      b.quad(E(a, 2.1, 0), E(c, 2.1, 0), E(c, 1.15, 3.6), E(a, 1.15, 3.6), e);
      b.tri(E(a, 1.1, 3.6), E(c, 1.1, 3.6), E(0, 0, 3.6), [0.75, 0.82, 0.86]);
    }
  }
  /* Steg an der Murseite */
  const S = t => [1041.2, y + 15.6, lerp(-850, -824, t)];
  b.quad([1039.6, y + 14, -850], [1039.6, y + 14, -824], [1039.6, y + 16.6, -824], [1039.6, y + 16.6, -850], [0.36, 0.46, 0.52]);
  b.quad([1043.6, y + 14, -850], [1043.6, y + 14, -824], [1039.6, y + 14, -824], [1039.6, y + 14, -850], [0.3, 0.33, 0.36]);
  b.quad([1043.6, y + 16.6, -850], [1043.6, y + 16.6, -824], [1039.6, y + 16.6, -824], [1039.6, y + 16.6, -850], [0.42, 0.45, 0.48]);
  for (let i = 0; i <= 8; i++) b.stab([1039.55, S(i / 8)[1] - 1.6, S(i / 8)[2]], [1039.55, S(i / 8)[1] + 1, S(i / 8)[2]], 0.07, [0.7, 0.72, 0.74]);
  setze(w, b, 3000);
};
/* Murinsel: gläserne Kuppel und offene Muschel aus Stahlrohr */
const murinsel = w => {
  const b = new Bau(),
    st = w.st,
    y = st.gridT(1019, -649) + 1.2,
    f = [0.58, 0.62, 0.66],
    netz = (cx, cz, rx, rz, h, k) => {
      const p = (i, j) => {
        const a = (i / 20) * 6.2832,
          e = (j / 6) * 1.5;
        return [cx + Math.cos(a) * Math.cos(e) * rx, y + (k ? h * (1 - Math.cos(e) * 0.2) * (0.35 + 0.65 * Math.sin(e)) : h * Math.sin(e)), cz + Math.sin(a) * Math.cos(e) * rz];
      };
      for (let i = 0; i < 20; i++)
        for (let j = 0; j < 6; j++) {
          b.stab(p(i, j), p(i + 1, j), 0.09, f);
          b.stab(p(i, j), p(i + (j & 1 ? 1 : -1), j + 1), 0.09, f);
          if (!k) b.quad(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), [0.24, 0.34, 0.42]);
        }
    };
  netz(1021, -636, 9, 13, 6, 0);
  /* Muschel */
  for (let i = 0; i < 24; i++) {
    const g = (k, r, h) => [1017.5 + Math.cos((k / 24) * 6.2832) * 9.5 * r, y + h, -663 + Math.sin((k / 24) * 6.2832) * 13 * r];
    for (const [a, c, h0, h1] of [[0.4, 0.75, 0, 1.2], [0.75, 1, 1.2, 4.2]]) b.quad(g(i, a, h0), g(i + 1, a, h0), g(i + 1, c, h1), g(i, c, h1), i & 1 ? [0.5, 0.53, 0.56] : [0.42, 0.46, 0.5]);
    b.stab(g(i, 1, 4.2), g(i + 1, 1, 4.2), 0.12, f);
  }
  for (const [A, B] of [[[1025, -622], [1056, -601]], [[1013, -675], [986, -694]]]) {
    const u = [A[0], y + 0.6, A[1]],
      o = [B[0], Math.max(y + 0.8, st.gridT(...B) + 0.3), B[1]];
    b.stab(u, o, 0.5, [0.45, 0.48, 0.5]);
    for (const h of [1.1]) b.stab([u[0], u[1] + h, u[2]], [o[0], o[1] + h, o[2]], 0.06, f);
  }
  setze(w, b, 2200);
};

/* Länderbrücke von 1903: Fachwerk mit hochgezogenem Obergurt, zwei Portale mit Bogen auf den Flusspfeilern */
const laenderbruecke = w => {
  const st = w.st,
    [a, e] = st.geo.e.br.reduce((m, q) => (q[1] - q[0] > m[1] - m[0] ? q : m)),
    b = new Bau(),
    f = [0.27, 0.34, 0.3],
    g = [0.62, 0.63, 0.6],
    D = Math.max(...st.hw.slice(a, e)) + 1.05,
    P = (s, d, y) => {
      const i = clamp(Math.floor(s), 0, st.n - 2),
        t = s - i,
        x = lerp(st.x[i], st.x[i + 1], t),
        z = lerp(st.z[i], st.z[i + 1], t);
      return [x + Math.cos(st.h[i]) * d, lerp(st.y[i], st.y[i + 1], t) + y, z - Math.sin(st.h[i]) * d];
    },
    L = e - a,
    p1 = a + L * 0.27,
    p2 = e - L * 0.27,
    hoch = s => (s < p1 ? 2.4 + 5.6 * ((s - a) / (p1 - a)) ** 2 : s > p2 ? 2.4 + 5.6 * ((e - s) / (e - p2)) ** 2 : 2.7 + 5.3 * ((2 * (s - p1)) / (p2 - p1) - 1) ** 2);
  const n = Math.round(L / 4.6);
  for (const s of [-1, 1]) {
    let v = null;
    for (let i = 0; i <= n; i++) {
      const q = a + (L * i) / n,
        u = P(q, s * D, -0.45),
        o = P(q, s * D, hoch(q));
      b.stab(u, o, 0.1, f);
      if (v) {
        b.stab(v[0], u, 0.2, f);
        b.stab(v[1], o, 0.17, f);
        (q < (p1 + a) / 2 || (q > (a + e) / 2 && q < p2 + 12) ? b.stab(v[1], u, 0.08, f) : b.stab(v[0], o, 0.08, f));
      }
      v = [u, o];
    }
  }
  for (const q of [p1, p2]) {
    for (const s of [-1, 1]) {
      b.stab(P(q, s * D, -0.8), P(q, s * D, 8.6), 0.34, g);
      b.stab(P(q, s * D, 8.6), P(q, s * D, 10), 0.22, g);
      const k = P(q, s * D, 10);
      vieleck(b, k, 0.1, 0.42, 0.4, 8, [0.6, 0.48, 0.18]);
      vieleck(b, [k[0], k[1] + 0.4, k[2]], 0.42, 0.05, 0.5, 8, [0.6, 0.48, 0.18]);
    }
    let v = null;
    for (let i = 0; i <= 14; i++) {
      const t = (i / 14) * 3.1416,
        o = P(q, -Math.cos(t) * D, 6.4 + Math.sin(t) * 2.9),
        u = P(q, -Math.cos(t) * (D - 0.1), 5.7 + Math.sin(t) * 2.7);
      if (v) {
        b.stab(v[0], o, 0.15, g);
        b.stab(v[1], u, 0.13, g);
        b.stab(v[i & 1], i & 1 ? o : u, 0.05, g);
      }
      v = [o, u];
    }
    const k = P(q, 0, 8.7);
    vieleck(b, k, 0.7, 0.9, 1, 4, [0.72, 0.66, 0.42]);
    vieleck(b, [k[0], k[1] + 1, k[2]], 0.9, 0.1, 0.9, 4, [0.72, 0.66, 0.42]);
  }
  setze(w, b, 1800);
};

/* Jacob's Ladder: 699 Stufen von Jamestown auf den Ladder Hill */
const leiter = w => {
  const st = w.st,
    b = new Bau(),
    K = [[1138.9, 1587.4], [1205.3, 1531.9], [1269.5, 1478.2]],
    Q = [];
  for (let i = 0; i < 2; i++) {
    const [p, q] = [K[i], K[i + 1]],
      n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 4);
    for (let j = i ? 1 : 0; j <= n; j++) Q.push([lerp(p[0], q[0], j / n), lerp(p[1], q[1], j / n)]);
  }
  /* gleichmäßige Steigung, nie unter dem Hang */
  const H = Q.map(q => st.gridT(...q)),
    Y = H.map((h, i) => Math.max(h + 0.4, lerp(H[0], H[H.length - 1], i / (H.length - 1)) * 0.35 + h * 0.65 + 0.4)),
    nx = 0.64,
    nz = 0.768,
    R = (i, d, h) => [Q[i][0] + nx * d, Y[i] + h, Q[i][1] + nz * d];
  for (let i = 1; i < Q.length; i++) {
    b.quad(R(i - 1, -1, 0), R(i - 1, 1, 0), R(i, 1, 0), R(i, -1, 0), i & 1 ? [0.66, 0.62, 0.56] : [0.6, 0.56, 0.5]);
    aussen(b, b.p.length - 18, 0, [0, 1, 0]);
    for (const s of [-1, 1]) {
      b.quad(R(i - 1, s * 1.1, -9), R(i, s * 1.1, -9), R(i, s * 1.1, 0.35), R(i - 1, s * 1.1, 0.35), [0.5, 0.42, 0.35]);
      aussen(b, b.p.length - 18, 0, [nx * s, 0, nz * s]);
      b.quad(R(i - 1, s, 0.35), R(i, s, 0.35), R(i, s * 1.45, 0.35), R(i - 1, s * 1.45, 0.35), [0.72, 0.68, 0.62]);
      aussen(b, b.p.length - 18, 0, [0, 1, 0]);
      b.stab(R(i - 1, s * 1.2, 1.25), R(i, s * 1.2, 1.25), 0.05, [0.85, 0.85, 0.83]);
      b.stab(R(i, s * 1.2, 0.3), R(i, s * 1.2, 1.25), 0.05, [0.85, 0.85, 0.83]);
    }
  }
  setze(w, b, 4000);
};
/* High Knoll Fort: Ringmauer aus Bruchstein mit rundem Turm */
const MAUER = [[938.7, -438.3], [944.8, -455.6], [950.3, -471.2], [954, -499.6], [960.2, -500.6], [960.2, -530.3], [955, -532.3], [953.7, -555.7], [949.6, -572.4], [945.9, -578.6], [938.7, -583], [932, -583.4], [926.7, -580.9], [922.5, -574.4], [904.9, -531.1], [901.5, -522.4], [891.6, -516.9], [890.7, -513.3], [918.8, -499.1], [906.8, -441.4], [897.9, -410.9], [889.3, -387.2], [893.4, -380.2], [901.5, -376.5], [909.5, -376.3], [917.1, -379.3], [922.9, -386], [925.5, -398.3], [934.7, -415.5]];
const festung = w => {
  const st = w.st,
    b = new Bau(),
    top = Math.max(...MAUER.map(p => st.gridT(...p))) + 6.5,
    f = [0.47, 0.38, 0.31];
  MAUER.forEach(([x, z], i) => {
    const [a, c] = MAUER[(i + 1) % MAUER.length],
      l = Math.hypot(a - x, c - z),
      nx = (c - z) / l,
      nz = (x - a) / l,
      v = 0.92 + 0.12 * ((i * 7) % 3) * 0.5,
      k = f.map(q => q * v);
    b.quad([x, st.gridT(x, z) - 3, z], [a, st.gridT(a, c) - 3, c], [a, top, c], [x, top, z], k);
    b.quad([x, top, z], [a, top, c], [a - nx * 1.6, top, c - nz * 1.6], [x - nx * 1.6, top, z - nz * 1.6], f.map(q => q * 1.15));
    for (let j = 0, m = Math.floor(l / 3); j < m; j++) {
      const t = (j + 0.3) / m,
        e = (j + 0.7) / m,
        g = (q, h) => [lerp(x, a, q), top + h, lerp(z, c, q)];
      b.quad(g(t, 0), g(e, 0), g(e, 1.1), g(t, 1.1), k);
    }
  });
  aussen(b, 0, [927, top - 20, -480]);
  vieleck(b, [907.8, top - 6, -394.4], 11, 10.4, 10.5, 20, [0.5, 0.41, 0.33]);
  vieleck(b, [907.8, top + 4.5, -394.4], 10.4, 0.02, 0.2, 20, [0.56, 0.47, 0.38]);
  setze(w, b, 6000);
};
/* Sendemast auf dem Plabutsch */
const mast = w => {
  const st = w.st,
    b = new Bau(),
    c = [-39.6, 1447.4],
    y = st.height(...c, -1),
    r = h => lerp(2.1, 0.55, h / 42),
    E = (i, h) => [c[0] + [-1, 1, 1, -1][i & 3] * r(h), y + h, c[1] + [-1, -1, 1, 1][i & 3] * r(h)];
  for (let j = 0; j < 14; j++) {
    const h = j * 3,
      f = (j >> 1) & 1 ? [0.88, 0.87, 0.85] : [0.66, 0.16, 0.12];
    for (let i = 0; i < 4; i++) {
      b.stab(E(i, h ? h : -1), E(i, h + 3), 0.09, f);
      b.stab(E(i, h + 3), E(i + 1, h + 3), 0.05, f);
      b.stab(E(i, h), E(i + 1, h + 3), 0.045, f);
    }
  }
  b.stab([c[0], y + 42, c[1]], [c[0], y + 50, c[1]], 0.16, [0.88, 0.87, 0.85]);
  for (const [h, a] of [[24, 0.4], [28, 2.2], [31, 4], [34, 5.3]]) vieleck(b, [c[0] + Math.cos(a) * 1.9, y + h, c[1] + Math.sin(a) * 1.9], 0.7, 0.7, 0.5, 10, [0.86, 0.86, 0.84]);
  setze(w, b, 5000);
};

const BAUTEN = { graz: [uhrturm, glockenturm, kunsthaus, murinsel], plabutsch: [mast], jamestown: [leiter, festung] };
export const wahrBauen = w => {
  const st = w.st;
  for (const f of BAUTEN[st.nick.name] || []) f(w);
  for (const t of st.tore || []) t.art === 'steintor' ? steintor(w, t) : torbau(w, t);
  if (st.nick.norden) nordBauen(w);
  if (st.nick.lungau) vierBauen(w);
  if (st.def.geo === 'c1') laenderbruecke(w);
};
