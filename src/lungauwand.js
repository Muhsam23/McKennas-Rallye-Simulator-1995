/* Hauswände im Lungau, gemalt nach Fotos aus Tamsweg, Mauterndorf und St. Michael:
   Putz mit bemalten Fensterfaschen, Blumenkästen, Stadel mit gemauertem Stall, Blockwände, Markthäuser, Kirchenwände */
import { canvas, toTex } from './tex.js';
import { rng, lerp } from './util.js';

const S = 512,
  TEX = {};
const putz = (g, R, v = 240, a = 0.09) => {
  g.fillStyle = `rgb(${v},${v},${v - 3})`;
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 6500; i++) {
    g.fillStyle = `rgba(${R() < 0.55 ? '0,0,0' : '255,255,255'},${R() * a})`;
    g.fillRect(R() * S, R() * S, 2.2, 2.2);
  }
};
const scheibe = (g, x, y, w, h) => {
  const q = g.createLinearGradient(x, y, x + w, y + h);
  q.addColorStop(0, '#62757f');
  q.addColorStop(0.45, '#2b353b');
  q.addColorStop(1, '#171c20');
  g.fillStyle = q;
  g.fillRect(x, y, w, h);
};
/* Fenster mit Sprossen: n Felder hoch */
const fenster = (g, x, y, w, h, holz, n, vorhang = 1) => {
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.fillRect(x - 3, y - 3, w + 6, h + 5);
  g.fillStyle = holz;
  g.fillRect(x, y, w, h);
  const r = 9,
    m = x + w / 2;
  for (const s of [0, 1]) {
    const a = s ? m + 4 : x + r,
      b = w / 2 - r - 4;
    scheibe(g, a, y + r, b, h - 2 * r);
    if (vorhang) {
      // gerade Bahn außen am Rahmen, oben ein Querbehang
      const v = b * 0.42,
        q = s ? a + b - v : a;
      g.fillStyle = 'rgba(232,230,222,0.62)';
      g.fillRect(q, y + r, v, h - 2 * r);
      g.fillRect(a, y + r, b, h * 0.1);
      g.fillStyle = 'rgba(90,90,90,0.22)';
      for (let i = 1; i < 4; i++) g.fillRect(q + (v * i) / 4, y + r, 2, h - 2 * r);
    }
    g.fillStyle = holz;
    for (let i = 1; i < n; i++) g.fillRect(a, y + (h * i) / n - 2.5, b, 5);
  }
};
/* Pelargonien am Fensterbrett */
const blumen = (g, R, x, y, w, rot) => {
  g.fillStyle = '#5a4230';
  g.fillRect(x, y, w, 17);
  for (let i = 0; i < w * 1.5; i++) {
    const a = x + R() * w,
      b = y - 15 + R() * 34;
    g.fillStyle = R() < 0.48 ? R.pick(rot) : R.pick(['#3e5c2c', '#4d6e35', '#335026']);
    g.beginPath();
    g.arc(a, b, R.range(2, 5), 0, 7);
    g.fill();
  }
};
const ROT = ['#c0281e', '#d63a2a', '#a81c1c', '#d8607a'];
/* stehende Bretter, verwittert */
const bretter = (g, R, x0, y0, x1, y1, [r, b, c], d = 22) => {
  for (let x = x0; x < x1; x += d) {
    const v = R.range(0.72, 1.18),
      w = Math.min(d, x1 - x);
    g.fillStyle = `rgb(${r * v},${b * v},${c * v})`;
    g.fillRect(x, y0, w, y1 - y0);
    for (let i = 0; i < 7; i++) {
      g.fillStyle = `rgba(${R() < 0.6 ? '20,12,6' : '210,180,140'},${R() * 0.16})`;
      g.fillRect(x + R() * w, y0 + R() * (y1 - y0), 1.6, R.range(30, 160));
    }
    g.fillStyle = 'rgba(8,5,3,0.75)';
    g.fillRect(x + w - 2.5, y0, 2.5, y1 - y0);
  }
};
const blockwand = (g, R) => {
  const n = 14,
    d = S / n;
  for (let y = 0; y < n; y++) {
    const v = R.range(0.82, 1.14),
      q = g.createLinearGradient(0, y * d, 0, (y + 1) * d);
    q.addColorStop(0, `rgb(${78 * v},${58 * v},${42 * v})`);
    q.addColorStop(0.4, `rgb(${128 * v},${98 * v},${72 * v})`);
    q.addColorStop(1, `rgb(${52 * v},${38 * v},${28 * v})`);
    g.fillStyle = q;
    g.fillRect(0, y * d, S, d);
    g.fillStyle = 'rgba(12,8,5,0.8)';
    g.fillRect(0, (y + 1) * d - 3, S, 3);
    for (let i = 0; i < 14; i++) {
      g.fillStyle = `rgba(20,12,8,${R() * 0.25})`;
      g.fillRect(R() * S, y * d + R() * d, R.range(30, 140), 1.5);
    }
  }
};
const bruchstein = (g, R, y0 = 0, y1 = S) => {
  g.fillStyle = '#9d968a';
  g.fillRect(0, y0, S, y1 - y0);
  for (let y = y0; y < y1; ) {
    const h = R.range(14, 34);
    for (let x = -R() * 30; x < S; ) {
      const b = R.range(20, 74),
        v = R.range(0.72, 1.1),
        f = R.pick([[150, 142, 130], [132, 126, 118], [164, 150, 130], [120, 118, 116], [146, 132, 112]]);
      g.fillStyle = `rgb(${f.map(q => q * v).join(',')})`;
      g.beginPath();
      g.roundRect(x + 1, y + 1, b - 3, Math.min(h, y1 - y) - 3, 5);
      g.fill();
      g.fillStyle = 'rgba(0,0,0,0.18)';
      g.fillRect(x + 4, y + h - 5, b - 9, 2);
      x += b;
    }
    y += h;
  }
};
const spitz = (g, x, w, y0, y1) => {
  const k = y0 + w * 0.95;
  g.beginPath();
  g.moveTo(x - w / 2, y1);
  g.lineTo(x - w / 2, k);
  g.quadraticCurveTo(x - w / 2, y0 + w * 0.3, x, y0);
  g.quadraticCurveTo(x + w / 2, y0 + w * 0.3, x + w / 2, k);
  g.lineTo(x + w / 2, y1);
  g.closePath();
};
const holztuer = (g, R, bogen) => {
  /* Steingewände mit Rundbogen oder gerade, Tür aus Brettern */
  const x0 = 160,
    x1 = 352;
  g.fillStyle = '#c9c2b2';
  g.beginPath();
  if (bogen) g.moveTo(x0 - 24, S), g.lineTo(x0 - 24, 190), g.arc(256, 190, 120, Math.PI, 0), g.lineTo(x1 + 24, S);
  else g.rect(x0 - 20, 96, x1 - x0 + 40, S);
  g.fill();
  g.save();
  g.beginPath();
  if (bogen) g.moveTo(x0, S), g.lineTo(x0, 194), g.arc(256, 194, 96, Math.PI, 0), g.lineTo(x1, S);
  else g.rect(x0, 112, x1 - x0, S);
  g.clip();
  bretter(g, R, x0, 90, x1, S, [104, 70, 42], 32);
  g.fillStyle = 'rgba(0,0,0,0.5)';
  g.fillRect(253, 90, 5, S);
  for (const y of [250, 400]) {
    g.fillStyle = '#2b2622';
    g.fillRect(x0 + 6, y, x1 - x0 - 12, 9);
  }
  if (!bogen) scheibe(g, x0 + 10, 122, x1 - x0 - 20, 46);
  g.restore();
  g.fillStyle = '#9f998e';
  g.fillRect(x0 - 34, 494, x1 - x0 + 68, 18);
};
const MALER = {
  /* Wohnhaus: braunes Holzfenster, helle Fasche, Läden, Blumen. Eine Achse 3,1 m, ein Geschoss 2,8 m */
  lfenster: (g, R) => {
    putz(g, R);
    const x = 168,
      y = 122,
      w = 176,
      h = 232;
    for (const s of [-1, 1]) {
      const a = s < 0 ? x - 72 : x + w + 8;
      g.fillStyle = '#5c4029';
      g.fillRect(a, y - 2, 64, h + 4);
      g.fillStyle = 'rgba(0,0,0,0.28)';
      for (let i = 0; i < 15; i++) g.fillRect(a + 7, y + 10 + i * 15, 50, 4);
      g.fillStyle = 'rgba(255,220,170,0.12)';
      for (let i = 0; i < 15; i++) g.fillRect(a + 7, y + 6 + i * 15, 50, 3);
    }
    fenster(g, x, y, w, h, '#6b4a2e', 3);
    blumen(g, R, x - 14, y + h + 4, w + 28, ROT);
  },
  /* schlichtes Fenster mit weißer Fasche */
  lfasche: (g, R) => {
    putz(g, R);
    g.fillStyle = '#fbfaf5';
    g.fillRect(140, 96, 232, 276);
    g.fillStyle = 'rgba(0,0,0,0.12)';
    g.strokeStyle = 'rgba(0,0,0,0.16)';
    g.lineWidth = 2;
    g.strokeRect(140, 96, 232, 276);
    fenster(g, 166, 120, 180, 226, '#f1efe8', 2);
    g.fillStyle = '#b9b2a3';
    g.fillRect(150, 348, 212, 12);
  },
  /* altes Bauernhaus: kleines tiefes Fenster, gemalter Rahmen mit Giebelchen */
  lalt: (g, R) => {
    putz(g, R, 238, 0.13);
    const q = g.createLinearGradient(0, 0, 0, S);
    q.addColorStop(0, 'rgba(0,0,0,0)');
    q.addColorStop(1, 'rgba(80,70,50,0.10)');
    g.fillStyle = q;
    g.fillRect(0, 0, S, S);
    g.fillStyle = '#b08a4e';
    g.fillRect(176, 152, 160, 190);
    g.beginPath();
    g.moveTo(170, 152);
    g.quadraticCurveTo(256, 92, 342, 152);
    g.fill();
    g.fillStyle = '#8f8b82';
    g.fillRect(190, 166, 132, 162);
    fenster(g, 198, 174, 116, 146, '#59402a', 2, 0);
    g.strokeStyle = 'rgba(20,18,16,0.85)';
    g.lineWidth = 3.5;
    for (let i = 1; i < 4; i++) {
      g.beginPath();
      g.moveTo(198 + i * 29, 172);
      g.lineTo(198 + i * 29, 322);
      g.moveTo(196, 174 + i * 36);
      g.lineTo(316, 174 + i * 36);
      g.stroke();
    }
    blumen(g, R, 186, 326, 140, ROT);
  },
  /* Markthaus: profilierter Steinrahmen, Gesimsband zwischen den Geschossen. Achse 2,6 m, Geschoss 3,1 m */
  lmarkt: (g, R) => {
    putz(g, R, 241, 0.06);
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.fillRect(0, 486, S, 14);
    g.fillStyle = 'rgba(0,0,0,0.18)';
    g.fillRect(0, 500, S, 5);
    g.fillStyle = '#f6f3ea';
    g.fillRect(146, 104, 220, 282);
    g.fillRect(134, 90, 244, 20);
    g.fillRect(138, 380, 236, 18);
    g.fillStyle = 'rgba(0,0,0,0.2)';
    g.fillRect(134, 110, 244, 5);
    g.fillRect(138, 398, 236, 5);
    fenster(g, 168, 126, 176, 246, '#f3f0e8', 3);
  },
  /* Rathaus Tamsweg: ocker gerahmte Fenster mit Zackenband */
  lrathaus: (g, R) => {
    putz(g, R, 243, 0.07);
    g.fillStyle = '#b9862f';
    for (let i = 0; i < 12; i++) {
      for (const [x, y] of [[158, 118 + i * 22], [338, 118 + i * 22]]) g.fillRect(x - (i % 2 ? 4 : 0), y, 22 + (i % 2 ? 4 : 0), 20);
      if (i < 9) for (const y of [108, 366]) g.fillRect(164 + i * 21, y - (i % 2 ? 4 : 0), 19, 22 + (i % 2 ? 4 : 0));
    }
    g.fillStyle = '#d9ab56';
    g.fillRect(176, 124, 168, 246);
    fenster(g, 188, 136, 144, 222, '#5b3b24', 3, 0);
  },
  /* Mauterndorf: braunes Fenster in breitem ockerfarbenem Rahmen */
  locker: (g, R) => {
    putz(g, R, 243, 0.07);
    g.fillStyle = '#c98f2e';
    g.fillRect(146, 100, 220, 292);
    g.fillStyle = 'rgba(60,35,10,0.35)';
    g.fillRect(146, 388, 220, 6);
    fenster(g, 180, 134, 152, 226, '#6b4a2e', 3);
  },
  /* Geschäft im Erdgeschoss */
  lladen: (g, R) => {
    putz(g, R, 241, 0.06);
    g.fillStyle = '#8f8a80';
    g.fillRect(0, 452, S, 60);
    g.fillStyle = '#3f352c';
    g.fillRect(34, 60, 444, 396);
    for (const [x, w] of [[46, 276], [334, 132]]) {
      scheibe(g, x, 74, w, x > 300 ? 378 : 330);
      const q = g.createLinearGradient(0, 74, 0, 404);
      q.addColorStop(0, 'rgba(255,236,190,0.30)');
      q.addColorStop(1, 'rgba(255,236,190,0.06)');
      g.fillStyle = q;
      g.fillRect(x, 74, w, 330);
    }
    /* Auslage */
    for (let i = 0; i < 9; i++) {
      const x = 58 + i * 29,
        h = R.range(24, 92);
      g.fillStyle = `rgba(${R.pick(['196,178,146', '122,84,66', '92,112,116', '206,200,186', '112,98,72', '150,120,90'])},0.62)`;
      g.fillRect(x, 392 - h, R.range(14, 26), h);
    }
    g.fillStyle = 'rgba(120,104,82,0.8)';
    g.fillRect(46, 390, 276, 14);
    g.fillStyle = '#3f352c';
    g.fillRect(46, 404, 276, 50);
    g.fillRect(392, 74, 7, 380);
    g.fillStyle = '#c8b890';
    g.fillRect(380, 268, 6, 40);
    g.fillRect(404, 268, 6, 40);
    /* Spiegelung */
    g.fillStyle = 'rgba(210,225,235,0.12)';
    for (const x of [90, 210, 350]) {
      g.beginPath();
      g.moveTo(x, 74);
      g.lineTo(x + 50, 74);
      g.lineTo(x - 30, 404);
      g.lineTo(x - 66, 404);
      g.fill();
    }
  },
  lputz: (g, R) => putz(g, R, 240, 0.1),
  /* Stadel über gemauertem Stall, ganze Wandhöhe, 5 m breit */
  lstadel: (g, R) => {
    putz(g, R, 232, 0.14);
    bretter(g, R, 0, 0, S, 292, [104, 78, 56]);
    g.fillStyle = '#4a3626';
    g.fillRect(0, 282, S, 18);
    g.fillRect(0, 138, S, 9);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(0, 300, S, 9);
    for (const x of [132, 380]) {
      g.fillStyle = '#9b948a';
      g.fillRect(x - 50, 348, 100, 72);
      scheibe(g, x - 42, 355, 84, 57);
      g.fillStyle = '#5a4330';
      g.fillRect(x - 2, 355, 5, 57);
      g.fillRect(x - 42, 382, 84, 4);
    }
    g.fillStyle = 'rgba(70,58,40,0.25)';
    g.fillRect(0, 470, S, 42);
  },
  /* Stadeltor mit Auffahrt */
  lstadeltor: (g, R) => {
    putz(g, R, 232, 0.14);
    bretter(g, R, 0, 0, S, 292, [104, 78, 56]);
    g.fillStyle = '#4a3626';
    g.fillRect(0, 282, S, 18);
    g.fillRect(0, 138, S, 9);
    bretter(g, R, 120, 300, 392, S, [88, 60, 40], 27);
    g.fillStyle = '#2f241b';
    g.fillRect(110, 296, 292, 10);
    g.fillRect(110, 296, 10, 216);
    g.fillRect(392, 296, 10, 216);
    g.fillRect(253, 300, 5, 212);
    for (const y of [340, 450]) g.fillRect(124, y, 264, 8);
  },
  lbrett: (g, R) => bretter(g, R, 0, 0, S, S, [110, 82, 58]),
  /* hell geöltes Holz neuer Häuser */
  lneuholz: (g, R) => bretter(g, R, 0, 0, S, S, [158, 112, 70], 26),
  lblock: blockwand,
  lblockf: (g, R) => {
    blockwand(g, R);
    g.fillStyle = '#3c2c1e';
    g.fillRect(176, 168, 160, 164);
    fenster(g, 188, 180, 136, 140, '#e9e4d6', 2);
    blumen(g, R, 170, 334, 172, ROT);
  },
  lbruch: (g, R) => bruchstein(g, R),
  /* Burgmauer mit kleinem Fenster */
  lburg: (g, R) => {
    bruchstein(g, R);
    g.fillStyle = '#cfc6b2';
    g.fillRect(198, 158, 116, 164);
    fenster(g, 212, 172, 88, 136, '#5b4630', 2, 0);
  },
  lburgputz: (g, R) => {
    putz(g, R, 236, 0.12);
    /* ausgewaschener Putz, wenige freiliegende Steine */
    for (let i = 0; i < 16; i++) {
      const x = R() * S,
        y = R() * S,
        r = R.range(30, 90),
        q = g.createRadialGradient(x, y, 4, x, y, r);
      q.addColorStop(0, `rgba(${R() < 0.6 ? '120,110,92' : '255,255,250'},0.2)`);
      q.addColorStop(1, 'rgba(120,110,92,0)');
      g.fillStyle = q;
      g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    for (let i = 0; i < 26; i++) {
      g.fillStyle = `rgba(118,110,98,${R.range(0.25, 0.5)})`;
      g.beginPath();
      g.ellipse(R() * S, R() * S, R.range(4, 11), R.range(3, 7), 0, 0, 7);
      g.fill();
    }
    g.fillStyle = '#d6ccb6';
    g.fillRect(206, 176, 100, 150);
    fenster(g, 218, 188, 76, 126, '#5b4630', 2, 0);
  },
  /* Kirchenwand mit hohem Spitzbogenfenster und Strebepfeiler, ganze Höhe, 5 m */
  lgotik: (g, R) => {
    putz(g, R, 236, 0.12);
    g.fillStyle = 'rgba(0,0,0,0.13)';
    g.fillRect(0, 120, 44, 392);
    g.fillRect(44, 120, 5, 392);
    g.fillStyle = '#f4efdf';
    g.fillRect(0, 108, 46, 14);
    g.fillStyle = '#bdb298';
    spitz(g, 286, 124, 76, 372);
    g.fill();
    g.save();
    spitz(g, 286, 98, 94, 360);
    g.clip();
    scheibe(g, 220, 80, 140, 300);
    g.strokeStyle = 'rgba(190,180,150,0.55)';
    g.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      g.beginPath();
      g.moveTo(230, 80 + i * 22);
      g.lineTo(340, 80 + i * 22);
      g.stroke();
    }
    g.fillStyle = '#c9bfa6';
    g.fillRect(282, 90, 8, 280);
    g.restore();
  },
  /* barocke Kirchenwand: Rundbogenfenster, Lisenen */
  lbarock: (g, R) => {
    putz(g, R, 240, 0.07);
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.fillRect(0, 0, 54, S);
    g.fillRect(0, 0, S, 26);
    g.fillRect(0, 474, S, 38);
    g.fillStyle = 'rgba(0,0,0,0.12)';
    g.fillRect(54, 26, 4, 448);
    g.fillRect(0, 26, S, 4);
    g.fillStyle = '#faf7ee';
    g.beginPath();
    g.moveTo(206, 330);
    g.lineTo(206, 158);
    g.arc(284, 158, 78, Math.PI, 0);
    g.lineTo(362, 330);
    g.fill();
    g.save();
    g.beginPath();
    g.moveTo(224, 314);
    g.lineTo(224, 160);
    g.arc(284, 160, 60, Math.PI, 0);
    g.lineTo(344, 314);
    g.clip();
    scheibe(g, 220, 90, 130, 230);
    g.strokeStyle = 'rgba(210,204,186,0.6)';
    g.lineWidth = 3;
    for (let i = 1; i < 4; i++) {
      g.beginPath();
      g.moveTo(224 + i * 30, 90);
      g.lineTo(224 + i * 30, 320);
      g.stroke();
    }
    for (let i = 0; i < 7; i++) {
      g.beginPath();
      g.moveTo(220, 110 + i * 32);
      g.lineTo(350, 110 + i * 32);
      g.stroke();
    }
    g.restore();
  },
  /* Hotel: breite Balkontür mit Glas. Achse 3,6 m */
  lhotel: (g, R) => {
    putz(g, R, 243, 0.05);
    g.fillStyle = '#5e4128';
    g.fillRect(104, 110, 304, 402);
    for (const x of [116, 214, 312]) {
      scheibe(g, x, 122, 84, 390);
      g.fillStyle = 'rgba(238,236,228,0.6)';
      g.fillRect(x, 122, 84, 30);
      if (x !== 214) g.fillRect(x + (x < 200 ? 0 : 58), 122, 26, 390);
    }
  },
  /* Gewerbebau mit Fensterband, 6 m, ganze Höhe */
  lhalle: (g, R) => {
    g.fillStyle = '#e2e2de';
    g.fillRect(0, 0, S, S);
    for (let x = 0; x < S; x += 16) {
      g.fillStyle = 'rgba(0,0,0,0.07)';
      g.fillRect(x, 0, 3, S);
    }
    g.fillStyle = '#7d8185';
    g.fillRect(24, 120, 464, 104);
    for (let i = 0; i < 4; i++) scheibe(g, 32 + i * 114, 128, 106, 88);
    bretter(g, R, 0, 380, S, S, [150, 110, 72], 24);
  },
  /* Holzschindeln: 12 Reihen auf 2,4 m */
  lschindel: (g, R) => {
    const n = 12,
      d = S / n;
    for (let y = n - 1; y >= 0; y--)
      for (let x = -R() * 30; x < S; ) {
        const b = R.range(18, 46),
          v = R.range(150, 236);
        g.fillStyle = `rgb(${v},${v * 0.985},${v * 0.96})`;
        g.fillRect(x, y * d, b - 1.5, d + R() * 4);
        g.fillStyle = 'rgba(0,0,0,0.5)';
        g.fillRect(x + b - 1.5, y * d, 1.5, d);
        g.fillStyle = `rgba(0,0,0,${R.range(0.3, 0.5)})`;
        g.fillRect(x, y * d + d - 6, b, 6);
        x += b;
      }
  },
  /* Balkonbrüstung aus ausgesägten Brettern mit Blumen, 2,4 m breit, 1 m hoch */
  lbalkon: (g, R) => {
    bretter(g, R, 0, 70, S, S, [124, 82, 48], 46);
    g.fillStyle = 'rgba(10,6,4,0.85)';
    for (let x = 44; x < S; x += 46) {
      g.beginPath();
      g.ellipse(x, 230, 7, 17, 0, 0, 7);
      g.ellipse(x, 350, 7, 17, 0, 0, 7);
      g.fill();
    }
    g.fillStyle = '#6a4427';
    g.fillRect(0, 440, S, 30);
    g.fillRect(0, 118, S, 26);
    g.fillStyle = '#4f3320';
    g.fillRect(0, 60, S, 62);
    for (let i = 0; i < 620; i++) {
      g.fillStyle = R() < 0.5 ? R.pick(ROT) : R.pick(['#3e5c2c', '#4d6e35', '#335026']);
      g.beginPath();
      g.arc(R() * S, R.range(4, 150) * (0.5 + R() * 0.5), R.range(4, 9), 0, 7);
      g.fill();
    }
  },
  lbalkonneu: (g, R) => {
    bretter(g, R, 0, 40, S, S, [166, 116, 70], 64);
    g.fillStyle = '#7c5230';
    g.fillRect(0, 20, S, 40);
    g.fillRect(0, 460, S, 34);
  },
  /* Eckerker am Rathaus Tamsweg: ein Feld des Achtecks, 10,3 m hoch */
  lerker: (g, R) => {
    putz(g, R, 246, 0.05);
    const ocker = '#dca63a',
      o = m => S - (m / 10.3) * S,
      band = (m, h) => {
        g.fillStyle = ocker;
        g.fillRect(0, o(m + h), S, (h / 10.3) * S);
        g.fillStyle = 'rgba(60,35,0,0.35)';
        g.fillRect(0, o(m) - 2, S, 3);
      },
      fen = (m, h, b) => {
        g.fillStyle = ocker;
        g.fillRect(256 - b - 60, o(m + h) - 12, 2 * b + 120, (h / 10.3) * S + 24);
        g.fillStyle = '#6a3b22';
        g.fillRect(256 - b, o(m + h), 2 * b, (h / 10.3) * S);
        scheibe(g, 256 - b + 14, o(m + h) + 5, b - 20, (h / 10.3) * S - 10);
        scheibe(g, 262, o(m + h) + 5, b - 20, (h / 10.3) * S - 10);
      };
    for (let i = 0; i < 9; i++) {
      g.fillStyle = ocker;
      const b = i % 2 ? 70 : 120;
      g.fillRect(0, o(0.44 * (i + 1)), b, 20);
      g.fillRect(S - b, o(0.44 * (i + 1)), b, 20);
    }
    fen(1.9, 1.25, 84);
    band(4.15, 0.3);
    fen(4.95, 1.3, 110);
    band(6.85, 0.24);
    g.fillStyle = ocker;
    g.beginPath();
    g.arc(256, o(7.85), 44, 0, 7);
    g.fill();
    g.fillRect(226, o(8.9), 60, 46);
    g.fillStyle = '#2b2620';
    g.beginPath();
    g.ellipse(256, o(7.85), 26, 15, 0, 0, 7);
    g.fill();
    g.fillRect(246, o(8.8), 20, 46);
    band(9.45, 0.85);
  },
  /* Ladenschilder, acht Zeilen */
  lschild: (g, R) => {
    [['KAUFHAUS', '#1d4a2c', '#f2ead2'], ['BÄCKEREI', '#f3ecd8', '#7a2d1c'], ['FLEISCHHAUEREI', '#8c1f1c', '#f6efdc'], ['CAFE KONDITOREI', '#f0e6c8', '#4b3120'], ['TRAFIK', '#c9252b', '#ffffff'], ['GASTHOF', '#3b2a1c', '#e9c45c'], ['SPORT UND MODE', '#20427a', '#ffffff'], ['APOTHEKE', '#f5f2e8', '#1e6a3a']].forEach(([t, a, b], i) => {
      g.fillStyle = a;
      g.fillRect(0, i * 64, S, 64);
      g.strokeStyle = b;
      g.lineWidth = 3;
      g.strokeRect(6, i * 64 + 6, S - 12, 52);
      g.fillStyle = b;
      g.font = 'bold 38px Georgia, serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(t, 256, i * 64 + 34, 470);
    });
  },
  /* Passtafeln, zwei Zeilen */
  lpass: (g, R) => {
    [['RADSTÄDTER TAUERN', '1738 m'], ['KATSCHBERGHÖHE', '1641 m']].forEach(([t, h], i) => {
      const y = i * 256;
      g.fillStyle = '#f4f3ee';
      g.fillRect(0, y, S, 256);
      g.strokeStyle = '#1c4f9c';
      g.lineWidth = 12;
      g.strokeRect(12, y + 12, S - 24, 232);
      g.fillStyle = '#16181b';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = 'bold 50px Arial, sans-serif';
      g.fillText(t, 256, y + 92, 440);
      g.font = 'bold 68px Arial, sans-serif';
      g.fillText(h, 256, y + 174, 440);
    });
  },
  lbeton: (g, R) => {
    putz(g, R, 226, 0.1);
    for (let i = 0; i < 34; i++) {
      g.fillStyle = `rgba(40,38,32,${R() * 0.14})`;
      g.fillRect(R() * S, R() * S * 0.5, R.range(3, 16), R.range(60, 320));
    }
    g.fillStyle = 'rgba(0,0,0,0.3)';
    g.fillRect(0, 0, 3, S);
    g.fillRect(0, 0, S, 3);
  },
  lgras: (g, R) => {
    g.fillStyle = '#d8d8d0';
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 5200; i++) {
      g.fillStyle = `rgba(${R.pick(['255,255,220', '40,60,20', '90,80,40'])},${R() * 0.35})`;
      g.fillRect(R() * S, R() * S, 3, R.range(4, 13));
    }
  },
  ltuer: (g, R) => {
    putz(g, R);
    holztuer(g, R, 0);
  },
  lmtuer: (g, R) => {
    putz(g, R, 241, 0.06);
    holztuer(g, R, 1);
  },
  lblocktuer: (g, R) => {
    blockwand(g, R);
    bretter(g, R, 170, 120, 342, S, [92, 64, 42], 28);
  },
};
export const LTUER = { lfenster: 'ltuer', lfasche: 'ltuer', lalt: 'lmtuer', lmarkt: 'lmtuer', locker: 'lmtuer', lhotel: 'ltuer', lblockf: 'lblocktuer', lrathaus: 'lmtuer' },
  LWAND = { lfenster: 'lputz', lfasche: 'lputz', lalt: 'lputz', lmarkt: 'lputz', locker: 'lputz', lhotel: 'lputz', lblockf: 'lblock', lrathaus: 'lputz' },
  LSIMS = { lfenster: 0.28, lfasche: 0.28, lalt: 0.33, lmarkt: 0.22, locker: 0.25, lblockf: 0.33, lrathaus: 0.26 };
export const lungauTextur = k => {
  if (!MALER[k]) return null;
  if (TEX[k]) return TEX[k];
  const c = canvas(S, S);
  MALER[k](c.getContext('2d'), rng(k.length * 131 + k.charCodeAt(1) * 7 + k.charCodeAt(2)));
  return (TEX[k] = toTex(c, { aniso: 8 }));
};
export const zufall = (h, k) => {
  const v = Math.sin(h.x * 12.9898 + h.z * 78.233 + k * 37.719) * 43758.5453;
  return v - Math.floor(v);
};
const n1 = (L, a) => Math.max(1, Math.round(L / a));
/* Putzfarben nach den Luftaufnahmen von Tamsweg */
const DORF = [[0.98, 0.97, 0.93], [0.97, 0.95, 0.9], [0.98, 0.93, 0.8], [0.99, 0.98, 0.96], [0.96, 0.86, 0.62], [0.95, 0.9, 0.84], [0.86, 0.9, 0.8], [0.97, 0.84, 0.72]],
  MARKT = [[0.97, 0.95, 0.9], [0.97, 0.88, 0.6], [0.98, 0.93, 0.8], [0.78, 0.86, 0.68], [0.95, 0.8, 0.64], [0.97, 0.95, 0.9], [0.76, 0.85, 0.9], [0.93, 0.78, 0.72], [0.94, 0.93, 0.9], [0.97, 0.9, 0.7], [0.9, 0.86, 0.78]];
/* Häuser mit bekannter Farbe: Karte, x, z, Umkreis, Farbe, Wand */
const BEKANNT = {
  /* nach den Luftbildern des Marktplatzes */
  tamsweg: [
    [-471.3, -1115.2, 3, [0.98, 0.97, 0.94], 'lrathaus', 3.3, 3.2],
    [-489.6, -1115.4, 3, [0.5, 0.79, 0.94], 'lfasche', 3.4, 3],
    [-508.7, -1115.1, 3, [0.95, 0.83, 0.68], 'lfasche', 3.2, 3],
    [-519.9, -1137.8, 3, [0.66, 0.77, 0.6], 'lfasche', 3.4, 3.1],
    [-517.5, -1166.9, 3, [0.99, 0.89, 0.46], 'lfasche', 3.4, 3.2],
    [-518.1, -1189.6, 3, [0.99, 0.89, 0.46], 'lfasche', 3.4, 3.2],
    [-446.4, -1117.3, 3, [0.78, 0.9, 0.64], 'lfasche', 3.2, 3],
    [-430.5, -1120.8, 3, [0.78, 0.9, 0.64], 'lfasche', 3.2, 3],
    [-434.1, -1155.2, 3, [0.99, 0.94, 0.76], 'lfasche', 3, 3],
    [-432, -1137.6, 3, [0.97, 0.94, 0.86], 'lmarkt', 3, 3],
    [-541.3, -1138.8, 3, [0.97, 0.95, 0.9], 'lmarkt', 2.9, 3.2],
    [-496.7, -1189.4, 3, [0.93, 0.91, 0.86], 'lmarkt', 3, 3.2],
    [-476.9, -1187.5, 3, [0.92, 0.89, 0.83], 'lmarkt', 3, 3.2],
    [-401, -1036, 9, [0.8, 0.81, 0.81], 'lmarkt', 3.2, 3.2],
  ],
  mauterndorf: [
    [1052, 1776, 9, [0.98, 0.97, 0.94], 'locker', 3, 3, 'lbrett'],
  ],
};
export const lungauFarbe = h => {
  const z = zufall(h, 2);
  return h.art === 54 ? MARKT[Math.floor(z * 997) % MARKT.length] : DORF[Math.floor(z * 997) % DORF.length];
};
/* [Textur, u, v, in Weltmaßen, Giebel, Farbe, Giebelfarbe]: 50 Haus, 51 Stadel, 52 Gewerbe, 53 Hotel, 54 Markthaus, 55 altes Bauernhaus, 56 Almhütte, 57 Kirche, 58 Turm, 59 Burg */
export const lungauWand = (h, L, eh, name) => {
  const z = zufall(h, 1),
    q = zufall(h, 3),
    b = (BEKANNT[name] || []).find(b => Math.hypot(b[0] - h.x, b[1] - h.z) < b[2]),
    f = b ? b[3] : lungauFarbe(h),
    EINS = [1, 1, 1];
  if (b && b[4]) {
    const g = b[7] || 'lputz',
      q = b[7] ? EINS : f;
    return L < 2.2 ? ['lputz', 1, 1, 1, g, f, q] : [b[4], n1(L, b[5] || 2.9), n1(eh, b[6] || 3), 0, g, f, q];
  }
  switch (h.art) {
    case 51: {
      if (h.r < 5.5 || eh < 2.6) return z < 0.3 && L > 2.2 && L < 7 ? ['tor', 1, 1, 0, 'lbrett', f, EINS] : z < 0.55 ? ['lputz', 1, 1, 1, 'lbrett', f, EINS] : ['lbrett', 1, 1, 1, 'lbrett', EINS, EINS];
      if (z < 0.16) return ['lblock', 1, 1, 1, 'lbrett', EINS, EINS];
      return L < 3 ? ['lbrett', 1, 1, 1, 'lbrett', EINS, EINS] : [q < 0.3 && L < 13 ? 'lstadeltor' : 'lstadel', n1(L, 5), 1, 0, 'lbrett', EINS, EINS];
    }
    case 52: {
      const g = z < 0.5 ? [0.97, 0.96, 0.93] : z < 0.75 ? [0.84, 0.86, 0.87] : [0.92, 0.88, 0.8];
      return L < 3 || eh < 2.5 ? ['lputz', 1, 1, 1, 'blech', g, g] : z < 0.7 ? ['lhalle', n1(L, 6), 1, 0, 'blech', g, g] : ['blech', L / 3.2, eh / 3.2, 0, 'blech', g, g];
    }
    case 53:
      return L < 3 ? ['lputz', 1, 1, 1, 'lneuholz', f, EINS] : [L > 14 ? 'lhotel' : 'lfenster', n1(L, L > 14 ? 3.7 : 3.1), n1(eh, 2.9), 0, z < 0.6 ? 'lneuholz' : 'lputz', f, z < 0.6 ? EINS : f];
    case 54:
      return L < 1.8 || eh < 2 ? ['lputz', 1, 1, 1, 'lputz', f, f] : ['lmarkt', n1(L, 2.7), n1(eh, 3.1), 0, 'lputz', f, f];
    case 55:
      return L < 2.4 || eh < 2 ? ['lputz', 1, 1, 1, 'lbrett', [0.98, 0.96, 0.9], EINS] : ['lalt', n1(L, 3), n1(eh, 2.6), 0, z < 0.45 ? 'lbrett' : 'lputz', [0.98, 0.96, 0.9], z < 0.45 ? EINS : [0.98, 0.96, 0.9]];
    case 56:
      return L < 2.6 || eh < 1.7 ? ['lblock', 1, 1, 1, 'lbrett', EINS, EINS] : ['lblockf', n1(L, 3), n1(eh, 2.6), 0, 'lbrett', EINS, EINS];
    case 57:
      return L < 3.4 || eh < 3 ? ['lputz', 1, 1, 1, 'lputz', [0.97, 0.94, 0.85], [0.97, 0.94, 0.85]] : ['lbarock', n1(L, 5.4), 1, 0, 'lputz', [0.97, 0.94, 0.85], [0.97, 0.94, 0.85]];
    case 58:
      return ['lputz', 1, 1, 1, 'lputz', [0.97, 0.94, 0.85], [0.97, 0.94, 0.85]];
    case 59:
      return L < 3 ? ['lbruch', 1, 1, 1, 'lbruch', EINS, EINS] : ['lburgputz', n1(L, 5.6), n1(eh, 4.8), 0, 'lbruch', [0.97, 0.94, 0.88], EINS];
    default: {
      const neu = z > 0.5,
        giebel = z < 0.3 ? 'lputz' : neu ? 'lneuholz' : 'lbrett';
      return L < 2.4 || eh < 2 ? ['lputz', 1, 1, 1, giebel, f, giebel === 'lputz' ? f : EINS] : [q < 0.55 ? 'lfenster' : 'lfasche', n1(L, 3.2), n1(eh, 2.8), 0, giebel, f, giebel === 'lputz' ? f : EINS];
    }
  }
};
/* Gemalte Ortsteine an den Hausecken und Geschäfte im Erdgeschoss der Marktstraßen */
const STEINFARBE = [[0.68, 0.2, 0.15], [0.86, 0.66, 0.28], [0.6, 0.55, 0.47], [0.68, 0.2, 0.15], [0.84, 0.62, 0.24]];
const schmuck = (st, h, W, e, dreieck, neu) => {
  const d0 = st.distAt(h.x, h.z);
  if (d0 > 110 || (h.art !== 54 && h.art !== 55 && !(h.art === 50 && zufall(h, 11) < 0.16))) return;
  const vier = (t, p, n, uf, c) => {
      dreieck(e(t), p[0], p[1], p[2], n, uf, c);
      dreieck(e(t), p[0], p[2], p[3], n, uf, c);
    },
    eck = zufall(h, 12) < (neu ? 0 : 0.5) ? STEINFARBE[Math.floor(zufall(h, 13) * 997) % STEINFARBE.length] : null,
    laden = h.art === 54 && !neu && zufall(h, 14) < 0.62;
  for (const w of W) {
    if (w.decke || w.L < 3.4 || w.ye - w.y0 < 2.6) continue;
    const mx = (w.lo + w.hi) / 2,
      [cx, cz] = w.dort(mx),
      s = (cx - h.x) * w.N[0] + (cz - h.z) * w.N[2] > 0 ? 1 : -1,
      N = [w.N[0] * s, 0, w.N[2] * s],
      P = (d, t, y) => {
        const [x, v] = w.dort(d);
        return [x + N[0] * t, y, v + N[2] * t];
      };
    if (eck)
      for (const [k, r] of [[w.lo, 1], [w.hi, -1]])
        for (let i = 0, y = w.y0 + 0.5; y < w.ye - 0.35; i++, y += 0.44) {
          const b = i % 2 ? 0.34 : 0.6;
          vier('lputz', [P(k, 0.025, y), P(k + r * b, 0.025, y), P(k + r * b, 0.025, y + 0.37), P(k, 0.025, y + 0.37)], N, v => [(v[0] + v[2]) / 2.4, v[1] / 2.4], eck);
        }
    const [ax, az] = [cx + N[0] * 4, cz + N[2] * 4];
    if (!laden || w.L < 5 || w.ye - w.y0 < 5.2 || d0 > 60 || st.distAt(ax, az) > st.distAt(cx, cz)) continue;
    const n = Math.max(1, Math.min(4, Math.floor((w.L - 2) / 3.4))),
      u = w.lo + w.L * (zufall(h, 15) < 0.5 ? 0.04 : 0.96 - (n * 3.2) / w.L),
      b0 = Math.max(w.y0, w.bod(mx)) - 0.05,
      t = Math.floor(zufall(h, 16) * 997) % 8;
    vier('lladen', [P(u, 0.035, b0), P(u + n * 3.2, 0.035, b0), P(u + n * 3.2, 0.035, b0 + 2.9), P(u, 0.035, b0 + 2.9)], N, v => [((v[0] * w.tx + v[2] * w.tz - u) / 3.2) * (w.dreh || 1), (v[1] - b0) / 2.9], [0.98, 0.96, 0.92]);
    const m = u + n * 1.6,
      L = 1.9,
      r = [P(m - L, 0.1, b0 + 2.95), P(m + L, 0.1, b0 + 2.95), P(m + L, 0.1, b0 + 3.45), P(m - L, 0.1, b0 + 3.45)],
      // Schrift von außen gesehen von links nach rechts
      links = (r[1][0] - r[0][0]) * N[2] - (r[1][2] - r[0][2]) * N[0] > 0;
    vier('lschild', r, N, v => {
      const q = (v[0] * w.tx + v[2] * w.tz - m + L) / (2 * L);
      return [links ? q : 1 - q, 1 - (t + 1 - (v[1] - b0 - 2.95) / 0.5) / 8];
    }, [1, 1, 1]);
  }
};
/* Balkone mit Blumen an Giebel oder Traufseite, e(k) liefert den Topf für Textur k */
export const lungauBalkone = (st, h, W, e, dreieck) => {
  const foto = (BEKANNT[st.nick.name] || []).some(b => Math.hypot(b[0] - h.x, b[1] - h.z) < b[2]);
  schmuck(st, h, W, e, dreieck, foto);
  if (h.art !== 50 && h.art !== 53 && h.art !== 55) return;
  const z = zufall(h, 5);
  if (z > (h.art === 50 ? 0.72 : h.art === 53 ? 0.95 : 0.3) || h.e < 4.2 || st.distAt(h.x, h.z) > 420) return;
  const hotel = h.art === 53,
    tief = 1.25,
    gi = W.filter(w => w.L > 5.5 && w.L < 26 && w.top > w.ye + 1),
    la = W.filter(w => w.L > 6.5 && w.top <= w.ye + 1),
    L = hotel ? [...gi, ...la.slice(0, 2)] : gi.length ? gi.slice(0, 2) : la.slice(0, 1),
    brust = zufall(h, 6) < 0.6 ? 'lbalkon' : 'lbalkonneu';
  for (const w of L) {
    const mx = (w.lo + w.hi) / 2,
      [cx, cz] = w.dort(mx),
      s = (cx - h.x) * w.N[0] + (cz - h.z) * w.N[2] > 0 ? 1 : -1,
      nx = w.N[0] * s,
      nz = w.N[2] * s;
    if (w.f.P.length > 6 || st.distAt(cx + nx * 1.6, cz + nz * 1.6) < 5.5) continue;
    // Brett vor dem Nachbarhaus nicht durchstecken
    if (st.haeuser.some(o => o !== h && Math.hypot(o.x - cx - nx * 2, o.z - cz - nz * 2) < Math.min(o.r * 0.8, 7))) continue;
    const r = h.art === 50 && w.L > 12 ? 0.3 : 0.04,
      a = w.lo + w.L * r,
      b = w.hi - w.L * r,
      P = (d, t, y) => {
        const [x, v] = w.dort(d);
        return [x + nx * t, y, v + nz * t];
      },
      N = [nx, 0, nz],
      T = [w.tx, 0, w.tz];
    for (let k = 1; k <= w.nv; k++) {
      if (k === w.nv && (w.top < w.ye + 2.4 || zufall(h, 7) < 0.4)) break;
      const y = w.y0 + (w.eh * k) / w.nv - 0.02,
        o = y + 1.0,
        // im Giebel schmäler
        q = k === w.nv ? (b - a) * 0.24 : 0,
        A = a + q,
        B = b - q,
        vier = (t, p, n, uf, c) => {
          dreieck(e(t), p[0], p[1], p[2], n, uf, c);
          dreieck(e(t), p[0], p[2], p[3], n, uf, c);
        },
        u = d => d / 2.4;
      vier(brust, [P(A, tief, y - 0.08), P(B, tief, y - 0.08), P(B, tief, o), P(A, tief, o)], N, v => [u(v[0] * w.tx + v[2] * w.tz), (v[1] - y + 0.08) / 1.08], [1, 1, 1]);
      for (const [d, m] of [[A, -1], [B, 1]]) vier(brust, [P(d, 0, y - 0.08), P(d, tief, y - 0.08), P(d, tief, o), P(d, 0, o)], T.map(v => v * m), v => [u((v[0] - cx) * nx + (v[2] - cz) * nz), (v[1] - y + 0.08) / 1.08], [0.92, 0.92, 0.92]);
      vier('lbrett', [P(A, 0, y - 0.08), P(B, 0, y - 0.08), P(B, tief, y - 0.08), P(A, tief, y - 0.08)], [0, -1, 0], v => [v[0] / 2.4, v[2] / 2.4], [0.8, 0.78, 0.76]);
      vier('lbrett', [P(A, 0, y), P(B, 0, y), P(B, tief, y), P(A, tief, y)], [0, 1, 0], v => [v[0] / 2.4, v[2] / 2.4], [0.9, 0.9, 0.9]);
    }
  }
};
export { putz, scheibe, fenster, bruchstein, spitz, bretter, n1 };
