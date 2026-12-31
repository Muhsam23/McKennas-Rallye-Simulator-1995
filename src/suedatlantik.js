/* Pflanzen der Südatlantikinseln: Neuseelandflachs, Agave, Norfolktanne, Phylica, Tussock und andere */
import { canvas, MEHRPFLANZEN } from './tex.js';
import { lerp, rng } from './util.js';

/* Maße Breite x Höhe in m und Stammradius */
export const SUEDPFLANZE = { flachs: [2.6, 2.1], agave: [2.2, 1.7], norfolk: [6, 14.5], palme: [6.4, 10], eukalyptus: [8.6, 13.5], akazie: [6.6, 5], akaziebusch: [3.4, 2.1], feige: [8.4, 8.6], kaktus: [1.9, 1.5], banane: [3.8, 3.9], phylica: [5.2, 4.6], tussock: [1.7, 1.3], trocken: [1.25, 0.55], gruen: [1.25, 0.6] };
export const SUEDSTAMM = { norfolk: 0.28, palme: 0.2, eukalyptus: 0.34, akazie: 0.14, feige: 0.42, phylica: 0.16 };

const rgb = (c, v = 1) => `rgb(${c.map(q => Math.round(Math.min(255, q * v))).join(',')})`,
  /* schmales Blatt von (x, y) mit Biegung */
  blatt = (g, x, y, w, l, b, a) => {
    const X = x + Math.sin(a) * l, Y = y - Math.cos(a) * l, mx = x + Math.sin(a * 0.45) * l * 0.62, my = y - Math.cos(a * 0.45) * l * 0.62, nx = Math.cos(a * 0.5) * w, ny = Math.sin(a * 0.5) * w;
    g.beginPath(); g.moveTo(x - nx * 0.7, y - ny * 0.7); g.quadraticCurveTo(mx - nx, my - ny + b, X, Y + b * 1.6); g.quadraticCurveTo(mx + nx, my + ny + b, x + nx * 0.7, y + ny * 0.7); g.fill();
  },
  schwert = (R, S, H, n, l, w, farben, streu) => { const c = canvas(S, H), g = c.getContext('2d'); for (let i = 0; i < n; i++) { const a = R.range(-streu, streu), v = lerp(0.55, 1.15, i / n) * R.range(0.85, 1.12); g.fillStyle = rgb(R.pick(farben), v); blatt(g, S / 2 + R.range(-0.1, 0.1) * S + a * S * 0.10, H + 2, w * R.range(0.7, 1.2), l * R.range(0.6, 1) * (1 - Math.abs(a) * 0.18), Math.abs(a) * H * 0.10, a); } return [c, g]; },
  /* Krone aus vielen kleinen Laubbüscheln */
  laub = (g, R, x, y, r, n, farben, s) => { for (let i = 0; i < n; i++) { const a = R() * 6.283, d = Math.sqrt(R()) * r, X = x + Math.cos(a) * d, Y = y + Math.sin(a) * d * 0.74, v = lerp(1.22, 0.55, (Y - y + r) / (2 * r)) * R.range(0.8, 1.15); g.fillStyle = rgb(R.pick(farben), v); g.beginPath(); g.ellipse(X, Y, s * R.range(0.6, 1.3), s * R.range(0.4, 0.8), R() * 3, 0, 7); g.fill(); } },
  ast = (g, x0, y0, x1, y1, w0, w1, f) => { const n = 10; for (let i = 0; i < n; i++) { const t = i / n, u = (i + 1.1) / n; g.strokeStyle = f; g.lineWidth = lerp(w0, w1, t); g.beginPath(); g.moveTo(lerp(x0, x1, t), lerp(y0, y1, t)); g.lineTo(lerp(x0, x1, u), lerp(y0, y1, u)); g.stroke(); } };

Object.assign(MEHRPFLANZEN, {
  flachs: R => {
    const [c, g] = schwert(R, 192, 160, 130, 142, 3.4, [[104, 124, 66], [122, 138, 78], [86, 108, 58], [134, 140, 84]], 1.25);
    for (let i = 0; i < 4; i++) { const x = 96 + R.range(-26, 26), a = R.range(-0.25, 0.25); g.strokeStyle = '#4a3026'; g.lineWidth = 2; g.beginPath(); g.moveTo(96, 150); g.lineTo(x + a * 60, 8 + R() * 22); g.stroke(); for (let k = 0; k < 8; k++) { g.fillStyle = R.pick(['#6a3a2a', '#54291f', '#7c4a34']); g.beginPath(); g.ellipse(x + a * 60 + R.range(-6, 6), 12 + k * 6 + R() * 10, 3.4, 1.8, R() * 3, 0, 7); g.fill(); } }
    return c;
  },
  agave: R => schwert(R, 192, 150, 54, 128, 7.5, [[118, 142, 124], [136, 156, 134], [98, 124, 108]], 1.35)[0],
  tussock: R => schwert(R, 160, 128, 240, 112, 1.7, [[128, 126, 70], [148, 140, 82], [104, 112, 60], [166, 152, 96]], 1.05)[0],
  trocken: R => schwert(R, 128, 64, 150, 58, 1.2, [[182, 160, 108], [160, 138, 90], [196, 178, 128], [132, 122, 74]], 0.95)[0],
  gruen: R => schwert(R, 128, 64, 170, 58, 1.3, [[112, 128, 62], [92, 114, 52], [134, 142, 78], [150, 146, 88]], 0.95)[0],
  banane: R => { const [c, g] = schwert(R, 192, 200, 26, 176, 13, [[104, 140, 62], [122, 156, 74], [86, 122, 54]], 1.3); g.fillStyle = 'rgba(214,220,150,0.35)'; for (let i = 0; i < 10; i++) g.fillRect(90 + R.range(-8, 12), 60 + i * 12, 1.5, 12); return c; },
  norfolk: R => {
    const c = canvas(192, 448), g = c.getContext('2d'); ast(g, 96, 448, 96, 14, 9, 2, '#5d5146');
    for (let y = 18, i = 0; y < 424; y += lerp(9, 19, y / 430), i++) { const l = lerp(8, 92, ((y - 14) / 420) ** 0.8) * R.range(0.86, 1.05); for (const s of [-1, 1]) { const n = Math.ceil(l / 3.2); for (let k = 0; k < n; k++) { const t = k / n, x = 96 + s * l * t, Y = y - l * 0.16 * t * t + R.range(-1, 1), v = R.range(0.7, 1.15) * lerp(0.72, 1.1, t); g.strokeStyle = rgb(R.pick([[62, 88, 54], [74, 102, 60], [52, 76, 48]]), v); g.lineWidth = 2.3; g.beginPath(); g.moveTo(x, Y); g.lineTo(x + s * R.range(3, 7), Y - R.range(3, 8)); g.moveTo(x, Y); g.lineTo(x + s * R.range(3, 8), Y + R.range(2, 5)); g.stroke(); } } }
    return c;
  },
  palme: R => {
    const c = canvas(256, 400), g = c.getContext('2d'), b = R.range(-14, 14); g.strokeStyle = '#7f705c'; g.lineWidth = 11; g.beginPath(); g.moveTo(128, 400); g.quadraticCurveTo(128 + b, 240, 128 + b * 0.6, 112); g.stroke(); for (let y = 118; y < 400; y += 7) { g.fillStyle = 'rgba(40,30,20,0.30)'; g.fillRect(118 + b * 0.4, y, 20, 2); }
    const X = 128 + b * 0.6, Y = 108; for (let i = 0; i < 30; i++) { const a = R.range(-2.5, 2.5), l = R.range(84, 122), v = R.range(0.7, 1.15) * (Math.abs(a) > 1.7 ? 0.78 : 1); let x = X, y = Y, h = a; for (let k = 0; k < 24; k++) { h += Math.sign(a || 1) * 0.052; const u = x + Math.sin(h) * l / 24, w = y - Math.cos(h) * l / 24, q = 17 * Math.sin((k + 2) / 26 * 3.14); g.strokeStyle = rgb(R.pick([[104, 126, 62], [86, 110, 54], [126, 142, 76]]), v); g.lineWidth = 1.7; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(h) * q, y + Math.sin(h) * q + 7); g.moveTo(x, y); g.lineTo(x - Math.cos(h) * q, y - Math.sin(h) * q + 7); g.stroke(); x = u; y = w; } }
    return c;
  },
  eukalyptus: R => { const c = canvas(256, 400), g = c.getContext('2d'), P = [[128, 78, 46], [80, 124, 44], [176, 132, 46], [104, 178, 36], [160, 196, 34], [128, 128, 40]]; for (const [x, y] of P) ast(g, 128, 330, x, y, 7, 2, '#a89c8a'); ast(g, 128, 400, 128, 300, 13, 9, '#b3a795'); for (const [x, y, r] of P) laub(g, R, x + R.range(-8, 8), y, r, 360, [[92, 110, 76], [108, 126, 88], [76, 96, 66], [122, 134, 98]], 3.6); return c; },
  feige: R => { const c = canvas(256, 256), g = c.getContext('2d'), P = [[128, 70, 56], [70, 108, 50], [186, 108, 50], [128, 118, 56], [100, 84, 46], [160, 80, 46]]; for (const [x, y] of P) ast(g, 128, 220, x, y + 14, 8, 3, '#6e6355'); ast(g, 128, 256, 128, 200, 17, 13, '#776b5c'); for (const [x, y, r] of P) laub(g, R, x, y, r, 520, [[66, 96, 48], [80, 112, 56], [54, 82, 42], [98, 126, 66]], 4); return c; },
  akazie: R => { const c = canvas(256, 192), g = c.getContext('2d'), P = [[128, 52, 48], [66, 72, 42], [190, 74, 44], [128, 78, 44]]; for (const [x, y] of P) for (let k = 0; k < 2; k++) ast(g, 122 + k * 12, 190, x + R.range(-16, 16), y + 10, 5, 1.6, '#64574a'); for (const [x, y, r] of P) laub(g, R, x, y, r, 380, [[112, 124, 74], [130, 140, 86], [92, 106, 62], [146, 148, 98]], 2.7); return c; },
  akaziebusch: R => { const c = canvas(192, 128), g = c.getContext('2d'), P = [[96, 54, 40], [48, 76, 34], [146, 76, 36], [96, 88, 44]]; for (const [x, y] of P) ast(g, 96, 126, x, y, 3.4, 1.2, '#5e5244'); for (const [x, y, r] of P) laub(g, R, x, y, r, 330, [[104, 118, 66], [124, 134, 80], [86, 100, 56]], 2.4); return c; },
  phylica: R => { const c = canvas(224, 200), g = c.getContext('2d'), P = [[112, 54, 44], [62, 80, 40], [164, 78, 42], [112, 92, 46], [84, 62, 36]]; for (const [x, y] of P) ast(g, 112, 200, x, y + 8, 7, 2.2, '#5a4e42'); for (const [x, y, r] of P) laub(g, R, x, y, r, 460, [[62, 82, 50], [78, 98, 60], [50, 68, 44], [96, 112, 74]], 2.6); return c; },
  kaktus: R => { const c = canvas(160, 128), g = c.getContext('2d'), L = [[80, 118, 15]]; for (let i = 0; i < 30; i++) { const [x, y, r] = R.pick(L), a = R.range(-1.2, 1.2), q = r * R.range(0.72, 0.98); const X = x + Math.sin(a) * (r + q * 0.8), Y = y - Math.cos(a) * (r + q * 0.8); if (X > 12 && X < 148 && Y > 12 && Y < 122) L.push([X, Y, Math.max(8, q)]); } for (const [x, y, r] of L) { const v = R.range(0.75, 1.12); g.fillStyle = rgb([104, 128, 74], v * 0.7); g.beginPath(); g.ellipse(x + 1, y + 1.5, r * 0.8, r, R.range(-0.4, 0.4), 0, 7); g.fill(); g.fillStyle = rgb([122, 146, 86], v); g.beginPath(); g.ellipse(x - 0.8, y - 1, r * 0.72, r * 0.9, 0, 0, 7); g.fill(); for (let k = 0; k < 9; k++) { g.fillStyle = 'rgba(232,226,190,0.7)'; g.fillRect(x + R.range(-0.5, 0.5) * r, y + R.range(-0.6, 0.6) * r, 1.3, 1.3); } if (R() < 0.35) { g.fillStyle = R.pick(['#b34a2c', '#c98a34']); g.beginPath(); g.ellipse(x + R.range(-4, 4), y - r, 2.4, 3.6, 0, 0, 7); g.fill(); } } return c; },
});
/* Baumgruppe 24 x 12 m für den Hintergrund, aus den Bäumen der Insel */
export const suedGruppe = (arten, wuchs, bild, seed) => {
  const R = rng(seed), c = canvas(512, 256), g = c.getContext('2d'), m = 512 / 24;
  for (let i = 0; i < 11; i++) {
    const k = arten(R() < 0.25 ? 2 : 3, R(), R), [b, h] = SUEDPFLANZE[k], s = Math.min(11.6 / h, wuchs * R.range(0.75, 1.15) * 1.15), x = (i + R.range(0.2, 0.8)) / 11 * 512, w = Math.min(b * s * m, 2 * Math.min(x, 512 - x) - 4);
    g.globalAlpha = 1; g.filter = `brightness(${R.range(0.72, 1)})`; g.drawImage(bild(k, i & 1), x - w / 2, 257 - h * s * m, w, h * s * m);
  }
  g.filter = 'none'; return c;
};
