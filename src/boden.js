/* Bodenkontakt: Hausgrundrisse, Hangneigung und Stützen offener Dächer */
import { lerp } from './util.js';

const Z = 16;
const innen = (P, x, z) => {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][2] > z !== P[j][2] > z && x < ((P[j][0] - P[i][0]) * (z - P[i][2])) / (P[j][2] - P[i][2]) + P[i][0]) c = !c;
  return c;
};
/* Dachflächen nach Feldern von 16 m */
const feld = st => {
  if (st.dachfeld) return st.dachfeld;
  const M = (st.dachfeld = new Map());
  for (const h of st.haeuser)
    for (const f of h.f) {
      if (!f.dach) continue;
      let a = 1e9,
        b = -1e9,
        c = 1e9,
        d = -1e9,
        lo = 1e9,
        hi = -1e9;
      for (const [x, y, z] of f.P) {
        a = Math.min(a, x);
        b = Math.max(b, x);
        c = Math.min(c, z);
        d = Math.max(d, z);
        lo = Math.min(lo, y);
        hi = Math.max(hi, y);
      }
      const o = { h, f, lo, hi };
      for (let i = Math.floor(a / Z); i <= Math.floor(b / Z); i++)
        for (let j = Math.floor(c / Z); j <= Math.floor(d / Z); j++) {
          const k = i + ',' + j;
          M.has(k) || M.set(k, []);
          M.get(k).push(o);
        }
    }
  return M;
};
/* Dachflächen über einem Punkt */
export const daecher = (st, x, z) => (feld(st).get(Math.floor(x / Z) + ',' + Math.floor(z / Z)) || []).filter(o => innen(o.f.P, x, z));
const KREUZ = [
  [0, 0],
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
export const imHaus = (st, x, z, r = 0.4) => !!st.haeuser && KREUZ.some(([a, b]) => daecher(st, x + a * r, z + b * r).length);
/* Gefälle des Bodens über die Breite 2r */
export const hang = (st, x, z, r) => [(st.height(x + r, z, -1) - st.height(x - r, z, -1)) / (2 * r), (st.height(x, z + r, -1) - st.height(x, z - r, -1)) / (2 * r)];

/* Offene Dächer (Unterstände, Carports, Vordächer) stehen auf Pfosten entlang der Traufe */
export const stuetzen = (st, clear, mark) => {
  st.pfosten = [];
  for (const h of st.haeuser) {
    if (h.f.some(f => !f.dach) || st.distAt(h.x, h.z) > 420) continue;
    const K = new Map(),
      nr = p => Math.round(p[0] * 10) + ',' + Math.round(p[2] * 10);
    for (const f of h.f)
      f.P.forEach((p, i) => {
        const q = f.P[(i + 1) % f.P.length],
          a = nr(p),
          b = nr(q),
          k = a < b ? a + '|' + b : b + '|' + a;
        if (a !== b) K.set(k, K.has(k) ? 0 : [p, q]);
      });
    h.rand = [...K.values()].filter(Boolean);
    const L = [],
      setz = (p, q, t, l) => {
        let x = lerp(p[0], q[0], t),
          z = lerp(p[2], q[2], t),
          y = lerp(p[1], q[1], t);
        // von der Kante nach innen rücken
        const nx = (q[2] - p[2]) / l,
          nz = (p[0] - q[0]) / l,
          s = daecher(st, x + nx * 0.4, z + nz * 0.4).some(o => o.h === h) ? 1 : -1,
          ex = (q[0] - p[0]) / l,
          ez = (q[2] - p[2]) / l,
          e = t < 0.01 ? 0.25 : t > 0.99 ? -0.25 : 0;
        x += nx * s * 0.25 + ex * e;
        z += nz * s * 0.25 + ez * e;
        if (L.some(o => Math.hypot(o[0] - x, o[1] - z) < 1.9) || !clear(x, z, 0.6)) return;
        const g = st.height(x, z, -1);
        if (y - g < 1.4 || y - g > 16) return;
        // am Nachbarhaus angebaut: dort trägt die Wand
        if (daecher(st, x, z).some(o => o.h !== h && o.h.f.some(f => !f.dach) && o.hi > y - 0.5)) return;
        L.push([x, z, g - 0.3, y - 0.05]);
      };
    for (const [p, q] of h.rand) {
      const l = Math.hypot(q[0] - p[0], q[2] - p[2]);
      if (l < 0.6) continue;
      const m = Math.max(1, Math.round(l / 5));
      for (let i = 0; i <= m; i++) setz(p, q, i / m, l);
    }
    h.pf = L;
    for (const [x, z, a, b] of L) {
      st.pfosten.push({ t: 'c', x, z, y: a, r: 0.12, h: b - a, hard: 1, m: Infinity });
      mark(x, z, 0.5);
    }
  }
};
