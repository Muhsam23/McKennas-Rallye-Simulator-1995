/* Stadtturm Vilshofen: In den Gebäudedaten fehlt vorn ein Stück Wand, und der Bogen liegt neben der Fahrbahn.
   Beide Torseiten neu mit einem Bogen über der Durchfahrt, Umrisse nach den vorhandenen Wandkanten [x, y, z] */
import * as THREE from 'three';
import { lerp } from './util.js';

const KAEMPFER = 10.36,
  SCHEITEL = 11.2;
/* oben: Oberkante von einer Hausecke zur anderen, tor: Bogenansätze [x, z] in derselben Richtung */
const SEITEN = [
  {
    weg: [70],
    oben: [
      [-351.14, 35.26, 23.36],
      [-350.88, 35.42, 22.96],
      [-350.88, 40.8, 22.96],
      [-350.86, 40.82, 22.94],
      [-349.54, 40.86, 20.86],
      [-349.5, 40.8, 20.8],
      [-349.5, 35.4, 20.8],
      [-349.24, 35.22, 20.38],
      [-347.94, 34.4, 18.28],
      [-347.9, 34.36, 18.2],
    ],
    tor: [
      [-351.14, 23.36],
      [-348.16, 18.61],
    ],
  },
  {
    weg: [71, 52, 54, 56],
    oben: [
      [-341.6, 35.18, 24.86],
      [-341.8, 35.3, 25.16],
      [-341.9, 35.36, 25.3],
      [-341.9, 40.8, 25.3],
      [-341.98, 40.92, 25.42],
      [-343.38, 40.96, 27.66],
      [-343.48, 40.8, 27.82],
      [-343.48, 35.32, 27.82],
      [-343.66, 35.2, 28.1],
      [-343.7, 35.16, 28.14],
      [-344.86, 34.36, 30.14],
      [-344.92, 34.4, 30.24],
    ],
    tor: [
      [-341.6, 24.86],
      [-344.52, 29.59],
    ],
  },
];
/* ebenes Vieleck mit Dreiecken, Umlauf nach außen */
const wand = (P, mitte, o = {}) => {
  const a = P[0],
    b = P.reduce((m, p) => (Math.hypot(p[0] - a[0], p[2] - a[2]) > Math.hypot(m[0] - a[0], m[2] - a[2]) ? p : m), a),
    l = Math.hypot(b[0] - a[0], b[2] - a[2]),
    ux = (b[0] - a[0]) / l,
    uz = (b[2] - a[2]) / l,
    s = Math.sign((a[0] - mitte.x) * uz - (a[2] - mitte.z) * ux),
    T = THREE.ShapeUtils.triangulateShape(
      P.map(p => new THREE.Vector2((p[0] - a[0]) * ux + (p[2] - a[2]) * uz, p[1])),
      [],
    ).flat();
  return { dach: 0, P, T, N: [uz * s, 0, -ux * s], ...o };
};

export const stadtturm = haeuser => {
  const h = haeuser.find(h => h.art === 6 && Math.hypot(h.x + 345.9, h.z - 23.12) < 0.1);
  if (!h) return;
  const boden = h.y,
    neu = [];
  for (const { oben, tor } of SEITEN) {
    const [[x0, z0], [x1, z1]] = tor,
      A = oben[0],
      B = oben[oben.length - 1],
      bogen = [];
    for (let i = 0; i <= 16; i++) {
      const w = (Math.PI * i) / 16,
        t = 0.5 - Math.cos(w) / 2;
      bogen.push([lerp(x0, x1, t), KAEMPFER + (SCHEITEL - KAEMPFER) * Math.sin(w), lerp(z0, z1, t)]);
    }
    const unten = [...bogen];
    for (const [e, x, z, ende] of [
      [A, x0, z0, 0],
      [B, x1, z1, 1],
    ]) {
      if (Math.hypot(e[0] - x, e[2] - z) < 0.05) continue;
      const k = [e[0], KAEMPFER, e[2]];
      ende ? unten.push(k) : unten.unshift(k);
      // Pfeiler neben der Durchfahrt
      neu.push(wand([[e[0], boden, e[2]], [x, boden, z], [x, KAEMPFER, z], k], h));
    }
    neu.push(wand([...unten, ...[...oben].reverse()], h, { offen: 1 }));
  }
  const weg = new Set(SEITEN.flatMap(s => s.weg));
  h.f = [...h.f.filter((f, i) => !weg.has(i)), ...neu];
  // Ecken sitzen schon neben der Fahrbahn
  h.passt = 1;
};
