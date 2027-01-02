/* Höfe, Häuser, Kirchen, Burgen, Brücken und Ortsschilder nach Grundrissen und Höhen der echten Bauten */
import * as THREE from 'three';
import { canvas, toTex } from './tex.js';
import { rng, lerp, vnoise, clamp } from './util.js';
import { mat, Geo } from './world.js';
import { OSTCUT, ostTextur, ostWand, ostDach, ostDachfarbe, ostFarbe } from './osten.js';
import { INSELFARBEN } from './island_strecken.js';
import { nordTextur, NORDTUER as NTUER, NORDWAND as NWAND } from './nordwand.js';
import { lungauTextur, lungauBalkone, LTUER, LWAND, LSIMS } from './lungauwand.js';
import { einbeckTextur, einbeckSchmuck } from './einbeckwand.js';

const NORDTUER = { ...NTUER, ...LTUER },
  NORDWAND = { ...NWAND, ...LWAND };
import { daecher, imHaus } from './boden.js';

const nickTex = {};
/* Weiler auf Vilshofener Gebiet, alle anderen gehören zu Ortenburg */
const VILSHOFEN = new Set(['Aichberg', 'Edlpoint', 'Eglsöd', 'Einöd', 'Gießhübl', 'Habernagl', 'Haimbuch', 'Hattenham', 'Hausbach', 'Holzhäuser', 'Kothwies', 'Kuffing', 'Marterberg', 'Pickling', 'Scheunöd', 'Waldhof', 'Zeitlarn']);

const nickBild = k => {
  if (nickTex[k]) return nickTex[k];
  const ost = ostTextur(k) || nordTextur(k) || lungauTextur(k) || einbeckTextur(k);
  if (ost) return (nickTex[k] = ost);
  const S = 256,
    c = canvas(S, S),
    g = c.getContext('2d'),
    R = rng(k.length * 31 + k.charCodeAt(1)),
    putz = (v, a) => {
      g.fillStyle = `rgb(${v},${v},${v - 4})`;
      g.fillRect(0, 0, S, S);
      for (let i = 0; i < 2600; i++) {
        g.fillStyle = `rgba(${R() < 0.5 ? '0,0,0' : '255,255,255'},${R() * a})`;
        g.fillRect(R() * S, R() * S, 1.6, 1.6);
      }
    },
    bretter = (w, a, b) => {
      for (let x = 0; x < S; x += w) {
        const v = R.range(a, b);
        g.fillStyle = `rgb(${v},${v * 0.8},${v * 0.6})`;
        g.fillRect(x, 0, w, S);
        for (let i = 0; i < 24; i++) {
          g.fillStyle = `rgba(20,10,0,${R() * 0.13})`;
          g.fillRect(x + R() * w, R() * S, 1, R.range(20, 90));
        }
        g.fillStyle = 'rgba(10,6,2,0.6)';
        g.fillRect(x, 0, 1.6, S);
      }
    };
  if (k === 'putz') putz(232, 0.06);
  else if (k === 'fenster' || k === 'laden') {
    // eine Achse 3,1 m x Geschoss 2,75 m
    putz(232, 0.06);
    const x0 = 84,
      x1 = 172,
      y0 = 62,
      y1 = 176;
    g.fillStyle = 'rgba(0,0,0,0.16)';
    g.fillRect(x0 - 9, y0 - 7, x1 - x0 + 18, y1 - y0 + 18);
    g.fillStyle = '#f7f6f1';
    g.fillRect(x0 - 8, y0 - 8, x1 - x0 + 16, y1 - y0 + 16);
    const gl = g.createLinearGradient(x0, y0, x1, y1);
    gl.addColorStop(0, '#5a6d78');
    gl.addColorStop(0.45, '#2a343b');
    gl.addColorStop(1, '#1a2126');
    g.fillStyle = gl;
    g.fillRect(x0, y0, x1 - x0, y1 - y0);
    g.fillStyle = 'rgba(236,236,230,0.75)';
    g.fillRect(x0, y0, 20, y1 - y0);
    g.fillRect(x1 - 20, y0, 20, y1 - y0);
    g.fillStyle = '#f4f3ee';
    g.fillRect(126, y0, 5, y1 - y0);
    g.fillRect(x0, y0 + 30, x1 - x0, 4);
    g.fillStyle = '#c9c6bc';
    g.fillRect(x0 - 12, y1 + 6, x1 - x0 + 24, 6);
    g.fillStyle = 'rgba(0,0,0,0.22)';
    g.fillRect(x0 - 12, y1 + 12, x1 - x0 + 24, 4);
    if (k === 'laden')
      for (const a of [x0 - 48, x1 + 10]) {
        g.fillStyle = '#4c5d3c';
        g.fillRect(a, y0 - 6, 38, y1 - y0 + 12);
        for (let y = y0; y < y1; y += 7) {
          g.fillStyle = 'rgba(0,0,0,0.28)';
          g.fillRect(a + 4, y, 30, 2);
        }
      }
    // Blumenkasten
    if (k === 'laden') {
      g.fillStyle = '#5b3a22';
      g.fillRect(x0 - 6, y1 - 2, x1 - x0 + 12, 12);
      for (let i = 0; i < 70; i++) {
        g.fillStyle = R() < 0.55 ? '#3f6b2c' : R.pick(['#c5283a', '#d94a5a', '#e8e4e0']);
        g.fillRect(R.range(x0 - 8, x1 + 6), y1 - 10 + R() * 14, 4, 4);
      }
    }
  } else if (k === 'schloss') {
    // eine Achse 3,8 m x Geschoss 4 m: hohe Sprossenfenster in hellen Rahmen
    putz(238, 0.05);
    g.fillStyle = 'rgba(0,0,0,0.14)';
    g.fillRect(84, 52, 92, 150);
    g.fillStyle = '#d9d2c2';
    g.fillRect(86, 50, 84, 146);
    g.fillStyle = '#2b3338';
    g.fillRect(96, 60, 64, 126);
    g.fillStyle = '#efece4';
    g.fillRect(125, 60, 5, 126);
    for (const y of [98, 140]) g.fillRect(96, y, 64, 4);
    g.fillStyle = '#c9c1ae';
    g.fillRect(80, 194, 96, 8);
  } else if (k === 'kirche') {
    // ein Rundbogenfenster je Achse über die ganze Wandhöhe
    putz(236, 0.05);
    const bogen = (r, f) => {
      g.fillStyle = f;
      g.beginPath();
      g.moveTo(128 - r, 190 + r / 3);
      g.lineTo(128 - r, 84);
      g.arc(128, 84, r, Math.PI, 0);
      g.lineTo(128 + r, 190 + r / 3);
      g.fill();
    };
    bogen(36, '#cfc5b0');
    bogen(27, '#39434a');
    g.fillStyle = 'rgba(210,215,215,0.5)';
    g.fillRect(126, 58, 3, 140);
    for (let y = 78; y < 196; y += 20) g.fillRect(102, y, 52, 2);
  } else if (k === 'brett') bretter(16, 92, 138);
  else if (k === 'scheune') {
    bretter(14, 84, 122);
    g.fillStyle = 'rgb(196,192,182)';
    g.fillRect(0, S * 0.7, S, S * 0.3);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(0,0,0,${R() * 0.1})`;
      g.fillRect(R() * S, S * 0.7 + R() * S * 0.3, 2, 2);
    }
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(0, S * 0.7 - 3, S, 3);
  } else if (k === 'blech') {
    putz(206, 0.03);
    for (let x = 0; x < S; x += 16) {
      g.fillStyle = 'rgba(0,0,0,0.13)';
      g.fillRect(x, 0, 5, S);
      g.fillStyle = 'rgba(255,255,255,0.25)';
      g.fillRect(x + 6, 0, 3, S);
    }
  } else if (k === 'tor') {
    putz(226, 0.06);
    g.fillStyle = '#6b5138';
    g.fillRect(28, 76, 200, 180);
    for (let y = 80; y < 256; y += 22) {
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.fillRect(28, y, 200, 3);
    }
  } else if (k === 'haustuer') {
    // Achse 3,1 m x Geschoss 2,75 m: Haustür mit Oberlicht und Stufe
    putz(232, 0.06);
    g.fillStyle = 'rgba(0,0,0,0.16)';
    g.fillRect(78, 48, 104, 208);
    g.fillStyle = '#f1efe8';
    g.fillRect(82, 50, 92, 206);
    g.fillStyle = '#2c363c';
    g.fillRect(90, 57, 76, 26);
    g.fillStyle = '#6a4a30';
    g.fillRect(90, 88, 76, 160);
    g.fillStyle = 'rgba(0,0,0,0.3)';
    for (const [x, y, b, h] of [
      [98, 98, 26, 58],
      [132, 98, 26, 58],
      [98, 168, 26, 66],
      [132, 168, 26, 66],
    ]) {
      g.fillRect(x, y, b, 2);
      g.fillRect(x, y, 2, h);
      g.fillRect(x, y + h, b, 1);
      g.fillRect(x + b, y, 1, h);
    }
    g.fillStyle = '#d8c88e';
    g.fillRect(154, 160, 8, 4);
    g.fillStyle = '#a9a59b';
    g.fillRect(74, 246, 112, 10);
  } else if (k === 'dach') {
    // Biberschwanz / Pfanne, 8 x 8 Reihen auf 2,4 m
    g.fillStyle = '#b9b9b9';
    g.fillRect(0, 0, S, S);
    const d = 32;
    for (let y = 0; y < S; y += d)
      for (let x = 0; x < S; x += d) {
        const v = R.range(178, 244);
        const q = g.createLinearGradient(x, 0, x + d, 0);
        q.addColorStop(0, `rgb(${v * 0.62},${v * 0.62},${v * 0.62})`);
        q.addColorStop(0.35, `rgb(${v},${v},${v})`);
        q.addColorStop(1, `rgb(${v * 0.78},${v * 0.78},${v * 0.78})`);
        g.fillStyle = q;
        g.fillRect(x, y, d, d);
        g.fillStyle = 'rgba(0,0,0,0.42)';
        g.fillRect(x, y + d - 5, d, 5);
      }
  } else if (k === 'bruch') {
    // Bruchsteinmauer
    g.fillStyle = '#6d675c';
    g.fillRect(0, 0, S, S);
    for (let y = 0; y < S; ) {
      const h = R.range(13, 24);
      for (let x = -R() * 20; x < S; ) {
        const b = R.range(16, 46),
          v = R.range(128, 206);
        g.fillStyle = `rgb(${v},${v * 0.965},${v * 0.89})`;
        g.beginPath();
        g.roundRect(x + 1, y + 1, b - 2.4, h - 2.4, 4);
        g.fill();
        g.fillStyle = 'rgba(0,0,0,0.16)';
        g.fillRect(x + 3, y + h - 5, b - 7, 2.5);
        x += b;
      }
      y += h;
    }
  } else if (k === 'back') {
    // Ziegelmauer, 32 Lagen auf 2,4 m
    g.fillStyle = '#b3a492';
    g.fillRect(0, 0, S, S);
    for (let y = 0; y < 32; y++)
      for (let x = -1; x < 10; x++) {
        const v = R.range(0.8, 1.12);
        g.fillStyle = `rgb(${172 * v},${98 * v},${72 * v})`;
        g.fillRect((x + (y % 2) / 2) * 25.6 + 1, y * 8 + 1, 23.6, 6.4);
      }
  } else if (k === 'solar') {
    g.fillStyle = '#18223a';
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 16; i++) {
      g.fillStyle = 'rgba(120,145,190,0.35)';
      g.fillRect(i * 16, 0, 1.4, S);
      g.fillRect(0, i * 16, S, 1.4);
    }
    g.fillStyle = '#b9c0c8';
    g.fillRect(0, 0, 4, S);
    g.fillRect(128, 0, 4, S);
    g.fillRect(0, 0, S, 4);
    g.fillRect(0, 128, S, 4);
  }
  return (nickTex[k] = toTex(c, { aniso: 8 }));
};

const nickSchild = o => {
  const k = 'schild' + (o.name || o.art) + (o.gross || '');
  if (nickTex[k]) return nickTex[k];
  const c = canvas(256, 170),
    g = c.getContext('2d');
  if (o.art === 'halt') {
    g.fillStyle = '#f3c71c';
    g.fillRect(0, 0, 256, 170);
    g.fillStyle = '#1c7a3c';
    g.beginPath();
    g.arc(128, 85, 78, 0, 7);
    g.fill();
    g.fillStyle = '#f3c71c';
    g.beginPath();
    g.arc(128, 85, 64, 0, 7);
    g.fill();
    g.fillStyle = '#1c7a3c';
    g.font = 'bold 100px Arial';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('H', 128, 90);
  } else {
    const [a, b] = o.gross === 3 ? ['#f4f4f0', '#1c4f9c'] : o.gross === 2 ? ['#f1f1ec', '#15130f'] : o.gross ? ['#f6c814', '#15130f'] : ['#16603a', '#f6d32a'];
    g.fillStyle = b;
    g.fillRect(0, 0, 256, 170);
    g.fillStyle = a;
    g.fillRect(5, 5, 246, 160);
    g.fillStyle = o.gross === 3 ? '#14120f' : b;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let s = 50;
    for (; (g.font = `bold ${s}px Arial`), g.measureText(o.name).width > 224;) s -= 2;
    g.fillText(o.name, 128, 62);
    g.font = 'bold 21px Arial';
    g.fillText(o.zeile || (VILSHOFEN.has(o.name) ? 'Stadt Vilshofen' : 'Markt Ortenburg'), 128, o.kreis === '' ? 122 : 112);
    g.fillText(o.kreis ?? 'Lkr. Passau', 128, 140);
    if (o.gross === 3) (g.strokeStyle = '#1c4f9c'), (g.lineWidth = 12), g.strokeRect(6, 6, 244, 158);
  }
  return (nickTex[k] = toTex(c, { clampS: 1, clampT: 1, aniso: 8 }));
};

export const nickHaeuser = w0 => {
  const st = w0.st,
    NICK = st.nick,
    E = {},
    M = (w0.nickM = {}),
    netz = (k, x, z) => (E[k + '|' + Math.floor(x / 384) + ',' + Math.floor(z / 384)] ??= { p: [], n: [], u: [], c: [] }),
    ton = [
      [1, 0.99, 0.95],
      [1, 0.95, 0.82],
      [0.98, 0.98, 0.98],
      [0.99, 0.91, 0.74],
      [0.93, 0.96, 0.9],
      [1, 0.9, 0.82],
    ],
    markt = [
      [1, 0.88, 0.62],
      [0.99, 0.97, 0.9],
      [0.98, 0.8, 0.7],
      [0.86, 0.92, 0.82],
      [1, 0.93, 0.76],
      [0.86, 0.9, 0.95],
    ],
    dreieck = (e, a, b, c, n, uf, col) => {
      for (const q of [a, b, c]) {
        e.p.push(...q);
        e.n.push(...n);
        e.u.push(...uf(q));
        e.c.push(...col);
      }
    },
    // Dreieck abschneiden, stehen bleibt, wo f nicht negativ ist
    schnitt = (T, f) => {
      const o = [],
        r = [];
      for (let i = 0; i < 3; i++) {
        const a = T[i],
          b = T[(i + 1) % 3],
          u = f(a),
          v = f(b);
        if (u >= 0) o.push(a);
        if (u >= 0 !== v >= 0) o.push([0, 1, 2].map(k => lerp(a[k], b[k], u / (u - v))));
      }
      for (let i = 1; i < o.length - 1; i++) r.push([o[0], o[i], o[i + 1]]);
      return r;
    },
    // Dreieck an der Hoehe y0 teilen
    teile = (T, y0, unten) => schnitt(T, unten ? q => y0 - q[1] : q => q[1] - y0),
    // Balken mit vier Seiten
    balken = (e, x, z, r, u, o, c) => {
      const E = [
        [r, r],
        [r, -r],
        [-r, -r],
        [-r, r],
      ];
      E.forEach(([a, b], i) => {
        const [a2, b2] = E[(i + 1) % 4],
          N = [(a + a2) / 2 / r, 0, (b + b2) / 2 / r],
          q = (a, b, y) => [x + a, y, z + b],
          uf = p => [(p[0] + p[2]) / 1.2, p[1] / 2.4];
        dreieck(e, q(a2, b2, u), q(a, b, u), q(a, b, o), N, uf, c);
        dreieck(e, q(a2, b2, u), q(a, b, o), q(a2, b2, o), N, uf, c);
      });
    };
  const feld = new Map(),
    pr = {},
    // Abschnitte einer Wandkante, die nicht über einer Durchfahrt liegen
    neben = (A, B, L) => {
      if (st.distAt((A[0] + B[0]) / 2, (A[2] + B[2]) / 2) > 14 + L / 2) return [[0, 1]];
      const m = Math.ceil(L / 0.25),
        R = [];
      for (let i = 0; i < m; i++) {
        const t = (i + 0.5) / m,
          x = lerp(A[0], B[0], t),
          z = lerp(A[2], B[2], t);
        st.project(x, z, st.nearest(x, z), pr);
        if (Math.abs(pr.d) < st.hw[pr.i] + 0.7 && lerp(A[1], B[1], t) > st.y[pr.i] + 2.5) continue;
        const v = R[R.length - 1];
        if (v && v[1] === i / m) v[1] = (i + 1) / m;
        else R.push([i / m, (i + 1) / m]);
      }
      return R;
    },
    dicht = h => {
      let n = 0;
      const a = Math.floor(h.x / 45),
        b = Math.floor(h.z / 45);
      for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const o of feld.get(a + i + ',' + (b + j)) || []) if (Math.hypot(o.x - h.x, o.z - h.z) < 45) n++;
      return n;
    };
  if (NICK.stadt)
    for (const h of st.haeuser) {
      const k = Math.floor(h.x / 45) + ',' + Math.floor(h.z / 45);
      feld.has(k) || feld.set(k, []);
      feld.get(k).push(h);
    }
  st.haeuser.forEach(h => {
    const zf = vnoise(h.x * 0.37, h.z * 0.41, 3),
      l0 = (h.c[0] + h.c[1] + h.c[2]) / 3,
      // Dächer im Schatten sind auf dem Luftbild fast schwarz und blaustichig
      grau = clamp((0.27 - l0) / 0.12, 0, 0.85),
      dc = st.schnee ? [0.95, 0.97, 1.02] : h.c.map((v, i) => clamp(lerp(v, Math.max(l0, 0.17) * [1.08, 0.98, 0.92][i], grau) * 1.75 + 0.02, 0.08, 1.15)),
      frei = !!h.pf,
      waende = [],
      tonung = 0.95 + 0.1 * zf,
      eh0 = Math.max(2.2, h.e),
      vor = h.art > 29 ? st.nearest(h.x, h.z) : 0,
      gross = h.r > 7.5,
      // Ortskern: verputzte Bürgerhäuser statt Scheunen
      kern = NICK.stadt && (h.art < 2 || (h.art < 4 && eh0 > 3.4 && h.r > 5)) && dicht(h) > 7,
      col = (NICK.insel ? INSELFARBEN : kern ? markt : ton)[Math.floor(zf * 997) % 6],
      holz = !kern && !NICK.insel && zf * 7.3 - Math.floor(zf * 7.3) < 0.5;
    if (h.art > 29) {
      h.vorn = [st.x[vor] - h.x, st.z[vor] - h.z];
      h.schau = null;
    }
    // Metalldaecher grau, Ziegel rot nach Luftbild
    for (const f of h.f) {
      let P = f.P,
        nx = 0,
        ny = 0,
        nz = 0;
      for (let i = 0; i < P.length; i++) {
        const a = P[i],
          b = P[(i + 1) % P.length];
        nx += (a[1] - b[1]) * (a[2] + b[2]);
        ny += (a[2] - b[2]) * (a[0] + b[0]);
        nz += (a[0] - b[0]) * (a[1] + b[1]);
      }
      let l = Math.hypot(nx, ny, nz) || 1,
        N = f.N || [nx / l, ny / l, nz / l];
      if (f.dach) {
        if (N[1] < 0) {
          N = N.map(v => -v);
        }
        // u entlang der Traufe, v Falllinie
        const hl = Math.hypot(N[0], N[2]),
          tx = hl > 0.02 ? N[2] / hl : 1,
          tz = hl > 0.02 ? -N[0] / hl : 0,
          e = netz(h.art > 19 && h.art < 30 ? (hl > 0.05 ? ostDach(h) : 'teer') : hl < 0.05 && NICK.foto ? 'teer' : st.schnee ? 'putz' : NICK.insel || l0 > (NICK.lungau ? 0.62 : 0.52) || (frei && h.r < 9) ? 'blech' : NICK.lungau && !NICK.eigen && (h.art > 54 || (h.art === 51 && zf < 0.6)) ? 'lschindel' : 'dach', h.x, h.z);
        for (let i = 0; i < f.T.length; i += 3) {
          const T = [P[f.T[i]], P[f.T[i + 1]], P[f.T[i + 2]]];
          dreieck(e, T[0], T[1], T[2], N, q => [(q[0] * tx + q[2] * tz) / 2.4, hl > 0.05 ? q[1] / hl / 2.4 : (q[0] * tz - q[2] * tx) / 2.4], h.art > 19 && h.art < 30 ? ostDachfarbe(h, hl > 0.05) : hl < 0.05 && NICK.foto ? [1, 1, 1] : dc);
          // Unterseite offener Dächer: Schalung im Schatten
          if (NICK.lungau && !frei && hl > 0.05) dreieck(netz('lbrett', h.x, h.z), ...T.map(q => [q[0], q[1] - 0.15, q[2]]), [0, -1, 0], q => [q[0] / 2.4, q[2] / 2.4], [0.72, 0.68, 0.64]);
          if (frei) dreieck(netz('brett', h.x, h.z), ...T.map(q => [q[0], q[1] - 0.14, q[2]]), [0, -1, 0], q => [q[0] / 2.4, q[2] / 2.4], [0.62, 0.55, 0.48]);
        }
        // Ortgang und Traufe: Brett an jeder Dachkante, die keine zweite Dachfläche hat
        if (NICK.lungau && !frei && hl > 0.05 && st.distAt(h.x, h.z) < 700) {
          const e2 = netz('lbrett', h.x, h.z);
          for (let i = 0; i < P.length; i++) {
            const a = P[i],
              b = P[(i + 1) % P.length],
              m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
              l = Math.hypot(b[0] - a[0], b[2] - a[2]);
            if (l < 0.3 || h.f.some(o => o !== f && o.dach && o.P.some((p, j) => { const q = o.P[(j + 1) % o.P.length], dx = q[0] - p[0], dy = q[1] - p[1], dz = q[2] - p[2], t = clamp(((m[0] - p[0]) * dx + (m[1] - p[1]) * dy + (m[2] - p[2]) * dz) / (dx * dx + dy * dy + dz * dz || 1), 0, 1); return Math.hypot(p[0] + dx * t - m[0], p[1] + dy * t - m[1], p[2] + dz * t - m[2]) < 0.15; }))) continue;
            const n = [(b[2] - a[2]) / l, 0, (a[0] - b[0]) / l],
              t = v => [v[0], v[1] - 0.24, v[2]],
              uf = v => [v[1] / 2.4, (v[0] + v[2]) / 2.4];
            dreieck(e2, t(a), t(b), b, n, uf, [0.95, 0.9, 0.85]);
            dreieck(e2, t(a), b, a, n, uf, [0.95, 0.9, 0.85]);
          }
        }
      } else {
        let hl = Math.hypot(N[0], N[2]) || 1,
          tx = N[2] / hl,
          tz = -N[0] / hl,
          lo = 1e9,
          hi = -1e9,
          top = -1e9;
        for (const q of P) {
          const d = q[0] * tx + q[2] * tz;
          lo = Math.min(lo, d);
          hi = Math.max(hi, d);
          top = Math.max(top, q[1]);
        }
        // Decke einer Durchfahrt: Putz im Schatten statt Fenster
        const decke = h.art < 20 && Math.abs(N[1]) > 0.8 && st.distAt(P[0][0], P[0][2]) < 8;
        if (decke) N = [0, -1, 0];
        // Schloss und Kirchen: Traufe je Wand aus den Eckhöhen
        let eh = eh0;
        if (h.art > 3) {
          let a = -1e9,
            b = -1e9;
          for (const q of P) {
            const d = q[0] * tx + q[2] * tz;
            if (d < lo + 0.3) a = Math.max(a, q[1]);
            if (d > hi - 0.3) b = Math.max(b, q[1]);
          }
          eh = Math.max(eh0, Math.min(a, b) - h.y);
        }
        const L = hi - lo,
          y0 = h.y,
          ye = y0 + eh,
          O = h.art > 19 ? ostWand(h, L, eh, NICK.name, tx, tz) : null,
          art0 = O ? O[0] : decke ? 'putz' :
            h.art > 5
              ? h.art === 7
                ? 'bruch'
                : h.art === 8
                  ? L > 4.5
                    ? 'kirche'
                    : 'back'
                  : h.art === 6 && L > 6
                    ? 'fenster'
                    : 'putz'
              : h.art === 0 || (kern && eh > 3.4)
              ? L > 2.6
                ? gross && holz
                  ? 'laden'
                  : 'fenster'
                : 'putz'
              : h.art === 4
                ? L > 3
                  ? 'schloss'
                  : 'putz'
              : h.art === 5
                ? L > 4.5
                  ? 'kirche'
                  : 'putz'
              : h.art === 1
                ? !kern && (gross || L > 9)
                  ? 'scheune'
                  : L > 2.4 && L < 7 && zf > 0.35
                    ? 'tor'
                    : 'putz'
                : kern
                  ? 'putz'
                  : 'blech',
          dort = d => [P[0][0] + (d - P[0][0] * tx - P[0][2] * tz) * tx, P[0][2] + (d - P[0][0] * tx - P[0][2] * tz) * tz],
          bod = d => st.height(...dort(d), -1),
          // Garagentor nur, wo der Boden davor liegt
          art = art0 === 'tor' && bod((lo + hi) / 2) > y0 + 0.5 ? 'putz' : art0,
          nu = O ? O[1] : h.art === 6 ? Math.max(1, Math.round(L / 5)) : art === 'scheune' || art === 'blech' ? L / 3.2 : art === 'tor' ? 1 : Math.max(1, Math.round(L / (art === 'schloss' ? 3.8 : art === 'kirche' ? (eh > 2.2 * L ? 20 : 5.5) : 3.1))),
          nv = O ? O[2] : h.art === 6 ? Math.max(1, Math.round(eh / 4.5)) : art === 'scheune' ? 1 : art === 'blech' ? eh / 3.2 : art === 'tor' ? 1 : art === 'schloss' ? Math.max(1, Math.round(eh / 4)) : art === 'kirche' ? Math.max(1, Math.round(eh / (eh > 2.2 * L ? 9 : 14))) : Math.max(1, Math.round(eh / 2.75)),
          ug = q => [(q[0] * tx + q[2] * tz) / 2.4, q[1] / 2.4],
          uf = decke ? q => [q[0] / 2.4, q[2] / 2.4] : (O && O[3]) || art === 'bruch' || art === 'back' ? ug : q => [((q[0] * tx + q[2] * tz - lo) / L) * nu, ((q[1] - y0) / eh) * nv],
          giebel = O ? O[4] : h.art === 0 ? (holz && gross ? 'brett' : 'putz') : h.art === 7 ? 'bruch' : h.art === 8 ? 'back' : kern || h.art > 3 ? 'putz' : h.art === 1 ? (art === 'scheune' ? 'brett' : 'putz') : 'blech',
          weiss = O?.[5] ? O[5].map(v => v * tonung) : O ? ostFarbe(h) : art === 'scheune' ? [1, 1, 1] : h.art === 4 ? [0.99, 0.95, 0.84] : h.art === 5 ? [1, 0.98, 0.93] : h.art === 7 ? [0.92, 0.9, 0.86] : h.art === 8 ? (art === 'back' ? [1, 1, 1] : [0.8, 0.49, 0.39]) : h.art === 9 ? [0.98, 0.87, 0.67] : col;
        waende.push({ gf: O?.[6], f, P, N, tx, tz, lo, hi, top, L, y0, eh, ye, art, nu, nv, ug, uf, giebel, weiss: decke ? weiss.map(v => v * 0.62) : weiss, dort, bod, decke });
      }
    }
    if (NICK.lungau && !st.schnee) (NICK.leine ? einbeckSchmuck : lungauBalkone)(st, h, waende, k => netz(k, h.x, h.z), dreieck);
    // Haustür: Achse zur Straße hin, deren Schwelle auf dem Boden liegt
    let tuer = null;
    if (st.distAt(h.x, h.z) < 170)
      for (const w of waende)
        if (w.art === 'fenster' || w.art === 'laden' || NORDTUER[w.art])
          for (let i = 0; i < w.nu; i++) {
            const d = w.lo + ((i + 0.5) * w.L) / w.nu,
              [x, z] = w.dort(d);
            if (Math.abs(w.bod(d) - w.y0) > 0.4 || Math.min(...w.f.P.map(q => q[1])) > w.y0 + 0.3) continue;
            const aus = [1, -1].map(s => imHaus(st, x + w.N[0] * s * 1.1, z + w.N[2] * s * 1.1, 0));
            if (aus[0] && aus[1]) continue;
            const q = st.distAt(x, z) + (h.art === 0 ? 0 : 3) + Math.abs(i - (w.nu - 1) / 2) * 0.4;
            if (!tuer || q < tuer.q) tuer = { w, i, q };
          }
    for (const w of waende) {
      const { f, P, N, tx, tz, lo, hi, top, L, y0, eh, ye, art, nu, nv, ug, uf, giebel, weiss, bod, decke, gf } = w,
        lang = q => q[0] * tx + q[2] * tz,
        // Fenster, vor denen Erde liegt, zumauern
        sims = { fenster: 0.25, laden: 0.25, schloss: 0.21, zfenster: 0.27, rfenster: 0.3, afenster: 0.2, ...LSIMS }[art],
        S = [];
      if (sims && (tuer?.w === w || Math.max(bod(lo), bod((lo + hi) / 2), bod(hi)) > y0 + (sims * eh) / nv)) {
        for (let i = 0; i < nu; i++) {
          const g = Math.max(bod(lo + ((i + 0.3) * L) / nu), bod(lo + ((i + 0.7) * L) / nu)),
            k = clamp(Math.ceil(((g + 0.05 - y0) / eh) * nv - sims), 0, nv),
            t = tuer?.w === w && tuer.i === i && !k,
            v = S[S.length - 1];
          if (v && v.k === k && !v.t && !t) v.b = i + 1;
          else S.push({ a: i, b: i + 1, k, t });
        }
        S[0].a = -1;
        S[S.length - 1].b = nu + 1;
      } else S.push(null);
      for (let i = 0; i < f.T.length; i += 3) {
        const T = [P[f.T[i]], P[f.T[i + 1]], P[f.T[i + 2]]];
        for (const t of top > ye + 0.3 ? teile(T, ye, true) : [T])
          for (const s of S) {
            if (!s) {
              dreieck(netz(art, h.x, h.z), t[0], t[1], t[2], N, uf, weiss);
              continue;
            }
            const ys = y0 + ((s.t ? 1 : s.k) * eh) / nv;
            for (const a of schnitt(t, q => lang(q) - lo - (s.a * L) / nu))
              for (const b of schnitt(a, q => lo + (s.b * L) / nu - lang(q))) {
                if (s.t || s.k) for (const c of teile(b, ys, true)) dreieck(netz(s.t ? NORDTUER[art] || 'haustuer' : NORDWAND[art] || 'putz', h.x, h.z), ...c, N, s.t ? uf : ug, weiss);
                for (const c of s.t || s.k ? teile(b, ys, false) : [b]) dreieck(netz(art, h.x, h.z), ...c, N, uf, weiss);
              }
          }
        if (top > ye + 0.3) for (const t of teile(T, ye, false)) dreieck(netz(giebel, h.x, h.z), t[0], t[1], t[2], N, ug, giebel === 'brett' ? [0.95, 0.92, 0.9] : giebel === 'back' ? [1, 1, 1] : gf || h.art > 3 ? gf || weiss : (kern ? markt : ton)[Math.floor(zf * 997) % 6]);
      }
      // Sockel bis unter das Gelände, auch wo die Straße den Hang angeschnitten hat
      if (f.offen || decke || L < 0.05) continue;
      const fuss = d => {
          let b = null;
          for (const q of P) if (Math.abs(lang(q) - d) < 0.3 && (!b || q[1] < b[1])) b = q;
          return b;
        },
        A = fuss(lo),
        B = fuss(hi);
      if (!A || !B) continue;
      const g = Math.min(bod(lo), bod((lo + hi) / 2), bod(hi)),
        hochw = Math.min(A[1], B[1]) > y0 + 0.6;
      if (!hochw && L > 0.4 && st.distAt(h.x, h.z) < 130 + h.r) (w0.kontakt ||= []).push([A, B, N]);
      if (g > Math.max(A[1], B[1]) + 0.05) continue;
      if (hochw) {
        // obere Wand über einem Anbau: darunter liegt schon ein Dach
        if (Math.min(A[1], B[1]) - g < 0.15) continue;
        const [mx, mz] = w.dort((lo + hi) / 2);
        if (
          [
            [0.5, 0],
            [-0.5, 0],
            [0, 0.5],
            [0, -0.5],
            [1, 1],
            [-1, -1],
            [1, -1],
            [-1, 1],
          ].some(([a, b]) => daecher(st, mx + a, mz + b).some(o => o.lo < Math.min(A[1], B[1]) + 1))
        )
          continue;
      }
      const mauer = art === 'bruch' || art === 'back',
        e = netz(mauer ? art : 'putz', h.x, h.z),
        c = mauer || hochw || Math.min(A[1], B[1]) - g > 1.8 ? gf || weiss : [0.62, 0.61, 0.59];
      for (const [t0, t1] of neben(A, B, L)) {
        const [o, p] = t0 || t1 < 1 ? [t0, t1].map(t => A.map((v, k) => lerp(v, B[k], t))) : [A, B],
          a = [o[0], g - 0.6, o[2]],
          b = [p[0], g - 0.6, p[2]];
        dreieck(e, a, b, p, N, ug, c);
        dreieck(e, a, p, o, N, ug, c);
      }
    }
    // offenes Dach: Traufbrett und Pfosten
    if (h.pf) {
      const e = netz('brett', h.x, h.z);
      for (const [p, q] of h.rand) {
        const l = Math.hypot(q[0] - p[0], q[2] - p[2]) || 1,
          N = [(q[2] - p[2]) / l, 0, (p[0] - q[0]) / l],
          t = v => [v[0], v[1] - 0.2, v[2]],
          uf = v => [v[1] / 2.4, (v[0] + v[2]) / 2.4];
        dreieck(e, t(p), t(q), q, N, uf, [0.8, 0.72, 0.64]);
        dreieck(e, t(p), q, p, N, uf, [0.8, 0.72, 0.64]);
      }
      for (const [x, z, a, b] of h.pf) balken(e, x, z, 0.09, a, b, [0.85, 0.76, 0.66]);
    }
  });
  // Solarfelder
  for (const [x0, z0, x1, z1] of NICK.J.sol) {
    const L = Math.hypot(x1 - x0, z1 - z0),
      m = Math.ceil(L / 9);
    if (st.distAt((x0 + x1) / 2, (z0 + z1) / 2) > 900 && (Math.abs(x0 - st.x[0]) > 2500 || Math.abs(z0 - st.z[0]) > 2500)) continue;
    for (let i = 0; i < m; i++) {
      const a = [lerp(x0, x1, i / m), lerp(z0, z1, i / m)],
        b = [lerp(x0, x1, (i + 0.96) / m), lerp(z0, z1, (i + 0.96) / m)],
        // Aufständerung auf dem gezeichneten Boden, Unterkante mindestens 0,7 m frei
        hub = ([x, z]) => Math.max(st.height(x, z - 1.6, -1) + 0.7, st.height(x, z + 1.6, -1) - 0.9),
        ya = hub(a) - 0.7,
        yb = hub(b) - 0.7,
        e = netz('solar', x0, z0),
        // Sueden = -z; Unterkante sueden, Oberkante norden
        p = [
          [a[0], ya + 0.7, a[1] - 1.6],
          [b[0], yb + 0.7, b[1] - 1.6],
          [b[0], yb + 2.1, b[1] + 1.6],
          [a[0], ya + 2.1, a[1] + 1.6],
        ],
        N = [0, 0.92, -0.4],
        uf = q => [q[0] / 2.1, (q[2] - z0) / 3.2],
        c = [1, 1, 1];
      for (const t of [
        [0, 1, 2],
        [0, 2, 3],
        [0, 2, 1],
        [0, 3, 2],
      ])
        dreieck(e, p[t[0]], p[t[1]], p[t[2]], N, uf, c);
      for (const t of [0.12, 0.88])
        for (const [o, y] of [
          [-1.1, 0.9],
          [1.1, 1.85],
        ]) {
          const x = lerp(a[0], b[0], t),
            z = lerp(a[1], b[1], t) + o;
          balken(netz('blech', x0, z0), x, z, 0.05, st.height(x, z, -1) - 0.3, lerp(ya, yb, t) + y, [0.72, 0.74, 0.76]);
        }
    }
  }
  for (const k in E) {
    const [art] = k.split('|'),
      e = E[k],
      g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(e.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(e.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(e.u, 2));
    g.setAttribute('farbe', new THREE.Float32BufferAttribute(e.c, 3));
    M[art] ??= mat(OSTCUT.has(art) ? ['VFARBE', 'CUT'] : ['VFARBE'], { map: nickBild(art) }, { side: THREE.DoubleSide });
    const me = new THREE.Mesh(g, M[art]);
    // im Hochgebirge bleiben die Gipfelstationen über Kilometer sichtbar
    if (st.nick.pan) me.userData.weit = st.nick.berg ? 9000 : 2600;
    w0.addMesh(me);
  }
  // Schilder
  for (const o of st.schilder) {
    const g = new Geo(),
      [a, b, y] = o.art === 'ort' ? [0.62, 0.82, 1.55] : [0.3, 0.4, 2.0];
    if (o.art === 'ort') for (const x of [-0.5, 0.5]) g.box(x - 0.03, -0.4, -0.03, x + 0.03, y + b, 0.03, 'metall');
    else g.box(-0.03, -0.4, -0.03, 0.03, y, 0.03, 'metall');
    const s = new THREE.Mesh(g.build(), w0.atMat),
      f = new THREE.BufferGeometry(),
      // Vorderseite zeigt dem ankommenden Fahrer entgegen (-z im Schildsystem)
      z = -0.045;
    f.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([a, y, z, -a, y, z, -a, y + b, z, a, y + b, z, -a, y, z + 0.02, a, y, z + 0.02, a, y + b, z + 0.02, -a, y + b, z + 0.02], 3),
    );
    f.setAttribute('normal', new THREE.Float32BufferAttribute(NICK.insel ? Array(8).fill([0, 1, 0]).flat() : [0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    f.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1], 2));
    f.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    for (const m of [s, new THREE.Mesh(f, mat([], { map: nickSchild(o) }))]) {
      m.position.set(o.x, o.y, o.z);
      m.rotation.y = o.ry;
      m.updateMatrix();
      m.updateMatrixWorld(true);
      m.geometry.applyMatrix4(m.matrix);
      m.position.set(0, 0, 0);
      m.rotation.y = 0;
      m.updateMatrix();
      w0.addMesh(m);
    }
  }
  for (const [x, y, z, ry] of st.kreuze) {
    const g = new Geo();
    g.box(-0.4, -0.5, -0.4, 0.4, 0.35, 0.4, 'mauer');
    g.box(-0.09, 0.3, -0.07, 0.09, 3.1, 0.07, 'holz');
    g.box(-0.75, 2.15, -0.06, 0.75, 2.33, 0.06, 'holz');
    g.box(-0.07, 1.55, -0.14, 0.07, 2.5, -0.06, 'weiss');
    g.box(-0.5, 2.2, -0.13, 0.5, 2.28, -0.07, 'weiss');
    g.quad([-0.95, 2.75, -0.32], [0, 3.35, -0.32], [0, 3.35, 0.3], [-0.95, 2.75, 0.3], 'dunkel');
    g.quad([0, 3.35, -0.32], [0.95, 2.75, -0.32], [0.95, 2.75, 0.3], [0, 3.35, 0.3], 'dunkel');
    const m = new THREE.Mesh(g.build(), w0.atMat);
    m.geometry.applyMatrix4(new THREE.Matrix4().makeRotationY(ry));
    m.geometry.applyMatrix4(new THREE.Matrix4().makeTranslation(x, y, z));
    w0.addMesh(m);
  }
};

/* Tragwerk der eigenen Brücken und alle anderen Brücken in Sichtweite */
export const nickBruecken = w => {
  const st = w.st,
    NICK = st.nick,
    p = [],
    n = [],
    u = [],
    c = [],
    BETON = [0.66, 0.65, 0.62],
    quad = (A, B, C, D, f) => {
      const a = [B[0] - A[0], B[1] - A[1], B[2] - A[2]],
        b = [D[0] - A[0], D[1] - A[1], D[2] - A[2]],
        m = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
        l = Math.hypot(...m) || 1,
        L = Math.hypot(...a) / 2.4,
        H = Math.hypot(...b) / 2.4;
      for (const [q, s, t] of [
        [A, 0, 0],
        [B, L, 0],
        [C, L, H],
        [A, 0, 0],
        [C, L, H],
        [D, 0, H],
      ]) {
        p.push(...q);
        n.push(m[0] / l, m[1] / l, m[2] / l);
        u.push(s, t);
        c.push(...f);
      }
    },
    /* Pfeiler quer zur Brücke: Mitte, Richtung, halbe Breite */
    pfeiler = (x, y, z, h, b) => {
      const y0 = NICK.hoehe(x, z) - 2,
        cs = Math.cos(h),
        sn = Math.sin(h),
        q = (a, d, y) => [x + cs * a + sn * d, y, z - sn * a + cs * d],
        E = [
          [b, 0.75],
          [b, -0.75],
          [-b, -0.75],
          [-b, 0.75],
        ];
      E.forEach(([a, d], i) => {
        const [a2, d2] = E[(i + 1) % 4];
        quad(q(a2, d2, y0), q(a, d, y0), q(a, d, y), q(a2, d2, y), BETON);
      });
    },
    platte = (P, dicke, decke) => {
      for (let i = 1; i < P.length; i++) {
        const [a, b] = [P[i - 1], P[i]],
          t = q => [q[0], q[1] - dicke, q[2]];
        quad(t(a.l), t(b.l), b.l, a.l, BETON);
        quad(t(b.r), t(a.r), a.r, b.r, BETON);
        quad(t(a.r), t(b.r), t(b.l), t(a.l), [0.42, 0.41, 0.4]);
        if (decke) quad(a.l, b.l, b.r, a.r, decke);
      }
    };
  for (const [a, b] of st.geo.e.br || []) {
    const P = [],
      stelle = i => {
        i = clamp(Math.round(i), 0, st.n - 1);
        const hw = st.hw[i] + 0.85,
          cs = Math.cos(st.h[i]) * hw,
          sn = Math.sin(st.h[i]) * hw,
          y = st.y[i] - 0.1;
        return { l: [st.x[i] + cs, y, st.z[i] - sn], r: [st.x[i] - cs, y, st.z[i] + sn] };
      };
    for (let i = a - 1; i < b + 1; i += 3) P.push(stelle(i));
    P.push(stelle(b + 1));
    platte(P, 1.15);
    const k = Math.round((b - a) / 42);
    for (let j = 1; j < k; j++) {
      const i = Math.round(a + ((b - a) * j) / k);
      if (st.y[i] - NICK.hoehe(st.x[i], st.z[i]) > 3) pfeiler(st.x[i], st.y[i] - 1.2, st.z[i], st.h[i], st.hw[i] * 0.72);
    }
  }
  for (const { w: b, L } of st.stege || []) {
    const h = L.map((q, i) => {
        const a = L[Math.max(0, i - 1)],
          e = L[Math.min(L.length - 1, i + 1)];
        return Math.atan2(e[0] - a[0], e[2] - a[2]);
      }),
      P = L.map(([x, y, z], i) => ({ l: [x + (Math.cos(h[i]) * b) / 2, y, z - (Math.sin(h[i]) * b) / 2], r: [x - (Math.cos(h[i]) * b) / 2, y, z + (Math.sin(h[i]) * b) / 2] }));
    platte(P, b > 4 ? 1 : 0.45, b === 5 ? [0.42, 0.37, 0.33] : [0.45, 0.44, 0.43]);
    for (let i = 1; i < P.length; i++)
      for (const [k, d] of [
        ['l', 1],
        ['r', -1],
      ]) {
        const A = P[i - 1][k],
          B = P[i][k],
          m = Math.max(1, Math.round(Math.hypot(B[0] - A[0], B[2] - A[2]) / 4));
        for (let j = 0; j < m; j++) {
          const q = t => [0, 1, 2].map(v => lerp(A[v], B[v], t / m)),
            [e, f] = [q(j), q(j + 1)];
          st.walls.push({ kind: 'gelaender', ax: e[0], ay: e[1], az: e[2], bx: f[0], by: f[1], bz: f[2], h: 1, d, nur: 1, alive: true });
        }
      }
    for (let i = 2; i < L.length - 1; i += 2) {
      const [x, y, z] = L[i],
        j = st.nearest(x, z);
      if (y - NICK.hoehe(x, z) > 3.4 && Math.hypot(st.x[j] - x, st.z[j] - z) > st.hw[j] + 2.6 + b / 2) pfeiler(x, y - (b > 4 ? 1 : 0.45), z, h[i], b * 0.36);
    }
  }
  if (!p.length) return;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2));
  g.setAttribute('farbe', new THREE.Float32BufferAttribute(c, 3));
  w.addMesh(new THREE.Mesh(g, mat(['VFARBE'], { map: nickBild('putz') }, { side: THREE.DoubleSide })));
};
