/* Bauwerke im Lungau an ihrer echten Stelle, Maße aus dem amtlichen Höhenmodell, Ansicht nach Fotos:
   Marktplatz und Rathaus Tamsweg, Pfarrkirchen, St. Leonhard, Burg Mauterndorf, Schloss Moosham, Burg Finstergrün,
   Lawinengalerien und Tunnel der Tauernstraße, Gleise der Murtalbahn */
import * as THREE from 'three';
import { Bau, setze } from './island.js';
import { lerp } from './util.js';
import { mat } from './world.js';
import { fassade } from './fassaden.js';
import { lungauTextur } from './lungauwand.js';
import { einbeckTextur } from './einbeckwand.js';
import { ostTextur } from './osten.js';
import PLATTEN from './lungauplatten.json';

const GLAS = [0.13, 0.15, 0.17],
  DUNKEL = [0.27, 0.28, 0.3],
  SCHINDEL = [0.6, 0.58, 0.56],
  KUPFER = [0.36, 0.5, 0.42],
  GOLD = [0.86, 0.68, 0.24],
  W1 = [1, 1, 1];

/* Bausatz mit einem Topf je Textur, Kacheln in Weltmaßen */
class Werk {
  constructor() {
    this.B = {};
  }
  topf(k) {
    return (this.B[k] ??= new Bau());
  }
  drei(k, a, b, c, aus, f, uf) {
    const B = this.topf(k),
      ab = B.n.length;
    B.tri(a, b, c, f, uf);
    const d = B.n[ab] * aus[0] + B.n[ab + 1] * aus[1] + B.n[ab + 2] * aus[2];
    if (d < 0) for (let i = ab; i < B.n.length; i++) B.n[i] *= -1;
  }
  vier(k, a, b, c, d, aus, f, [u0, v0, u1, v1] = [0, 0, 1, 1]) {
    this.drei(k, a, b, c, aus, f, [[u0, v0], [u1, v0], [u1, v1]]);
    this.drei(k, a, c, d, aus, f, [[u0, v0], [u1, v1], [u0, v1]]);
  }
  /* Wand von A nach B, Achsmaß und Geschosshöhe in m */
  wand(k, A, B, y0, y1, aus, f, achse = 3, stock = 3) {
    const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
    if (y1 - y0 < 0.1 || L < 0.1) return;
    this.vier(k, [A[0], y0, A[1]], [B[0], y0, B[1]], [B[0], y1, B[1]], [A[0], y1, A[1]], aus, f, [0, 0, achse ? Math.max(1, Math.round(L / achse)) : L / 2.4, stock ? Math.max(1, Math.round((y1 - y0) / stock)) : (y1 - y0) / 2.4]);
  }
  setzen(w, weit) {
    for (const k in this.B) setze(w, this.B[k], weit, ...(k === 'glatt' ? [] : [lungauTextur(k) || einbeckTextur(k) || ostTextur(k)]));
  }
}
const lage = (x, z, ux, uz) => {
  const l = Math.hypot(ux, uz),
    a = ux / l,
    b = uz / l,
    P = (u, v, y) => [x + a * u + b * v, y, z + b * u - a * v];
  P.r = (u, v, y = 0) => [a * u + b * v, y, b * u - a * v];
  return P;
};
/* Quader mit Wandtextur: fuss ebener Sockel unten, Fenster ab y0 */
const kasten = (W, P, [u0, u1, v0, v1], fuss, y0, y1, k, f, achse, stock, sockel = 'lputz') => {
  const E = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  E.forEach((a, i) => {
    const c = E[(i + 1) & 3],
      A = P(...a, 0),
      C = P(...c, 0),
      aus = P.r((a[0] + c[0]) / 2 - (u0 + u1) / 2, (a[1] + c[1]) / 2 - (v0 + v1) / 2);
    if (y0 > fuss) W.wand(sockel, [A[0], A[2]], [C[0], C[2]], fuss, y0, aus, f, 0, 0);
    W.wand(k, [A[0], A[2]], [C[0], C[2]], y0, y1, aus, f, achse, stock);
  });
};
/* Dächer über dem Rechteck: sattel First längs u, walm mit r Abstand der Firstenden, zelt */
const dach = (W, P, [u0, u1, v0, v1], t, f, art, c, giebel, gf, ue = 0.5, dk = 'lschindel') => {
  const m = (v0 + v1) / 2,
    b = (v1 - v0) / 2,
    e = (ue * (f - t)) / b,
    H = Math.hypot(b + ue, f - t + e) / 2.4,
    r = art === 'zelt' ? (u1 - u0) / 2 : art === 'walm' ? Math.min((u1 - u0) / 2, b * 0.85) : 0,
    U0 = u0 - ue,
    U1 = u1 + ue,
    y = t - e,
    F0 = P(r ? u0 + r : U0, m, f),
    F1 = P(r ? u1 - r : U1, m, f);
  for (const s of [-1, 1]) {
    const v = m + s * (b + ue),
      L = (U1 - U0) / 2.4,
      q = r ? ((r + ue) / (U1 - U0)) * L : 0;
    W.drei(dk, P(U0, v, y), P(U1, v, y), F1, P.r(0, s, 1), c, [[0, 0], [L, 0], [L - q, H]]);
    W.drei(dk, P(U0, v, y), F1, F0, P.r(0, s, 1), c, [[0, 0], [L - q, H], [q, H]]);
  }
  for (const s of [-1, 1]) {
    const u = s < 0 ? U0 : U1,
      B = (2 * (b + ue)) / 2.4;
    if (r) W.drei(dk, P(u, m - b - ue, y), P(u, m + b + ue, y), s < 0 ? F0 : F1, P.r(s, 0, 1), c, [[0, 0], [B, 0], [B / 2, H]]);
    else if (giebel) {
      const g = s < 0 ? u0 : u1;
      W.drei(giebel, P(g, v0, t), P(g, v1, t), P(g, m, f), P.r(s, 0), gf, [[0, 0], [(2 * b) / 2.4, 0], [b / 2.4, (f - t) / 2.4]]);
    }
  }
};
/* Drehkörper aus Ringen [r, h] */
const ringe = (W, [x, y, z], R, n, f, k = 'glatt', w0 = 0) => {
  for (let j = 1; j < R.length; j++)
    for (let i = 0; i < n; i++) {
      const E = (i, [r, h]) => {
          const a = ((i + w0) / n) * 6.28319;
          return [x + Math.cos(a) * r, y + h, z + Math.sin(a) * r];
        },
        [p, q] = [R[j - 1], R[j]],
        a = ((i + w0 + 0.5) / n) * 6.28319;
      W.vier(k, E(i, p), E(i + 1, p), E(i + 1, q), E(i, q), [Math.cos(a) * (q[1] - p[1]), p[0] - q[0], Math.sin(a) * (q[1] - p[1])], f, k === 'glatt' ? undefined : [0, p[1] / 2.4, ((p[0] + 0.01) * 6.28319) / n / 2.4, q[1] / 2.4]);
    }
};
const ZWIEBEL = [[1.18, 0], [0.82, 0.5], [0.62, 1], [0.66, 1.15], [0.95, 1.6], [1.05, 2.1], [0.98, 2.6], [0.72, 3.05], [0.42, 3.3], [0.38, 4.5], [0.58, 4.75], [0.5, 4.95], [0.3, 5.3], [0.1, 6.1], [0.04, 6.9]];
const kreuz = (W, [x, y, z]) => {
  ringe(W, [x, y, z], [[0.05, -0.3], [0.26, 0], [0.26, 0.22], [0.05, 0.5]], 6, GOLD);
  const B = W.topf('glatt');
  B.stab([x, y + 0.3, z], [x, y + 2.2, z], 0.05, GOLD);
  B.stab([x - 0.5, y + 1.5, z], [x + 0.5, y + 1.5, z], 0.05, GOLD);
};

/* ---------- Kirchen ----------
   y Grundhöhe der Karte am Bau, Schiff c Mitte, u Richtung, l halbe Länge, b halbe Breite, t Traufe, f First */
const KIRCHEN = {
  tamsweg: [
    { y: 19.9, c: [-420.5, -1009.6], u: [-1, 0.06], l: 17, b: 9.6, t: 11.6, f: 22, chor: 7, wand: 'lbarock', farbe: [0.97, 0.91, 0.68], dach: DUNKEL, quer: [[9, 15.5, -12.4, 12.4, 11.6, 18]], turm: { c: [-401.2, -1012], r: 4, h: 27.4, helm: 'zwiebel', k: 1.08, farbe: [0.97, 0.91, 0.68], ecken: [0.97, 0.96, 0.9], hf: KUPFER } },
    { y: 104.6, c: [149.5, -1516.2], u: [-33, 5.4], l: 16.8, b: 9.2, t: 13.2, f: 32.4, chor: 5.5, wand: 'lgotik', achse: 4.6, farbe: [0.97, 0.94, 0.84], dach: [0.52, 0.49, 0.47], anbau: [[-16.8, 9, 9.2, 12.6, 5.4, 8.6], [-22, -16.8, -7.5, 7.5, 5, 9]], turm: { c: [141.5, -1505.6], r: 3.9, h: 34.5, helm: 'spitz', hh: 23, farbe: [0.97, 0.94, 0.86], hf: [0.5, 0.48, 0.47], gotik: 1 }, mauer: [[138, -1478], [131, -1480], [122, -1498], [118, -1514], [120, -1529], [134, -1533], [152, -1534], [172, -1531], [176.5, -1511], [170, -1501], [157, -1489], [146, -1481.5]] },
    { y: 55, c: [836.6, 1448.2], u: [-17, 11], l: 10, b: 4.6, t: 7.2, f: 12.4, chor: 4, wand: 'lbarock', farbe: [0.98, 0.97, 0.93], dach: DUNKEL, turm: { c: [846, 1443.4], r: 2.4, h: 15.4, helm: 'spitz', hh: 10, farbe: [0.98, 0.97, 0.93], hf: [0.42, 0.4, 0.4] } },
  ],
  mauterndorf: [
    { y: 21.5, c: [1023.5, 1762.6], u: [-30, 6.6], l: 12.5, b: 7.6, t: 9.6, f: 16.6, chor: 5.5, wand: 'lbarock', farbe: [0.98, 0.97, 0.94], dach: DUNKEL, rot: 1, quer: [[0, 8.6, -12, 12, 9.6, 18]], turm: { c: [1037.3, 1758.7], r: 2.5, h: 24.6, helm: 'zwiebel', k: 0.94, farbe: [0.98, 0.97, 0.94], ecken: [0.72, 0.24, 0.18], hf: [0.2, 0.22, 0.22] } },
  ],
  katschberg: [
    { y: -277.4, c: [-801.5, 2242.6], u: [-1, 0], l: 10.5, b: 9.4, t: 11.4, f: 21.2, wand: 'lgotik', achse: 5, farbe: [0.97, 0.95, 0.88], dach: [0.44, 0.42, 0.42], chorbau: [10.5, 22, -6.4, 4.4, 8.4, 15.4], turm: { c: [-789.6, 2239.6], r: 3.3, h: 26.4, helm: 'spitz', hh: 19, farbe: [0.97, 0.95, 0.88], hf: [0.44, 0.42, 0.42], gotik: 1 } },
  ],
  ramingstein: [
    { y: 19.4, c: [489, -479.6], u: [-25, 13], l: 14, b: 6.6, t: 12.4, f: 22.2, chor: 5, wand: 'lgotik', achse: 4.8, farbe: [0.97, 0.95, 0.88], dach: [0.42, 0.41, 0.42], turm: { c: [481, -468.8], r: 2.5, h: 21.5, helm: 'spitz', hh: 15, farbe: [0.97, 0.95, 0.88], hf: [0.42, 0.41, 0.42] } },
  ],
};
const kirche = (w, K) => {
  const W = new Werk(),
    P = lage(...K.c, ...K.u),
    { y, l, b } = K,
    gl = K.glatt || 'lputz',
    dk = K.dk || 'lschindel',
    st = w.st,
    g = Math.min(...[[-l, -b], [l, -b], [l, b], [-l, b]].map(([u, v]) => st.height(P(u, v, 0)[0], P(u, v, 0)[2], -1))) - 1,
    ax = K.achse || 5.4,
    y0 = Math.max(g + 1.5, y + (K.t > 12 ? 4.5 : 1));
  kasten(W, P, [-l, l, -b, b], g, y0, y + K.t, K.wand, K.farbe, ax, 99, gl);
  dach(W, P, [-l, l, -b, b], y + K.t, y + K.f, 'sattel', K.dach, K.giebel || gl, K.gf || K.farbe, 0.45, dk);
  if (K.wand === 'lgotik' || K.pfeiler)
    for (const s of [-1, 1])
      for (let i = 0; i <= Math.round((2 * l) / ax); i++) {
        const u = lerp(-l, l, i / Math.round((2 * l) / ax));
        kasten(W, P, [u - 0.4, u + 0.4, s > 0 ? b : -b - 1.1, s > 0 ? b + 1.1 : -b], g, g, y + K.t - 2.2, gl, K.farbe, 0, 0);
      }
  if (K.chor) {
    /* dreiseitiger Schluss */
    const c = K.chor,
      E = [[l, -b], [l + c, -b * 0.45], [l + c, b * 0.45], [l, b]],
      F = P(l, 0, y + K.f);
    for (let i = 0; i < 3; i++) {
      const [A, C] = [E[i], E[i + 1]],
        p = P(...A, 0),
        q = P(...C, 0),
        aus = P.r((A[0] + C[0]) / 2 - l, (A[1] + C[1]) / 2);
      W.wand(gl, [p[0], p[2]], [q[0], q[2]], g, y0, aus, K.farbe, 0, 0);
      W.wand(K.wand, [p[0], p[2]], [q[0], q[2]], y0, y + K.t, aus, K.farbe, ax, 99);
      const o = ([u, v]) => P(l + (u - l) * 1.06, v * 1.05, y + K.t - 0.45),
        L = Math.hypot(A[0] - C[0], A[1] - C[1]) / 2.4;
      W.drei(dk, o(A), o(C), F, [aus[0], 1, aus[2]], K.dach, [[0, 0], [L, 0], [L / 2, Math.hypot(b, K.f - K.t) / 2.4]]);
    }
  }
  for (const [u0, u1, v0, v1, t, f] of K.quer || []) {
    kasten(W, P, [u0, u1, v0, v1], g, y0, y + t, K.wand, K.farbe, ax, 99, gl);
    const Q = (u, v, h) => P(v, u, h);
    Q.r = (u, v, h) => P.r(v, u, h);
    dach(W, Q, [v0, v1, u0, u1], y + t, y + f, 'walm', K.dach, 0, 0, 0.45, dk);
  }
  if (K.chorbau) {
    const [u0, u1, v0, v1, t, f] = K.chorbau;
    kasten(W, P, [u0, u1, v0, v1], g, y0, y + t, K.wand, K.farbe, ax, 99, gl);
    dach(W, P, [u0 - 3, u1, v0, v1], y + t, y + f, 'walm', K.dach, 0, 0, 0.45, dk);
  }
  for (const [u0, u1, v0, v1, t, f] of K.anbau || []) {
    kasten(W, P, [u0, u1, v0, v1], g, g, y + t, gl, K.farbe, 0, 0);
    const laengs = v0 >= b - 0.1 || v1 <= -b + 0.1,
      [a, c] = laengs ? [[P(u0, v1 + 0.4, y + t), P(u1, v1 + 0.4, y + t)], [P(u1, b, y + f), P(u0, b, y + f)]] : [[P(u0 - 0.4, v0, y + t), P(u0 - 0.4, v1, y + t)], [P(u1, v1, y + f), P(u1, v0, y + f)]];
    W.vier(dk, ...a, ...c, [0, 1, 0], K.dach, [0, 0, (laengs ? u1 - u0 : v1 - v0) / 2.4, 2]);
    if (laengs) for (const u of [u0, u1]) W.drei(gl, P(u, v1, y + t), P(u, b, y + t), P(u, b, y + f), P.r(u === u0 ? -1 : 1, 0), K.farbe, [[0, 0], [1, 0], [1, 1]]);
  }
  if (K.rot) for (const s of [-1, 1]) for (let i = 0; i < 5; i++) kasten(W, P, [lerp(-l, l, i / 4) - 0.35, lerp(-l, l, i / 4) + 0.35, s > 0 ? b : -b - 0.12, s > 0 ? b + 0.12 : -b], g, g, y + K.t, 'glatt', [0.72, 0.24, 0.18], 1, 1);
  turm(W, P, K, g);
  for (const M of K.mauer ? [K.mauer] : [])
    M.forEach((a, i) => {
      const c = M[(i + 1) % M.length],
        n = Math.max(1, Math.round(Math.hypot(c[0] - a[0], c[1] - a[1]) / 4)),
        L = Math.hypot(c[0] - a[0], c[1] - a[1]),
        nx = (c[1] - a[1]) / L,
        nz = -(c[0] - a[0]) / L;
      for (let j = 0; j < n; j++) {
        const [A, C] = [j / n, (j + 1) / n].map(t => [lerp(a[0], c[0], t), lerp(a[1], c[1], t)]),
          h = Math.max(st.height(...A, -1), st.height(...C, -1)) + 2.9,
          u = Math.min(st.height(...A, -1), st.height(...C, -1)) - 1.2;
        for (const s of [-1, 1]) {
          const q = p => [p[0] + nx * 0.4 * s, p[1] + nz * 0.4 * s];
          W.wand('lbruch', q(A), q(C), u, h, [nx * s, 0, nz * s], W1, 0, 0);
          W.vier(dk, [A[0] + nx * 0.75 * s, h - 0.15, A[1] + nz * 0.75 * s], [C[0] + nx * 0.75 * s, h - 0.15, C[1] + nz * 0.75 * s], [C[0], h + 0.55, C[1]], [A[0], h + 0.55, A[1]], [nx * s, 1, nz * s], K.dach, [0, 0, L / n / 2.4, 0.4]);
        }
      }
    });
  W.setzen(w, 3600);
};
const turm = (W, P0, K, g) => {
  const T = K.turm,
    r = T.r,
    gl = T.glatt || K.glatt || 'lputz',
    o = K.y + T.h,
    P = lage(...T.c, ...K.u),
    sch = o - Math.min(8.5, T.h * 0.3);
  kasten(W, P, [-r, r, -r, r], g, g, sch, gl, T.farbe, 0, 0);
  kasten(W, P, [-r + 0.05, r - 0.05, -r + 0.05, r - 0.05], sch, sch, o, gl, T.farbe, 0, 0);
  const sims = (y, d, f) => kasten(W, P, [-r - d, r + d, -r - d, r + d], y, y, y + 0.35, 'glatt', f, 1, 1),
    cf = T.ecken || [0.9, 0.87, 0.78];
  sims(sch - 0.2, 0.14, cf);
  sims(o - 0.45, 0.22, cf);
  for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) if (T.ecken) kasten(W, P, [u * r - 0.45, u * r + 0.45, v * r - 0.45, v * r + 0.45].map((q, i) => q + (i < 2 ? -u : -v) * 0.36), g, g, o - 0.3, 'glatt', T.ecken, 1, 1);
  for (const [n, F] of [[[-1, 0], (a, e) => P(-r - 0.06, a, e)], [[1, 0], (a, e) => P(r + 0.06, a, e)], [[0, -1], (a, e) => P(a, -r - 0.06, e)], [[0, 1], (a, e) => P(a, r + 0.06, e)]]) {
    const aus = P.r(...n),
      fen = (a, y, b, h, f, d = 0) => {
        const q = (x, e) => F(x, e).map((v, i) => v + aus[i] * d),
          N = 5;
        W.vier('glatt', q(a - b, y), q(a + b, y), q(a + b, y + h), q(a - b, y + h), aus, f);
        for (let i = 0; i < N; i++) {
          const [s, t] = [i / N, (i + 1) / N].map(k => [Math.cos((k * Math.PI) / 2), Math.sin((k * Math.PI) / 2)]),
            m = T.gotik ? 1.5 : 1;
          W.vier('glatt', q(a - b * s[0], y + h + b * s[1] * m), q(a + b * s[0], y + h + b * s[1] * m), q(a + b * t[0], y + h + b * t[1] * m), q(a - b * t[0], y + h + b * t[1] * m), aus, f);
        }
      };
    for (const a of T.r > 3 ? [-0.3, 0.3] : [0]) {
      const b = T.r > 3 ? r * 0.17 : r * 0.24;
      fen(a * r, sch + 0.9, b + 0.18, 2.9, cf, 0.01);
      fen(a * r, sch + 1, b, 2.8, GLAS, 0.03);
    }
    if (T.h < 20 && !T.ecken) continue;
    if (!T.gotik) {
      /* Zifferblatt */
      const R = Math.min(1.25, r * 0.42),
        m = o - 1.9;
      W.vier('glatt', ...[[-R, m - R], [R, m - R], [R, m + R], [-R, m + R]].map(q => F(...q).map((v, i) => v + aus[i] * 0.04)), aus, [0.16, 0.17, 0.18]);
      W.vier('glatt', ...[[-0.07, m], [0.07, m], [0.07, m + R * 0.8], [-0.07, m + R * 0.8]].map(q => F(...q).map((v, i) => v + aus[i] * 0.07)), aus, GOLD);
      W.vier('glatt', ...[[0, m - 0.07], [R * 0.6, m - 0.07], [R * 0.6, m + 0.07], [0, m + 0.07]].map(q => F(...q).map((v, i) => v + aus[i] * 0.07)), aus, GOLD);
    } else {
      /* Wimperg über jeder Seite */
      W.drei(gl, F(-r, o), F(r, o), F(0, o + r * 1.5), aus, T.farbe, [[0, 0], [1, 0], [0.5, 1]]);
      fen(0, o + 0.4, r * 0.16, r * 0.5, GLAS, 0.03);
      fen(0, lerp(g, sch, 0.62), r * 0.13, 2, GLAS, 0.03);
    }
  }
  const S = P(0, 0, o);
  if (T.helm === 'haube') {
    /* achteckiges Glockengeschoss, Schieferkranz, Kuppel und Laterne */
    const h = T.okt;
    if (h) {
      ringe(W, S, [[r * 1.02, 0], [r * 1.02, h]], 8, T.farbe, gl, 0.5);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * 6.28319,
          n = [Math.cos(a), 0, Math.sin(a)],
          q = (s, e) => [S[0] + n[0] * r * 0.96 - n[2] * s, o + e, S[2] + n[2] * r * 0.96 + n[0] * s];
        W.vier('glatt', q(-0.5, h * 0.25), q(0.5, h * 0.25), q(0.5, h * 0.78), q(-0.5, h * 0.78), n, GLAS);
      }
    }
    const k = T.k || 1,
      H = h || 0,
      q = r * 1.02;
    if (!h) dach(W, P, [-r, r, -r, r], o, o + r * 0.5, 'zelt', T.hf, 0, 0, 0.3, 'glatt');
    ringe(W, [S[0], o + H, S[2]], [[q * 1.1, -0.1], [q * 1.1, 2.8 * k]], 8, [0.3, 0.32, 0.34], 'glatt', 0.5);
    ringe(W, [S[0], o + H + 2.8 * k, S[2]], [[q * 1.18, -0.2], [q * 1.12, 0.3], [q * 1.02, 1.6 * k], [q * 0.74, 3 * k], [q * 0.4, 3.9 * k], [q * 0.32, 4.1 * k]], 8, T.hf, 'glatt', 0.5);
    ringe(W, [S[0], o + H + 6.9 * k, S[2]], [[q * 0.3, 0], [q * 0.3, 2.6 * k]], 8, [0.24, 0.27, 0.26], 'glatt', 0.5);
    ringe(W, [S[0], o + H + 9.5 * k, S[2]], [[q * 0.42, -0.15], [q * 0.44, 0.3], [q * 0.34, 1.1 * k], [q * 0.12, 1.8 * k], [0.06, 3 * k]], 8, T.hf, 'glatt', 0.5);
    kreuz(W, [S[0], o + H + 12.5 * k, S[2]]);
    return;
  }
  if (T.helm === 'zwiebel') {
    const k = r * (T.k || 1);
    ringe(W, S, ZWIEBEL.map(([a, h]) => [a * k * 0.98 * 1.12, h * k * 0.53]), 12, T.hf, 'glatt', 0.5);
    /* quadratischer Fuß des Helms */
    dach(W, P, [-r, r, -r, r], o, o + 1.8, 'zelt', T.hf, 0, 0, 0.55, 'glatt');
    kreuz(W, [S[0], o + 6.9 * k * 0.53, S[2]]);
  } else {
    const h = T.hh;
    dach(W, P, [-r, r, -r, r], o, o + r * 2.2, 'zelt', T.hf, 0, 0, 0.3, T.dk);
    ringe(W, [S[0], o + r * 0.6, S[2]], [[r * 0.86, 0], [r * 0.5, h * 0.3], [0.05, h - r * 0.6]], 8, T.hf, 'lschindel', 0.5);
    kreuz(W, [S[0], o + h, S[2]]);
  }
};

/* ---------- Burgen: Baukörper [Mitte, Richtung, halbe Länge, halbe Breite, Traufe, First, Dach, Wand] über der Grundhöhe y ---------- */
const PUTZ = [0.97, 0.95, 0.9],
  ALT = [0.95, 0.9, 0.78],
  BURGEN = {
    mauterndorf: [
      {
        y: 35.3,
        B: [
          [[1123, 2195.5], [1, 0], 8, 7.6, 45.5, 49.5, 'zelt', 'lburgputz', PUTZ],
          [[1139, 2187.5], [0, 1], 15.5, 6.2, 29.5, 35, 'sattel', 'lburgputz', PUTZ],
          [[1126.5, 2168.5], [1, 0], 12.5, 10, 30, 38.2, 'sattel', 'lburgputz', PUTZ],
          [[1131.6, 2155], [1, 0], 5.4, 5, 40, 51, 'zelt', 'lburgputz', PUTZ],
          [[1108.5, 2185.5], [1, 0], 6.8, 5, 30, 37.6, 'sattel', 'lburgputz', PUTZ],
          [[1123.5, 2207.5], [1, 0], 20.5, 2.4, 18, 21, 'sattel', 'lburgputz', PUTZ],
          [[1101.6, 2183], [0, 1], 26.5, 1, 19, 20.4, 'sattel', 'lburgputz', PUTZ],
          [[1108, 2157.4], [1, 0], 6.8, 1, 19, 20.4, 'sattel', 'lburgputz', PUTZ],
          [[1129, 2146], [1, 0], 5, 0, 17.5, 21.5, 'rund', 'lburgputz', PUTZ],
        ],
      },
      {
        y: -28.9,
        B: [
          [[-933.5, -1786.5], [-23, 27], 17, 6.6, 33, 40, 'walm', 'lburgputz', ALT],
          [[-955.5, -1789], [-5, -30], 17.5, 6.6, 33, 42, 'walm', 'lburgputz', ALT],
          [[-943, -1806.5], [-1, 0], 16, 6.4, 32, 40.5, 'walm', 'lburgputz', ALT],
          [[-950, -1773.6], [-1, 0.1], 10, 1.2, 26, 27.6, 'sattel', 'lburgputz', ALT],
        ],
      },
    ],
    ramingstein: [
      {
        y: 123.7,
        B: [
          [[508.6, -657.4], [13, -3], 7, 6.8, 42, 42, 'zinnen', 'lbruch', W1],
          [[527.6, -643], [13, 12], 7.4, 6.4, 20, 30, 'holz', 'lbruch', W1],
          [[555, -674.6], [1, 0], 5.4, 0, 27, 39, 'rund', 'lbruch', W1],
          [[547.4, -663.6], [-8, -12], 7.6, 3.2, 17.5, 22, 'sattel', 'lbruch', W1],
          [[550, -656], [6, 20], 9, 1.3, 18, 20.4, 'sattel', 'lbruch', W1],
          [[539.5, -644.6], [14, 5], 7.5, 1.3, 19, 21.2, 'sattel', 'lbruch', W1],
          [[519, -668.6], [0.6, 10], 9.6, 4, 16.5, 22, 'sattel', 'lbruch', W1],
          [[533, -662.5], [20, 1], 11, 0.9, 12, 13.4, 'sattel', 'lbruch', W1],
        ],
      },
    ],
  };
const burg = (w, { y, B }) => {
  const W = new Werk(),
    st = w.st;
  for (const [c, u, l, b, t, f, art, k, fa] of B) {
    const P = lage(...c, ...u),
      R = [-l, l, -(b || l), b || l],
      g = Math.min(...[[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].map(([i, j]) => st.height(P(i * l, j * (b || l), 0)[0], P(i * l, j * (b || l), 0)[2], -1))) - 1.5,
      roh = k === 'lbruch' || k === 'ebruch',
      schmal = b && b < 2.6;
    if (art === 'rund') {
      ringe(W, [c[0], 0, c[1]], [[l, g], [l, y + t]], 14, fa, roh ? k : 'lputz');
      for (let i = 0; i < 6; i++) {
        const a = i * 1.047 + 0.3,
          n = [Math.cos(a), 0, Math.sin(a)],
          q = (s, e) => [c[0] + n[0] * (l + 0.02) - n[2] * s, e, c[1] + n[2] * (l + 0.02) + n[0] * s];
        for (const e of [y + t - 4.5, y + t - 9]) if (e > g + 4) W.vier('glatt', q(-0.4, e), q(0.4, e), q(0.4, e + 1.3), q(-0.4, e + 1.3), n, GLAS);
      }
      ringe(W, [c[0], y + t, c[1]], [[l + 0.7, -0.5], [0.05, f - t]], 14, SCHINDEL, 'lschindel');
      kreuz(W, [c[0], y + f, c[1]]);
      continue;
    }
    const glatt = roh || schmal;
    kasten(W, P, R, g, glatt ? g : Math.max(g, y + t - Math.floor((y + t - g - 3) / 4.8) * 4.8), y + t, glatt ? (roh ? k : 'lputz') : k, fa, glatt ? 0 : 5.6, glatt ? 0 : 4.8, 'lputz');
    if (roh && !schmal)
      for (const [n, F, L] of [[[0, 1], (a, e) => P(a, R[3] + 0.04, e), l], [[0, -1], (a, e) => P(a, R[2] - 0.04, e), l], [[1, 0], (a, e) => P(R[1] + 0.04, a, e), b], [[-1, 0], (a, e) => P(R[0] - 0.04, a, e), b]])
        for (let e = y + t - 3.2; e > g + 5; e -= 4.6) for (const a of L > 5 ? [-L * 0.45, L * 0.4] : [0]) W.vier('glatt', F(a - 0.4, e), F(a + 0.4, e), F(a + 0.4, e + 1.3), F(a - 0.4, e + 1.3), P.r(...n), GLAS);
    if (art === 'ruine') {
      /* Mauerkrone, leicht ausgebrochen */
      W.vier('glatt', P(-l, -b, y + t), P(l, -b, y + t), P(l, b, y + t), P(-l, b, y + t), [0, 1, 0], [0.5, 0.46, 0.38]);
      for (let i = 0; i < l; i += 2.6) for (const s of [-1, 1]) if ((i * 7.3 + l) % 3 > 1.2) kasten(W, P, [s * i - 1.1, s * i + 0.9, -b, b], y + t, y + t, y + t + 0.3 + ((i * 3.7) % 0.7), k, fa, 0, 0);
    } else if (art === 'zinnen') {
      for (const s of [-1, 1]) for (let i = -2; i <= 2; i++) kasten(W, P, [i * 2.9 - 0.75, i * 2.9 + 0.75, s * (b - 0.3) - 0.3, s * (b - 0.3) + 0.3], y + t, y + t, y + t + 1.2, 'lbruch', fa, 0, 0), kasten(W, P, [s * (l - 0.3) - 0.3, s * (l - 0.3) + 0.3, i * 2.8 - 0.75, i * 2.8 + 0.75], y + t, y + t, y + t + 1.2, 'lbruch', fa, 0, 0);
      W.vier('glatt', P(-l, -b, y + t - 0.1), P(l, -b, y + t - 0.1), P(l, b, y + t - 0.1), P(-l, b, y + t - 0.1), [0, 1, 0], [0.5, 0.48, 0.44]);
    } else if (art === 'holz') {
      /* auskragender Wehrgang aus Holz */
      kasten(W, P, [-l - 0.8, l + 0.8, -b - 0.8, b + 0.8], y + t, y + t, y + t + 2.8, 'lbrett', W1, 0, 0);
      dach(W, P, [-l - 0.8, l + 0.8, -b - 0.8, b + 0.8], y + t + 2.8, y + f, 'zelt', SCHINDEL, 0, 0, 0.9);
    } else dach(W, P, R, y + t, y + f, art, SCHINDEL, roh ? 'lbruch' : 'lputz', fa, schmal ? 0.35 : 0.6);
    if (art === 'sattel' && b > 4) kasten(W, P, [l * 0.3 - 0.6, l * 0.3 + 0.6, 0.8, 2], y + t, y + t, y + f + 1.1, 'lputz', [0.9, 0.87, 0.8], 0, 0);
  }
  W.setzen(w, 4600);
};

/* ---------- Rathaus Tamsweg: zwei Eckerker mit geschweiften Helmen ---------- */
const rathaus = w => {
  const W = new Werk(),
    h = w.st.haeuser.find(h => Math.hypot(h.x + 471.3, h.z + 1115.2) < 2);
  if (!h) return;
  for (const [x, z, r, u, o, s] of [[-461.3, -1125.9, 2.15, 1.7, 12.9, 6.9], [-480.3, -1126.5, 1.85, 1.9, 12.7, 6.2]]) {
    const S = [x, h.y, z];
    ringe(W, S, [[0.5, u - 0.6], [r * 0.72, u + 0.9]], 8, [0.86, 0.66, 0.24], 'glatt', 0.5);
    /* unterer Teil schmäler, oben achteckig vorkragend */
    for (let i = 0; i < 8; i++)
      for (const [R, a, b, v0, v1] of [[r * 0.78, u + 0.9, 6.7, 0, 0.42], [r, 6.7, o, 0.42, 1]]) {
        const E = k => [x + Math.cos(((k + 0.5) / 8) * 6.28319) * R, z + Math.sin(((k + 0.5) / 8) * 6.28319) * R],
          m = ((i + 1) / 8) * 6.28319;
        const [p, q] = [E(i), E(i + 1)];
        W.vier('lerker', [q[0], h.y + a, q[1]], [p[0], h.y + a, p[1]], [p[0], h.y + b, p[1]], [q[0], h.y + b, q[1]], [Math.cos(m), 0, Math.sin(m)], W1, [0, v0, 1, v1]);
      }
    ringe(W, [x, h.y + 6.7, z], [[r * 0.78, -0.3], [r + 0.06, 0]], 8, [0.86, 0.66, 0.24], 'glatt', 0.5);
    ringe(W, [x, h.y + o, z], [[r + 0.45, -0.1], [r * 0.9, 0.7], [r * 0.52, 1.7], [r * 0.27, 3], [0.1, s - 0.5], [0.04, s]], 8, [0.17, 0.18, 0.2], 'glatt', 0.5);
    ringe(W, [x, h.y + o + s, z], [[0.04, -0.1], [0.2, 0.1], [0.2, 0.3], [0.03, 0.9]], 6, GOLD);
  }
  W.setzen(w, 1600);
};
/* Fassaden vom Marktplatz, aus Fotos entzerrt, auf dem Umriss der gebauten Wand */
export const platten = w => {
  for (const [k, a, c, H, [hx, hz], F] of PLATTEN[w.st.nick.name] || []) {
    const h = w.st.haeuser.find(h => Math.hypot(h.x - hx, h.z - hz) < 2);
    if (!h) continue;
    const l = Math.hypot(c[0] - a[0], c[1] - a[1]),
      ux = (c[0] - a[0]) / l,
      uz = (c[1] - a[1]) / l,
      nx = -uz,
      nz = ux,
      b = new Bau();
    for (const P of F)
      for (let i = 1; i < P.length - 1; i++)
        for (const [t, v] of [P[0], P[i], P[i + 1]]) {
          b.p.push(a[0] + ux * l * t + nx * 0.07, h.y + v - (v > H - 1 ? 0.04 : 0), a[1] + uz * l * t + nz * 0.07);
          b.n.push(nx, 0, nz);
          b.u.push(t, v / H);
          b.c.push(1, 1, 1);
        }
    const m = new THREE.Mesh(b.geo(), mat(['VFARBE'], { map: fassade('f_' + k) }, { side: THREE.DoubleSide }));
    w.addMesh(m);
    m.userData.weit = 1800;
  }
};
/* Platz: Brunnen und Fahnen */
const marktplatz = w => {
  const W = new Werk(),
    st = w.st,
    [x, z] = [-489.5, -1148.5];
  if (st.distAt(x, z) < 7) return;
  const y = st.height(x, z, -1);
  for (const [r, a, b] of [[3.4, -0.4, 0.16], [2.9, 0.1, 0.34]]) ringe(W, [x, y, z], [[r, a], [r, b], [0.05, b]], 8, [0.78, 0.76, 0.71], 'glatt', 0.5);
  ringe(W, [x, y, z], [[2.3, 0.3], [2.35, 1.1], [2, 1.1], [2, 0.75], [0.05, 0.75]], 8, [0.7, 0.68, 0.63], 'glatt', 0.5);
  ringe(W, [x, y, z], [[0.45, 0.7], [0.4, 1.6], [0.26, 1.8], [0.2, 3.1], [0.42, 3.3], [0.3, 3.6], [0.05, 3.9]], 8, [0.82, 0.8, 0.75]);
  const fahne = (x, z, L) => {
    const y = st.height(x, z, -1),
      B = W.topf('glatt');
    B.stab([x, y - 0.3, z], [x, y + 9, z], 0.07, [0.86, 0.87, 0.88]);
    L.forEach((f, i) => W.vier('glatt', [x + 0.1 + i * 0.5, y + 3.6, z], [x + 0.6 + i * 0.5, y + 3.6, z], [x + 0.6 + i * 0.5, y + 8.8, z], [x + 0.1 + i * 0.5, y + 8.8, z], [0, 0, -1], f));
  };
  const R = [0.78, 0.12, 0.14],
    H = [0.96, 0.96, 0.94];
  fahne(x - 5, z + 4, [R, H, R]);
  fahne(x - 5, z + 1.4, [R, H]);
  W.setzen(w, 900);
};

/* ---------- Galerien und Tunnel der Tauernstraße ---------- */
const galerien = w => {
  const st = w.st,
    { nick } = st,
    W = new Werk(),
    f = [0.72, 0.71, 0.68],
    gras = [0.33, 0.4, 0.24];
  for (const [a, b, art] of st.galerie || []) {
    const H = 5.3,
      Q = (i, d, h) => [st.x[i] + Math.cos(st.h[i]) * d, st.y[i] + h, st.z[i] - Math.sin(st.h[i]) * d],
      boden = (i, d) => st.height(Q(i, d, 0)[0], Q(i, d, 0)[2], -1),
      I = [];
    for (let i = a; i < b; i += 5) I.push(i);
    I.push(b);
    const mi = (a + b) >> 1,
      hang = boden(mi, 14) > boden(mi, -14) ? 1 : -1;
    for (let j = 1; j < I.length; j++) {
      const [p, q] = [I[j - 1], I[j]],
        s = 1 / 2.4,
        V = [(p - a) * s, (q - a) * s];
      for (const S of [hang, -hang]) {
        const d = S * (st.hw[p] + 1.25),
          e = S * (st.hw[q] + 1.25),
          innen = [-S * Math.cos(st.h[p]), 0, S * Math.sin(st.h[p])],
          aus = innen.map(v => -v);
        if (S === hang || art) W.vier('lbeton', Q(p, d, -0.6), Q(q, e, -0.6), Q(q, e, H), Q(p, d, H), innen, f.map(v => v * (art ? 0.45 : 0.62)), [V[0], 0, V[1], 2.4]);
        else {
          /* Stützen und Brüstung zur Talseite */
          const P = lage(Q(p, d, 0)[0], Q(p, d, 0)[2], Math.sin(st.h[p]), Math.cos(st.h[p]));
          kasten(W, P, [-0.35, 0.35, -0.3, 0.3], st.y[p] - 3, st.y[p] - 3, st.y[p] + H, 'lbeton', f.map(v => v * 0.9), 0, 0);
          for (const [h0, h1, t, n, k] of [[-3, 0.75, 0.16, innen, 0.72], [-3, 0.75, -0.16, aus, 1]]) W.vier('lbeton', Q(p, d - S * t, h0), Q(q, e - S * t, h0), Q(q, e - S * t, h1), Q(p, d - S * t, h1), n, f.map(v => v * k), [V[0], 0, V[1], 1.5]);
          W.vier('lbeton', Q(p, d - S * 0.16, 0.75), Q(q, e - S * 0.16, 0.75), Q(q, e + S * 0.16, 0.75), Q(p, d + S * 0.16, 0.75), [0, 1, 0], f, [V[0], 0, V[1], 0.2]);
        }
        /* Böschung oder Stirn des Dachs */
        const r = S === hang || art ? 9 : 0,
          o = H + 0.75;
        if (r) {
          const A = Q(p, d + S * r, 0),
            B = Q(q, e + S * r, 0);
          A[1] = Math.max(boden(p, d + S * r), st.y[p] + (S === hang ? o - 2 : -9)) + 0.1;
          B[1] = Math.max(boden(q, e + S * r), st.y[q] + (S === hang ? o - 2 : -9)) + 0.1;
          W.vier('lgras', Q(p, d, o), Q(q, e, o), B, A, [0, 1, 0], gras, [V[0], 0, V[1], r / 2.4]);
        } else W.vier('lbeton', Q(p, d + S * 0.7, H - 0.15), Q(q, e + S * 0.7, H - 0.15), Q(q, e + S * 0.7, o), Q(p, d + S * 0.7, o), aus, f, [V[0], 0, V[1], 0.4]);
      }
      const l = st.hw[p] + 1.25,
        m = st.hw[q] + 1.25,
        L = art ? 0 : 0.7,
        [x0, x1] = hang > 0 ? [-l - L, l] : [-l, l + L],
        [y0, y1] = hang > 0 ? [-m - L, m] : [-m, m + L];
      W.vier('lbeton', Q(p, x0, H), Q(p, x1, H), Q(q, y1, H), Q(q, y0, H), [0, -1, 0], f.map(v => v * (art ? 0.4 : 0.52)), [0, V[0], 4, V[1]]);
      W.vier(art ? 'lgras' : 'lbeton', Q(p, x0, H + 0.75), Q(p, x1, H + 0.75), Q(q, y1, H + 0.75), Q(q, y0, H + 0.75), [0, 1, 0], art ? gras : f, [0, V[0], 4, V[1]]);
      if (art && j % 3 === 1) W.vier('glatt', Q(p, -0.25, H - 0.06), Q(p, 0.25, H - 0.06), Q(p + 2, 0.25, H - 0.06), Q(p + 2, -0.25, H - 0.06), [0, -1, 0], [2.6, 2.2, 1.5]);
    }
    /* Portale */
    for (const [i, s] of [[a, -1], [b, 1]]) {
      const n = [Math.sin(st.h[i]) * s, 0, Math.cos(st.h[i]) * s],
        l = st.hw[i] + 1.25,
        R = (d, h) => Q(i, d, h).map((v, k) => v + n[k] * 0.05);
      W.vier('lbeton', R(-l - 0.7, H - 0.1), R(l + 0.7, H - 0.1), R(l + 0.7, H + 1.25), R(-l - 0.7, H + 1.25), n, f, [0, 0, 4, 0.5]);
      for (const S of [hang, ...(art ? [-hang] : [])]) W.vier('lbruch', R(S * l, -2.5), R(S * (l + 8), -2.5), R(S * (l + 8), H - 0.4), R(S * l, H + 1.25), n, W1, [0, 0, 3.3, 3.2]);
    }
  }
  W.setzen(w, 2600);
};
/* ---------- Gleise der Murtalbahn und der Taurachbahn, Spurweite 760 mm ---------- */
const schienen = w => {
  const st = w.st,
    b = new Bau(),
    bk = (st.nick.J.bk || []).filter(q => q[0] === 5).flatMap(q => q.slice(1)),
    hoch = (x, z) => {
      let y = st.height(x, z, -1);
      for (const q of bk) if (Math.hypot(q[0] - x, q[2] - z) < 7) y = Math.max(y, q[1] + 0.05);
      return y + 0.14;
    };
  for (const P of st.nick.J.gleis || []) {
    let s = 0,
      v = null;
    P.forEach(([x, z], i) => {
      const a = P[Math.max(0, i - 1)],
        c = P[Math.min(P.length - 1, i + 1)],
        l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1,
        nx = ((c[1] - a[1]) / l) * 1.45,
        nz = (-(c[0] - a[0]) / l) * 1.45;
      if (i) s += Math.hypot(x - P[i - 1][0], z - P[i - 1][1]);
      const y = hoch(x, z),
        q = { l: [x + nx, y, z + nz], r: [x - nx, y, z - nz], s, d: st.distAt(x, z) };
      if (v && Math.min(v.d, q.d) > st.hw[st.nearest(x, z)] + 2.5)
        for (const [p, u] of [[v.l, [0, v.s]], [v.r, [1, v.s]], [q.r, [1, s]], [v.l, [0, v.s]], [q.r, [1, s]], [q.l, [0, s]]]) {
          b.p.push(...p);
          b.n.push(0, 1, 0);
          b.u.push(u[0], u[1] / 3.2);
          b.c.push(1, 1, 1);
        }
      v = q;
    });
  }
  setze(w, b, 900, ostTextur('gleis'));
};
/* Triebwagen der Murtalbahn im Bahnhof [x, z] auf dem nächsten Gleis */
const ZUG = { tamsweg: [-196, 683], ramingstein: [452, -560], mauterndorf: [0, 1290] };
const triebwagen = w => {
  const st = w.st,
    Z = ZUG[st.nick.name];
  if (!Z) return;
  let g = 1e9,
    G = null;
  for (const P of st.nick.J.gleis || [])
    for (let i = 2; i < P.length - 2; i++) {
      const d = Math.hypot(P[i][0] - Z[0], P[i][1] - Z[1]),
        k = Math.abs(Math.atan2(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]) - Math.atan2(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
      if (d + k * 300 < g && st.distAt(...P[i]) > 9) [g, G] = [d + k * 300, [P[i], [P[i + 1][0] - P[i - 1][0], P[i + 1][1] - P[i - 1][1]]]];
    }
  if (!G) return;
  const W = new Werk(),
    P = lage(...G[0], ...G[1]),
    y = st.height(...G[0], -1) + 0.2,
    rot = [0.7, 0.13, 0.12],
    creme = [0.93, 0.89, 0.76],
    k = (R, a, b, f) => kasten(W, P, R, y + a, y + a, y + b, 'glatt', f, 1, 1);
  for (const o of [0, 17.6]) {
    k([o - 8.2, o + 8.2, -1.1, 1.1], 0.35, 0.95, [0.2, 0.2, 0.21]);
    k([o - 8.5, o + 8.5, -1.25, 1.25], 0.9, 1.95, rot);
    k([o - 8.5, o + 8.5, -1.25, 1.25], 1.95, 3.05, creme);
    k([o - 8.4, o + 8.4, -1.1, 1.1], 3.05, 3.4, [0.55, 0.56, 0.57]);
    for (const s of [-1, 1]) for (let i = 0; i < 8; i++) k([o - 7.4 + i * 1.95, o - 5.9 + i * 1.95, s * 1.2 - 0.07, s * 1.2 + 0.07], 2, 2.85, GLAS);
    for (const s of [-1, 1]) k([o + s * 8.47 - 0.07, o + s * 8.47 + 0.07, -1, 1], 2, 2.85, GLAS);
    for (const s of [-5.6, 5.6]) for (const d of [-0.8, 0.8]) k([o + s + d - 0.35, o + s + d + 0.35, -0.7, 0.7], -0.05, 0.65, [0.13, 0.13, 0.14]);
  }
  W.setzen(w, 1600);
};

/* Tafel an der Passhöhe: [Meter, Zeile] */
const PASS = { tauernpass: [172, 0], katschberg: [403, 1] };
const passtafel = w => {
  const st = w.st,
    q = PASS[st.nick.name];
  if (!q) return;
  const W = new Werk(),
    [i, z] = q,
    H = st.h[i],
    d = -(st.hw[i] + 3.2),
    x = st.x[i] + Math.cos(H) * d,
    c = st.z[i] - Math.sin(H) * d,
    y = st.height(x, c, -1),
    P = (u, v, e) => [x + Math.cos(H) * u + Math.sin(H) * v, y + e, c - Math.sin(H) * u + Math.cos(H) * v];
  for (const u of [-1.1, 1.1]) W.topf('glatt').stab(P(u, 0, -0.5), P(u, 0, 2.9), 0.06, [0.6, 0.61, 0.62]);
  for (const s of [-1, 1]) {
    const E = [P(1.5 * s, 0.07 * s, 1.5), P(-1.5 * s, 0.07 * s, 1.5), P(-1.5 * s, 0.07 * s, 3), P(1.5 * s, 0.07 * s, 3)],
      aus = [Math.sin(H) * s, 0, Math.cos(H) * s],
      // von außen gesehen links beginnen
      l = (E[1][0] - E[0][0]) * aus[2] - (E[1][2] - E[0][2]) * aus[0] > 0;
    W.vier('lpass', ...E, aus, W1, l ? [0, z ? 0 : 0.5, 1, z ? 0.5 : 1] : [1, z ? 0 : 0.5, 0, z ? 0.5 : 1]);
  }
  W.setzen(w, 500);
};

/* Häuser aus den Gebäudedaten, an deren Stelle ein eigener Bau steht [x, z] */
export const LUNGAUERSATZ = {
  tamsweg: [[-420, -1010.1], [148.8, -1516.5], [836, 1449.8]],
  mauterndorf: [[1122.3, 2182.2], [1022.8, 1764.7], [1037.3, 1758.7], [-940.7, -1792.6]],
  katschberg: [[-806.6, 2243.8]],
  ramingstein: [[534.7, -673.9], [487.4, -480.1], [481.1, -468.6], [475.4, -482.4]],
};
/* Hindernisse und Schatten schon beim Aufbau der Etappe */
export const lungauStellen = (st, mark) => {
  const s = (a, c, y, h) => {
    st.waende.push({ t: 's', ax: a[0], az: a[1], bx: c[0], bz: c[1], y, h, hard: 1 });
    const n = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1]) / 3));
    for (let t = 0; t <= n; t++) mark(lerp(a[0], c[0], t / n), lerp(a[1], c[1], t / n), 1.5);
  };
  for (const K of KIRCHEN[st.nick.name] || []) {
    const P = lage(...K.c, ...K.u),
      T = lage(...K.turm.c, ...K.u),
      r = K.turm.r,
      e = (p, u, v) => [p(u, v, 0)[0], p(u, v, 0)[2]],
      c = K.chor || 0,
      E = [[-K.l, -K.b], [K.l, -K.b], [K.l + c, -K.b * 0.45], [K.l + c, K.b * 0.45], [K.l, K.b], [-K.l, K.b]].map(q => e(P, ...q)),
      F = [[-r, -r], [r, -r], [r, r], [-r, r]].map(q => e(T, ...q));
    for (const R of [E, F]) R.forEach((a, i) => st.distAt(...a) < 60 && s(a, R[(i + 1) % R.length], K.y - 3, 12));
  }
  // Marktplatz von Tamsweg ohne Sträucher
  if (st.nick.name === 'tamsweg') for (const [x, z] of [[-478, -1140], [-492, -1140], [-478, -1156], [-492, -1158], [-468, -1168], [-484, -1170]]) mark(x, z, 10);
  st.galerie = [];
  for (const [a, b, art] of st.nick.J.galerie || []) {
    const A = Math.max(2, a),
      B = Math.min(st.n - 3, b);
    st.galerie.push([A, B, art]);
    for (let i = A; i < B; i += 6) {
      const j = Math.min(B, i + 6),
        q = (i, d) => [st.x[i] + Math.cos(st.h[i]) * d, st.z[i] - Math.sin(st.h[i]) * d];
      for (const S of [-1, 1]) s(q(i, S * (st.hw[i] + 1.05)), q(j, S * (st.hw[j] + 1.05)), st.y[i] - 1, 4);
      mark(st.x[i], st.z[i], 11);
    }
  }
};
export const lungauBauen = w => {
  const n = w.st.nick.name;
  for (const K of KIRCHEN[n] || []) kirche(w, K);
  for (const B of BURGEN[n] || []) burg(w, B);
  if (n === 'tamsweg') rathaus(w), marktplatz(w);
  platten(w);
  if (w.st.galerie?.length) galerien(w);
  schienen(w);
  triebwagen(w);
  passtafel(w);
};
export { Werk, lage, kasten, dach, ringe, kreuz, KIRCHEN, BURGEN, ZWIEBEL, GLAS, DUNKEL, GOLD, SCHINDEL };
