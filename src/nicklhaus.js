/* Nicklgut: Höfe, Häuser, Weilerschilder nach Grundrissen und Höhen der echten Gebäude */
import * as THREE from 'three';
import { canvas, toTex } from './tex.js';
import { rng, lerp, vnoise, clamp } from './util.js';
import { mat, Geo } from './world.js';

const nickTex = {};
/* Weiler auf Vilshofener Gebiet, alle anderen gehören zu Ortenburg */
const VILSHOFEN = new Set(['Aichberg', 'Edlpoint', 'Eglsöd', 'Einöd', 'Gießhübl', 'Habernagl', 'Haimbuch', 'Hattenham', 'Hausbach', 'Holzhäuser', 'Kothwies', 'Kuffing', 'Marterberg', 'Pickling', 'Scheunöd', 'Waldhof', 'Zeitlarn']);

const nickBild = k => {
  if (nickTex[k]) return nickTex[k];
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
    const [a, b] = o.gross ? ['#f6c814', '#15130f'] : ['#16603a', '#f6d32a'];
    g.fillStyle = b;
    g.fillRect(0, 0, 256, 170);
    g.fillStyle = a;
    g.fillRect(5, 5, 246, 160);
    g.fillStyle = b;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let s = 50;
    for (; (g.font = `bold ${s}px Arial`), g.measureText(o.name).width > 224;) s -= 2;
    g.fillText(o.name, 128, 62);
    g.font = 'bold 21px Arial';
    g.fillText(VILSHOFEN.has(o.name) ? 'Stadt Vilshofen' : 'Markt Ortenburg', 128, 112);
    g.fillText('Lkr. Passau', 128, 140);
  }
  return (nickTex[k] = toTex(c, { clampS: 1, clampT: 1, aniso: 8 }));
};

export const nickHaeuser = w => {
  const st = w.st,
    NICK = st.nick,
    E = {},
    M = (w.nickM = {}),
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
    // Dreieck an der Hoehe y0 teilen
    teile = (T, y0, unten) => {
      const o = [];
      for (let i = 0; i < 3; i++) {
        const a = T[i],
          b = T[(i + 1) % 3],
          ia = unten ? a[1] <= y0 : a[1] >= y0,
          ib = unten ? b[1] <= y0 : b[1] >= y0;
        if (ia) {
          o.push(a);
        }
        if (ia !== ib) {
          const t = (y0 - a[1]) / (b[1] - a[1]);
          o.push([lerp(a[0], b[0], t), y0, lerp(a[2], b[2], t)]);
        }
      }
      const r = [];
      for (let i = 1; i < o.length - 1; i++) r.push([o[0], o[i], o[i + 1]]);
      return r;
    };
  st.haeuser.forEach(h => {
    const zf = vnoise(h.x * 0.37, h.z * 0.41, 3),
      l0 = (h.c[0] + h.c[1] + h.c[2]) / 3,
      dc = h.c.map(v => clamp(v * 1.75 + 0.02, 0.08, 1.15)),
      boden = st.height(h.x, h.z, -1),
      eh0 = Math.max(2.2, h.e),
      gross = h.r > 7.5,
      // Ortskern: verputzte Bürgerhäuser statt Scheunen
      kern = NICK.stadt && (h.art < 2 || (h.art < 4 && eh0 > 3.4 && h.r > 5)) && st.haeuser.reduce((n, o) => n + (Math.hypot(o.x - h.x, o.z - h.z) < 45), 0) > 7,
      col = (kern ? markt : ton)[Math.floor(zf * 997) % 6],
      holz = !kern && zf * 7.3 - Math.floor(zf * 7.3) < 0.5;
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
        N = [nx / l, ny / l, nz / l];
      if (f.dach) {
        if (N[1] < 0) {
          N = N.map(v => -v);
        }
        // u entlang der Traufe, v Falllinie
        const hl = Math.hypot(N[0], N[2]),
          tx = hl > 0.02 ? N[2] / hl : 1,
          tz = hl > 0.02 ? -N[0] / hl : 0,
          e = netz(l0 > 0.52 ? 'blech' : 'dach', h.x, h.z);
        for (let i = 0; i < f.T.length; i += 3) {
          const T = [P[f.T[i]], P[f.T[i + 1]], P[f.T[i + 2]]];
          dreieck(e, T[0], T[1], T[2], N, q => [(q[0] * tx + q[2] * tz) / 2.4, hl > 0.05 ? q[1] / hl / 2.4 : (q[0] * tz - q[2] * tx) / 2.4], dc);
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
          art =
            h.art === 0 || (kern && eh > 3.4)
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
          nu = art === 'scheune' || art === 'blech' ? L / 3.2 : art === 'tor' ? 1 : Math.max(1, Math.round(L / (art === 'schloss' ? 3.8 : art === 'kirche' ? (eh > 2.2 * L ? 20 : 5.5) : 3.1))),
          nv = art === 'scheune' ? 1 : art === 'blech' ? eh / 3.2 : art === 'tor' ? 1 : art === 'schloss' ? Math.max(1, Math.round(eh / 4)) : art === 'kirche' ? Math.max(1, Math.round(eh / (eh > 2.2 * L ? 9 : 14))) : Math.max(1, Math.round(eh / 2.75)),
          uf = q => [((q[0] * tx + q[2] * tz - lo) / L) * nu, ((q[1] - y0) / eh) * nv],
          giebel = h.art === 0 ? (holz && gross ? 'brett' : 'putz') : kern || h.art > 3 ? 'putz' : h.art === 1 ? (art === 'scheune' ? 'brett' : 'putz') : 'blech',
          ug = q => [(q[0] * tx + q[2] * tz) / 2.4, q[1] / 2.4],
          weiss = art === 'scheune' ? [1, 1, 1] : h.art === 4 ? [0.99, 0.95, 0.84] : h.art === 5 ? [1, 0.98, 0.93] : col;
        for (let i = 0; i < f.T.length; i += 3) {
          const T = [P[f.T[i]], P[f.T[i + 1]], P[f.T[i + 2]]];
          for (const t of top > ye + 0.3 ? teile(T, ye, true) : [T]) dreieck(netz(art, h.x, h.z), t[0], t[1], t[2], N, uf, weiss);
          if (top > ye + 0.3) for (const t of teile(T, ye, false)) dreieck(netz(giebel, h.x, h.z), t[0], t[1], t[2], N, ug, giebel === 'brett' ? [0.95, 0.92, 0.9] : h.art > 3 ? weiss : col);
        }
        // Sockel bis unter das Gelaende
        if (boden < y0 + 3) {
          const a = [lo, hi].map(d => {
              let b = P[0];
              for (const q of P)
                if (q[1] < y0 + 0.6 && Math.abs(q[0] * tx + q[2] * tz - d) < Math.abs(b[0] * tx + b[2] * tz - d)) {
                  b = q;
                }
              return b;
            }),
            e = netz('putz', h.x, h.z),
            A = [a[0][0], y0 - 2.5, a[0][2]],
            B = [a[1][0], y0 - 2.5, a[1][2]],
            gr = [0.62, 0.61, 0.59];
          dreieck(e, A, B, [a[1][0], y0, a[1][2]], N, ug, gr);
          dreieck(e, A, [a[1][0], y0, a[1][2]], [a[0][0], y0, a[0][2]], N, ug, gr);
        }
      }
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
        ya = NICK.hoehe(...a),
        yb = NICK.hoehe(...b),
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
    M[art] ??= mat(['VFARBE'], { map: nickBild(art) }, { side: THREE.DoubleSide });
    w.addMesh(new THREE.Mesh(g, M[art]));
  }
  // Schilder
  for (const o of st.schilder) {
    const g = new Geo(),
      [a, b, y] = o.art === 'ort' ? [0.62, 0.82, 1.55] : [0.3, 0.4, 2.0];
    if (o.art === 'ort') for (const x of [-0.5, 0.5]) g.box(x - 0.03, -0.4, -0.03, x + 0.03, y + b, 0.03, 'metall');
    else g.box(-0.03, -0.4, -0.03, 0.03, y, 0.03, 'metall');
    const s = new THREE.Mesh(g.build(), w.atMat),
      f = new THREE.BufferGeometry(),
      // Vorderseite zeigt dem ankommenden Fahrer entgegen (-z im Schildsystem)
      z = -0.045;
    f.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([a, y, z, -a, y, z, -a, y + b, z, a, y + b, z, -a, y, z + 0.02, a, y, z + 0.02, a, y + b, z + 0.02, -a, y + b, z + 0.02], 3),
    );
    f.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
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
      w.addMesh(m);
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
    const m = new THREE.Mesh(g.build(), w.atMat);
    m.geometry.applyMatrix4(new THREE.Matrix4().makeRotationY(ry));
    m.geometry.applyMatrix4(new THREE.Matrix4().makeTranslation(x, y, z));
    w.addMesh(m);
  }
};
