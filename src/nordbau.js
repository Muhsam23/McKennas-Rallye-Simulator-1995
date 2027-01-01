/* Bauwerke zwischen Loitz und Greifswald an ihrer echten Stelle, nach Fotos und Höhenmodell:
   Klappbrücke und Steintor in Loitz, Dorfkirchen in Görmin und Dersekow, Windräder, Freileitungen, Museumshafen */
import * as THREE from 'three';
import { Bau, setze } from './island.js';
import { clamp, lerp, rng } from './util.js';
import { U } from './world.js';
import { nordTextur } from './nordwand.js';
import { fassade } from './fassaden.js';
import { mat } from './world.js';

const WEISS = [0.94, 0.94, 0.92],
  GLAS = [0.13, 0.15, 0.17],
  ZIEGEL = [0.9, 0.62, 0.5];

/* Quader in gedrehten Koordinaten: P(u, v, y) */
const lage = (x, z, ux, uz) => {
  const l = Math.hypot(ux, uz),
    a = ux / l,
    b = uz / l;
  return (u, v, y) => [x + a * u + b * v, y, z + b * u - a * v];
};
const flaeche = (b, p, aus, f) => {
  /* Viereck mit Lichtseite nach aus */
  const ab = b.p.length;
  b.quad(...p, f);
  for (let i = ab; i < b.p.length; i += 9) {
    const d = [0, 1, 2].reduce((s, k) => s + b.n[i + k] * aus[k], 0);
    if (d < 0) for (let k = 0; k < 9; k++) b.n[i + k] *= -1;
  }
};
const kiste = (b, P, u0, u1, v0, v1, y0, y1, f) => {
  const E = (k, y) => [P(u0, v0, y), P(u1, v0, y), P(u1, v1, y), P(u0, v1, y)][k & 3],
    m = P((u0 + u1) / 2, (v0 + v1) / 2, (y0 + y1) / 2);
  for (let k = 0; k < 4; k++) {
    const q = [E(k, y0), E(k + 1, y0), E(k + 1, y1), E(k, y1)];
    flaeche(b, q, [0, 1, 2].map(i => (q[0][i] + q[2][i]) / 2 - m[i]), f);
  }
  flaeche(b, [E(0, y1), E(1, y1), E(2, y1), E(3, y1)], [0, 1, 0], f);
};
const dreh = (b, P, r0, r1, h, n, f) => {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * 6.2832,
      c = ((i + 1) / n) * 6.2832,
      E = (w, r, y) => [P[0] + Math.cos(w) * r, P[1] + y, P[2] + Math.sin(w) * r];
    flaeche(b, [E(a, r0, 0), E(c, r0, 0), E(c, r1, h), E(a, r1, h)], [Math.cos((a + c) / 2), 0.1, Math.sin((a + c) / 2)], f);
  }
};
/* Satteldach, First längs u */
const sattel = (b, P, u0, u1, w, y0, y1, ue, f) => {
  const e = (ue * (y1 - y0)) / w;
  for (const s of [-1, 1]) flaeche(b, [P(u0, s * (w + ue), y0 - e), P(u1, s * (w + ue), y0 - e), P(u1, 0, y1), P(u0, 0, y1)], [P(0, s, 0)[0] - P(0, 0, 0)[0], 0.7, P(0, s, 0)[2] - P(0, 0, 0)[2]], f);
};
/* Zeltdach */
const zelt = (b, P, u0, u1, v0, v1, y0, y1, f) => {
  const E = [P(u0, v0, y0), P(u1, v0, y0), P(u1, v1, y0), P(u0, v1, y0)],
    S = P((u0 + u1) / 2, (v0 + v1) / 2, y1);
  for (let k = 0; k < 4; k++) {
    const a = E[k],
      c = E[(k + 1) & 3];
    flaeche(b, [a, c, S, S], [(a[0] + c[0]) / 2 - S[0], 2, (a[2] + c[2]) / 2 - S[2]], f);
  }
};
/* Spitzbogenfenster als Fläche vor der Wand: P(u, v, y) in der Wandebene, n Abstand nach außen */
const spitz = (b, Q, w, h, f, aus) => {
  const n = 6,
    L = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    L.push([w * (1 - t * t), h - w * 1.5 + w * 1.5 * Math.sin((t * Math.PI) / 2)]);
  }
  flaeche(b, [Q(-w, 0), Q(w, 0), Q(w, L[0][1]), Q(-w, L[0][1])], aus, f);
  for (let i = 0; i < n; i++) flaeche(b, [Q(-L[i][0], L[i][1]), Q(L[i][0], L[i][1]), Q(L[i + 1][0], L[i + 1][1]), Q(-L[i + 1][0], L[i + 1][1])], aus, f);
};

/* ---------- Dorfkirchen: Maße aus dem Höhenmodell ---------- */
const KIRCHEN = {
  goermin: {
    x: 581,
    z: -2143,
    u: [-1, -0.035],
    nave: [-11, 13, 6.2, 6.4, 13.2],
    mitte: 1,
    turm: [-20.2, -11.2, -3.2, 5.8, 15.6, 21.4],
    turmwand: 'blenden',
    anbau: [[4.5, 9, 6.2, 9.4, 3, 6.2], [8, 12.6, -11, -6.2, 3.2, 7]],
    fenster: 4,
  },
  dersekow: {
    x: 1551,
    z: -392,
    u: [-1, 0],
    nave: [-7.6, 12, 6, 7.6, 14.6],
    mitte: 3,
    turm: [-14.6, -7.6, -0.6, 6.4, 13.6, 25],
    helm: 1,
    anbau: [[7.6, 12, 9, 13, 3.4, 8.4], [7.6, 12, -7, -3, 3.4, 8.4]],
    giebel: 1,
    fenster: 3,
  },
};
const kirchenlage = k => {
  const P = lage(k.x, k.z, ...k.u);
  return (u, v, y) => P(u, v + k.mitte, y);
};
/* Grundriss als Hindernis, schon beim Aufbau der Etappe */
export const nordStellen = (st, mark) => {
  const k = KIRCHEN[st.nick.name];
  if (!k) return;
  const P = kirchenlage(k),
    y = st.nick.hoehe(k.x, k.z),
    R = [[k.nave[0], k.nave[1], -k.nave[2], k.nave[2]], [k.turm[0], k.turm[1], k.turm[2] - k.mitte, k.turm[3] - k.mitte]];
  for (const [u0, u1, v0, v1] of R) {
    const E = [P(u0, v0, 0), P(u1, v0, 0), P(u1, v1, 0), P(u0, v1, 0)];
    E.forEach((a, i) => {
      const c = E[(i + 1) & 3];
      st.waende.push({ t: 's', ax: a[0], az: a[2], bx: c[0], bz: c[2], y: y - 1, h: 9, hard: 1 });
      for (let t = 0; t <= 1; t += 0.2) mark(lerp(a[0], c[0], t), lerp(a[2], c[2], t), 2);
    });
  }
};
const dorfkirche = (w, k) => {
  const st = w.st,
    P = kirchenlage(k),
    y = st.height(k.x, k.z, -1),
    stein = new Bau(),
    back = new Bau(),
    dach = new Bau(),
    rest = new Bau(),
    [u0, u1, W, t, f] = k.nave,
    R = (a, c, e) => [P(a, c, 0)[0] - P(0, 0, 0)[0], e, P(a, c, 0)[2] - P(0, 0, 0)[2]];
  kiste(stein, P, u0, u1, -W, W, y - 1.5, y + t, [1, 1, 1]);
  /* Giebel aus Backstein mit Blenden */
  for (const s of [-1, 1]) {
    const u = s < 0 ? u0 : u1;
    flaeche(back, [P(u, -W, y + t), P(u, W, y + t), P(u, 0, y + f), P(u, 0, y + f)], R(s, 0, 0), [0.95, 0.9, 0.88]);
    for (let i = -3; i <= 3; i++) {
      const v = (i * W) / 4.2,
        h = (f - t) * (1 - Math.abs(v) / W) - 0.9;
      if (h > 1) spitz(rest, (a, q) => P(u + s * 0.06, v + a, y + t + 0.3 + q), 0.34, h, [0.8, 0.74, 0.66], R(s, 0, 0));
    }
    spitz(back, (a, q) => P(u + s * 0.05, a, y + 1.6 + q), 1.25, t - 1.5, [0.8, 0.72, 0.7], R(s, 0, 0));
    spitz(rest, (a, q) => P(u + s * 0.1, a, y + 1.9 + q), 0.85, t - 2.2, GLAS, R(s, 0, 0));
  }
  for (const s of [-1, 1])
    for (let i = 0; i < k.fenster; i++) {
      const u = lerp(u0 + 3, u1 - 3, k.fenster > 1 ? i / (k.fenster - 1) : 0.5);
      spitz(back, (a, q) => P(u + a, s * (W + 0.05), y + 1.9 + q), 1.05, t - 2.4, [0.86, 0.78, 0.74], R(0, s, 0));
      spitz(rest, (a, q) => P(u + a, s * (W + 0.1), y + 2.2 + q), 0.68, t - 3, GLAS, R(0, s, 0));
      kiste(back, P, u + (u1 - u0) / k.fenster / 2 - 0.5, u + (u1 - u0) / k.fenster / 2 + 0.5, s > 0 ? W : -W - 0.9, s > 0 ? W + 0.9 : -W, y - 1, y + t - 1.4, [0.92, 0.88, 0.86]);
    }
  sattel(dach, P, u0 - 0.25, u1 + 0.25, W, y + t, y + f, 0.45, ZIEGEL);
  for (const [a, c, v0, v1, h, g] of k.anbau) {
    const s = v0 + v1 > 0 ? 1 : -1;
    kiste(stein, P, a, c, v0, v1, y - 1, y + h, [1, 1, 1]);
    flaeche(dach, [P(a - 0.2, s > 0 ? v1 + 0.3 : v0 - 0.3, y + h - 0.2), P(c + 0.2, s > 0 ? v1 + 0.3 : v0 - 0.3, y + h - 0.2), P(c + 0.2, s * (W - 0.1), y + Math.min(g, t)), P(a - 0.2, s * (W - 0.1), y + Math.min(g, t))], [0, 1, 0], ZIEGEL);
    for (const q of [a, c]) flaeche(back, [P(q, s > 0 ? v1 : v0, y + h), P(q, s * W, y + h), P(q, s * W, y + Math.min(g, t)), P(q, s * W, y + Math.min(g, t))], R(q === a ? -1 : 1, 0, 0), [0.9, 0.86, 0.84]);
  }
  const [a, c, v0, v1, h, g] = k.turm,
    vm = (v0 + v1) / 2 - k.mitte,
    um = (a + c) / 2,
    r = (c - a) / 2;
  kiste(stein, P, a, c, vm - r, vm + r, y - 1.5, y + h * 0.45, [1, 1, 1]);
  kiste(back, P, a + 0.15, c - 0.15, vm - r + 0.15, vm + r - 0.15, y + h * 0.45, y + h, [0.96, 0.92, 0.9]);
  for (const [n, F] of [[[-1, 0], q => e => P(a + 0.08, vm + q, e)], [[1, 0], q => e => P(c - 0.08, vm + q, e)], [[0, -1], q => e => P(um + q, vm - r + 0.08, e)], [[0, 1], q => e => P(um + q, vm + r - 0.08, e)]])
    for (const q of k.helm ? [0] : [-r * 0.5, 0, r * 0.5]) {
      spitz(rest, (o, e) => F(q + o)(y + h - 4.6 + e), 0.62, 3.4, GLAS, R(...n, 0));
    }
  kiste(rest, P, a - 0.1, c + 0.1, vm - r - 0.1, vm + r + 0.1, y + h - 0.35, y + h, [0.5, 0.3, 0.24]);
  if (k.helm) {
    const S = P(um, vm, y + h);
    zelt(rest, P, a - 0.3, c + 0.3, vm - r - 0.3, vm + r + 0.3, y + h, y + h + 3.4, [0.5, 0.53, 0.56]);
    dreh(rest, [S[0], S[1] + 1, S[2]], 2, 0.05, g - h, 8, [0.53, 0.56, 0.6]);
  } else zelt(dach, P, a - 0.45, c + 0.45, vm - r - 0.45, vm + r + 0.45, y + h, y + g, ZIEGEL);
  const K = P(um, vm, y + g + (k.helm ? 1 : 0));
  rest.stab(K, [K[0], K[1] + 2.2, K[2]], 0.05, [0.3, 0.3, 0.28]);
  dreh(rest, [K[0], K[1] + 0.7, K[2]], 0.2, 0.2, 0.35, 6, [0.7, 0.56, 0.22]);
  setze(w, stein, 2200, nordTextur('ffeld'));
  setze(w, back, 2200, nordTextur('zwand'));
  setze(w, dach, 2200, w.nickM?.dach?.uniforms?.map?.value);
  setze(w, rest, 2200);
};

/* ---------- Steintor ---------- */
export const steintor = (w, t) => {
  const { P, T, B, o0, o1, y0, y1 } = t,
    back = new Bau(),
    putz = new Bau(),
    rest = new Bau(),
    dach = new Bau(),
    feld = new Bau(),
    h = T / 2,
    v = B / 2,
    m = (o0 + o1) / 2,
    r = (o1 - o0) / 2,
    u0 = y0 - 1.5,
    ks = y1 + 2.1,
    sp = y1 + 5,
    zone = y1 + 5.6,
    o = y1 + t.H,
    n = 12,
    /* Spitzbogen */
    L = Array.from({ length: n * 2 + 1 }, (_, i) => {
      const q = (i - n) / n;
      return [m + q * r, ks + (sp - ks) * Math.sqrt(Math.max(0, 1 - Math.abs(q) ** 1.5))];
    }),
    R = (a, c) => [P(a, c, 0)[0] - P(0, 0, 0)[0], 0, P(a, c, 0)[2] - P(0, 0, 0)[2]];
  for (const s of [-1, 1]) {
    const u = s * h,
      q = (b, a, c, e, g, f) => c - a > 0.02 && flaeche(b, [P(u, a, e), P(u, c, e), P(u, c, g), P(u, a, g)], R(s, 0), f);
    for (const [a, c] of [[-v, o0], [o1, v]]) {
      q(feld, a, c, u0, y1 + 1.3, [1, 1, 1]);
      q(back, a, c, y1 + 1.3, zone, [0.94, 0.9, 0.86]);
    }
    for (let i = 0; i < n * 2; i++) flaeche(back, [P(u, L[i][0], L[i][1]), P(u, L[i + 1][0], L[i + 1][1]), P(u, L[i + 1][0], zone), P(u, L[i][0], zone)], R(s, 0), [0.94, 0.9, 0.86]);
    /* Bogenrippen */
    for (const [d, a] of [[0.12, 0.38], [0.06, 0.72]])
      for (let i = 0; i < n * 2; i++) {
        const g = (k, e) => {
          const [x, y] = L[k],
            z = Math.hypot(x - m, y - ks) || 1;
          return P(u + s * d, x + ((x - m) / z) * e, y + (Math.max(0, y - ks) / z) * e);
        };
        flaeche(rest, [g(i, 0), g(i + 1, 0), g(i + 1, a), g(i, a)], R(s, 0), d > 0.1 ? [0.52, 0.28, 0.2] : [0.4, 0.22, 0.17]);
      }
    q(putz, -v, v, zone, o, [0.72, 0.68, 0.62]);
    kiste(rest, P, u, u + s * 0.1, -v, v, zone - 0.1, zone + 0.08, [0.6, 0.56, 0.5]);
    for (const a of [-v * 0.55, v * 0.55]) {
      kiste(rest, P, u, u + s * 0.06, a - 0.48, a + 0.48, zone + 0.55, o - 0.35, WEISS);
      for (const d of [-0.22, 0.22]) kiste(rest, P, u, u + s * 0.1, a + d - 0.17, a + d + 0.17, zone + 0.65, o - 0.45, GLAS);
    }
    /* Seiten */
    flaeche(back, [P(-h, s * v, u0), P(h, s * v, u0), P(h, s * v, zone), P(-h, s * v, zone)], R(0, s), [0.94, 0.9, 0.86]);
    flaeche(putz, [P(-h, s * v, zone), P(h, s * v, zone), P(h, s * v, o), P(-h, s * v, o)], R(0, s), [0.72, 0.68, 0.62]);
    flaeche(putz, [P(-h, s * v, o), P(h, s * v, o), P(0, s * v, y1 + t.F), P(0, s * v, y1 + t.F)], R(0, s), [0.72, 0.68, 0.62]);
    /* Dach, First quer zur Durchfahrt */
    const e = 0.35;
    flaeche(dach, [P(s * (h + e), -v - 0.2, o - 0.35), P(s * (h + e), v + 0.2, o - 0.35), P(0, v + 0.2, y1 + t.F), P(0, -v - 0.2, y1 + t.F)], [...R(s, 0).slice(0, 1), 0.8, R(s, 0)[2]], [0.42, 0.4, 0.4]);
    /* Innenwände */
    const k = s < 0 ? o0 : o1;
    flaeche(feld, [P(-h, k, u0), P(h, k, u0), P(h, k, ks), P(-h, k, ks)], R(0, -s), [0.66, 0.63, 0.6]);
  }
  for (let i = 0; i < n * 2; i++) flaeche(back, [P(-h, ...L[i]), P(h, ...L[i]), P(h, ...L[i + 1]), P(-h, ...L[i + 1])], [0, -1, 0], [0.6, 0.55, 0.52]);
  setze(w, feld, 900, nordTextur('ffeld'));
  setze(w, back, 900, nordTextur('zwand'));
  setze(w, putz, 900, nordTextur('rauputz'));
  setze(w, dach, 900, w.nickM?.dach?.uniforms?.map?.value);
  setze(w, rest, 900);
};

/* ---------- Klappbrücke über die Peene ---------- */
const aufStrecke = st => (s, d, y) => {
  const i = clamp(Math.floor(s), 0, st.n - 2),
    t = s - i;
  return [lerp(st.x[i], st.x[i + 1], t) + Math.cos(st.h[i]) * d, lerp(st.y[i], st.y[i + 1], t) + y, lerp(st.z[i], st.z[i + 1], t) - Math.sin(st.h[i]) * d];
};
const balken = (b, A, B, br, ho, f) => {
  /* kräftiger Kastenträger zwischen zwei Punkten */
  const P = lage(A[0], A[2], B[0] - A[0], B[2] - A[2]),
    l = Math.hypot(B[0] - A[0], B[2] - A[2]),
    Q = (u, v, y) => {
      const p = P(u, v, 0);
      p[1] = lerp(A[1], B[1], u / (l || 1)) + y;
      return p;
    };
  for (const [v, s] of [[-br, -1], [br, 1]]) flaeche(b, [Q(0, v, -ho), Q(l, v, -ho), Q(l, v, ho), Q(0, v, ho)], [P(0, s, 0)[0] - A[0], 0, P(0, s, 0)[2] - A[2]], f);
  for (const s of [-1, 1]) flaeche(b, [Q(0, -br, s * ho), Q(l, -br, s * ho), Q(l, br, s * ho), Q(0, br, s * ho)], [0, s, 0], f);
  for (const u of [0, l]) flaeche(b, [Q(u, -br, -ho), Q(u, br, -ho), Q(u, br, ho), Q(u, -br, ho)], [u ? B[0] - A[0] : A[0] - B[0], 0, u ? B[2] - A[2] : A[2] - B[2]], f);
};
const klappbruecke = w => {
  const st = w.st,
    b = new Bau(),
    P = aufStrecke(st),
    /* Drehlager der Klappe auf dem Nordpfeiler */
    s1 = st.nearest(1817, -660),
    s0 = s1 - 12.5,
    D = st.hw[s1] + 1.55,
    H = 7.4;
  for (const d of [-1, 1]) {
    /* Pylone, oben nach hinten geneigt, Waagebalken mit Zugstangen */
    for (const [q, g] of [[s1, 0.52], [s0, 0.3]]) {
      const F = P(q, d * D, -2.4),
        K = P(q, d * D, q === s1 ? H : H - 0.2);
      b.stab(F, K, g, WEISS);
    }
    balken(b, P(s1 + 3.4, d * D, H + 0.55), P(s0 - 0.6, d * D, H - 0.1), 0.34, 0.42, WEISS);
    b.stab(P(s0, d * D, 0.2), P(s0, d * D, H), 0.07, [0.6, 0.62, 0.64]);
  }
  balken(b, P(s0, -D, H - 0.1), P(s0, D, H - 0.1), 0.24, 0.3, WEISS);
  balken(b, P(s1, -D, H + 0.2), P(s1, D, H + 0.2), 0.3, 0.36, WEISS);
  balken(b, P(s1 + 3, -D - 0.3, H + 0.5), P(s1 + 3, D + 0.3, H + 0.5), 0.85, 0.72, [0.9, 0.9, 0.88]);
  /* Schranken, rot und weiß, und Ampeln */
  const [a, e] = st.geo.e.br[0];
  for (const [q, d] of [[a - 5, 1], [a - 5, -1], [e + 6, 1], [e + 6, -1]]) {
    const i = clamp(Math.round(q), 2, st.n - 2),
      V = (y, o = 0) => P(i, d * (st.hw[i] + 1.5) + o, y);
    b.stab(V(-0.6), V(1.4), 0.3, [0.82, 0.83, 0.82]);
    for (let k = 0; k < 9; k++) {
      const f = k & 1 ? WEISS : [0.78, 0.1, 0.09];
      for (const o of [-0.16, 0.16]) b.stab(V(1.4 + k, o * (1 - k / 11)), V(2.4 + k, o * (1 - (k + 1) / 11)), 0.035, f);
      b.stab(V(1.4 + k, -0.16 * (1 - k / 11)), V(2.4 + k, 0.16 * (1 - (k + 1) / 11)), 0.025, f);
    }
    if (d < 0) {
      const X = (y, o = 0) => P(i - 3 * Math.sign(q - a), d * (st.hw[i] + 1.2) + o, y);
      b.stab(X(-0.4), X(3.4), 0.05, [0.3, 0.31, 0.32]);
      const c = X(2.95);
      b.box(c[0] - 0.16, c[1] - 0.5, c[2] - 0.16, c[0] + 0.16, c[1] + 0.5, c[2] + 0.16, [0.08, 0.08, 0.09]);
    }
  }
  /* Leitwerk für die Schiffe: Pfahlreihen schräg im Fluss */
  const pf = [0.14, 0.13, 0.12];
  for (const [x0, z0, x1, z1] of [[1812, -641, 1785, -622], [1806, -652, 1778, -633], [1832, -656, 1858, -672], [1826, -668, 1850, -683]]) {
    const y = st.nick.hoehe(x0, z0),
      n = 9;
    for (let i = 0; i <= n; i++) {
      const x = lerp(x0, x1, i / n),
        z = lerp(z0, z1, i / n);
      b.stab([x, y - 2, z], [x, y + 1.7, z], i % 3 ? 0.16 : 0.24, pf);
      if (i % 3 === 0) dreh(b, [x, y + 1.7, z], 0.26, 0.26, 0.25, 8, WEISS);
    }
    for (const h of [0.5, 1.1]) b.stab([x0, y + h, z0], [x1, y + h, z1], 0.11, pf);
  }
  setze(w, b, 1500);
};

/* ---------- Museumshafen Greifswald ---------- */
const schiff = (b, x, z, ry, l, y, k) => {
  const P = lage(x, z, Math.sin(ry), Math.cos(ry)),
    R = rng(Math.round(x * 7 + z * 3)),
    w = l * 0.135,
    rumpf = [[0.12, 0.13, 0.15], [0.16, 0.26, 0.2], [0.34, 0.12, 0.1], [0.86, 0.85, 0.8], [0.13, 0.2, 0.32]][k % 5],
    holz = [0.5, 0.36, 0.22],
    n = 10,
    B = i => {
      const t = i / n;
      return [lerp(-l / 2, l / 2, t), w * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.94)) ** 0.6, 1.1 + 1.1 * Math.abs(t - 0.45) ** 2 * 4 * 0.45];
    };
  for (let i = 0; i < n; i++) {
    const [u0, v0, h0] = B(i),
      [u1, v1, h1] = B(i + 1);
    for (const s of [-1, 1]) {
      const o = [P(0, s, 0)[0] - x, 0.1, P(0, s, 0)[2] - z];
      flaeche(b, [P(u0, s * v0 * 0.8, y - 0.5), P(u1, s * v1 * 0.8, y - 0.5), P(u1, s * v1, y + h1), P(u0, s * v0, y + h0)], o, rumpf);
      flaeche(b, [P(u0, s * v0 * 1.02, y + h0 - 0.16), P(u1, s * v1 * 1.02, y + h1 - 0.16), P(u1, s * v1 * 1.02, y + h1 + 0.04), P(u0, s * v0 * 1.02, y + h0 + 0.04)], o, [0.84, 0.82, 0.76]);
    }
    flaeche(b, [P(u0, -v0, y + h0 - 0.35), P(u0, v0, y + h0 - 0.35), P(u1, v1, y + h1 - 0.35), P(u1, -v1, y + h1 - 0.35)], [0, 1, 0], holz);
  }
  kiste(b, P, -l * 0.34, -l * 0.16, -w * 0.5, w * 0.5, y + 0.8, y + 2.7, [0.88, 0.87, 0.82]);
  kiste(b, P, -l * 0.335, -l * 0.15, -w * 0.52, w * 0.52, y + 1.75, y + 2.3, GLAS);
  kiste(b, P, -l * 0.36, -l * 0.14, -w * 0.56, w * 0.56, y + 2.7, y + 2.85, holz);
  const M = l > 15 ? [[0.2, l * 0.98], [-0.1, l * 0.86]] : [[0.1, l * 1.05]];
  for (const [u, h] of M) {
    const F = P(u * l, 0, y + 0.8),
      S = P(u * l, 0, y + h),
      E = P(u * l - l * 0.27, 0, y + 2.6);
    b.stab(F, S, 0.13, holz);
    b.stab(P(u * l, 0, y + 2.4), E, 0.09, holz);
    /* gerefftes Segel auf dem Baum */
    b.stab(P(u * l - 0.3, 0, y + 2.7), [E[0], E[1] + 0.25, E[2]], 0.2, R.pick([[0.52, 0.2, 0.13], [0.86, 0.83, 0.74]]));
    for (const s of [-1, 1]) for (const d of [-0.05, 0.05]) b.stab(P(u * l + d * l, s * w * 0.9, y + 1.2), [S[0], y + h * 0.82, S[2]], 0.025, [0.2, 0.2, 0.2]);
    b.stab(P(l / 2 + l * 0.12, 0, y + 2.2), [S[0], y + h * 0.9, S[2]], 0.025, [0.2, 0.2, 0.2]);
  }
  b.stab(P(l * 0.44, 0, y + 1.5), P(l / 2 + l * 0.13, 0, y + 2.3), 0.1, holz);
};
const museumshafen = w => {
  const st = w.st,
    b = new Bau();
  /* Liegeplätze am Südufer des Ryck, Lage nach dem Luftbild */
  for (const [x, z, l, k] of SCHIFFE) if (st.nick.klasse(x, z) === 9) schiff(b, x, z, Math.atan2(-1, 0.1) + (k & 1 ? 3.14 : 0), l, st.nick.hoehe(x, z), k);
  setze(w, b, 1200);
};
const SCHIFFE = [[-1240, 1642, 19, 0], [-1268, 1643, 16, 1], [-1296, 1645, 22, 2], [-1326, 1649, 15, 3], [-1352, 1653, 20, 4], [-1382, 1659, 24, 0], [-1412, 1665, 17, 2], [-1440, 1668, 21, 1], [-1470, 1671, 14, 3], [-1498, 1672, 23, 4], [-1530, 1670, 18, 0], [-1562, 1668, 20, 2], [-1596, 1664, 16, 1]];

/* ---------- Windräder, weit über die Felder zu sehen ---------- */
const windMat = () =>
  new THREE.ShaderMaterial({
    uniforms: { uFogC: U.uFogC, uFog: U.uFog, uSun: U.uSun, uSunC: U.uSunC, uAmb: U.uAmb, uGnd: U.uGnd },
    side: THREE.DoubleSide,
    vertexShader: 'attribute vec3 farbe; varying vec3 vF; varying float vD; uniform vec3 uSun,uSunC,uAmb,uGnd; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vec3 n=normalize(mat3(modelMatrix)*normal); vF=farbe*(mix(uGnd,uAmb,n.y*0.5+0.5)+uSunC*(0.25+0.6*abs(dot(n,uSun)))); vD=distance(w.xyz,cameraPosition); gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: 'uniform vec3 uFogC; uniform vec2 uFog; varying vec3 vF; varying float vD; void main(){ float k=1.0-exp(-vD/(uFog.y*3.6)); gl_FragColor=vec4(mix(vF,uFogC,clamp(k,0.0,1.0)),1.0); }',
  });
const windraeder = w => {
  const st = w.st,
    L = st.nick.J.wind || [];
  if (!L.length) return;
  const m = windMat(),
    f = [0.92, 0.93, 0.93];
  w.rotoren = [];
  for (const [x, z, hub, rotor] of L) {
    const y = st.nick.hoehe(x, z),
      b = new Bau(),
      q = new Bau(),
      r = rotor / 2,
      g = hub / 60,
      ry = 0.9 + ((x * 0.37 + z * 0.11) % 0.3);
    dreh(b, [x, y - 2, z], 1.5 * g + 0.5, 0.8 * g + 0.2, hub + 1, 14, f);
    const P = lage(x, z, Math.sin(ry), Math.cos(ry));
    kiste(b, P, -3.2 * g, 2.6 * g, -1.1 * g, 1.1 * g, y + hub - 0.9 * g, y + hub + 1.3 * g, f);
    /* Blätter in der Ebene senkrecht zu u, Nabe im Ursprung */
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * 6.2832,
        c = Math.cos(a),
        s = Math.sin(a),
        E = (d, t, u) => [c * d - s * t, s * d + c * t, u],
        K = [[0.03, 0.022, 0.028], [0.16, 0.022, 0.062], [0.5, 0.014, 0.034], [0.82, 0.008, 0.02], [1, 0.003, 0.006]];
      for (let j = 0; j < 4; j++) {
        const [d0, a0, b0] = K[j],
          [d1, a1, b1] = K[j + 1],
          t = 0.12 - j * 0.03;
        q.quad(E(d0 * r, -a0 * r, t * 2), E(d1 * r, -a1 * r, t), E(d1 * r, b1 * r, -t), E(d0 * r, b0 * r, -t * 2), f);
      }
    }
    dreh(q, [0, 0, 0], 0.02, 0.02, 0.01, 6, f);
    const t = new THREE.Mesh(b.geo(), m),
      o = new THREE.Mesh(q.geo(), m),
      n = P(3.1 * g, 0, y + hub + 0.2 * g);
    o.position.set(...n);
    o.rotation.set(0, ry, 0);
    for (const k of [t, o]) {
      k.frustumCulled = false;
      w.group.add(k);
    }
    t.matrixAutoUpdate = false;
    w.rotoren.push({ o, v: 26 / rotor + 0.55, a: (x * 1.7 + z) % 6.28, t });
  }
};
export const windDrehen = (w, dt) => {
  if (!w.rotoren) return;
  const s = 1 + Math.min(1, Math.hypot(U.uWind.value.x, U.uWind.value.z) * 0.1);
  for (const r of w.rotoren) {
    r.a += r.v * s * dt;
    r.o.rotation.z = r.a;
  }
};

/* ---------- Freileitung auf Gittermasten ---------- */
const freileitung = w => {
  const st = w.st,
    f = [0.5, 0.53, 0.52],
    H = 27;
  for (const L of st.nick.J.gitter || []) {
    let vor = null;
    L.forEach(([x, z], i) => {
      if (st.distAt(x, z) > 900 && Math.hypot(x - st.x[st.nearest(x, z)], z - st.z[st.nearest(x, z)]) > 1000) {
        vor = null;
        return;
      }
      const a = L[Math.max(0, i - 1)],
        c = L[Math.min(L.length - 1, i + 1)],
        P = lage(x, z, c[0] - a[0], c[1] - a[1]),
        y = st.height(x, z, -1),
        b = new Bau(),
        r = h => lerp(2.3, 0.45, h / H),
        E = (k, h) => P([-1, 1, 1, -1][k & 3] * r(h), [-1, -1, 1, 1][k & 3] * r(h), y + h),
        S = [0, 4.5, 8.8, 12.8, 16.4, 19.6, 22.4, 25, H];
      for (let j = 0; j < S.length - 1; j++)
        for (let k = 0; k < 4; k++) {
          b.stab(E(k, S[j] - (j ? 0 : 1)), E(k, S[j + 1]), 0.09, f);
          b.stab(E(k, S[j]), E(k + 1, S[j + 1]), 0.045, f);
          b.stab(E(k + 1, S[j]), E(k, S[j + 1]), 0.045, f);
        }
      const A = [];
      for (const [h, l] of [[17.5, 5.4], [21.5, 4.2]])
        for (const s of [-1, 1]) {
          const q = P(0, s * l, y + h);
          b.stab(P(0, s * r(h), y + h + 1.1), q, 0.07, f);
          b.stab(P(0, s * r(h), y + h - 0.2), q, 0.07, f);
          b.stab(q, [q[0], q[1] - 1.5, q[2]], 0.06, [0.3, 0.24, 0.2]);
          A.push([q[0], q[1] - 1.5, q[2]]);
        }
      A.push(P(0, 0, y + H));
      if (vor && Math.hypot(vor.x - x, vor.z - z) < 480)
        A.forEach((q, k) => {
          const p = vor.A[k],
            n = 10,
            d = Math.hypot(q[0] - p[0], q[2] - p[2]) * 0.026;
          let u = p;
          for (let j = 1; j <= n; j++) {
            const t = j / n,
              v = [0, 1, 2].map(e => lerp(p[e], q[e], t));
            v[1] -= d * 4 * t * (1 - t);
            b.stab(u, v, 0.028, [0.2, 0.21, 0.22]);
            u = v;
          }
        });
      vor = { x, z, A };
      setze(w, b, 880);
    });
  }
};

/* ---------- Giebel und Rathäuser am Markt aus entzerrten Fotos ----------
   [Bild, linke Ecke, rechte Ecke vom Platz gesehen, Breite, Höhe], Ecken aus dem amtlichen Gebäudemodell */
const GIEBEL = {
  greifswald: [
    ['nm11', [-1353.1, 1309.6], [-1350.7, 1295.6], 24],
    ['nm13', [-1348.1, 1281], [-1345.8, 1268.5], 22],
    ['nrato', [-1262.8, 1279.1], [-1263.7, 1297.2], 25],
    ['nratw', [-1207.4, 1298.9], [-1207.2, 1280.7], 25],
  ],
  loitz: [['nlrat', [2053, -583.1], [2072.9, -587.3], 9.74]],
};
const fotogiebel = w => {
  for (const [k, a, c, H] of GIEBEL[w.st.nick.name]) {
    const l = Math.hypot(c[0] - a[0], c[1] - a[1]),
      ux = (c[0] - a[0]) / l,
      uz = (c[1] - a[1]) / l,
      nx = -uz,
      nz = ux,
      E = (t, h) => [a[0] + ux * l * t + nx * 0.34, h, a[1] + uz * l * t + nz * 0.34],
      y = Math.min(...[0, 0.5, 1].map(t => w.st.height(E(t, 0)[0] + nx, E(t, 0)[2] + nz, -1))),
      b = new Bau();
    for (const [t, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
      b.p.push(...E(t, y + v * H));
      b.n.push(nx, 0, nz);
      b.u.push(t, v);
      b.c.push(1, 1, 1);
    }
    const m = new THREE.Mesh(b.geo(), mat(['VFARBE', 'CUT'], { map: fassade('f_' + k) }, { side: THREE.DoubleSide }));
    w.addMesh(m);
    m.userData.weit = 1800;
  }
};

const NORDBAUTEN = {
  loitz: [klappbruecke, fotogiebel],
  greifswald: [museumshafen, fotogiebel],
};
export const nordBauen = w => {
  const n = w.st.nick.name;
  for (const f of NORDBAUTEN[n] || []) f(w);
  if (KIRCHEN[n]) dorfkirche(w, KIRCHEN[n]);
  windraeder(w);
  freileitung(w);
};
