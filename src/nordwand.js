/* Hauswände in Vorpommern: Backstein mit Segmentbogen, Rauputz, Ställe, Hallen, Feldsteinkirchen und Backsteingotik, gemalt nach Fotos der Orte */
import { canvas, toTex } from './tex.js';
import { rng } from './util.js';

const S = 512,
  TEX = {};
/* Ziegelverband: m Meter je Kachel in der Breite, h in der Höhe */
const ziegel = (g, R, m, h, [r, b, c] = [168, 92, 68], fuge = '#b7a796') => {
  g.fillStyle = fuge;
  g.fillRect(0, 0, S, S);
  const lagen = Math.round(h / 0.085),
    d = S / lagen,
    n = Math.round(m / 0.26),
    l = S / n;
  for (let y = 0; y < lagen; y++)
    for (let x = -1; x < n + 1; x++) {
      const v = R.range(0.78, 1.14);
      g.fillStyle = `rgb(${r * v},${b * v},${c * v})`;
      g.fillRect((x + (y % 2) / 2) * l + 0.5, y * d + 0.5, l - 1, d - 1.1);
    }
  for (let i = 0; i < 40; i++) {
    g.fillStyle = `rgba(40,24,18,${R() * 0.1})`;
    g.fillRect(R() * S, R() * S, R.range(10, 70), R.range(10, 90));
  }
};
const glas = (g, x, y, w, h) => {
  const q = g.createLinearGradient(x, y, x + w, y + h);
  q.addColorStop(0, '#5d707b');
  q.addColorStop(0.45, '#2a343b');
  q.addColorStop(1, '#171d22');
  g.fillStyle = q;
  g.fillRect(x, y, w, h);
};
const rauh = (g, R, v, a = 0.1) => {
  g.fillStyle = `rgb(${v},${v},${v - 4})`;
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 7000; i++) {
    g.fillStyle = `rgba(${R() < 0.55 ? '0,0,0' : '255,255,255'},${R() * a})`;
    g.fillRect(R() * S, R() * S, 2.2, 2.2);
  }
};
const spitzbogen = (g, x, w, y0, y1) => {
  /* Fensteröffnung von y1 (unten) bis y0 (Spitze) */
  const k = y0 + w * 0.95;
  g.beginPath();
  g.moveTo(x - w / 2, y1);
  g.lineTo(x - w / 2, k);
  g.quadraticCurveTo(x - w / 2, y0 + w * 0.3, x, y0);
  g.quadraticCurveTo(x + w / 2, y0 + w * 0.3, x + w / 2, k);
  g.lineTo(x + w / 2, y1);
  g.closePath();
};
const feldstein = (g, R) => {
  g.fillStyle = '#a79d8d';
  g.fillRect(0, 0, S, S);
  for (let y = 0; y < S; ) {
    const h = R.range(24, 46);
    for (let x = -R() * 40; x < S; ) {
      const b = R.range(26, 66),
        f = R.pick([[150, 138, 124], [128, 122, 118], [168, 146, 126], [140, 112, 100], [112, 112, 112], [176, 164, 146]]),
        v = R.range(0.85, 1.12);
      g.fillStyle = `rgb(${f.map(q => q * v).join(',')})`;
      g.beginPath();
      g.ellipse(x + b / 2, y + h / 2, b / 2 - 2, h / 2 - 2, R.range(-0.15, 0.15), 0, 7);
      g.fill();
      g.fillStyle = 'rgba(0,0,0,0.16)';
      g.fillRect(x + 6, y + h - 8, b - 14, 3);
      x += b;
    }
    y += h;
  }
};
const MALER = {
  /* eine Achse 3,1 m x Geschoss 2,9 m */
  zfenster: (g, R) => {
    ziegel(g, R, 3.1, 2.9);
    const x0 = 158,
      x1 = 354,
      y0 = 124,
      y1 = 370;
    /* Segmentbogen aus Rollschicht */
    for (let i = 0; i < 17; i++) {
      const a = (i / 16 - 0.5) * 0.9,
        v = R.range(0.85, 1.1);
      g.save();
      g.translate(256 + Math.sin(a) * 262, y0 + 226 - Math.cos(a) * 262);
      g.rotate(a);
      g.fillStyle = `rgb(${150 * v},${78 * v},${56 * v})`;
      g.fillRect(-7, -22, 13, 40);
      g.restore();
    }
    g.fillStyle = '#f2f0ea';
    g.beginPath();
    g.moveTo(x0, y1);
    g.lineTo(x0, y0);
    g.quadraticCurveTo(256, y0 - 34, x1, y0);
    g.lineTo(x1, y1);
    g.fill();
    glas(g, x0 + 12, y0 + 6, x1 - x0 - 24, y1 - y0 - 18);
    g.fillStyle = 'rgba(238,238,232,0.8)';
    g.fillRect(x0 + 12, y0 + 6, 40, y1 - y0 - 18);
    g.fillRect(x1 - 52, y0 + 6, 40, y1 - y0 - 18);
    g.fillStyle = '#f2f0ea';
    g.fillRect(250, y0, 12, y1 - y0);
    g.fillRect(x0, y0 + 66, x1 - x0, 9);
    g.fillStyle = '#8c4f3b';
    g.fillRect(x0 - 12, y1, x1 - x0 + 24, 14);
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.fillRect(x0 - 12, y1 + 14, x1 - x0 + 24, 6);
  },
  zwand: (g, R) => ziegel(g, R, 2.4, 2.4),
  /* Stall aus Backstein: 4 m x ganze Höhe, kleine Eisenfenster */
  zstall: (g, R) => {
    ziegel(g, R, 4, 3.4, [158, 84, 62]);
    for (const x of [128, 384]) {
      g.fillStyle = '#7d4636';
      g.fillRect(x - 52, 142, 104, 20);
      glas(g, x - 44, 162, 88, 84);
      g.strokeStyle = '#c9c5bb';
      g.lineWidth = 5;
      for (let i = 0; i <= 3; i++) {
        g.beginPath();
        g.moveTo(x - 44 + i * 29.3, 162);
        g.lineTo(x - 44 + i * 29.3, 246);
        g.stroke();
      }
      g.beginPath();
      g.moveTo(x - 44, 204);
      g.lineTo(x + 44, 204);
      g.stroke();
      g.fillStyle = '#8c4f3b';
      g.fillRect(x - 54, 246, 108, 10);
    }
  },
  ztor: (g, R) => {
    ziegel(g, R, 4, 3.4, [158, 84, 62]);
    g.fillStyle = '#4d5a45';
    g.fillRect(96, 110, 320, 402);
    for (let x = 96; x < 416; x += 20) {
      g.fillStyle = `rgba(0,0,0,${R.range(0.1, 0.3)})`;
      g.fillRect(x, 110, 2.5, 402);
    }
    g.fillStyle = 'rgba(0,0,0,0.4)';
    g.fillRect(254, 110, 5, 402);
    g.fillStyle = '#2f372b';
    for (const y of [170, 420]) g.fillRect(96, y, 320, 12);
  },
  /* grauer Rauputz: eine Achse 3,1 m x 2,8 m */
  rfenster: (g, R) => {
    rauh(g, R, 224, 0.13);
    const x0 = 150,
      x1 = 362,
      y0 = 120,
      y1 = 352;
    g.fillStyle = 'rgba(0,0,0,0.14)';
    g.fillRect(x0 - 16, y0 - 12, x1 - x0 + 32, y1 - y0 + 34);
    g.fillStyle = '#f4f3ef';
    g.fillRect(x0 - 2, y0 - 2, x1 - x0 + 4, y1 - y0 + 4);
    glas(g, x0 + 9, y0 + 9, x1 - x0 - 18, y1 - y0 - 18);
    g.fillStyle = 'rgba(236,236,230,0.72)';
    g.fillRect(x0 + 9, y0 + 9, x1 - x0 - 18, 46);
    g.fillStyle = '#f4f3ef';
    g.fillRect(250, y0, 11, y1 - y0);
    g.fillStyle = '#bdbab1';
    g.fillRect(x0 - 14, y1 + 2, x1 - x0 + 28, 10);
    g.fillStyle = 'rgba(0,0,0,0.2)';
    g.fillRect(x0 - 14, y1 + 12, x1 - x0 + 28, 5);
  },
  rauputz: (g, R) => rauh(g, R, 224, 0.13),
  /* Halle aus der Zeit der Genossenschaften: Betonplatten mit Lichtband, 6 m x ganze Höhe */
  lpg: (g, R) => {
    rauh(g, R, 208, 0.09);
    g.fillStyle = 'rgba(0,0,0,0.3)';
    g.fillRect(0, 0, 4, S);
    for (const y of [170, 340]) g.fillRect(0, y, S, 3);
    glas(g, 40, 74, 432, 88);
    g.fillStyle = '#c4c0b4';
    for (let x = 40; x <= 472; x += 54) g.fillRect(x - 3, 74, 6, 88);
    g.fillRect(40, 116, 432, 5);
    for (let i = 0; i < 26; i++) {
      const x = R() * S,
        q = g.createLinearGradient(0, 162, 0, 330);
      q.addColorStop(0, 'rgba(60,54,44,0.22)');
      q.addColorStop(1, 'rgba(60,54,44,0)');
      g.fillStyle = q;
      g.fillRect(x, 162, R.range(3, 12), 170);
    }
  },
  /* Backsteingotik: 6 m Achse über die ganze Wandhöhe */
  gotik: (g, R) => {
    ziegel(g, R, 6, 12, [152, 80, 58], '#a5968a');
    for (const x of [4, S - 30]) {
      g.fillStyle = 'rgba(70,28,16,0.28)';
      g.fillRect(x, 60, 26, 452);
      g.fillStyle = 'rgba(255,220,190,0.14)';
      g.fillRect(x, 60, 7, 452);
    }
    for (const [e, f] of [[30, '#7d4331'], [16, '#955441'], [0, '#1f262c']]) {
      spitzbogen(g, 256, 190 + e, 84 - e * 0.7, 424 + e * 0.3);
      g.fillStyle = f;
      g.fill();
    }
    g.save();
    spitzbogen(g, 256, 190, 84, 424);
    g.clip();
    g.strokeStyle = '#a06450';
    g.lineWidth = 9;
    for (const x of [209, 303]) {
      g.beginPath();
      g.moveTo(x, 430);
      g.lineTo(x, 130);
      g.stroke();
    }
    g.strokeStyle = 'rgba(170,186,196,0.35)';
    g.lineWidth = 1.6;
    for (let y = 100; y < 430; y += 15) {
      g.beginPath();
      g.moveTo(150, y);
      g.lineTo(362, y);
      g.stroke();
    }
    g.restore();
    g.fillStyle = 'rgba(0,0,0,0.22)';
    g.fillRect(0, 470, S, 8);
  },
  /* Turmwand aus Backstein mit hohen Blenden, 7 m x 14 m */
  blenden: (g, R) => {
    ziegel(g, R, 7, 14, [150, 78, 56], '#a5968a');
    for (const x of [90, 200, 312, 422]) {
      spitzbogen(g, x, 72, 62, 420);
      g.fillStyle = '#6f3a2a';
      g.fill();
      spitzbogen(g, x + 3, 62, 72, 420);
      g.fillStyle = '#c9b9a6';
      g.fill();
      g.fillStyle = 'rgba(0,0,0,0.5)';
      spitzbogen(g, x + 3, 24, 150, 360);
      g.fill();
    }
    g.fillStyle = 'rgba(40,16,10,0.4)';
    g.fillRect(0, 452, S, 10);
    g.fillStyle = 'rgba(255,220,190,0.2)';
    g.fillRect(0, 446, S, 6);
  },
  /* Feldsteinkirche: 5,5 m Achse über die Wandhöhe, Fenster in Backstein gefasst */
  ffenster: (g, R) => {
    feldstein(g, R);
    for (const [e, f] of [[44, '#9a5742'], [24, '#84462f'], [0, '#252c31']]) {
      spitzbogen(g, 256, 110 + e, 140 - e * 0.7, 380 + e * 0.35);
      g.fillStyle = f;
      g.fill();
    }
    g.fillStyle = 'rgba(200,205,205,0.4)';
    g.fillRect(254, 150, 4, 230);
    for (let y = 190; y < 380; y += 26) g.fillRect(201, y, 110, 2);
  },
  ffeld: feldstein,
  /* hohe Sprossenfenster der Altstadt: eine Achse 2,6 m x 3,3 m */
  afenster: (g, R) => {
    rauh(g, R, 236, 0.05);
    const x0 = 150,
      x1 = 362,
      y0 = 86,
      y1 = 400;
    g.fillStyle = 'rgba(0,0,0,0.13)';
    g.fillRect(x0 - 26, y0 - 22, x1 - x0 + 56, y1 - y0 + 50);
    g.fillStyle = '#fbfaf5';
    g.fillRect(x0 - 24, y0 - 24, x1 - x0 + 48, y1 - y0 + 44);
    glas(g, x0, y0, x1 - x0, y1 - y0);
    g.fillStyle = '#f3f1ea';
    g.fillRect(x0, y0, 9, y1 - y0);
    g.fillRect(x1 - 9, y0, 9, y1 - y0);
    g.fillRect(249, y0, 14, y1 - y0);
    g.fillRect(x0, y0 + 96, x1 - x0, 12);
    for (const y of [y0 + 198, y0 + 256]) g.fillRect(x0, y, x1 - x0, 5);
    g.fillStyle = '#d8d3c6';
    g.fillRect(x0 - 32, y1 + 18, x1 - x0 + 64, 12);
  },
  /* Erdgeschoss mit Schaufenstern: 5,2 m x 3,6 m */
  schaufenster: (g, R) => {
    rauh(g, R, 232, 0.05);
    for (const [x, w] of [[28, 200], [284, 200]]) {
      g.fillStyle = '#3c3a36';
      g.fillRect(x - 8, 92, w + 16, 372);
      glas(g, x, 148, w, 300);
      g.fillStyle = `rgba(${R.pick(['214,190,140', '190,205,214', '206,170,150'])},0.35)`;
      g.fillRect(x + 12, 300, w - 24, 140);
      g.fillStyle = R.pick(['#8c2f2a', '#2e4a63', '#3f5a3c']);
      g.fillRect(x - 8, 92, w + 16, 46);
      g.fillStyle = 'rgba(245,240,225,0.9)';
      for (let k = 0; k < 7; k++) g.fillRect(x + 24 + k * 22, 108, R.range(8, 18), 14);
    }
    g.fillStyle = '#4a3a2c';
    g.fillRect(238, 150, 36, 314);
  },
};
const tuer = (g, R, farbe) => {
  g.fillStyle = 'rgba(0,0,0,0.2)';
  g.fillRect(168, 92, 188, 420);
  g.fillStyle = '#f2f0ea';
  g.fillRect(172, 96, 172, 416);
  glas(g, 186, 108, 144, 52);
  g.fillStyle = farbe;
  g.fillRect(186, 172, 144, 324);
  g.fillStyle = 'rgba(0,0,0,0.28)';
  for (const [x, y, b, h] of [[200, 190, 50, 120], [266, 190, 50, 120], [200, 332, 50, 140], [266, 332, 50, 140]]) {
    g.fillRect(x, y, b, 4);
    g.fillRect(x, y, 4, h);
    g.fillRect(x, y + h, b, 2);
    g.fillRect(x + b, y, 2, h);
  }
  g.fillStyle = '#d8c88e';
  g.fillRect(308, 318, 14, 8);
  g.fillStyle = '#a5a198';
  g.fillRect(150, 494, 212, 18);
};
Object.assign(MALER, {
  ztuer: (g, R) => {
    ziegel(g, R, 3.1, 2.9);
    tuer(g, R, '#3f5a44');
  },
  rtuer: (g, R) => {
    rauh(g, R, 224, 0.13);
    tuer(g, R, '#6a4a30');
  },
  /* geschnitzte Haustür der Altstadt */
  atuer: (g, R) => {
    rauh(g, R, 236, 0.05);
    tuer(g, R, '#2f4a5c');
  },
});
/* Haustür und geschlossene Wand zu jeder Fensterwand */
export const NORDTUER = { zfenster: 'ztuer', rfenster: 'rtuer', afenster: 'atuer' },
  NORDWAND = { zfenster: 'zwand', rfenster: 'rauputz' };
export const nordTextur = k => {
  if (!MALER[k]) return null;
  if (TEX[k]) return TEX[k];
  const c = canvas(S, S);
  MALER[k](c.getContext('2d'), rng(k.length * 131 + k.charCodeAt(0) * 7 + k.charCodeAt(1)));
  return (TEX[k] = toTex(c, { aniso: 8 }));
};

const zufall = (h, k) => {
  const v = Math.sin(h.x * 12.9898 + h.z * 78.233 + k * 37.719) * 43758.5453;
  return v - Math.floor(v);
};
/* Putzfarben: Dorf, Neubau, Altstadt */
const DORF = [[0.96, 0.94, 0.88], [0.94, 0.88, 0.72], [0.86, 0.84, 0.8], [0.72, 0.7, 0.67], [0.93, 0.8, 0.66], [0.8, 0.85, 0.8], [0.97, 0.96, 0.94], [0.66, 0.64, 0.61]],
  BLOCK = [[0.93, 0.88, 0.74], [0.9, 0.9, 0.88], [0.78, 0.76, 0.72], [0.93, 0.83, 0.68], [0.84, 0.88, 0.9]],
  ALT = [[0.97, 0.93, 0.8], [0.95, 0.95, 0.92], [0.93, 0.76, 0.6], [0.84, 0.9, 0.84], [0.96, 0.88, 0.64], [0.9, 0.72, 0.64], [0.84, 0.88, 0.93], [0.88, 0.86, 0.8]],
  ROT = [1, 1, 1];
const n1 = (L, a) => Math.max(1, Math.round(L / a));
/* [Textur, u, v, in Weltmaßen, Giebel, Farbe, Giebelfarbe]: 40 Wohnhaus, 41 Stall und Schuppen, 42 Halle, 43 Wohnblock, 44 Altstadt, 45 Backsteinkirche, 46 Feldsteinkirche, 47 verputzte Kirche, 48 Kirchturm, 49 Speicher */
/* Häuser am Markt, deren Schauseite ein Foto trägt: passende Seitenwände [x, z, Wand, Farbe] */
const MARKT = [
  [-1235.5, 1289, 'afenster', [0.66, 0.2, 0.17]],
  [2061.5, -591.6, 'afenster', [0.93, 0.9, 0.84]],
  [-1358.5, 1287.2, 'zfenster', [0.86, 0.82, 0.8]],
];
export const nordWand = (h, L, eh) => {
  for (const [x, v, k, f] of MARKT)
    if (Math.abs(h.x - x) + Math.abs(h.z - v) < 5) return L < 3 ? [k === 'afenster' ? 'putz' : 'zwand', 1, 1, 1, k === 'afenster' ? 'putz' : 'zwand', f, f] : [k, n1(L, 3), n1(eh, 3.6), 0, k === 'afenster' ? 'putz' : 'zwand', f, f];
  const z = zufall(h, 1),
    q = zufall(h, 2);
  switch (h.art) {
    case 41: {
      if (z < 0.42) return L < 2.2 ? ['zwand', 1, 1, 1, 'zwand', ROT, ROT] : [L < 8 && q < 0.4 ? 'ztor' : 'zstall', n1(L, L < 8 && q < 0.4 ? 4.4 : 4), 1, 0, 'zwand', ROT, ROT];
      if (z < 0.6 && h.r < 7 && eh < 4.2) return ['brett', L / 2.4, eh / 2.4, 1, 'brett', [0.78, 0.72, 0.66], [0.78, 0.72, 0.66]];
      const f = DORF[Math.floor(q * 997) % DORF.length];
      if (L > 4 && eh > 3.3) return ['rfenster', n1(L, 4.2), n1(eh, 3), 0, 'rauputz', f, f];
      return L > 2.4 && L < 6.4 && eh < 3.6 && z > 0.8 ? ['tor', 1, 1, 0, 'rauputz', f, f] : ['rauputz', 1, 1, 1, 'rauputz', f, f];
    }
    case 42: {
      const f = z < 0.4 ? [0.92, 0.91, 0.88] : z < 0.7 ? [0.72, 0.78, 0.74] : [0.86, 0.84, 0.76];
      return eh < 2.4 || L < 3 ? ['rauputz', 1, 1, 1, 'blech', f, f] : z < 0.55 ? ['lpg', n1(L, 6), 1, 0, 'blech', f, f] : ['blech', L / 3.2, eh / 3.2, 0, 'blech', f, f];
    }
    case 43: {
      const f = BLOCK[Math.floor(q * 997) % BLOCK.length];
      return L < 3 ? ['rauputz', 1, 1, 1, 'rauputz', f, f] : ['rfenster', n1(L, 3), n1(eh, 2.8), 0, 'rauputz', f, f];
    }
    case 44: {
      if (z < 0.16) return L < 2.2 ? ['zwand', 1, 1, 1, 'zwand', ROT, ROT] : ['zfenster', n1(L, 2.7), n1(eh, 3.2), 0, 'zwand', ROT, ROT];
      const f = ALT[Math.floor(q * 997) % ALT.length];
      return L < 2 || eh < 2 ? ['putz', 1, 1, 1, 'putz', f, f] : ['afenster', n1(L, 2.5), n1(eh, 3.2), 0, 'putz', f, f];
    }
    case 49:
      return L < 2 ? ['zwand', 1, 1, 1, 'zwand', ROT, ROT] : ['zfenster', n1(L, 3.9), n1(eh, 3), 0, 'zwand', [0.94, 0.9, 0.88], [0.94, 0.9, 0.88]];
    case 45:
      if (eh > 24) return L < 2.4 ? ['zwand', 1, 1, 1, 'zwand', ROT, ROT] : ['blenden', n1(L, 7), n1(eh, 13), 0, 'zwand', ROT, ROT];
      return L < 3.4 || eh < 3.6 ? ['zwand', 1, 1, 1, 'zwand', [0.9, 0.88, 0.86], [0.9, 0.88, 0.86]] : ['gotik', n1(L, 6.2), 1, 0, 'zwand', ROT, [0.92, 0.9, 0.88]];
    case 46:
      return L < 3.4 || eh < 2.6 ? ['ffeld', 1, 1, 1, 'zwand', ROT, [0.95, 0.92, 0.9]] : ['ffenster', n1(L, 5.5), 1, 0, 'zwand', ROT, [0.95, 0.92, 0.9]];
    case 47: {
      const f = [0.95, 0.92, 0.84];
      return L < 3.4 || eh < 2.6 ? ['putz', 1, 1, 1, 'putz', f, f] : ['kirche', n1(L, 5.2), 1, 0, 'putz', f, f];
    }
    case 48:
      return L < 2 ? ['zwand', 1, 1, 1, 'zwand', ROT, ROT] : ['blenden', n1(L, 7), n1(eh, 13), 0, 'zwand', ROT, ROT];
    default: {
      if (z < 0.36) return L < 2.4 || eh < 1.9 ? ['zwand', 1, 1, 1, 'zwand', ROT, ROT] : ['zfenster', n1(L, 3.1), n1(eh, 2.9), 0, 'zwand', ROT, ROT];
      const f = DORF[Math.floor(q * 997) % DORF.length];
      return L < 2.4 || eh < 1.9 ? ['rauputz', 1, 1, 1, 'rauputz', f, f] : ['rfenster', n1(L, 3.1), n1(eh, 2.8), 0, z > 0.85 ? 'brett' : 'rauputz', f, z > 0.85 ? [0.72, 0.66, 0.6] : f];
    }
  }
};
