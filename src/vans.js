/* Begleitfahrzeuge am Rand: VW T3 und T4 aus Fototexturen, runde Räder */
import * as THREE from 'three';
import vansUrl from './vans.webp';

export const VANS = { bild: vansUrl };

export const vanGeo = v => {
  const t4 = v > 1,
    ox = (v % 2) * 512,
    oy = (v >> 1) * 642,
    P = [],
    N = [],
    U = [],
    I = [],
    uv = (x, y) => [(ox + x) / 1024, 1 - (oy + y) / 1284],
    pix = 512 / 4.7,
    // Hoehe, z vorn (Seitenhaut), z Nase, halbe Breite vorn, z hinten, halbe Breite
    R3 = [
      [0.4, 1.98, 2.2, 0.8, -2.12, 0.88],
      [0.62, 2.0, 2.22, 0.82, -2.14, 0.915],
      [1.08, 1.99, 2.14, 0.82, -2.12, 0.92],
      [1.3, 1.9, 2.0, 0.78, -2.06, 0.89],
      [1.58, 1.76, 1.84, 0.72, -1.96, 0.83],
      [1.82, 1.6, 1.68, 0.65, -1.86, 0.765],
      [1.9, 1.4, 1.46, 0.57, -1.74, 0.67],
      [1.95, 1.1, 1.14, 0.4, -1.5, 0.42],
    ],
    R4 = [
      [0.3, 1.95, 2.24, 0.74, -2.26, 0.88],
      [0.56, 1.98, 2.3, 0.78, -2.29, 0.915],
      [0.94, 1.93, 2.2, 0.76, -2.25, 0.92],
      [1.1, 1.72, 1.86, 0.78, -2.2, 0.915],
      [1.26, 1.46, 1.55, 0.8, -2.13, 0.9],
      [1.56, 1.24, 1.32, 0.72, -1.98, 0.825],
      [1.8, 1.06, 1.13, 0.64, -1.84, 0.755],
      [1.88, 0.86, 0.92, 0.56, -1.7, 0.66],
      [1.92, 0.6, 0.64, 0.4, -1.45, 0.42],
    ],
    K = t4 ? R4 : R3,
    m = K.length,
    wb = (t4 ? 2.92 : 2.46) / 2,
    add = (p, n, u) => (P.push(...p), N.push(...n), U.push(...u), P.length / 3 - 1),
    tri = (a, b, c, d, um) => (um ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d)),
    lack = uv(424, 548),
    dunkel = uv(460, 548),
    // Frontbild: Hoehe des Rings -> Bildzeile
    fz = t4
      ? y => (y <= 0.94 ? 214 - ((y - 0.24) / 0.7) * 64 : y <= 1.26 ? 150 - ((y - 0.94) / 0.32) * 66 : 84 - ((y - 1.26) / 0.56) * 84)
      : y => (y <= 1.08 ? 214 - ((y - 0.36) / 0.72) * 94 : 120 - ((y - 1.08) / 0.77) * 120),
    hz = t4 ? y => ((1.92 - y) / 1.68) * 214 : y => ((1.92 - y) / 1.56) * 214;
  for (const s of [1, -1]) {
    // Seite: je Ring drei Saeulen (Ecke vorn, Seitenflaeche, Ecke hinten)
    const L = [];
    K.forEach((k, i) => {
      const q = K[Math.min(m - 1, i + 1)],
        o = K[Math.max(0, i - 1)],
        ny = (o[5] - q[5]) / Math.max(0.05, q[0] - o[0]),
        l = Math.hypot(1, ny),
        su = z => (s > 0 ? (2.35 - z) * pix : 512 - (2.35 - z) * pix),
        sv = (1 - k[0] / 1.96) * 214 + (s > 0 ? 0 : 214),
        n = [s / l, ny / l, 0],
        mitte = (k[1] + k[4]) / 2;
      L.push([
        add([s * k[3], k[0], k[2]], [s * 0.45, ny * 0.4, 0.85], uv(su(k[1] + (k[2] - k[1]) * 0.6), sv)),
        add([s * k[5], k[0], k[1]], [(s / l) * 0.95, ny / l, 0.25], uv(su(k[1]), sv)),
        add([s * k[5], k[0], mitte], n, uv(su(mitte), sv)),
        add([s * k[5], k[0], k[4] + 0.12], [(s / l) * 0.95, ny / l, -0.25], uv(su(k[4] + 0.12), sv)),
        add([s * (k[5] - 0.07), k[0], k[4]], [s * 0.6, ny * 0.4, -0.75], uv(su(k[4] + 0.03), sv)),
      ]);
    });
    for (let i = 0; i < m - 1; i++) for (let j = 0; j < 4; j++) tri(L[i][j], L[i][j + 1], L[i + 1][j + 1], L[i + 1][j], s < 0);
  }
  // Front und Heck
  for (const s of [1, -1]) {
    const L = K.map((k, i) => {
      const q = K[Math.min(m - 1, i + 1)],
        o = K[Math.max(0, i - 1)],
        zz = s > 0 ? 2 : 4,
        ny = ((o[zz] - q[zz]) * s) / Math.max(0.05, q[0] - o[0]),
        l = Math.hypot(1, ny),
        b = s > 0 ? k[3] : k[5] - 0.07;
      return [1, 0, -1].map(e =>
        add(
          [e * b, k[0], k[zz] + (e ? 0 : 0.03 * s)],
          [e * 0.2, ny / l, s / l],
          uv(s > 0 ? 101 + e * b * 109.8 : 202 + 101 - e * b * 109.8, 428 + Math.min(213, Math.max(1, s > 0 ? fz(k[0]) : hz(k[0])))),
        ),
      );
    });
    for (let i = 0; i < m - 1; i++) for (let j = 0; j < 2; j++) tri(L[i][j], L[i][j + 1], L[i + 1][j + 1], L[i + 1][j], s > 0);
  }
  // Dach und Boden
  const o = K[m - 1],
    u = K[0],
    platte = (y, hv, hh, z0, z1, ny, c) => {
      const a = [
        [hv, z0],
        [-hv, z0],
        [-hh, z1],
        [hh, z1],
      ].map(e => add([e[0], y, e[1]], [0, ny, 0], c));
      tri(a[0], a[1], a[2], a[3], ny > 0);
    };
  platte(o[0], o[3], o[5], o[2], o[4], 1, lack);
  platte(u[0] + 0.01, u[3], u[5], u[2], u[4], -1, dunkel);
  // Raeder: Reifen rund, Felge aus dem Foto
  for (const z of [wb, -wb])
    for (const s of [1, -1]) {
      const r = 0.325,
        n = 18,
        xa = s * (t4 ? 0.925 : 0.915),
        xi = s * 0.68,
        A = [],
        B = [],
        C = [],
        c0 = add([xa - s * 0.015, 0.33, z], [s, 0, 0], uv(456, 476)),
        // Innenseite schließen, sonst bleibt vom hinteren Rad nur eine Sichel
        c1 = add([xi, 0.33, z], [-s, 0, 0], dunkel);
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2,
          c = Math.cos(a),
          d = Math.sin(a);
        A.push(add([xa - s * 0.012, 0.33 + r * 0.93 * d, z + r * 0.93 * c], [s, 0, 0], uv(456 - s * c * 44, 476 - d * 44)));
        B.push(add([xa - s * 0.04, 0.33 + r * d, z + r * c], [s * 0.4, d * 0.9, c * 0.9], dunkel));
        C.push(add([xi, 0.33 + r * d, z + r * c], [0, d, c], dunkel));
      }
      for (let i = 0; i < n; i++) {
        if (s > 0) {
          I.push(c0, A[i + 1], A[i]);
        } else {
          I.push(c0, A[i], A[i + 1]);
        }
        tri(A[i], A[i + 1], B[i + 1], B[i], s < 0);
        tri(B[i], B[i + 1], C[i + 1], C[i], s < 0);
        if (s > 0) I.push(c1, C[i], C[i + 1]);
        else I.push(c1, C[i + 1], C[i]);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  return g;
};
