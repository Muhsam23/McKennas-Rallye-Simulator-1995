/* Hauswände in Einbeck und den Dörfern ringsum, gemalt nach Fotos: Fachwerk des 16. bis 18. Jahrhunderts mit Fächerrosetten,
   Ziegelfachwerk, Klinker, Schieferbehang, Solling Sandstein */
import { canvas, toTex } from './tex.js';
import { rng } from './util.js';
import { bretter, bruchstein, fenster, n1, putz, scheibe, spitz, zufall, LTUER, LWAND, LSIMS } from './lungauwand.js';

const S = 512,
  TEX = {},
  W1 = [1, 1, 1];
/* Balken mit Maserung und Schattenfuge */
const holz = (g, R, x, y, w, h, [r, b, c]) => {
  const v = R.range(0.85, 1.15);
  g.fillStyle = 'rgba(40,32,26,0.28)';
  g.fillRect(x - 2, y - 1, w + 4, h + 4);
  g.fillStyle = `rgb(${r * v},${b * v},${c * v})`;
  g.fillRect(x, y, w, h);
  for (let i = 0; i < 9; i++) {
    g.fillStyle = `rgba(${R() < 0.6 ? '0,0,0' : '190,160,130'},${R() * 0.22})`;
    if (w > h) g.fillRect(x + R() * w, y + R() * h, R.range(20, 110), 1.5);
    else g.fillRect(x + R() * w, y + R() * h, 1.5, R.range(20, 90));
  }
};
const strebe = (g, R, x0, y0, x1, y1, d, f) => {
  g.save();
  g.translate(x0, y0);
  g.rotate(Math.atan2(y1 - y0, x1 - x0));
  holz(g, R, 0, -d / 2, Math.hypot(x1 - x0, y1 - y0), d, f);
  g.restore();
};
/* weißes Sprossenfenster, zweiflügelig mit Oberlicht */
const wf = (g, x, y, w, h, rot) => {
  if (rot) {
    g.fillStyle = '#8d2f26';
    g.fillRect(x - 6, y - 6, w + 12, h + 12);
  }
  g.fillStyle = '#eeece6';
  g.fillRect(x, y, w, h);
  const r = 7,
    m = x + w / 2,
    o = y + h * 0.3;
  for (const s of [0, 1]) {
    const a = s ? m + 3 : x + r,
      b = w / 2 - r - 3;
    scheibe(g, a, y + r, b, h * 0.3 - r - 2);
    scheibe(g, a, o + 4, b, h * 0.7 - r - 4);
    g.fillStyle = 'rgba(236,234,226,0.5)';
    g.fillRect(s ? a + b * 0.55 : a, o + 4, b * 0.45, h * 0.7 - r - 4);
    g.fillStyle = '#eeece6';
    g.fillRect(a, o + h * 0.34, b, 4);
  }
};
const DUNKEL = [52, 40, 34],
  BRAUN = [78, 56, 42],
  ROTH = [122, 42, 36];
const gefach = (g, R) => {
  g.fillStyle = '#f4f2ec';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 3600; i++) {
    g.fillStyle = `rgba(${R() < 0.6 ? '60,54,46' : '255,255,255'},${R() * 0.08})`;
    g.fillRect(R() * S, R() * S, 2.4, 2.4);
  }
};
/* enge Ständer, schmale Fenster: zwei Achsen je Kachel zu 3 m */
const schlicht = (g, R, f, nackt) => {
  gefach(g, R);
  for (const x of [0, 256]) {
    if (!nackt) wf(g, x + 26, 48, 120, 286, f === ROTH);
    holz(g, R, x, 336, 256, 22, f);
    holz(g, R, x + 170, 190, 86, 18, f);
    holz(g, R, x + 72, 356, 22, 130, f);
    if (nackt) holz(g, R, x + 20, 180, 130, 18, f);
    holz(g, R, x + 148, 0, 24, S, f);
  }
  strebe(g, R, 180, 480, 252, 212, 20, f);
  for (const x of [0, 256]) holz(g, R, x - 12, 0, 24, S, f);
  holz(g, R, S - 12, 0, 24, S, f);
  holz(g, R, 0, 0, S, 30, f);
  holz(g, R, 0, 482, S, 30, f);
};
/* Stockwerk des 16. Jahrhunderts: Knaggen, Fensterband, darunter Fächerrosetten */
const rosetten = (g, R, f) => {
  gefach(g, R);
  for (let i = 0; i < 4; i++) {
    const x = i * 128;
    wf(g, x + 22, 66, 86, 252, f === ROTH);
  }
  holz(g, R, 0, 322, S, 24, f);
  g.fillStyle = `rgb(${f.map(v => v * 0.9).join(',')})`;
  g.fillRect(0, 438, S, 74);
  for (let i = -1; i < 4; i++) {
    const x = i * 128 + 64 + 64,
      r = 58,
      y = 474;
    g.fillStyle = `rgb(${f.join(',')})`;
    g.beginPath();
    g.moveTo(x - 64, y);
    g.lineTo(x - 46, 352);
    g.lineTo(x + 46, 352);
    g.lineTo(x + 64, y);
    g.fill();
    for (let k = 0; k < 9; k++) {
      const a = Math.PI + (k / 9) * Math.PI,
        b = a + Math.PI / 9;
      g.fillStyle = ['#b98a3c', '#7c2f26', '#c8a45a', '#3f5a3c'][(k + (i & 1)) % 4];
      g.beginPath();
      g.moveTo(x, y);
      g.arc(x, y, r, a + 0.03, b - 0.03);
      g.fill();
    }
    g.fillStyle = '#c9a24e';
    g.beginPath();
    g.arc(x, y, 13, Math.PI, 0);
    g.fill();
    g.strokeStyle = '#b08a48';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(x, y, r + 4, Math.PI, 0);
    g.stroke();
  }
  holz(g, R, 0, 476, S, 36, f);
  g.fillStyle = 'rgba(190,150,80,0.55)';
  for (let x = 0; x < S; x += 32) g.fillRect(x + 4, 492, 22, 5);
  for (let i = 0; i <= 4; i++) holz(g, R, i * 128 - 11, 0, 22, 440, f);
  /* vorkragende Balkenköpfe im Schatten */
  g.fillStyle = 'rgba(24,20,18,0.78)';
  g.fillRect(0, 0, S, 34);
  for (let i = 0; i <= 4; i++) {
    holz(g, R, i * 128 - 17, 0, 34, 50, f);
    g.fillStyle = '#8f6b34';
    g.fillRect(i * 128 - 11, 20, 22, 5);
  }
};
const ziegel = (g, R, x0, y0, x1, y1, [r, b, c] = [158, 84, 62], d = 15, l = 46, fuge = '#b5a698') => {
  g.fillStyle = fuge;
  g.fillRect(x0, y0, x1 - x0, y1 - y0);
  for (let y = y0, k = 0; y < y1; y += d, k++)
    for (let x = x0 - (k % 2) * l * 0.5; x < x1; x += l) {
      const v = R.range(0.78, 1.16),
        a = Math.max(x0, x + 1),
        e = Math.min(x1, x + l - 1);
      if (e <= a) continue;
      g.fillStyle = `rgb(${r * v},${b * v},${c * v})`;
      g.fillRect(a, y + 1, e - a, Math.min(y1, y + d - 1) - y - 1);
    }
};
const behang = (g, R, [r, b, c], d, l) => {
  g.fillStyle = `rgb(${r * 0.35},${b * 0.35},${c * 0.35})`;
  g.fillRect(0, 0, S, S);
  for (let y = 0, k = 0; y < S; y += d, k++)
    for (let x = -(k % 2) * l * 0.5; x < S; x += l) {
      const v = R.range(0.8, 1.14);
      g.fillStyle = `rgb(${r * v},${b * v},${c * v})`;
      g.fillRect(x + 1.5, y, l - 3, d - 3);
      g.fillStyle = 'rgba(255,255,255,0.07)';
      g.fillRect(x + 1.5, y, l - 3, 3);
    }
};
const quader = (g, R, f = [[168, 128, 104], [150, 112, 94], [180, 142, 116], [142, 110, 98], [160, 134, 114]]) => {
  g.fillStyle = '#8d7a6c';
  g.fillRect(0, 0, S, S);
  for (let y = 0; y < S; y += 46)
    for (let x = -R() * 60; x < S; ) {
      const b = R.range(54, 130),
        v = R.range(0.86, 1.1);
      g.fillStyle = `rgb(${R.pick(f).map(q => q * v).join(',')})`;
      g.fillRect(x + 1, y + 1, b - 3, 43);
      g.fillStyle = 'rgba(40,24,18,0.16)';
      g.fillRect(x + 1, y + 38, b - 3, 6);
      x += b;
    }
};
/* Spitzbogenfenster mit Maßwerk in der Kachelmitte */
const masswerk = g => {
  spitz(g, 256, 196, 70, 424);
  g.fillStyle = '#b49a84';
  g.fill();
  spitz(g, 256, 164, 92, 412);
  g.fillStyle = '#20262b';
  g.fill();
  g.strokeStyle = '#a88f7b';
  g.lineWidth = 9;
  for (const x of [229, 283]) {
    g.beginPath();
    g.moveTo(x, 412);
    g.lineTo(x, 232);
    g.stroke();
  }
  g.beginPath();
  g.arc(256, 176, 34, 0, 7);
  g.stroke();
  g.strokeStyle = 'rgba(120,130,136,0.5)';
  g.lineWidth = 2;
  for (let y = 250; y < 410; y += 22) {
    g.beginPath();
    g.moveTo(176, y);
    g.lineTo(336, y);
    g.stroke();
  }
};
const MALER = {
  efach: (g, R) => schlicht(g, R, DUNKEL),
  efachr: (g, R) => schlicht(g, R, ROTH),
  enackt: (g, R) => schlicht(g, R, DUNKEL, 1),
  ezier: (g, R) => rosetten(g, R, BRAUN),
  ezierr: (g, R) => rosetten(g, R, ROTH),
  /* Fachwerk mit Ziegelausfachung: Dorfhäuser und Ställe */
  eziegel: (g, R) => {
    ziegel(g, R, 0, 0, S, S);
    for (const x of [0, 256]) {
      wf(g, x + 74, 110, 110, 190);
      holz(g, R, x, 308, 256, 20, BRAUN);
      holz(g, R, x + 52, 0, 22, S, BRAUN);
      holz(g, R, x + 186, 0, 22, S, BRAUN);
      holz(g, R, x + 118, 326, 20, 170, BRAUN);
    }
    holz(g, R, 0, 0, S, 26, BRAUN);
    holz(g, R, 0, 486, S, 26, BRAUN);
  },
  estall: (g, R) => {
    ziegel(g, R, 0, 0, S, S, [150, 78, 58]);
    for (const x of [0, 128, 256, 384, 512]) holz(g, R, x - 9, 0, 18, S, DUNKEL);
    for (const y of [0, 168, 340]) holz(g, R, 0, y, S, 18, DUNKEL);
    holz(g, R, 0, 494, S, 18, DUNKEL);
    strebe(g, R, 12, 490, 118, 356, 16, DUNKEL);
    strebe(g, R, 500, 490, 394, 356, 16, DUNKEL);
    for (const x of [150, 278]) {
      g.fillStyle = '#26221e';
      g.fillRect(x, 380, 84, 52);
      g.fillStyle = '#8d8a82';
      g.fillRect(x + 40, 380, 4, 52);
    }
  },
  etor: (g, R) => {
    MALER.estall(g, R);
    bretter(g, R, 120, 120, 392, S, [88, 74, 58], 26);
    holz(g, R, 104, 104, 304, 20, DUNKEL);
    holz(g, R, 102, 104, 20, 408, DUNKEL);
    holz(g, R, 390, 104, 20, 408, DUNKEL);
    g.fillStyle = 'rgba(10,8,6,0.8)';
    g.fillRect(254, 124, 4, 388);
  },
  ehaus: (g, R) => {
    putz(g, R, 240, 0.08);
    fenster(g, 146, 130, 220, 236, '#eceae4', 1, 1);
    g.fillStyle = '#a39b90';
    g.fillRect(134, 370, 244, 12);
  },
  eklinker: (g, R) => {
    ziegel(g, R, 0, 0, S, S, [150, 76, 58], 13, 40, '#a59a90');
    for (let x = 140; x < 372; x += 13) {
      const v = R.range(0.7, 1);
      g.fillStyle = `rgb(${146 * v},${70 * v},${52 * v})`;
      g.fillRect(x, 100, 11, 30);
    }
    fenster(g, 146, 132, 220, 232, '#f0eee8', 1, 1);
    g.fillStyle = '#8c857c';
    g.fillRect(134, 368, 244, 13);
  },
  eback: (g, R) => ziegel(g, R, 0, 0, S, S, [150, 76, 58], 17, 52, '#a59a90'),
  eputz: (g, R) => putz(g, R, 240, 0.09),
  ebehang: (g, R) => behang(g, R, [158, 84, 60], 40, 42),
  eschiefer: (g, R) => behang(g, R, [84, 92, 102], 32, 36),
  estein: (g, R) => quader(g, R),
  ebruch: (g, R) => {
    bruchstein(g, R);
    g.fillStyle = 'rgba(168,112,84,0.28)';
    g.fillRect(0, 0, S, S);
  },
  egotik: (g, R) => {
    putz(g, R, 226, 0.12);
    g.fillStyle = 'rgba(214,178,140,0.45)';
    g.fillRect(0, 0, S, S);
    masswerk(g);
  },
  esandgotik: (g, R) => (quader(g, R), masswerk(g)),
  eftuer: (g, R) => {
    schlicht(g, R, DUNKEL, 1);
    g.fillStyle = '#8f7a68';
    g.fillRect(140, 470, 232, 42);
    holz(g, R, 140, 96, 232, 26, DUNKEL);
    holz(g, R, 140, 96, 24, 400, DUNKEL);
    holz(g, R, 348, 96, 24, 400, DUNKEL);
    g.fillStyle = '#2f4a3a';
    g.fillRect(164, 122, 184, 366);
    scheibe(g, 172, 130, 168, 54);
    for (const x of [176, 262])
      for (const [y, h] of [[200, 120], [336, 136]]) {
        g.strokeStyle = 'rgba(190,200,180,0.35)';
        g.lineWidth = 4;
        g.strokeRect(x, y, 74, h);
      }
  },
  ehtuer: (g, R) => {
    putz(g, R, 240, 0.08);
    g.fillStyle = '#a79f94';
    g.fillRect(168, 480, 176, 32);
    g.fillStyle = '#5d4a38';
    g.fillRect(180, 116, 152, 372);
    scheibe(g, 194, 134, 50, 200);
    g.fillStyle = 'rgba(0,0,0,0.3)';
    g.fillRect(256, 130, 62, 150);
    g.fillRect(256, 296, 62, 170);
  },
  /* Ladenfront im Erdgeschoss */
  eladen: (g, R) => {
    g.fillStyle = '#dfdbd2';
    g.fillRect(0, 0, S, S);
    g.fillStyle = '#7d5c4c';
    g.fillRect(0, 448, S, 64);
    for (const x of [0, 476]) {
      g.fillStyle = '#a8897a';
      g.fillRect(x, 20, 36, 492);
    }
    g.fillStyle = '#2c3a33';
    g.fillRect(44, 66, 424, 388);
    for (const [x, w] of [[56, 250], [318, 138]]) {
      scheibe(g, x, 80, w, x > 300 ? 370 : 330);
      const q = g.createLinearGradient(0, 80, 0, 410);
      q.addColorStop(0, 'rgba(255,238,200,0.34)');
      q.addColorStop(1, 'rgba(255,238,200,0.05)');
      g.fillStyle = q;
      g.fillRect(x, 80, w, 330);
    }
    for (let i = 0; i < 8; i++) {
      g.fillStyle = `rgba(${R.pick(['196,178,146', '122,84,66', '92,112,116', '206,200,186', '150,120,90'])},0.6)`;
      const h = R.range(24, 90);
      g.fillRect(66 + i * 29, 400 - h, R.range(14, 26), h);
    }
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(44, 50, 424, 16);
  },
  eschild: g => {
    [['BÄCKEREI', '#f3ecd8', '#6a2a1a'], ['BUCHHANDLUNG', '#1f3a52', '#f4efe2'], ['SCHUHHAUS', '#7c2622', '#f6efdc'], ['DROGERIE', '#e9e4d6', '#1d5a3a'], ['GASTHAUS', '#33261c', '#e5c987'], ['EISENWAREN', '#d8d4c8', '#2a2a2c'], ['FLEISCHEREI', '#f6f2ea', '#a01f1c'], ['BLUMEN', '#2c5234', '#f2ecd6']].forEach(([t, a, b], i) => {
      g.fillStyle = a;
      g.fillRect(0, i * 64, S, 64);
      g.fillStyle = b;
      g.font = 'bold 40px Georgia, serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(t, 256, i * 64 + 34, 470);
    });
  },
  ebalken: (g, R) => {
    for (let y = 0; y < S; y += 64) holz(g, R, 0, y, S, 64, DUNKEL);
  },
};
Object.assign(LTUER, { efach: 'eftuer', efachr: 'eftuer', ezier: 'eftuer', ezierr: 'eftuer', eziegel: 'eftuer', ehaus: 'ehtuer', eklinker: 'ehtuer' });
Object.assign(LWAND, { efach: 'enackt', efachr: 'enackt', ezier: 'enackt', ezierr: 'enackt', eziegel: 'eback', ehaus: 'eputz', eklinker: 'eback' });
Object.assign(LSIMS, { efach: 0.3, efachr: 0.3, ezier: 0.34, ezierr: 0.34, eziegel: 0.36, ehaus: 0.26, eklinker: 0.26 });
export const einbeckTextur = k => {
  if (!MALER[k]) return null;
  if (TEX[k]) return TEX[k];
  const c = canvas(S, S);
  MALER[k](c.getContext('2d'), rng(k.length * 131 + k.charCodeAt(1) * 7 + k.charCodeAt(2)));
  return (TEX[k] = toTex(c, { aniso: 8 }));
};
const PUTZ = [[0.98, 0.97, 0.94], [0.95, 0.93, 0.88], [0.97, 0.92, 0.78], [0.9, 0.9, 0.88], [0.93, 0.84, 0.7], [0.86, 0.88, 0.84], [0.98, 0.96, 0.9], [0.88, 0.78, 0.7]],
  GEFACH = [[1, 1, 1], [0.99, 0.98, 0.95], [1, 1, 1], [0.99, 0.95, 0.84], [0.96, 0.96, 0.95], [0.98, 0.92, 0.8]];
const wahl = (A, z) => A[Math.floor(z * 997) % A.length];
/* 60 Haus, 61 Nebengebäude, 62 Gewerbe, 63 Wohnblock, 64 Altstadt, 65 Fachwerk im Dorf, 66 Kirche, 67 Turm, 68 Burg */
export const einbeckWand = (h, L, eh, leine = 1) => {
  const z = zufall(h, 1),
    q = zufall(h, 3),
    f = wahl(PUTZ, zufall(h, 2));
  switch (h.art) {
    case 61: {
      if (eh > 4.7 && L > 1.4 && leine) return [q < 0.5 ? 'efach' : 'eziegel', n1(L, 3.2), n1(eh, 2.8), 0, z < 0.5 ? 'ebehang' : 'enackt', W1, W1];
      if (h.r < 5.5 || eh < 2.6) return z < 0.34 && L > 2.2 && L < 7 ? ['tor', 1, 1, 0, 'eputz', f, f] : z < 0.6 ? ['eputz', 1, 1, 1, 'eputz', f, f] : z < 0.85 ? ['eback', 1, 1, 1, 'eback', W1, W1] : ['brett', L / 2.4, eh / 2.4, 1, 'brett', [0.7, 0.62, 0.54], [0.7, 0.62, 0.54]];
      return L < 3 ? ['eback', 1, 1, 1, 'eback', W1, W1] : z < 0.55 ? [q < 0.3 && L < 14 ? 'etor' : 'estall', n1(L, 4.6), 1, 0, z < 0.25 ? 'ebehang' : 'estall', W1, W1] : ['eback', 1, 1, 1, z < 0.8 ? 'eback' : 'ebehang', W1, W1];
    }
    case 62: {
      const g = z < 0.5 ? [0.96, 0.96, 0.94] : z < 0.75 ? [0.84, 0.86, 0.87] : [0.9, 0.87, 0.8];
      return L < 3 || eh < 2.5 ? ['eputz', 1, 1, 1, 'blech', g, g] : z < 0.35 ? ['eklinker', n1(L, 3.6), n1(eh, 3.4), 0, 'eback', W1, W1] : z < 0.75 ? ['lhalle', n1(L, 6), 1, 0, 'blech', g, g] : ['blech', L / 3.2, eh / 3.2, 0, 'blech', g, g];
    }
    case 63:
      return L < 2.6 ? ['eputz', 1, 1, 1, 'eputz', f, f] : z < 0.25 && leine ? ['eklinker', n1(L, 3), n1(eh, 2.8), 0, 'eback', W1, W1] : ['ehaus', n1(L, 3), n1(eh, 2.8), 0, 'eputz', f, f];
    case 64: {
      const e = wahl(GEFACH, zufall(h, 2)),
        gi = z < 0.3 ? 'eschiefer' : z < 0.55 ? 'ebehang' : 'enackt';
      if (q > 0.9) return L < 2.2 ? ['eputz', 1, 1, 1, 'eputz', f, f] : ['ehaus', n1(L, 2.8), n1(eh, 3), 0, 'eputz', f, f];
      if (L < 1.4 || eh < 2) return ['enackt', 1, 1, 0, gi, e, gi === 'enackt' ? e : W1];
      const art = q < 0.3 ? 'ezier' : q < 0.36 ? 'ezierr' : q < 0.44 ? 'efachr' : 'efach';
      return [art, n1(L, art.startsWith('ezier') ? 4.6 : 3), n1(eh, 2.9), 0, gi, e, gi === 'enackt' ? e : W1];
    }
    case 65: {
      const e = wahl(GEFACH, zufall(h, 2)),
        gi = z < 0.5 ? 'ebehang' : z < 0.6 ? 'eschiefer' : z < 0.8 ? 'enackt' : 'estall';
      if (L < 1.6 || eh < 2) return ['eback', 1, 1, 1, gi, W1, gi === 'enackt' ? e : W1];
      return q < 0.45 ? ['eziegel', n1(L, 3.6), n1(eh, 2.8), 0, gi, W1, gi === 'enackt' ? e : W1] : ['efach', n1(L, 3), n1(eh, 2.8), 0, gi, e, gi === 'enackt' ? e : W1];
    }
    case 66:
      return L < 3.4 || eh < 3 ? ['estein', 1, 1, 1, 'estein', W1, W1] : ['esandgotik', n1(L, 5.4), 1, 0, 'estein', W1, W1];
    case 67:
      return ['estein', 1, 1, 1, 'estein', W1, W1];
    case 68:
      return ['ebruch', 1, 1, 1, 'ebruch', W1, W1];
    default: {
      const gi = z < 0.3 ? 'ebehang' : z < 0.38 ? 'eschiefer' : '';
      if (q < 0.34) return L < 2.4 || eh < 2 ? ['eback', 1, 1, 1, gi || 'eback', W1, W1] : ['eklinker', n1(L, 3.2), n1(eh, 2.75), 0, gi || 'eback', W1, W1];
      return L < 2.4 || eh < 2 ? ['eputz', 1, 1, 1, gi || 'eputz', f, gi ? W1 : f] : ['ehaus', n1(L, 3.2), n1(eh, 2.75), 0, gi || 'eputz', f, gi ? W1 : f];
    }
  }
};
/* Vorkragungen, Sandsteinsockel und Läden der Altstadt, e(k) liefert den Topf für Textur k */
export const einbeckSchmuck = (st, h, W, e, dreieck) => {
  const d0 = st.distAt(h.x, h.z);
  if (d0 > 130 || (h.art !== 64 && h.art !== 65)) return;
  const laden = h.art === 64 && zufall(h, 14) < (st.nick.markt?.(h) ? 0.95 : 0.34);
  for (const w of W) {
    if (w.decke || w.L < 3 || !/^(efach|ezier|eziegel)/.test(w.art)) continue;
    const mx = (w.lo + w.hi) / 2,
      [cx, cz] = w.dort(mx),
      s = (cx - h.x) * w.N[0] + (cz - h.z) * w.N[2] > 0 ? 1 : -1,
      N = [w.N[0] * s, 0, w.N[2] * s],
      P = (d, t, y) => {
        const [x, v] = w.dort(d);
        return [x + N[0] * t, y, v + N[2] * t];
      },
      vier = (t, p, n, uf, c) => {
        dreieck(e(t), p[0], p[1], p[2], n, uf, c);
        dreieck(e(t), p[0], p[2], p[3], n, uf, c);
      },
      lang = v => v[0] * w.tx + v[2] * w.tz,
      ub = v => [(lang(v) - w.lo) / 2.4, v[1] / 2.4];
    if (Math.hypot(...w.dort(mx).map((v, i) => v - [h.x, h.z][i])) > 60) continue;
    /* Schwelle und Rähm jedes Stockwerks springen vor */
    for (let k = 1; k <= w.nv; k++) {
      const y = w.y0 + (w.eh * k) / w.nv;
      if (k === w.nv && w.top < w.ye + 1) break;
      const c = w.art === 'efachr' || w.art === 'ezierr' ? [1.5, 0.75, 0.7] : W1;
      vier('ebalken', [P(w.lo, 0.13, y - 0.12), P(w.hi, 0.13, y - 0.12), P(w.hi, 0.13, y + 0.16), P(w.lo, 0.13, y + 0.16)], N, ub, c);
      vier('ebalken', [P(w.lo, 0, y + 0.16), P(w.hi, 0, y + 0.16), P(w.hi, 0.13, y + 0.16), P(w.lo, 0.13, y + 0.16)], [0, 1, 0], ub, c);
      vier('ebalken', [P(w.lo, 0, y - 0.12), P(w.hi, 0, y - 0.12), P(w.hi, 0.13, y - 0.12), P(w.lo, 0.13, y - 0.12)], [0, -1, 0], ub, c.map(v => v * 0.5));
    }
    const [ax, az] = [cx + N[0] * 4, cz + N[2] * 4];
    if (!laden || w.L < 5 || w.nv < 2 || d0 > 70 || st.distAt(ax, az) > st.distAt(cx, cz)) continue;
    const H = w.eh / w.nv - 0.14,
      n = Math.max(1, Math.floor((w.L - 0.6) / 3.3)),
      b0 = Math.max(w.y0, w.bod(mx)) - 0.05,
      t = Math.floor(zufall(h, 16) * 997) % 8,
      u = w.lo + (w.L - n * 3.3) / 2;
    if (w.y0 + H - b0 < 2.2) continue;
    vier('eladen', [P(u, 0.05, b0), P(u + n * 3.3, 0.05, b0), P(u + n * 3.3, 0.05, w.y0 + H), P(u, 0.05, w.y0 + H)], N, v => [(lang(v) - u) / 3.3, (v[1] - b0) / (w.y0 + H - b0)], [0.98, 0.97, 0.94]);
    const L = Math.min(1.8, w.L / 2 - 0.5),
      y = w.y0 + H - 0.42,
      r = [P(mx - L, 0.12, y), P(mx + L, 0.12, y), P(mx + L, 0.12, y + 0.42), P(mx - L, 0.12, y + 0.42)],
      links = (r[1][0] - r[0][0]) * N[2] - (r[1][2] - r[0][2]) * N[0] > 0;
    vier('eschild', r, N, v => {
      const q = (lang(v) - mx + L) / (2 * L);
      return [links ? q : 1 - q, 1 - (t + 1 - (v[1] - y) / 0.42) / 8];
    }, W1);
  }
};
