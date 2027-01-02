/* Bauwerke in Spielberg, Thien, Hart bei Chieming und Einbeck an ihrer echten Stelle, Maße aus den amtlichen Höhenmodellen, Ansicht nach Fotos:
   Österreichring, Schloss Spielberg, Kirchen, Altes Rathaus und Marktkirche Einbeck, Heldenburg, Wilhelmsbrücke */
import * as THREE from 'three';
import { Bau } from './island.js';
import { canvas, toTex } from './tex.js';
import { clamp, lerp, rng } from './util.js';
import { mat } from './world.js';
import { Werk, lage, kasten, dach, ringe, KIRCHEN, BURGEN, GLAS, GOLD, lungauBauen, lungauStellen, LUNGAUERSATZ } from './lungaubau.js';

const W1 = [1, 1, 1],
  WEISS = [0.98, 0.97, 0.93],
  GELB = [0.97, 0.88, 0.62],
  ROT = [0.5, 0.33, 0.27],
  BRAUN = [0.42, 0.33, 0.28],
  SCHIEFER = [0.8, 0.84, 0.9],
  PATINA = [0.4, 0.52, 0.45],
  SAND = [1, 0.98, 0.95];
const kirche = o => ({ wand: 'lbarock', farbe: WEISS, dach: BRAUN, ...o });
Object.assign(KIRCHEN, {
  spielberg: [kirche({ y: 65.6, c: [1002.4, 788.8], u: [-20, -4.5], l: 9.5, b: 5, t: 8.4, f: 16, chor: 3.5, turm: { c: [1014.3, 791.4], r: 2.2, h: 16.6, helm: 'zwiebel', k: 0.92, hf: [0.2, 0.19, 0.19], farbe: WEISS, ecken: WEISS } })],
  thien: [
    kirche({ y: -40.8, c: [-1637.5, 1415], u: [-22, 5], l: 13.5, b: 10.4, t: 12.4, f: 23.4, chor: 6, farbe: GELB, dach: [0.34, 0.32, 0.33], turm: { c: [-1620.4, 1411.6], r: 3.6, h: 30.5, helm: 'zwiebel', k: 1.5, hf: [0.19, 0.19, 0.21], farbe: GELB, ecken: WEISS } }),
    kirche({ y: -52.8, c: [-1363.4, -1906.4], u: [-5, 9], l: 6.4, b: 3.5, t: 6.6, f: 12.2, chor: 2.4, farbe: GELB, dach: ROT, turm: { c: [-1359.6, -1911.9], r: 1.5, h: 14.4, helm: 'spitz', hh: 6, hf: ROT, farbe: GELB } }),
  ],
  hart: [
    kirche({ y: 13.8, c: [-1776.6, 978], u: [-1, 0.08], l: 10, b: 4.7, t: 11, f: 17, chor: 3.4, dach: [0.4, 0.34, 0.31], turm: { c: [-1763, 976.9], r: 2.1, h: 23, helm: 'spitz', hh: 12.6, hf: [0.36, 0.37, 0.38], farbe: WEISS, ecken: [0.93, 0.88, 0.76] } }),
    kirche({ y: 14.4, c: [1633.5, 612.2], u: [-1, 0.03], l: 9, b: 4.6, t: 13.2, f: 18.8, chor: 3.4, dach: ROT, turm: { c: [1630, 605.2], r: 2.4, h: 27, helm: 'zwiebel', k: 1.34, hf: [0.17, 0.25, 0.23], farbe: WEISS, ecken: WEISS } }),
    kirche({ y: -5.4, c: [-1171.2, -2786], u: [-1, 0.02], l: 12.2, b: 7, t: 13.6, f: 18.6, chor: 6, dach: [0.44, 0.34, 0.3], turm: { c: [-1157.6, -2785.6], r: 1.9, h: 21, helm: 'zwiebel', k: 1.05, hf: [0.2, 0.27, 0.25], farbe: WEISS, ecken: WEISS } }),
    kirche({ y: 7.5, c: [-2522.6, -616], u: [-13, -1], l: 6.6, b: 3.8, t: 9, f: 14.2, chor: 2.6, dach: BRAUN, turm: { c: [-2516.2, -614.4], r: 1.3, h: 17.4, helm: 'spitz', hh: 5.4, hf: BRAUN, farbe: WEISS } }),
  ],
  einbeck: [
    { y: -18, c: [670.8, -309.6], u: [-27, -8.5], l: 14.2, b: 9.8, t: 11.6, f: 23.4, achse: 5.6, wand: 'esandgotik', glatt: 'estein', farbe: SAND, giebel: 'eputz', gf: [0.96, 0.88, 0.72], pfeiler: 1, dach: [0.72, 0.86, 0.79], quer: [[-26, -14, -11.5, 11, 19, 26]], turm: { c: [690.4, -303.6], r: 4.5, h: 41, helm: 'haube', okt: 8, k: 0.98, hf: PATINA, farbe: SAND } },
    { y: -16.6, c: [586, 5.4], u: [-1, -0.03], l: 15, b: 10.6, t: 18.2, f: 31, achse: 5.2, wand: 'esandgotik', glatt: 'estein', farbe: SAND, giebel: 'estein', pfeiler: 1, dach: [0.44, 0.33, 0.29], quer: [[-19, -13, -10.5, 15, 19.5, 25.5], [14, 21, -12.5, 10, 19.5, 26], [22, 31.5, -18.5, 14.5, 19.5, 26]], chorbau: [31.5, 45, -10, 4, 17, 24.4], turm: { c: [605.6, 9], r: 4.4, h: 31, helm: 'haube', okt: 4.5, k: 0.86, hf: [0.27, 0.3, 0.32], farbe: SAND } },
    { y: -23, c: [-2545.6, -2648.2], u: [19, -5], l: 10.4, b: 7.2, t: 9.6, f: 16.4, wand: 'esandgotik', glatt: 'estein', farbe: SAND, giebel: 'estein', dach: ROT, turm: { c: [-2559.4, -2644.8], r: 3.4, h: 17, helm: 'haube', k: 0.62, hf: [0.3, 0.33, 0.37], farbe: SAND } },
  ],
});
const PUTZ = [0.96, 0.94, 0.88],
  BUR = [1.02, 0.95, 0.8];
Object.assign(BURGEN, {
  spielberg: [{ y: 7, B: [
    [[-610.4, -562], [-8, -32], 17, 4.5, 12.6, 19.6, 'walm', 'lburgputz', PUTZ],
    [[-628.6, -558.6], [-9, -32], 17, 4.5, 12.6, 19.6, 'walm', 'lburgputz', PUTZ],
    [[-616.4, -546.8], [-21, 6], 11, 4.4, 12.6, 19, 'walm', 'lburgputz', PUTZ],
    [[-622.6, -573.2], [-21, 5], 11.4, 4.4, 12.6, 19.8, 'walm', 'lburgputz', PUTZ],
    [[-623.4, -571.4], [1, 0], 1.3, 1.3, 23, 27.4, 'zelt', 'lburgputz', PUTZ],
  ] }],
  einbeck: [{ y: -20.9, B: [
    [[-2523, -2336.5], [-36, -4], 18.5, 1, 37, 37, 'ruine', 'ebruch', BUR],
    [[-2504, -2338.5], [1, 0], 5, 4.6, 36, 36, 'ruine', 'ebruch', BUR],
    [[-2538.5, -2356], [-1, -34], 17, 0.9, 29.5, 29.5, 'ruine', 'ebruch', BUR],
    [[-2535, -2373.6], [1, 0], 8.4, 4, 31, 31, 'ruine', 'ebruch', BUR],
    [[-2512, -2379.5], [-30, 1], 15, 0.9, 27.6, 27.6, 'ruine', 'ebruch', BUR],
    [[-2550.5, -2352], [-4, -60], 32, 0.8, 22.6, 22.6, 'ruine', 'ebruch', BUR],
    [[-2497.5, -2401], [-3, -20], 11, 4.6, 19, 23.6, 'sattel', 'ebruch', BUR],
  ] }],
});
Object.assign(LUNGAUERSATZ, {
  spielberg: [[1001.3, 787.8], [-619.9, -559.9]],
  thien: [[-1635.9, 1415.4], [-1363.9, -1907.2]],
  hart: [[1629.5, 605.7], [-1778.6, 976.8], [-1764.2, 976.7], [1633.3, 612.2], [-1174.1, -2783.3], [-2523.4, -615.1]],
  einbeck: [[675.1, -308.5], [573.1, 3.7], [-2547.4, -2648.1], [648.1, -343.5]],
});

/* ---------- Österreichring mit dem Stand von 1995 ---------- */
const malen = (b, h, f) => {
  const c = canvas(b, h);
  f(c.getContext('2d'), rng(b * 7 + h));
  return toTex(c, { aniso: 8 });
};
let CURB = null,
  VOLK = null,
  BRETT = null;
const ringflaeche = (w, tex, weit, cb) => {
  const b = new Bau();
  cb((a, c, d, e, U) => {
    for (const [p, u] of [[a, 0], [c, 1], [d, 2], [a, 0], [d, 2], [e, 3]]) {
      b.p.push(...p);
      b.n.push(0, 1, 0);
      b.u.push(...U[u]);
      b.c.push(1, 1, 1);
    }
  });
  if (!b.p.length) return;
  const m = new THREE.Mesh(b.geo(), mat(['VFARBE'], { map: tex }, { side: THREE.DoubleSide }));
  m.userData.weit = weit;
  w.addMesh(m);
};
/* Krümmung geglättet, Abstand der Leitplanken je Seite: in Kurven außen weit mit Kiesbett */
export const ringMass = st => {
  if (st.ringM) return st.ringM;
  const n = st.n,
    K = new Float32Array(n),
    A = [new Float32Array(n), new Float32Array(n)];
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let j = -12; j <= 12; j++) s += st.k[clamp(i + j, 0, n - 1)];
    K[i] = s / 25;
  }
  for (const [q, s] of [[0, 1], [1, -1]])
    for (let i = 0; i < n; i++) {
      let g = 0;
      for (let j = -70; j <= 50; j += 5) g = Math.max(g, -K[clamp(i + j, 0, n - 1)] * s);
      A[q][i] = 4.2 + clamp((g - 0.004) / 0.012, 0, 1) * 13;
    }
  for (const a of A) {
    const b = a.slice();
    for (let i = 0; i < n; i++) {
      let s = 0;
      for (let j = -24; j <= 24; j += 2) s += b[clamp(i + j, 0, n - 1)];
      a[i] = s / 25;
    }
  }
  return (st.ringM = { K, A });
};
const ring = w => {
  const st = w.st,
    { K, A } = ringMass(st),
    n = st.n,
    Q = (i, d, h) => {
      const x = st.x[i] + Math.cos(st.h[i]) * d,
        z = st.z[i] - Math.sin(st.h[i]) * d;
      return [x, st.height(x, z, i) + h, z];
    };
  CURB ??= malen(64, 256, (g, R) => {
    for (let y = 0; y < 4; y++) {
      g.fillStyle = y % 2 ? '#b8231c' : '#e9e7e0';
      g.fillRect(0, y * 64, 64, 64);
    }
    for (let i = 0; i < 500; i++) {
      g.fillStyle = `rgba(20,20,20,${R() * 0.14})`;
      g.fillRect(R() * 64, R() * 256, 3, 9);
    }
  });
  const weiss = malen(8, 8, g => ((g.fillStyle = '#dcdad2'), g.fillRect(0, 0, 8, 8))),
    kies = malen(256, 256, (g, R) => {
      g.fillStyle = '#9a8f7e';
      g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 5200; i++) {
        const v = R.range(0.7, 1.25);
        g.fillStyle = `rgb(${158 * v},${146 * v},${126 * v})`;
        g.fillRect(R() * 256, R() * 256, 3, 3);
      }
    });
  ringflaeche(w, CURB, 420, f => {
    for (let i = 4; i < n - 6; i += 2)
      for (const s of [1, -1]) {
        const innen = K[i] * s > 0.006,
          aus = -K[clamp(i - 26, 0, n - 1)] * s > 0.009;
        if (!innen && !aus) continue;
        const D = [-0.15, 0.4, 0.95].map(d => s * (st.hw[i] + d)),
          H = [0.05, 0.1, 0.12];
        for (const t of [0, 1]) f(Q(i, D[t], H[t]), Q(i, D[t + 1], H[t + 1]), Q(i + 2, D[t + 1], H[t + 1]), Q(i + 2, D[t], H[t]), [[t / 2, i / 8], [t / 2 + 0.5, i / 8], [t / 2 + 0.5, (i + 2) / 8], [t / 2, (i + 2) / 8]]);
      }
  });
  ringflaeche(w, weiss, 420, f => {
    for (let i = 4; i < n - 6; i += 2)
      for (const s of [1, -1]) {
        const a = s * (st.hw[i] - 0.45),
          b = s * (st.hw[i] - 0.3);
        f(Q(i, a, 0.025), Q(i, b, 0.025), Q(i + 2, b, 0.025), Q(i + 2, a, 0.025), [[0, 0], [1, 0], [1, 1], [0, 1]]);
      }
  });
  /* Kiesbetten außen in den Kurven */
  ringflaeche(w, kies, 700, f => {
    for (let i = 4; i < n - 8; i += 4)
      for (const [q, s] of [[0, 1], [1, -1]]) {
        const a = [i, i + 4].map(j => Math.max(0, A[q][j] - 9.5));
        if (a[0] + a[1] < 0.6) continue;
        for (let k = 0; k < 4; k++) {
          const d = (j, t) => s * (st.hw[j] + 3.4 + a[j === i ? 0 : 1] * t * 1.15),
            p = [Q(i, d(i, k / 4), 0.05), Q(i, d(i, (k + 1) / 4), 0.05), Q(i + 4, d(i + 4, (k + 1) / 4), 0.05), Q(i + 4, d(i + 4, k / 4), 0.05)];
          f(...p, p.map(v => [v[0] / 3, v[2] / 3]));
        }
      }
  });
  /* Tribüne und Boxen an der Zielgeraden, Tafelbrücke */
  VOLK ??= malen(512, 128, (g, R) => {
    g.fillStyle = '#6d6a64';
    g.fillRect(0, 0, 512, 128);
    for (let y = 0; y < 2; y++)
      for (let x = 0; x < 34; x++) {
        if (R() < 0.13) continue;
        const a = x * 15 + R() * 5,
          b = y * 64 + 12 + R() * 6;
        g.fillStyle = R.pick(['#b3322a', '#e6e2d6', '#2f4f86', '#d8b13a', '#3e6b45', '#8a8580', '#c9663a', '#2b2b30', '#e9e9ea']);
        g.fillRect(a, b + 14, 12, 34);
        g.fillStyle = R.pick(['#d9a98a', '#c48f6c', '#e3bb9f']);
        g.beginPath();
        g.arc(a + 6, b + 8, 6, 0, 7);
        g.fill();
      }
  });
  BRETT ??= malen(1024, 128, g => {
    g.fillStyle = '#f3f1ea';
    g.fillRect(0, 0, 1024, 128);
    g.fillStyle = '#b3201d';
    g.fillRect(0, 0, 1024, 14);
    g.fillRect(0, 114, 1024, 14);
    g.fillStyle = '#1b1c20';
    g.font = 'bold 84px Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('ÖSTERREICHRING', 512, 68, 960);
  });
  const W = new Werk(),
    BETON = [0.74, 0.73, 0.7],
    i0 = 30,
    i1 = 196,
    mi = (i0 + i1) >> 1,
    hx = Math.sin(st.h[mi]),
    hz = Math.cos(st.h[mi]),
    /* u längs der Fahrt, v nach links; Tribüne liegt südlich (links), Boxen nördlich */
    L = s => {
      const d = s * (st.hw[mi] + 21);
      return lage(st.x[mi] + Math.cos(st.h[mi]) * d, st.z[mi] - Math.sin(st.h[mi]) * d, hx, hz);
    },
    nord = Math.sign(-Math.sin(st.h[mi])) || 1;
  {
    const P = L(-nord),
      o = Math.sign((P(0, 1, 0)[0] - P(0, 0, 0)[0]) * (P(0, 0, 0)[0] - st.x[mi]) + (P(0, 1, 0)[2] - P(0, 0, 0)[2]) * (P(0, 0, 0)[2] - st.z[mi])),
      l = 76,
      y = Math.min(...[-l, 0, l].map(u => st.height(P(u, 0, 0)[0], P(u, 0, 0)[2], -1))),
      N = 13,
      volk = new Bau();
    for (let k = 0; k < N; k++) {
      const v0 = o * (-9 + k * 1.15),
        v1 = o * (-9 + (k + 1) * 1.15),
        h = y + 1.4 + k * 0.62;
      W.vier('lbeton', P(-l, v0, h - 0.62), P(l, v0, h - 0.62), P(l, v0, h), P(-l, v0, h), P.r(0, -o), BETON, [0, 0, l / 1.2, 0.3]);
      W.vier('lbeton', P(-l, v0, h), P(l, v0, h), P(l, v1, h), P(-l, v1, h), [0, 1, 0], BETON.map(v => v * 0.9), [0, 0, l / 1.2, 0.5]);
      for (let a = -l + 1; a < l - 8; a += 8) {
        if ((a + l) % 40 > 33) continue;
        const E = [P(a, v0 + o * 0.6, h), P(a + 7.6, v0 + o * 0.6, h), P(a + 7.6, v0 + o * 0.6, h + 1.15), P(a, v0 + o * 0.6, h + 1.15)],
          u0 = ((a * 13 + k * 97) % 7) / 7,
          t = (k + Math.round(a / 8)) % 2 ? 0 : 0.5;
        for (const [p, u] of [[0, [u0, t]], [1, [u0 + 0.5, t]], [2, [u0 + 0.5, t + 0.5]], [0, [u0, t]], [2, [u0 + 0.5, t + 0.5]], [3, [u0, t + 0.5]]]) {
          volk.p.push(...E[p]);
          volk.n.push(...P.r(0, -o, 0.4));
          volk.u.push(...u);
          volk.c.push(1, 1, 1);
        }
      }
    }
    const hi = y + 1.4 + N * 0.62,
      v9 = o * (-9 + N * 1.15);
    W.vier('lbeton', P(-l, v9, y - 1), P(l, v9, y - 1), P(l, v9, hi + 5.4), P(-l, v9, hi + 5.4), P.r(0, o), BETON, [0, 0, l / 1.2, 5]);
    for (const s of [-1, 1]) W.drei('lbeton', P(s * l, -9 * o, y - 1), P(s * l, v9, y - 1), P(s * l, v9, hi), P.r(s, 0), BETON, [[0, 0], [6, 0], [6, 4]]);
    for (const [h, n] of [[0, 1], [-0.35, -1]]) W.vier('lbeton', P(-l, -6 * o, hi + 6.6 + h), P(l, -6 * o, hi + 6.6 + h), P(l, v9 + o, hi + 5 + h), P(-l, v9 + o, hi + 5 + h), [0, n, 0], [1, 1.01, 1.03].map(v => (n < 0 ? v * 0.5 : v)), [0, 0, l / 1.6, 5]);
    for (let u = -l + 2; u <= l; u += 12) W.topf('glatt').stab(P(u, 0, y + 5), P(u, 0, hi + 6), 0.14, [0.6, 0.62, 0.63]);
    const m = new THREE.Mesh(volk.geo(), mat(['VFARBE'], { map: VOLK }, { side: THREE.DoubleSide }));
    m.userData.weit = 900;
    w.addMesh(m);
  }
  {
    const P = L(nord),
      o = Math.sign((P(0, 1, 0)[0] - P(0, 0, 0)[0]) * (P(0, 0, 0)[0] - st.x[mi]) + (P(0, 1, 0)[2] - P(0, 0, 0)[2]) * (P(0, 0, 0)[2] - st.z[mi])),
      l = 84,
      y = Math.min(...[-l, 0, l].map(u => st.height(P(u, 6 * o, 0)[0], P(u, 6 * o, 0)[2], -1))),
      a = Math.min(2 * o, 12 * o),
      b = Math.max(2 * o, 12 * o);
    kasten(W, P, [-l, l, a, b], y - 1, y, y + 3.8, 'glatt', WEISS, 1, 1, 'glatt');
    kasten(W, P, [-l, l, a, b], y + 3.8, y + 3.8, y + 7.2, 'ehaus', WEISS, 3.4, 3.4);
    kasten(W, P, [-l - 0.5, l + 0.5, a - 0.9, b + 0.9], y + 7.2, y + 7.2, y + 7.6, 'glatt', [0.66, 0.67, 0.68], 1, 1);
    const v = 2 * o - o * 0.05;
    for (let u = -l + 2; u < l - 4; u += 6) W.vier('glatt', P(u, v, y), P(u + 4.6, v, y), P(u + 4.6, v, y + 3), P(u, v, y + 3), P.r(0, -o), (u / 6) % 3 < 1 ? [0.13, 0.14, 0.15] : [0.66, 0.2, 0.18]);
    W.vier('glatt', P(-l, -11 * o, y + 0.05), P(l, -11 * o, y + 0.05), P(l, 2 * o, y + 0.05), P(-l, 2 * o, y + 0.05), [0, 1, 0], [0.4, 0.4, 0.41]);
  }
  {
    const i = 120,
      P = lage(st.x[i], st.z[i], Math.sin(st.h[i]), Math.cos(st.h[i])),
      y = st.y[i],
      b = st.hw[i] + 3;
    for (const s of [-1, 1]) kasten(W, P, [-0.5, 0.5, s * b - 0.5, s * b + 0.5], y - 1.5, y - 1.5, y + 7, 'glatt', [0.72, 0.16, 0.14], 1, 1, 'glatt');
    kasten(W, P, [-0.45, 0.45, -b, b], y + 5.8, y + 5.8, y + 8, 'glatt', WEISS, 1, 1, 'glatt');
    for (const s of [-1, 1]) {
      const c = new Bau(),
        E = [P(s * 0.5, -b + 0.8, y + 5.95), P(s * 0.5, b - 0.8, y + 5.95), P(s * 0.5, b - 0.8, y + 7.85), P(s * 0.5, -b + 0.8, y + 7.85)],
        n = P.r(s, 0),
        re = (E[1][0] - E[0][0]) * n[2] - (E[1][2] - E[0][2]) * n[0] > 0;
      for (const [p, u, v] of [[0, 0, 0], [1, 1, 0], [2, 1, 1], [0, 0, 0], [2, 1, 1], [3, 0, 1]]) {
        c.p.push(...E[p]);
        c.n.push(...n);
        c.u.push(re ? u : 1 - u, v);
        c.c.push(1, 1, 1);
      }
      const m = new THREE.Mesh(c.geo(), mat(['VFARBE'], { map: BRETT }, { side: THREE.DoubleSide }));
      m.userData.weit = 900;
      w.addMesh(m);
    }
  }
  W.setzen(w, 2200);
};

/* ---------- Altes Rathaus Einbeck: drei Vorbauten mit spitzen Helmen, Eulenspiegelbrunnen ---------- */
const RAT = { c: [648, -341], u: [-32.1, -9.3], y: -18.2 },
  BRUNNEN = [641.6, -317.6];
const VORBAU = [[9, 3.05, 4.3, 18.8], [-0.1, 1.65, 3, 16.6], [-4.4, 2.5, 3.4, 16.4]];
const rathaus = w => {
  const W = new Werk(),
    P = lage(...RAT.c, ...RAT.u),
    { y } = RAT,
    l = 16.7,
    b = 6.7,
    MOOS = [0.62, 0.58, 0.42],
    HOLZ = [0.3, 0.22, 0.18];
  kasten(W, P, [-l, l, -b, b], y - 1.2, y + 0.9, y + 7.3, 'eputz', [0.97, 0.94, 0.86], 0, 0, 'estein');
  kasten(W, P, [-l - 0.3, l + 0.3, -b - 0.3, b + 0.3], y + 7.3, y + 7.3, y + 10.6, 'ezier', W1, 4.4, 3.3);
  dach(W, P, [-l, l, -b, b], y + 10.6, y + 20, 'sattel', MOOS, 'enackt', W1, 0.8);
  kasten(W, P, [-l, -l + 9, -15.5, -b], y - 1.2, y - 1.2, y + 8.4, 'efach', W1, 3, 3);
  /* Sandsteinfenster */
  for (const s of [1, -1])
    for (const u of s > 0 ? [-13.6, -8.6, 3.6, 14] : [-4, 2, 8, 14]) {
      const q = (d, e, t) => P(u + d, s * (b + t), y + e);
      W.vier('glatt', q(-1.1, 2.3, 0.05), q(1.1, 2.3, 0.05), q(1.1, 6.2, 0.05), q(-1.1, 6.2, 0.05), P.r(0, s), [0.52, 0.3, 0.25]);
      for (const a of [-0.5, 0.5]) for (const [e, h] of [[2.55, 2], [4.75, 1.2]]) W.vier('glatt', q(a - 0.36, e, 0.09), q(a + 0.36, e, 0.09), q(a + 0.36, e + h, 0.09), q(a - 0.36, e + h, 0.09), P.r(0, s), GLAS);
    }
  /* Gauben */
  for (const u of [-11, -3.5, 4, 11.5])
    for (const s of [1, -1]) {
      const v = s * 3.6,
        h = y + 10.6 + ((b - 3.6) / b) * 9.4;
      kasten(W, P, [u - 0.55, u + 0.55, v - 0.5, v + 0.5], h - 1, h - 0.4, h + 1.2, 'glatt', HOLZ, 1, 1, 'glatt');
      W.vier('glatt', P(u - 0.3, v + s * 0.53, h + 0.2), P(u + 0.3, v + s * 0.53, h + 0.2), P(u + 0.3, v + s * 0.53, h + 0.95), P(u - 0.3, v + s * 0.53, h + 0.95), P.r(0, s), [0.9, 0.89, 0.86]);
      dach(W, P, [u - 0.55, u + 0.55, v - 0.5, v + 0.5], h + 1.2, h + 2.8, 'zelt', MOOS, 0, 0, 0.3);
    }
  VORBAU.forEach(([u, r, t, H], k) => {
    const R = [u - r, u + r, b - 0.4, b + t],
      m = b + t - r,
      rot = [0.95, 0.8, 0.74];
    kasten(W, P, R, y - 1.2, y - 1.2, y + 2.5, 'estein', rot, 0, 0, 'estein');
    if (k === 1) {
      /* offene Laube über der Freitreppe */
      for (const s of [-1, 1]) kasten(W, P, [u + s * (r - 0.2) - 0.18, u + s * (r - 0.2) + 0.18, b + t - 0.4, b + t], y + 2.5, y + 2.5, y + 5.9, 'glatt', HOLZ, 1, 1, 'glatt');
      W.vier('glatt', P(u - r, b + 0.1, y + 2.5), P(u + r, b + 0.1, y + 2.5), P(u + r, b + 0.1, y + 5.6), P(u - r, b + 0.1, y + 5.6), P.r(0, 1), [0.2, 0.15, 0.13]);
      for (let i = 0; i < 7; i++) kasten(W, P, [u + r + i * 0.42, u + r + (i + 1) * 0.42, b + 0.1, b + t - 0.3], y - 1, y - 1, y + 2.4 - i * 0.34, 'estein', rot, 0, 0, 'estein');
    } else kasten(W, P, R, y + 2.5, y + 2.5, y + 5.9, 'ezier', W1, 4.4, 3.4);
    dach(W, P, [u - r, u + r, m - r, m + r], y + 5.9, y + 8.6, 'zelt', SCHIEFER, 0, 0, 0.55, 'eschiefer');
    const S = P(u, m, 0);
    ringe(W, [S[0], y + 6.9, S[2]], [[r * 0.62, 0], [r * 0.42, 1.6], [r * 0.3, 4], [r * 0.15, (H - 6.9) * 0.72], [0.05, H - 6.9]], 8, SCHIEFER, 'eschiefer', 0.5);
    ringe(W, [S[0], y + H, S[2]], [[0.04, -0.1], [0.2, 0.1], [0.2, 0.3], [0.03, 1.2]], 6, GOLD);
  });
  /* Brunnen mit achteckigem Becken und Figur */
  const g = w.st.height(...BRUNNEN, -1),
    S = [BRUNNEN[0], g, BRUNNEN[1]],
    f = [0.72, 0.68, 0.61];
  ringe(W, S, [[4.1, -0.5], [4.1, 0.14], [3.6, 0.14]], 8, [0.5, 0.36, 0.32], 'glatt', 0.5);
  ringe(W, S, [[3.4, 0.1], [3.45, 1.15], [3.05, 1.15], [3.05, 0.85], [0.05, 0.85]], 8, f, 'glatt', 0.5);
  ringe(W, S, [[0.72, 0.8], [0.68, 3.1], [0.95, 3.2], [0.95, 3.5], [0.5, 3.7], [0.36, 4.1], [0.42, 4.9], [0.34, 5.5], [0.2, 5.6], [0.24, 5.9], [0.05, 6.1]], 8, [0.56, 0.54, 0.48], 'glatt', 0.5);
  W.setzen(w, 1800);
};

/* ---------- Wilhelmsbrücke: gewölbte Steinbrücke unter der Fahrbahn ---------- */
const WILHELM = { k: 'e2', bogen: 7.2, pfeiler: 2.6 };
const steinbruecke = w => {
  const st = w.st,
    [a, b] = st.steinbr,
    W = new Werk(),
    f = [0.96, 0.92, 0.86],
    Q = (s, d, y) => {
      const i = clamp(Math.floor(s), 0, st.n - 2),
        t = s - i,
        h = lerp(st.h[i], st.h[i + 1], t);
      return [lerp(st.x[i], st.x[i + 1], t) + Math.cos(h) * d, y, lerp(st.z[i], st.z[i + 1], t) - Math.sin(h) * d];
    },
    oben = s => lerp(st.y[Math.floor(s)], st.y[Math.min(st.n - 1, Math.floor(s) + 1)], s % 1),
    /* Boden neben der Brücke, Karte ohne Fahrbahn */
    tief = s => Math.min(...[-7, 7].map(d => { const p = Q(s, d * 1.3, 0); return st.nick.hoehe(p[0], p[2]); })) - 1,
    teil = 2 * WILHELM.bogen + WILHELM.pfeiler,
    n = Math.max(1, Math.round((b - a - 6) / teil)),
    s0 = (a + b) / 2 - (n * teil) / 2,
    unten = s => {
      const u = (s - s0) / teil,
        k = Math.floor(u);
      if (k < 0 || k >= n) return null;
      const d = (u - k - 0.5) * teil;
      if (Math.abs(d) >= WILHELM.bogen) return null;
      const y = oben(s) - 1.1 - WILHELM.bogen * (1 - Math.sqrt(1 - (d / WILHELM.bogen) ** 2));
      return y > tief(s) ? y : null;
    },
    hb = st.hw[(a + b) >> 1] + 0.75;
  for (let s = a; s < b; s += 0.8) {
    const e = Math.min(b, s + 0.8),
      m = (s + e) / 2,
      [u0, u1, um] = [unten(s), unten(e), unten(m)],
      g = [tief(s), tief(e)],
      y0 = um === null ? g[0] : (u0 ?? g[0]),
      y1 = um === null ? g[1] : (u1 ?? g[1]);
    for (const S of [1, -1]) {
      const aus = [Math.cos(st.h[Math.floor(s)]) * S, 0, -Math.sin(st.h[Math.floor(s)]) * S],
        p = (q, d, y) => Q(q, S * d, y),
        uv = (q, y) => [q / 2.4, y / 2.4],
        o0 = oben(s) + 1,
        o1 = oben(e) + 1,
        V = (A, B, C, D, n, U) => {
          W.drei('estein', A, B, C, n, f, [U[0], U[1], U[2]]);
          W.drei('estein', A, C, D, n, f, [U[0], U[2], U[3]]);
        };
      V(p(s, hb + 0.35, y0), p(e, hb + 0.35, y1), p(e, hb + 0.35, o1), p(s, hb + 0.35, o0), aus, [uv(s, y0), uv(e, y1), uv(e, o1), uv(s, o0)]);
      V(p(s, hb, o0 - 1.3), p(e, hb, o1 - 1.3), p(e, hb, o1), p(s, hb, o0), aus.map(v => -v), [uv(s, o0 - 1.3), uv(e, o1 - 1.3), uv(e, o1), uv(s, o0)]);
      V(p(s, hb - 0.06, o0), p(e, hb - 0.06, o1), p(e, hb + 0.45, o1), p(s, hb + 0.45, o0), [0, 1, 0], [uv(s, 0), uv(e, 0), uv(e, 0.5), uv(s, 0.5)]);
    }
    if (um !== null && u0 !== null && u1 !== null) {
      const A = [Q(s, -hb - 0.35, u0), Q(s, hb + 0.35, u0), Q(e, hb + 0.35, u1), Q(e, -hb - 0.35, u1)];
      W.vier('estein', ...A, [0, -1, 0], f.map(v => v * 0.6), [0, s / 2.4, 4, e / 2.4]);
    }
  }
  W.setzen(w, 1800);
};

/* Straßentafel am Start in Spielberg */
let TAFEL = null;
const tafel = w => {
  TAFEL ??= malen(512, 128, g => {
    g.fillStyle = '#f2f1ec';
    g.fillRect(0, 0, 512, 128);
    g.fillStyle = '#1d3f86';
    g.fillRect(8, 8, 496, 112);
    g.fillStyle = '#f2f1ec';
    g.font = 'bold 62px Arial, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('Ennstalerstraße', 256, 68, 470);
  });
  const st = w.st,
    i = st.start + 16,
    d = -(st.hw[i] + 2.2),
    P = lage(st.x[i] + Math.cos(st.h[i]) * d, st.z[i] - Math.sin(st.h[i]) * d, Math.sin(st.h[i]), Math.cos(st.h[i])),
    y = st.height(P(0, 0, 0)[0], P(0, 0, 0)[2], -1),
    W = new Werk(),
    b = new Bau();
  for (const v of [-0.62, 0.62]) W.topf('glatt').stab(P(0, v, y - 0.4), P(0, v, y + 2.55), 0.035, [0.6, 0.61, 0.62]);
  for (const s of [-1, 1]) {
    const E = [P(s * 0.05, -0.75, y + 2.15), P(s * 0.05, 0.75, y + 2.15), P(s * 0.05, 0.75, y + 2.53), P(s * 0.05, -0.75, y + 2.53)],
      n = P.r(s, 0),
      re = (E[1][0] - E[0][0]) * n[2] - (E[1][2] - E[0][2]) * n[0] > 0;
    for (const [p, u, v] of [[0, 0, 0], [1, 1, 0], [2, 1, 1], [0, 0, 0], [2, 1, 1], [3, 0, 1]]) {
      b.p.push(...E[p]);
      b.n.push(...n);
      b.u.push(re ? u : 1 - u, v);
      b.c.push(1, 1, 1);
    }
  }
  const m = new THREE.Mesh(b.geo(), mat(['VFARBE'], { map: TAFEL }, { side: THREE.DoubleSide }));
  m.userData.weit = 260;
  w.addMesh(m);
  W.setzen(w, 260);
};

/* Hindernisse schon beim Aufbau der Etappe */
export const vierStellen = (st, mark) => {
  lungauStellen(st, mark);
  const s = (a, c, y, h) => st.waende.push({ t: 's', ax: a[0], az: a[1], bx: c[0], bz: c[1], y, h, hard: 1 });
  if (st.nick.name === 'einbeck') {
    const P = lage(...RAT.c, ...RAT.u),
      e = (u, v) => [P(u, v, 0)[0], P(u, v, 0)[2]];
    for (const [u0, u1, v0, v1] of [[-16.7, 16.7, -6.7, 6.7], ...VORBAU.map(([u, r, t]) => [u - r, u + r, 6, 6.7 + t])]) {
      const E = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(q => e(...q));
      E.forEach((a, i) => s(a, E[(i + 1) & 3], RAT.y - 2, 12));
    }
    for (let u = -16; u < 17; u += 3) for (const v of [-5, 0, 5, 9]) mark(...e(u, v), 2.4);
    const B = [0, 1, 2, 3, 4, 5, 6, 7].map(k => [BRUNNEN[0] + Math.cos(k * 0.7854 + 0.39) * 3.6, BRUNNEN[1] + Math.sin(k * 0.7854 + 0.39) * 3.6]);
    B.forEach((a, i) => s(a, B[(i + 1) & 7], RAT.y - 1, 4));
    mark(...BRUNNEN, 5);
    /* Marktplatz ohne Sträucher */
    for (const q of [[640, -310], [628, -318], [618, -322], [606, -328], [596, -332], [652, -318], [630, -326], [616, -330], [590, -326]]) if (st.distAt(...q) > 0) mark(...q, 6);
  }
  if (st.steinbr) {
    const [a, b] = st.steinbr;
    for (let i = a; i < b; i += 4) {
      const j = Math.min(b, i + 4),
        q = (i, d) => [st.x[i] + Math.cos(st.h[i]) * d, st.z[i] - Math.sin(st.h[i]) * d];
      for (const S of [-1, 1]) s(q(i, S * (st.hw[i] + 0.7)), q(j, S * (st.hw[j] + 0.7)), st.y[i] - 1, 2.1);
    }
  }
};
export const vierBauen = w => {
  lungauBauen(w);
  const { st } = w;
  if (st.nick.name === 'einbeck') rathaus(w);
  if (st.steinbr) steinbruecke(w);
  if (st.geo?.e?.ring) ring(w);
  if (st.def.geo === 's1' && st.nick.name === 'spielberg') tafel(w);
};
