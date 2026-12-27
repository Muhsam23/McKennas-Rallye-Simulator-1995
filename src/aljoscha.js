/* Denkmal der Verteidiger der sowjetischen Arktis über Murmansk: 35,5 m hohe Betonfigur auf 7 m Sockel, Blick nach Westen.
   Lage OpenStreetMap, Form nach Fotos (quellen.json) */
import * as THREE from 'three';
import { lerp, clamp, HANDY } from './util.js';
import { mat } from './world.js';

/* Umriss des Mantels: Höhe, links, rechts (vom Betrachter vor der Figur), hinten, vorn */
const PROFIL = [
  [-1, -6.7, 7.7, -6.6, 6.5],
  [0, -6.6, 7.6, -6.7, 6.5],
  [4.3, -6.35, 7.35, -7.3, 6.6],
  [8, -6.1, 7.05, -7, 6.2],
  [11.5, -5.8, 6.6, -6.5, 5.4],
  [15, -5.4, 6, -5.9, 4.5],
  [18.6, -5, 5.2, -5.2, 3.8],
  [22, -4.8, 4.9, -4.5, 3.6],
  [25.5, -4.9, 4.9, -3.8, 3.3],
  [27.8, -4.7, 4.7, -3.2, 2.8],
  [29.3, -3.9, 3.9, -2.7, 2.3],
  [30.4, -2.5, 2.5, -2.4, 1.9],
  [31.3, -1.8, 1.8, -2, 1.5],
  [33, -1.5, 1.5, -1.6, 1.3],
];
const umriss = y => {
  let i = 0;
  while (i < PROFIL.length - 2 && y > PROFIL[i + 1][0]) i++;
  const a = PROFIL[i],
    b = PROFIL[i + 1],
    t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1);
  return [1, 2, 3, 4].map(k => lerp(a[k], b[k], t));
};
const wulst = (a, b, k) => {
  const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1);
  return lerp(b, a, h) - k * h * (1 - h);
};
const kapsel = (x, y, z, [ax, ay, az], [bx, by, bz], r0, r1) => {
  const ux = bx - ax,
    uy = by - ay,
    uz = bz - az,
    t = clamp(((x - ax) * ux + (y - ay) * uy + (z - az) * uz) / (ux * ux + uy * uy + uz * uz), 0, 1);
  return Math.hypot(x - ax - ux * t, y - ay - uy * t, z - az - uz * t) - lerp(r0, r1, t);
};
const ei = (x, y, z, cx, cy, cz, a, b, c) => {
  const X = (x - cx) / a,
    Y = (y - cy) / b,
    Z = (z - cz) / c,
    k = Math.hypot(X, Y, Z);
  return k < 1e-6 ? -Math.min(a, b, c) : (k * (k - 1)) / Math.hypot(X / a, Y / b, Z / c);
};
const klotz = (x, y, z, cx, cy, cz, a, b, c, r = 0.15) => {
  const X = Math.abs(x - cx) - a + r,
    Y = Math.abs(y - cy) - b + r,
    Z = Math.abs(z - cz) - c + r;
  return Math.hypot(Math.max(X, 0), Math.max(Y, 0), Math.max(Z, 0)) + Math.min(Math.max(X, Y, Z), 0) - r;
};
/* Mantel, Arme, Hände */
const mantel = (() => {
  let yy = NaN,
    U;
  return (x, y, z) => {
    if (y !== yy) U = umriss((yy = y));
    const [l, r, h, v] = U,
      cx = (l + r) / 2,
      cz = (h + v) / 2,
      a = (r - l) / 2,
      b = (v - h) / 2,
      n = 2.5,
      k = Math.pow(Math.pow(Math.abs(x - cx) / a, n) + Math.pow(Math.abs(z - cz) / b, n), 1 / n);
    let d = (k - 1) * Math.min(a, b) * 0.92;
    /* vorgestelltes linkes Bein unter dem Umhang, Knie auf 11 m */
    if (y < 24) {
      const q = wulst(kapsel(x, y, z, [2.7, 19, 1.4], [3.7, 11, 4.4], 2.3, 2.9), kapsel(x, y, z, [3.7, 11, 4.4], [3.9, -4, 4], 2.9, 3.1), 0.6);
      d = wulst(d, q, 0.7);
    }
    /* senkrechte Falten vorn, nach oben auslaufend, die tiefste neben dem Bein */
    if (z > 0 && y < 21) {
      const t = clamp((20.4 - y) / 4, 0, 1);
      for (const [fx, w, q] of [
        [-2.75, 0.5, 0.55],
        [-1.35, 0.5, 0.6],
        [0.15, 0.62, 1.5],
      ]) {
        const r = Math.hypot((x - fx * (1 + (20 - y) * 0.014)) / w, (z - v - 0.15) / q);
        d = Math.max(d, (1 - r) * w * t - (1 - t) * 0.7);
      }
    }
    d = Math.max(d, y - 31.4);
    return d;
  };
})();
const rumpf = (x, y, z) => {
  let d = mantel(x, y, z);
  if (y > 18) {
    const m = Math.abs(x),
      s = Math.sign(x) || 1;
    /* Oberarm und Unterarm, die Hände liegen vor dem Leib übereinander */
    let a = kapsel(x, y, z, [s * 4.35, 27.9, -0.5], [s * 5.75, 23.5, 0.5], 1.7, 1.55);
    a = wulst(a, s < 0 ? kapsel(x, y, z, [-5.75, 23.5, 0.5], [-1.2, 24.2, 4.6], 1.5, 1.1) : kapsel(x, y, z, [5.75, 23.3, 0.5], [1.5, 22.6, 4.8], 1.5, 1.1), 0.5);
    d = wulst(d, a, 0.55);
    if (m < 4 && z > 2) {
      d = wulst(d, klotz(x, y, z, -0.55, 24.45, 5, 1.05, 0.72, 0.95, 0.5), 0.2);
      d = wulst(d, klotz(x, y, z, 0.75, 22.75, 5.25, 1, 0.8, 0.95, 0.5), 0.2);
      d = wulst(d, kapsel(x, y, z, [0.2, 22, 5], [-1.5, 20, 4], 0.4, 0.3), 0.2);
      /* Aufschlag und Riemen auf der Brust */
      d = wulst(d, kapsel(x, y, z, [-0.4, 28.4, 2.5], [0.1, 25.3, 3.6], 0.3, 0.42), 0.35);
    }
  }
  /* Tasche an der rechten Hüfte, Unterkante als Stufe */
  if (x < 0 && y > 14 && y < 24) d = Math.min(d, klotz(x, y, z, -4.7, 19.2, -0.7, 0.75, 2.6, 2, 0.3));
  /* Kragen des Umhangs, hinten hochgeschlagen */
  if (y > 26) {
    const q = Math.hypot(x * 0.94, z + 0.2),
      o = 31.1 - (z + 0.2) * 0.45,
      r = lerp(3, 2.45, clamp((y - 29.4) / 2, 0, 1));
    d = wulst(d, Math.max(Math.abs(q - r + 0.2) - 0.26, y - o, 29.7 - y), 0.5);
  }
  return Math.max(d, -y - 0.4);
};
/* Kopf mit Stahlhelm, leicht nach links gewandt */
const kopf = (x0, y, z0) => {
  const c = Math.cos(0.2),
    s = Math.sin(0.2),
    x = x0 * c - z0 * s,
    z = x0 * s + z0 * c;
  let d = ei(x, y, z, 0, 33, 0.2, 1.42, 1.95, 1.62);
  d = wulst(d, ei(x, y, z, 0, 31.7, 0.7, 1, 0.6, 1), 0.4);
  d = wulst(d, kapsel(x, y, z, [-0.85, 33.55, 1.25], [0.85, 33.55, 1.25], 0.34, 0.34), 0.2);
  d = wulst(d, kapsel(x, y, z, [0, 33.5, 1.6], [0, 32.75, 2.02], 0.17, 0.27), 0.14);
  d = wulst(d, kapsel(x, y, z, [-0.4, 32.1, 1.55], [0.4, 32.1, 1.55], 0.17, 0.17), 0.16);
  for (const k of [-1, 1]) d = Math.max(d, -ei(x, y, z, k * 0.6, 33.25, 1.85, 0.42, 0.22, 0.4));
  d = wulst(d, kapsel(x, y, z, [0, 29.8, -0.3], [0, 32, -0.1], 1.45, 1.3), 0.3);
  const helm = Math.max(ei(x, y, z, 0, 33.55, -0.12, 2.12, 1.98, 2.3), 33.35 + z * 0.16 - y),
    rand = Math.max(ei(x, y, z, 0, 33.45, -0.05, 2.24, 2.1, 2.5), Math.abs(y - 33.45 - z * 0.16) - 0.14);
  return Math.min(d, wulst(helm, rand, 0.12));
};
/* geschulterte Maschinenpistole, Lauf nach oben */
const waffe = (x, y, z) => {
  let d = klotz(x, y, z, -3.55, 29.4, -3.15, 0.42, 4.3, 0.56, 0.1);
  if (y > 27)
    for (const h of [32.9, 31.7, 30.5, 29.3]) d = Math.max(d, -klotz(x, y, z, -3.55, h, -3.05, 0.9, 0.42, 0.24, 0.08));
  d = Math.min(d, klotz(x, y, z, -3.55, 32.4, -3.85, 0.16, 0.3, 0.32, 0.05));
  return Math.min(d, klotz(x, y, z, -3.75, 24.4, -3.3, 0.62, 1.6, 0.95, 0.15));
};
const oben = (x, y, z) => Math.min(wulst(kopf(x, y, z), rumpf(x, y, z), 0.12), waffe(x, y, z));

/* Oberfläche eines Abstandsfelds als Netz, ein Punkt je geschnittener Zelle */
const abtasten = (f, [x0, x1], [y0, y1], [z0, z1], s) => {
  const nx = Math.ceil((x1 - x0) / s) + 1,
    ny = Math.ceil((y1 - y0) / s) + 1,
    nz = Math.ceil((z1 - z0) / s) + 1,
    F = new Float32Array(nx * ny * nz),
    N = new Int32Array(nx * ny * nz).fill(-1),
    id = (i, j, k) => (j * nz + k) * nx + i,
    P = [],
    G = [],
    I = [];
  for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) F[id(i, j, k)] = f(x0 + i * s, y0 + j * s, z0 + k * s);
  const E = [0, 1, 2, 3, 4, 5, 6, 7].flatMap(a => [1, 2, 4].filter(b => !(a & b)).map(b => [a, a | b]));
  for (let j = 0; j < ny - 1; j++)
    for (let k = 0; k < nz - 1; k++)
      for (let i = 0; i < nx - 1; i++) {
        const v = [0, 1, 2, 3, 4, 5, 6, 7].map(q => F[id(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]);
        let n = 0;
        for (const q of v) n += q < 0;
        if (!n || n === 8) continue;
        let a = 0,
          b = 0,
          c = 0,
          m = 0;
        for (const [p, q] of E)
          if (v[p] < 0 !== v[q] < 0) {
            const t = v[p] / (v[p] - v[q]);
            a += lerp(p & 1, q & 1, t);
            b += lerp((p >> 1) & 1, (q >> 1) & 1, t);
            c += lerp(p >> 2, q >> 2, t);
            m++;
          }
        const X = x0 + (i + a / m) * s,
          Y = y0 + (j + b / m) * s,
          Z = z0 + (k + c / m) * s,
          e = s * 0.35,
          gx = f(X + e, Y, Z) - f(X - e, Y, Z),
          gy = f(X, Y + e, Z) - f(X, Y - e, Z),
          gz = f(X, Y, Z + e) - f(X, Y, Z - e),
          l = Math.hypot(gx, gy, gz) || 1;
        N[id(i, j, k)] = P.length / 3;
        P.push(X, Y, Z);
        G.push(gx / l, gy / l, gz / l);
      }
  const naht = (a, b, c, d, um) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    um ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d);
  };
  for (let j = 1; j < ny - 1; j++)
    for (let k = 1; k < nz - 1; k++)
      for (let i = 1; i < nx - 1; i++) {
        const o = F[id(i, j, k)] < 0;
        if (o !== F[id(i + 1, j, k)] < 0) naht(N[id(i, j - 1, k - 1)], N[id(i, j, k - 1)], N[id(i, j, k)], N[id(i, j - 1, k)], !o);
        if (o !== F[id(i, j + 1, k)] < 0) naht(N[id(i - 1, j, k - 1)], N[id(i - 1, j, k)], N[id(i, j, k)], N[id(i, j, k - 1)], !o);
        if (o !== F[id(i, j, k + 1)] < 0) naht(N[id(i - 1, j - 1, k)], N[id(i, j - 1, k)], N[id(i, j, k)], N[id(i - 1, j, k)], !o);
      }
  return { P, G, I };
};
let figur;
/* drei Netze, die sich an Schulter und Lauf ein Stück überlappen, dort offen */
const form = () => (figur ??= [abtasten(rumpf, [-9, 9.5], [-0.8, 28.9], [-8.5, 8.6], HANDY ? 0.46 : 0.32), abtasten(oben, [-7.4, 7.4], [28.1, 36.3], [-5, 5], 0.22), abtasten(waffe, [-5.2, -2], [22, 28.7], [-5, -1.5], 0.25)]);
/* Platz um das Denkmal ohne Wald */
export const rodung = N => {
  const { gx0, gz0, c, nx } = N.J;
  for (const [x, z, r] of [
    [599, 659, 36],
    [614, 551, 34],
    [667, 591, 16],
    [573, 532, 20],
  ])
    for (let v = -r; v <= r; v += c / 2)
      for (let u = -r; u <= r; u += c / 2) {
        const k = Math.round((z + v - gz0) / c) * nx + Math.round((x + u - gx0) / c);
        if (u * u + v * v < r * r && (N.K[k] === 2 || N.K[k] === 3)) N.K[k] = 1;
      }
};

/* x, z: Ort der Figur, Bau B zeichnet Sockel, Pylon und Mauern */
const X = 618.8,
  Z = 606.9,
  /* Sockel oben: u nach rechts vom Betrachter, v nach vorn */
  U = [
    [-8.4, 8],
    [8.8, 8],
    [9.2, -3.4],
    [6, -8.4],
    [-5.6, -8.4],
    [-8.8, -3.4],
  ],
  /* Pylon: dreiseitige Pyramide, senkrechte Kante im Südwesten */
  C = [X - 9, Z + 44],
  L = [X - 7, Z + 70],
  R = [X - 45, Z + 41];
/* Hindernisse, auch wenn hier nur vorbeikommt, wer die Strecke weit verlässt */
export const denkmalWaende = st => {
  const ring = (E, h) =>
    E.forEach(([a, b], i) => {
      const [c, d] = E[(i + 1) % E.length];
      st.waende.push({ t: 's', ax: a, az: b, bx: c, bz: d, y: Math.min(st.height(a, b, -1), st.height(c, d, -1)) - 0.5, h, hard: 1 });
    }),
    kasten = (x, z, a, b) => [[x - a, z - b], [x + a, z - b], [x + a, z + b], [x - a, z + b]];
  ring(U.map(([u, v]) => [X + v * 1.18, Z - u * 1.18]), 8);
  ring([C, L, R], 5);
  ring(kasten(X - 5, Z - 56, 24, 0.5), 2.4);
  ring(kasten(X + 48, Z - 16, 1.4, 1.4), 2);
  for (const [o, n] of FLAK) ring(kasten(X - o, Z + n, 2.8, 2.8), 2.4);
};
const FLAK = [
  [36, -81, 0.6],
  [56, -69, 0.9],
];
export const aljoscha = (B, st, map) => {
  const nacht = st.def.tod === 'nacht' ? 3.4 : 1,
    f = [0.99, 0.985, 0.96].map(v => v * nacht),
    dunkler = [0.86, 0.86, 0.84].map(v => v * nacht),
    boden = (x, z) => st.height(x, z, -1),
    y0 = 74.4,
    H = y0 + 6.6,
    /* Westen liegt bei +x, die Figur schaut dorthin; ihre Rechte liegt im Norden */
    p = (u, y, v) => [X + v, y, Z - u];
  for (const { P, G, I } of form()) {
    const n = P.length / 3,
      g = new THREE.BufferGeometry(),
      q = new Float32Array(n * 3),
      m = new Float32Array(n * 3),
      uv = new Float32Array(n * 2),
      c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const [a, b, d] = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]],
        [na, nb, nd] = [G[i * 3], G[i * 3 + 1], G[i * 3 + 2]];
      q.set(p(a, H + b, d), i * 3);
      m.set([nd, nb, -na], i * 3);
      uv.set([Math.atan2(a, d) * 1.2, b / 6], i * 2);
      /* nach unten gewandte Flächen und Falten dunkler, Regenfahnen */
      const k = (nb < 0 ? 1 + nb * 0.45 : 1) * (0.95 + 0.05 * Math.sin(Math.atan2(a, d) * 23 + Math.sin(b * 0.4)));
      c.set(f.map(v => v * k), i * 3);
    }
    g.setAttribute('position', new THREE.BufferAttribute(q, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(m, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('farbe', new THREE.BufferAttribute(c, 3));
    g.setIndex(I);
    const me = new THREE.Mesh(g, mat(['VFARBE'], { map }, { side: THREE.DoubleSide }));
    B.w.addMesh(me);
    me.userData.weit = 3600;
  }
  /* Sockel: sechseckiger Stumpf mit geneigten Seiten */
  const unten = Math.min(...U.map(([u, v]) => boden(X + v * 1.25, Z - u * 1.25))) - 1.2;
  U.forEach(([u, v], i) => {
    const [u2, v2] = U[(i + 1) % 6],
      k = 1 + (0.2 * (H - unten)) / 6.6,
      l = Math.hypot(u2 - u, v2 - v);
    B.flaeche('guss', p(u * k, unten, v * k), p(u2 * k, unten, v2 * k), p(u2, H, v2), p(u, H, v), [0, 0, l / 6, (H - unten) / 6], f);
  });
  for (let i = 1; i < 5; i++) B.flaeche('guss', p(...[U[0][0], H, U[0][1]]), p(U[i][0], H, U[i][1]), p(U[i + 1][0], H, U[i + 1][1]), p(U[0][0], H, U[0][1]), [0, 0, 1, 1], f);
  const yp = Math.min(boden(...C), boden(...L), boden(...R)) - 0.8,
    S = [X - 13, boden(...C) + 13.6, Z + 47],
    e = ([x, z]) => [x, yp, z],
    seite = (P, Q, n) => {
      /* in Streifen, damit die Plattenfugen waagrecht laufen */
      for (let i = 0; i < n; i++) {
        const t = i / n,
          o = (i + 1) / n,
          w = (A, k) => A.map((v, j) => lerp(v, S[j], k)),
          l = Math.hypot(Q[0] - P[0], Q[2] - P[2]);
        B.flaeche('guss', w(P, t), w(Q, t), w(Q, o), w(P, o), [0, (t * (S[1] - yp)) / 6, (l * (1 - t)) / 6, (o * (S[1] - yp)) / 6], dunkler);
      }
    };
  seite(e(L), e(C), 6);
  seite(e(C), e(R), 6);
  seite(e(R), e(L), 6);
  const band = (P, Q, a, b, h, k, farbe, key) => {
    /* Fläche knapp vor der geneigten Seite */
    const g = (t, y) => {
        const q = (y - yp) / (S[1] - yp),
          x = lerp(lerp(P[0], Q[0], t), S[0], q),
          z = lerp(lerp(P[1], Q[1], t), S[2], q),
          l = Math.hypot(Q[0] - P[0], Q[1] - P[1]);
        return [x - ((P[1] - Q[1]) / l) * 0.12 * k, y, z + ((P[0] - Q[0]) / l) * 0.12 * k];
      },
      y = boden(...C);
    B.flaeche(key, g(a, y + h[0]), g(b, y + h[0]), g(b, y + h[1]), g(a, y + h[1]), [0, 0, 1, 1], farbe);
  };
  band(C, R, 0.02, 0.8, [2.1, 3.5], -1, [1, 1, 0.98].map(v => v * nacht), 'verteidiger');
  band(L, C, 0.7, 0.84, [3.4, 8], -1, [1.02, 1.01, 0.98].map(v => v * nacht), 'weiss');
  /* Mauer der Heldenstädte an der Südseite */
  for (let i = 0; i < 12; i++) {
    const x = X - 27 + i * 4,
      z = Z - 56,
      y = boden(x, z);
    B.kiste('beton', x, z, 0, 2.02, 0.45, y - 1, y + 0.9, [0.92, 0.91, 0.87], 4);
    B.kiste('beton', x, z, 0, 0.75, 0.5, y + 0.8, y + 2, i % 2 ? [0.92, 0.91, 0.87] : [0.24, 0.24, 0.25], 4);
  }
  /* ewiges Feuer auf der Terrasse */
  const fx = X + 48,
    fz = Z - 16,
    fy = boden(fx, fz);
  B.kiste('beton', fx, fz, 0.32, 5, 5, fy - 1.5, fy + 0.5, [0.5, 0.36, 0.34], 5);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * 6.2832;
    B.stab('metall', [fx, fy + 0.95, fz], [fx + Math.cos(a) * 1.5, fy + 0.52, fz + Math.sin(a) * 1.5], 0.16, [0.26, 0.23, 0.18]);
  }
  for (const a of [0, 1.05, 2.1]) {
    const c = Math.cos(a) * 0.36,
      s = Math.sin(a) * 0.36;
    B.flaeche('weiss', [fx - c, fy + 0.9, fz - s], [fx + c, fy + 0.9, fz + s], [fx + c * 0.2, fy + 2.3, fz + s * 0.2], [fx - c * 0.1, fy + 2.1, fz], [0, 0, 1, 1], [2.4 * nacht, 1.1 * nacht, 0.25 * nacht]);
  }
  /* zwei Flugabwehrkanonen */
  for (const [o, n, w] of FLAK) {
    const x = X - o,
      z = Z + n,
      y = boden(x, z),
      g = [0.3, 0.38, 0.28],
      c = Math.cos(w),
      s = Math.sin(w);
    B.kiste('beton', x, z, w, 3.4, 2.4, y - 1, y + 0.7, [1, 1, 0.98], 4);
    for (const k of [-1, 1]) B.stab('metall', [x - s * 2.6 * k, y + 0.9, z - c * 2.6 * k], [x + s * 2.6 * k, y + 0.9, z + c * 2.6 * k], 0.14, g);
    B.kiste('metall', x, z, w, 0.5, 0.6, y + 0.7, y + 2, g, 3);
    B.stab('metall', [x - s * 0.8, y + 1.7, z - c * 0.8], [x + s * 3, y + 4.4, z + c * 3], 0.11, g);
  }
};
