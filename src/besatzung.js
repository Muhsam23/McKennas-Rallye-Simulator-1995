import * as THREE from 'three';
import { clamp, lerp, sat, smooth, vnoise } from './util.js';

/* Fahrer und Beifahrer: Integralhelme mit getöntem Visier, Sturmhaube, feuerfester Overall, breite Schultergurte */
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), D = Math.PI / 180, SE = (c, p) => Math.sign(c) * Math.pow(Math.abs(c), p);

/* Overall und Absetzfarbe */
export const TEAM = {
  tarvas: ['#24429c', '#f0c61a'], lumikko: ['#e8e6e0', '#22336f'], cicala: ['#bd2029', '#e9e7e1'], skarv: ['#e9b91c', '#23262c'], tatzel: ['#e8e6e0', '#1f519f'],
  shrew: ['#ddd7c6', '#8a2326'], belette: ['#2b5ba6', '#e8e6e0'], calabrone: ['#e8e5dd', '#0e7a4b'], stoat: ['#e8e6e0', '#2b62b2'], luchs: ['#e8e6e0', '#bf2a2e'], faina: ['#e8e6e0', '#22336f'], otter: ['#2d3f80', '#e8e6e0'], badger: ['#2a57a8', '#e8e6e0'],
};

/* ---------- Körper ---------- */
/* Rumpf in waagrechten Schnitten: Höhe, Mitte z, halbe Breite, halbe Tiefe. Leicht zurückgelehnt */
const RUMPF = [[0.38, -0.215, 0.168, 0.108], [0.47, -0.222, 0.172, 0.118], [0.57, -0.236, 0.163, 0.112], [0.67, -0.254, 0.166, 0.115], [0.77, -0.274, 0.180, 0.124], [0.855, -0.292, 0.190, 0.120], [0.915, -0.306, 0.187, 0.103], [0.950, -0.314, 0.152, 0.083], [0.975, -0.318, 0.104, 0.068], [0.992, -0.318, 0.073, 0.062]], EX = 0.82;
const schnitt = y => { const R = RUMPF; let i = 0; while (i < R.length - 2 && y > R[i + 1][0]) i++; const a = R[Math.max(0, i - 1)], b = R[i], c = R[i + 1], d = R[Math.min(R.length - 1, i + 2)], t = clamp((y - b[0]) / (c[0] - b[0]), 0, 1), h = c[0] - b[0];
  return [1, 2, 3].map(k => { const m0 = (c[k] - a[k]) / (c[0] - a[0] || 1) * h, m1 = (d[k] - b[k]) / (d[0] - b[0] || 1) * h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * b[k] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * c[k] + (t3 - t2) * m1; }); };
const vorn = (x, y) => { const [cz, a, b] = schnitt(y), u = Math.min(1, Math.abs(x / a)); return cz + b * Math.pow(1 - Math.pow(u, 2 / EX), EX / 2); };

const schatten = x0 => (x, y, z) => { const d = Math.abs(x - x0); return 1 - 0.50 * Math.exp(-(((d - 0.176) / 0.030) ** 2)) * smooth(0.93, 0.85, y) * smooth(-0.06, -0.20, z) - 0.30 * smooth(0.10, 0.04, d) * smooth(0.90, 0.98, y) - 0.25 * smooth(0.60, 0.46, y); };
/* Schlauch mit wechselndem Radius und Stofffalten, am stärksten in der Beuge */
function schlauch(b, mat, P, r, o = {}) {
  const { ring, beuge = -1, breit = 0.10, falten = 0.006, n = 30, m = 16, col = 1, us = 2, vs = 3, s = 0 } = o, K = new THREE.CatmullRomCurve3(P, false, 'centripetal'), Fr = K.computeFrenetFrames(n, false), rows = [];
  const A = K.getPoint(clamp(beuge, 0, 1) - 0.12 < 0 ? 0 : beuge - 0.12), B = K.getPoint(Math.max(0, beuge)), C = K.getPoint(Math.min(1, beuge + 0.12)), innen = beuge >= 0 ? A.add(C).multiplyScalar(0.5).sub(B).normalize() : null;
  for (let j = 0; j <= n; j++) {
    const t = j / n, c = K.getPoint(t), f = t * (r.length - 1), i = Math.min(r.length - 2, Math.floor(f)), R0 = lerp(r[i], r[i + 1], smooth(0, 1, f - i) * 0.5 + (f - i) * 0.5), N = Fr.normals[j], Q = Fr.binormals[j], g = beuge >= 0 ? Math.exp(-(((t - beuge) / breit) ** 2)) : 0, row = [];
    for (let k = 0; k <= m; k++) {
      const w = k / m * Math.PI * 2, d = N.clone().multiplyScalar(Math.cos(w)).addScaledVector(Q, Math.sin(w)), in1 = innen ? sat(d.dot(innen) * 0.5 + 0.5) : 0;
      const R = R0 + falten * g * in1 * Math.sin((t - beuge) * 95) + 0.0085 * (vnoise(k % m * 0.55 + s, t * 9 + s, 17) - 0.5) * (0.6 + g); row.push([c.x + d.x * R, c.y + d.y * R, c.z + d.z * R]);
    }
    rows.push(row);
  }
  b.grid(mat, rows, col, us, vs);
  if (ring) for (const [t0, t1] of ring) { const Z = []; for (let j = 0; j <= 5; j++) { const f = lerp(t0, t1, j / 5) * n, i = Math.min(n - 1, Math.floor(f)), c = K.getPoint(f / n); Z.push(rows[i].map((p, k) => { const v = V3(...p.map((e, a) => lerp(e, rows[i + 1][k][a], f - i))), d = v.clone().sub(c).normalize(); return v.addScaledVector(d, j % 5 ? 0.0022 : 0.0004).toArray(); })); } b.grid('anzugB', Z, col, us, 0.4); }
}
/* Gurtband, liegt auf der Brust auf. Punkte [x, y] vorn oder [x, y, z] frei */
function band(b, pts, w, mat = 'gurt') {
  const P = []; for (let i = 0; i < pts.length - 1; i++) { const [p, q] = [pts[i], pts[i + 1]], n = p.length === 2 && q.length === 2 ? 7 : 2; for (let k = 0; k < n; k++) P.push(p.length === q.length ? p.map((v, j) => lerp(v, q[j], k / n)) : k ? null : p); } P.push(pts[pts.length - 1]);
  const L = P.filter(Boolean), rows = L.map((p, i) => { const q = L[Math.min(i + 1, L.length - 1)], o = L[Math.max(i - 1, 0)], dx = q[0] - o[0], dy = q[1] - o[1], l = Math.hypot(dx, dy) || 1, fl = p.length > 2 ? 0 : 1, ax = fl ? -dy / l : 1, ay = fl ? dx / l : 0, sg = ax < 0 ? -1 : 1; return [-1, -0.5, 0, 0.5, 1].map(u => { const x = p[0] + ax * sg * w * u, y = p[1] + ay * sg * w * u; return [x, y, (p[2] ?? vorn(x, y) + 0.0065) - Math.abs(u) ** 6 * 0.003]; }); }); b.grid(mat, rows, 1, 1, L.length * 0.35);
}
/* Rumpf mit Kragen, Schulterklappen, Hals und Gurten; x: Sitzmitte */
export function rumpf(b, x) {
  const B = versetzt(b, x), rows = [], N = 34, M = 40; for (let j = 0; j <= N; j++) { const y = lerp(RUMPF[0][0], 0.992, j / N), [cz, a, c] = schnitt(y), taille = Math.exp(-(((y - 0.55) / 0.10) ** 2)), r = []; for (let i = 0; i <= M; i++) { const w = i / M * Math.PI * 2, k = 1 + (0.085 * taille + 0.034) * (vnoise((i % M) * 0.42 + 3, y * (13 + 26 * taille), 29) - 0.5) * 2; r.push([a * SE(Math.cos(w), EX) * k, y, cz + c * SE(Math.sin(w), EX) * k]); } rows.push(r); }
  B.grid('anzug', rows, schatten(x), 4, 5);
  /* Stehkragen und Hals */ const kr = []; for (let j = 0; j <= 4; j++) { const t = j / 4, r = []; for (let i = 0; i <= 26; i++) { const w = i / 26 * Math.PI * 2, R = 0.070 - 0.006 * t + (t === 1 ? -0.004 : 0); r.push([Math.cos(w) * R, 0.982 + 0.036 * t - 0.012 * Math.sin(w) * t, -0.317 + Math.sin(w) * R * 0.93 + 0.010 * t]); } kr.push(r); } B.grid('anzugB', kr, 1, 3, 0.4);
  band(B, [[0, 0.962], [0, 0.80], [0, 0.60]], 0.0050, 'gurt2'); B.rbox('alu', 0.002, 0.945, vorn(0, 0.945) + 0.009, 0.006, 0.016, 0.003, 0.001);
  B.cyl('haube', V3(0, 0.965, -0.318), V3(0, 1.105, -0.252), 0.055, 0.057, 0.92, 20, 2, 1);
  for (const q of [1, -1]) {
    /* Schulterklappe */ const ep = []; for (let j = 0; j <= 6; j++) { const t = j / 6, px = q * lerp(0.082, 0.182, t), py = lerp(0.975, 0.930, t * t * 0.55 + t * 0.45) + 0.004; ep.push([-1, 0, 1].map(u => [px, py - Math.abs(u) * 0.002, -0.312 + u * 0.021])); } B.grid('anzugB', ep, 1, 1, 1);
    /* Schultergurt aus dem Sitz, über die Schulter, zum Schloss */ const ub = []; for (let j = 0; j <= 26; j++) { const e = j / 26, s = lerp(-0.62, 1, clamp((e - 0.16) / 0.84, 0, 1)); ub.push([-1, -0.5, 0, 0.5, 1].map(u => { const px = q * 0.092 + u * 0.034, ax = Math.abs(px); let lo = 0.90, hi = 0.992; for (let n = 0; n < 18; n++) { const m = (lo + hi) / 2; if (schnitt(m)[1] > ax * 1.02) lo = m; else hi = m; } const y = lo - (lo - 0.905) * s * s, [cz, a, c] = schnitt(y), f = c * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, ax / a), 2 / EX)), EX / 2), kante = Math.abs(u) ** 6 * 0.003, p = [px, y + 0.009 * (1 - Math.abs(s)) - kante, cz + Math.sign(s) * f + 0.008 * s]; if (e < 0.16) { const k = e / 0.16; return [lerp(q * 0.095 + u * 0.034, p[0], k), lerp(0.945, p[1], k), lerp(-0.515, p[2], k)]; } return p; })); } B.grid('gurt', ub, 1, 1, 4);
    band(B, [[q * 0.092, 0.907], [q * 0.086, 0.84], [q * 0.070, 0.74], [q * 0.040, 0.625], [q * 0.018, 0.575]], 0.036);
    band(B, [[q * 0.022, 0.545], [q * 0.10, 0.515], [q * 0.158, 0.480]], 0.024); B.rbox('alu', q * 0.080, 0.80, vorn(q * 0.080, 0.80) + 0.010, 0.084, 0.030, 0.006, 0.003, 1, [-0.16, 0, q * 0.10]);
  }
  B.cyl('alu', V3(0, 0.560, vorn(0, 0.56) + 0.002), V3(0, 0.560, vorn(0, 0.56) + 0.022), 0.031, 0.029, 1, 22); B.cyl('rot', V3(0, 0.560, vorn(0, 0.56) + 0.022), V3(0, 0.560, vorn(0, 0.56) + 0.026), 0.017, 0.016, 1, 18);
}
/* gleiche Körper, um x versetzt */
function versetzt(b, x) { const v = p => V3(p.x + x, p.y, p.z); return { grid: (m, rows, ...a) => b.grid(m, rows.map(r => r.map(p => [p[0] + x, p[1], p[2]])), ...a), cyl: (m, p, q, ...a) => b.cyl(m, v(p), v(q), ...a), ball: (m, c, ...a) => b.ball(m, v(c), ...a), rbox: (m, px, ...a) => b.rbox(m, px + x, ...a) }; }
/* Ärmel von der Schulter zum Ellbogen, auf Wunsch bis zum Handgelenk */
export function aermel(b, x, q, ell, hand) {
  const A = V3(x + q * 0.135, 0.930, -0.312), S = V3(x + q * 0.205, 0.888, -0.292), M = S.clone().lerp(ell, 0.5).add(V3(q * 0.012, 0.004, 0)); if (!hand) return schlauch(b, 'anzug', [A, S, M, ell], [0.058, 0.074, 0.063, 0.0585], { beuge: 0.97, breit: 0.12, s: q, col: schatten(x), ring: [[0.50, 0.61], [0.65, 0.68]] });
  schlauch(b, 'anzug', [A, S, M, ell, ell.clone().lerp(hand, 0.5).add(V3(0, 0.004, 0)), hand], [0.058, 0.074, 0.062, 0.055, 0.046, 0.030], { beuge: 0.60, breit: 0.09, falten: 0.007, n: 46, vs: 5, s: q + 5, col: schatten(x), ring: [[0.31, 0.38], [0.405, 0.425]] });
}
export function bein(b, x, q, knie, fuss) { const h = V3(x + q * 0.092, 0.475, -0.20); schlauch(b, 'anzug', [h, h.clone().lerp(knie, 0.55), knie, knie.clone().lerp(fuss, 0.5), fuss], [0.092, 0.082, 0.068, 0.058, 0.050], { beuge: 0.5, breit: 0.09, falten: 0.006, n: 40, vs: 5, s: q + 9 }); }

/* Schalensitz aus einem Stück, mit hochgezogenen Flanken und Gurtschlitzen */
export function sitz(b, x) {
  const B = versetzt(b, x), H = [[0.36, 0.215, 0.20], [0.50, 0.232, 0.21], [0.66, 0.226, 0.19], [0.80, 0.232, 0.185], [0.92, 0.246, 0.16], [1.00, 0.222, 0.09], [1.07, 0.158, 0.055], [1.16, 0.138, 0.050], [1.235, 0.124, 0.040], [1.262, 0.095, 0.020]], zb = y => -0.415 - (y - 0.36) * 0.165, rows = [], k1 = [], k2 = [];
  for (let j = 0; j < 40; j++) { const y = lerp(0.36, 1.262, j / 39); let i = 0; while (i < H.length - 2 && y > H[i + 1][0]) i++; const t = smooth(0, 1, (y - H[i][0]) / (H[i + 1][0] - H[i][0])), w = lerp(H[i][1], H[i + 1][1], t), d = lerp(H[i][2], H[i + 1][2], t), r = []; for (let k = 0; k <= 28; k++) { const s = (k / 28 * 2 - 1) * Math.PI / 2; r.push([w * SE(Math.sin(s), 0.72), y, zb(y) + d * (1 - Math.pow(Math.max(0, Math.cos(s)), 0.55))]); } rows.push(r); k1.push(V3(r[0][0] + x, y, r[0][2])); k2.push(V3(r[28][0] + x, y, r[28][2])); }
  B.grid('flock', rows, 0.8, 6, 9); const oben = rows[39].map(p => V3(p[0] + x, p[1], p[2])); b.tube('gummi', [...k1, ...oben.slice(1, -1), ...k2.reverse()], 0.008, 1, 150, 8);
  /* Sitzfläche und Kopfpolster */ B.rbox('flock', 0, 0.385, -0.16, 0.40, 0.07, 0.50, 0.03, 0.85); B.rbox('flock', 0, 1.155, zb(1.155) + 0.018, 0.19, 0.13, 0.030, 0.013, 1.15); for (const q of [1, -1]) B.rbox('gummi', q * 0.095, 0.945, zb(0.945) + 0.010, 0.085, 0.034, 0.016, 0.007, 0.5);
}

/* ---------- Integralhelm ---------- */
/* Schale: phi von vorn um den Kopf, Höhe y vom Scheitel (0,138) bis zur Unterkante, die vorn am Kinn tiefer liegt als im Nacken */
const HA = 0.1265, HH = 0.138, nase = phi => 0.5 + 0.5 * Math.cos(phi);
const unten = phi => lerp(-0.118, -0.158, smooth(0.35, 0.95, nase(phi)));
const schale = (phi, y, f = 1) => {
  const v = nase(phi), yu = unten(phi), k = y < 0 ? y / yu : 0; let r = y >= 0 ? Math.sqrt(Math.max(0, 1 - (y / HH) ** 2)) : 1 - 0.115 * Math.pow(k, 2.4) * (1 - 0.35 * v); const kinn = y < 0 ? 0.105 * smooth(0.70, 1, v) * Math.pow(Math.sin(Math.PI * Math.min(1, k * 0.84)), 1.2) : 0;
  return [HA * r * f * Math.sin(phi) * (1 - 0.13 * k * k * smooth(0.45, 0.95, v)), y * f, lerp(0.141, 0.149, v) * (r + kinn) * f * Math.cos(phi) - 0.002];
};
/* Ausschnitt des Visiers: oben gerade, unten zu den Seiten ansteigend, runde Ecken */
const VB = 80 * D, visier = (t, rand = 0) => { const e = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 7)), 0.42), m = 0.006 + 0.004 * t * t; return [m + (0.046 - 0.004 * t * t + rand) * e, m - (0.054 - 0.018 * t * t + rand) * e]; };
/* bauen: g sammelt die Körper, Ursprung in der Mitte des Helms */
export function helm(g, streifen) {
  const PH = []; for (let a = -180; a <= 180; a += 5) PH.push(a * D);
  const rows = []; for (let j = 0; j <= 20; j++) rows.push(PH.map(p => schale(p, HH * Math.cos((j / 20) * Math.PI / 2)))); for (let j = 1; j <= 16; j++) rows.push(PH.map(p => schale(p, unten(p) * j / 16))); g.grid('helm', rows, 1, 3, 2);
  /* Kantengummi, darunter das Halspolster */ g.tube('gummi', PH.slice(0, -1).map(p => V3(...schale(p, unten(p), 0.992))), 0.0056, 0.6, 200, 8, 6, 1, true);
  g.grid('flock', [0.985, 0.90, 0.74, 0.60].map((f, j) => PH.map(p => { const b = schale(p, unten(p)); return [b[0] * f, b[1] + [0, -0.004, 0.002, 0.024][j], b[2] * f - (1 - f) * 0.03]; })), 0.5, 4, 1);
  /* Visier mit Sonnenstreifen, Dichtung und Drehpunkten */
  const T = []; for (let i = 0; i <= 64; i++) T.push(Math.sin((i / 32 - 1) * Math.PI / 2)); const feld = (mat, f, a, b, rand, col = 1) => { const Z = []; for (let j = 0; j <= 12; j++) Z.push(T.map(t => { const [o, u] = visier(t, rand); return schale(t * VB, lerp(o, u, lerp(a, b, j / 12)), f); })); g.grid(mat, Z, col, 3, 1); };
  feld('gummi', 1.007, 0, 1, 0.0045, 0.8); feld('streif', 1.024, 0, 0.205, 0); feld('visier', 1.024, 0.205, 1, 0);
  const ring = []; for (let i = 0; i <= 64; i++) ring.push(V3(...schale(T[i] * VB, visier(T[i], 0.001)[0], 1.022))); for (let i = 63; i > 0; i--) ring.push(V3(...schale(T[i] * VB, visier(T[i], 0.001)[1], 1.022))); g.tube('gummi', ring, 0.0019, 0.7, 260, 6, 8, 1, true);
  for (const q of [1, -1]) { const n = (f, a = 79) => V3(...schale(q * a * D, 0.006, f)); g.cyl('gummi', n(1.0), n(1.042), 0.0175, 0.0160, 0.9, 26); g.cyl('alu', n(1.042), n(1.048), 0.0070, 0.0062, 0.9, 16); }
  /* Lüftungsschlitze am Kinn und an der Stirn */ const schlitz = (a0, a1, y0, y1) => { const Z = []; for (let j = 0; j <= 4; j++) Z.push(Array.from({ length: 9 }, (_, i) => { const u = i / 4 - 1, e = Math.sqrt(1 - Math.abs(u) ** 6 * 0.92); return schale(lerp(a0, a1, i / 8) * D, (y0 + y1) / 2 + (y1 - y0) / 2 * (1 - j / 2) * e, 1.017); })); g.grid('gummi', Z, 0.35, 1, 1); };
  for (const q of [1, -1]) { schlitz(q * 5, q * 21, -0.092, -0.084); schlitz(q * 5, q * 21, -0.107, -0.099); schlitz(q * 9, q * 20, 0.083, 0.088); }
  /* Streifen von der Stirn über den Scheitel bis in den Nacken */
  for (const [x0, w] of streifen) { const Z = [], ya = 0.054, yb = -0.108; for (let j = 0; j <= 60; j++) { const s = j / 60; Z.push([-1, -0.5, 0, 0.5, 1].map(u => { const x = x0 + u * w / 2, yo = HH * Math.sqrt(1 - (x / HA) ** 2) - 1e-5, vorn = s < 0.4, y = vorn ? lerp(ya, yo, Math.sin(s / 0.4 * Math.PI / 2)) : lerp(yo, yb, 1 - Math.cos((s - 0.4) / 0.6 * Math.PI / 2)); const r = y >= 0 ? Math.sqrt(1 - (y / HH) ** 2) : 1 - 0.115 * Math.pow(y / -0.118, 2.4), a = Math.asin(clamp(x / (HA * r), -1, 1)); return schale(vorn ? a : Math.PI - a, y, 1.010); })); } g.grid('streif', Z, 1, 0.3, 2); }
}
