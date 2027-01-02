import * as THREE from 'three';
import { rng, fbm, vnoise, clamp, lerp, sat, smooth, hex } from './util.js';

export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const C = (r, g, b, a = 1) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;
const px = c => [c >> 16 & 255, c >> 8 & 255, c & 255];
const jit = (R, c, d) => { const k = R.range(-d, d); return C(c[0] + k, c[1] + k, c[2] + k); };

export function toTex(c, o = {}) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = o.clampS ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.wrapT = o.clampT ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  t.colorSpace = THREE.NoColorSpace; t.anisotropy = o.aniso ?? 4; t.magFilter = THREE.LinearFilter; t.minFilter = o.nomip ? THREE.LinearFilter : THREE.LinearMipmapLinearFilter; t.generateMipmaps = !o.nomip;
  t.premultiplyAlpha = !!o.pre; return t;
}
/* Grundrauschen, nahtlos kachelbar */
function base(size, col, amp, seed, f = 8, oct = 4) {
  const c = canvas(size, size), g = c.getContext('2d'), im = g.createImageData(size, size), d = im.data, a = px(col);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const n = (fbm(x / size * f, y / size * f, seed, oct, f, f) - 0.5) * 2 * amp + (vnoise(x, y, seed + 5) - 0.5) * amp * 0.7, i = (y * size + x) * 4; d[i] = a[0] + n; d[i + 1] = a[1] + n; d[i + 2] = a[2] + n * 0.85; d[i + 3] = 255; }
  g.putImageData(im, 0, 0); return [c, g];
}
/* Zeichnen mit Umlauf am Rand */
const wrap = (g, s, x, y, r, f) => { for (const a of [0, -s, s]) for (const b of [0, -s, s]) if (x + a > -r && x + a < s + r && y + b > -r && y + b < s + r) { g.save(); g.translate(x + a, y + b); f(); g.restore(); } };

export function grassTex(pal, seed) {
  const S = 256, [c, g] = base(S, pal[0], 20, seed, 6, 5), R = rng(seed);
  for (let i = 0; i < 34; i++) { const x = R() * S, y = R() * S, r = R.range(10, 34), q = px(R.pick(pal)); wrap(g, S, x, y, r, () => { const gr = g.createRadialGradient(0, 0, 0, 0, 0, r); gr.addColorStop(0, C(...q, 0.34)); gr.addColorStop(1, C(...q, 0)); g.fillStyle = gr; g.fillRect(-r, -r, 2 * r, 2 * r); }); }
  for (let i = 0; i < 2600; i++) { const x = R() * S, y = R() * S, q = px(R.pick(pal)), l = R.range(3, 8), a = R.range(-0.9, 0.9); wrap(g, S, x, y, 9, () => { g.strokeStyle = jit(R, q, 26); g.lineWidth = R.range(0.7, 1.5); g.beginPath(); g.moveTo(0, 0); g.lineTo(a * l * 0.6, -l); g.stroke(); }); }
  return toTex(c);
}
export function floorTex(pal, seed) {
  const S = 256, [c, g] = base(S, pal[0], 24, seed, 5, 5), R = rng(seed);
  for (let i = 0; i < 900; i++) { const x = R() * S, y = R() * S, q = px(R.pick(pal)), r = R.range(1.2, 4); wrap(g, S, x, y, 5, () => { g.rotate(R() * 6); g.fillStyle = jit(R, q, 24); g.beginPath(); g.ellipse(0, 0, r, r * 0.5, 0, 0, 7); g.fill(); }); }
  for (let i = 0; i < 90; i++) { const x = R() * S, y = R() * S, l = R.range(6, 22); wrap(g, S, x, y, 24, () => { g.rotate(R() * 6); g.strokeStyle = jit(R, px(pal[pal.length - 1]), 14); g.lineWidth = R.range(0.8, 1.8); g.beginPath(); g.moveTo(-l / 2, 0); g.quadraticCurveTo(0, R.range(-3, 3), l / 2, 0); g.stroke(); }); }
  return toTex(c);
}
export function rockTex(col, seed) {
  const S = 256, [c, g] = base(S, col, 34, seed, 4, 5), R = rng(seed), q = px(col);
  for (let i = 0; i < 46; i++) { let x = R() * S, y = R() * S; const dk = R() < 0.55; g.strokeStyle = dk ? C(q[0] * 0.45, q[1] * 0.45, q[2] * 0.45, 0.6) : C(q[0] * 1.3, q[1] * 1.3, q[2] * 1.28, 0.42); g.lineWidth = R.range(0.8, 2.6); g.beginPath(); g.moveTo(x, y); let a = R() * 6; for (let k = 0; k < 6; k++) { a += R.range(-0.7, 0.7); x += Math.cos(a) * 11; y += Math.sin(a) * 7; g.lineTo(x, y); } g.stroke(); }
  return toTex(c);
}
/* Fahrbahn: u quer über die Straße, v längs, Alpha an den Rändern ausgefranst */
export function roadTex(kind, seed, farbe) {
  const S = 512, P = { schotter: [0x9b8f80, 18], kalk: [0xa8a49a, 15], staub: [0xbdb09c, 16], asphalt: [0x6c6a68, 9], asphaltL: [8222322, 8], pflaster: [0x77736d, 7],  schnee: [0xe3eaf2, 9], schlamm: [0x655a4f, 18] }[kind]; if (farbe != null) P[0] = farbe;
  const [c, g] = base(S, P[0], P[1], seed, 8, 6), R = rng(seed), q = px(P[0]);
  const track = (u, w, col, a) => { const x = u * S, r = w * S, gr = g.createLinearGradient(x - r, 0, x + r, 0); gr.addColorStop(0, C(...col, 0)); gr.addColorStop(0.35, C(...col, a)); gr.addColorStop(0.65, C(...col, a)); gr.addColorStop(1, C(...col, 0)); g.fillStyle = gr; g.fillRect(x - r, 0, 2 * r, S); };
  if (kind === 'schotter' || kind === 'staub' || kind === 'kalk') {
    const lt = q.map(v => v * 1.17), dk = q.map(v => v * 0.70);
    track(0.5, 0.10, dk, 0.42); track(0.12, 0.10, dk, 0.40); track(0.88, 0.10, dk, 0.40); track(0.33, 0.12, lt, 0.60); track(0.67, 0.12, lt, 0.60);
    for (let i = 0; i < 9000; i++) { let u = R(); const off = Math.min(Math.abs(u - 0.33), Math.abs(u - 0.67)); if (off < 0.08 && R() < 0.72) continue; const r = R.range(0.5, 1.1) * (R() < 0.08 ? 2.2 : 1), y = R() * S; wrap(g, S, u * S, y, 3, () => { const k = R.range(0.62, 1.26); g.fillStyle = C(20, 15, 10, 0.30); g.fillRect(-r + 0.8, -r + 1, 2 * r, 1.6 * r); g.fillStyle = C(q[0] * k, q[1] * k, q[2] * k); g.fillRect(-r, -r, 2 * r, 1.5 * r); }); }
    for (let i = 0; i < 26; i++) { const x = (0.33 + (R() < 0.5 ? 0 : 0.34) + R.range(-0.07, 0.07)) * S; const kk = R.pick([0.80, 1.16]); g.strokeStyle = C(...q.map(v => v * kk), 0.22); g.lineWidth = R.range(1, 3); g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + R.range(-6, 6), S * 0.33, x + R.range(-6, 6), S * 0.66, x, S); g.stroke(); }
  } else if (kind === 'schlamm') {
    const dk = q.map(v => v * 0.62), lt = q.map(v => v * 1.24);
    track(0.33, 0.12, dk, 0.72); track(0.67, 0.12, dk, 0.72); track(0.5, 0.08, lt, 0.5);
    for (let i = 0; i < 7; i++) { const x = (0.33 + (R() < 0.5 ? 0 : 0.34)) * S + R.range(-10, 10), y = R() * S, a = R.range(12, 24), b = R.range(26, 74); for (let j = 0; j < 9; j++) { const ox = R.range(-a, a) * 0.5, oy = R.range(-b, b) * 0.7, rr = R.range(0.5, 1) * a; wrap(g, S, x + ox, y + oy, 34, () => { const gr = g.createRadialGradient(0, 0, rr * 0.3, 0, 0, rr); gr.addColorStop(0, C(104, 106, 104, 0.62)); gr.addColorStop(0.75, C(84, 80, 74, 0.45)); gr.addColorStop(1, C(60, 48, 36, 0)); g.fillStyle = gr; g.fillRect(-rr, -rr, 2 * rr, 2 * rr); }); } }
    for (let i = 0; i < 4200; i++) { const r = R.range(0.5, 1.4); wrap(g, S, R() * S, R() * S, 3, () => { const k = R.range(0.5, 1.4); g.fillStyle = C(q[0] * k, q[1] * k, q[2] * k, 0.9); g.fillRect(-r, -r, 2 * r, 1.4 * r); }); }
  } else if (kind === 'pflaster') {
    /* Granitgroßstein in versetzten Reihen, 44 auf 7,5 m */
    const Z = S / 44; g.fillStyle = 'rgb(62,58,53)'; g.fillRect(0, 0, S, S);
    for (let j = 0; j < 44; j++) for (let x = -R() * 14; x < S;) { const w = Z * R.range(0.95, 1.5), k = R.range(0.8, 1.22), b = R.range(-6, 6); g.fillStyle = C(q[0] * k + b, q[1] * k, q[2] * k - b); g.fillRect(x + 1, j * Z + 1, w - 2, Z - 2); g.fillStyle = C(255, 255, 255, 0.10); g.fillRect(x + 1, j * Z + 1, w - 2, 2); g.fillStyle = C(0, 0, 0, 0.16); g.fillRect(x + 1, j * Z + Z - 3, w - 2, 2); x += w; }
    track(0.33, 0.12, [140, 136, 130], 0.18); track(0.67, 0.12, [140, 136, 130], 0.18);
  } else if (kind === 'schnee') {
    track(0.33, 0.13, [176, 194, 214], 0.75); track(0.67, 0.13, [176, 194, 214], 0.75); track(0.5, 0.07, [246, 250, 255], 0.7); track(0.06, 0.1, [250, 252, 255], 0.9); track(0.94, 0.1, [250, 252, 255], 0.9);
    for (let i = 0; i < 130; i++) { const x = (0.33 + (R() < 0.5 ? 0 : 0.34) + R.range(-0.10, 0.10)) * S; g.strokeStyle = R() < 0.5 ? C(140, 160, 186, 0.32) : C(245, 250, 255, 0.45); g.lineWidth = R.range(0.8, 2.8); g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + R.range(-9, 9), S * 0.33, x + R.range(-9, 9), S * 0.66, x, S); g.stroke(); }
    for (let i = 0; i < 500; i++) { g.fillStyle = R() < 0.4 ? C(150, 160, 172, 0.5) : C(255, 255, 255, 0.7); g.fillRect(R() * S, R() * S, R.range(1, 2.4), R.range(1, 2)); }
  } else {
    track(0.33, 0.11, [84, 82, 80], 0.45); track(0.67, 0.11, [84, 82, 80], 0.45); track(0.05, 0.12, [164, 156, 144], 0.55); track(0.95, 0.12, [164, 156, 144], 0.55);
    for (let i = 0; i < 14000; i++) { const k = R.range(70, 150); g.fillStyle = C(k, k * 0.98, k * 0.94, 0.45); g.fillRect(R() * S, R() * S, 1.2, 1.2); } let glatt = kind === "asphaltL";
    if (glatt) 
    for (let i = 0; i < 1; i++) {
        // Flickstreifen aus Bitumen, laengs
        let x = R.range(0.15, 0.85) * 512;
        ((g.strokeStyle = C(70, 68, 66, 0.3)), (g.lineWidth = R.range(2, 4)), g.beginPath(), g.moveTo(x, 0), g.bezierCurveTo(x + 9, 170, x - 9, 340, x, 512), g.stroke());
      }
    for (let i = 0; i < (glatt ? 0 : 5); i++) { const x = R.range(0.12, 0.75) * S, y = R() * S, w = R.range(32, 100), h = R.range(36, 120); wrap(g, S, x, y, 124, () => { g.fillStyle = C(66, 65, 66, 0.62); g.fillRect(0, 0, w, h); g.strokeStyle = C(38, 36, 36, 0.7); g.lineWidth = 1.2; g.strokeRect(0, 0, w, h); }); }
    for (let i = 0; i < (glatt ? 5 : 15); i++) { let x = R() * S, y = R() * S; const pts = [[0, 0]]; let a = R() * 6, X = 0, Y = 0; for (let k = 0; k < 9; k++) { a += R.range(-0.9, 0.9); X += Math.cos(a) * 16; Y += Math.sin(a) * 16; pts.push([X, Y]); } wrap(g, S, x, y, 150, () => { g.strokeStyle = C(34, 32, 32, 0.75); g.lineWidth = 1; g.beginPath(); pts.forEach((p, j) => j ? g.lineTo(...p) : g.moveTo(...p)); g.stroke(); }); }
  }
  /* Ränder ausfransen */
  const im = g.getImageData(0, 0, S, S), d = im.data, ew = kind.startsWith('asphalt') || kind === 'pflaster' ? 0.055 : 0.13;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S, e = Math.min(u, 1 - u), n = fbm(x / S * 16, y / S * 16, seed + 9, 3, 16, 16), a = smooth(ew * 0.35, ew, e + (n - 0.5) * ew * 1.5); d[(y * S + x) * 4 + 3] = a * 255; }
  /* Alpha getrennt ablegen: Farbe bleibt voll, damit nichts dunkel ausblutet */
  const t = new THREE.DataTexture(new Uint8Array(d.buffer.slice(0)), S, S, THREE.RGBAFormat); t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

/* ---------- Pflanzen und Kulisse ---------- */
function needles(g, R, x, y, w, col, snow) {
  /* hängender Ast als Fächer kurzer Striche */
  const n = Math.max(4, Math.abs(w) * 0.8 | 0);
  for (let i = 0; i < n; i++) { const t = i / n, X = x + w * t, Y = y + Math.abs(w) * (0.10 + t * 0.34), l = (1 - t * 0.6) * 7 + 2; g.strokeStyle = jit(R, col, 17); g.lineWidth = R.range(1, 2.3); g.beginPath(); g.moveTo(X, Y); g.lineTo(X + Math.sign(w) * R.range(1, 5), Y + l * R.range(0.5, 1.1)); g.stroke(); if (snow && R() < 0.66) { g.strokeStyle = C(236, 243, 252, 0.95); g.lineWidth = R.range(1.4, 3); g.beginPath(); g.moveTo(X - 1, Y - 1); g.lineTo(X + Math.sign(w) * 3.5, Y + 0.4); g.stroke(); } }
}
function conifer(R, pal, snow) {
  const W = 128, H = 256, c = canvas(W, H), g = c.getContext('2d'); g.fillStyle = '#4a3a2c'; g.fillRect(W / 2 - 3, 60, 6, H - 60);
  const rows = 30;
  for (let k = 0; k < rows; k++) { const t = k / (rows - 1), y = 8 + t * (H - 44), w = (5 + t * 51) * R.range(0.74, 1.08); for (const s of [-1, 1]) for (let q = 0; q < 3; q++) { const f = R.range(0.35, 1), sh = lerp(0.62, 1.12, f) * (s < 0 ? 1.12 : 0.86), col = px(R.pick(pal)).map(v => v * sh); needles(g, R, W / 2, y + R.range(-3, 3), s * w * f, col, snow); } }
  g.strokeStyle = C(...px(pal[0]).map(v => v * 1.1)); g.lineWidth = 2; g.beginPath(); g.moveTo(W / 2, 14); g.lineTo(W / 2, 1); g.stroke(); return c;
}
function leafBlob(g, R, x, y, r, pal, dens = 1) {
  const n = r * r * 0.30 * dens;
  for (let i = 0; i < n; i++) { const a = R() * 6.283, q = Math.sqrt(R()) * r, X = x + Math.cos(a) * q, Y = y + Math.sin(a) * q * 0.86, li = clamp(0.80 - (Y - y) / r * 0.30 - (X - x) / r * 0.16 + R.range(-0.13, 0.13), 0.42, 1.28), col = px(R.pick(pal)); g.fillStyle = C(col[0] * li, col[1] * li, col[2] * li); g.save(); g.translate(X, Y); g.rotate(R() * 6); g.fillRect(-1.7, -1, 3.4, 2.1); g.restore(); }
}
function broad(R, o) {
  const W = o.w || 160, H = 256, c = canvas(W, H), g = c.getContext('2d'), cx = W / 2;
  const br = (x, y, a, l, w, d) => { const X = x + Math.cos(a) * l, Y = y + Math.sin(a) * l; g.strokeStyle = o.bark(R); g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); if (d > 0) { const n = R() < 0.6 ? 2 : 3; for (let i = 0; i < n; i++) br(X, Y, a + R.range(-0.75, 0.75), l * R.range(0.62, 0.86), w * 0.62, d - 1); } else if (o.leaves) blobs.push([X, Y]); };
  const blobs = []; br(cx, H, -Math.PI / 2 + R.range(-0.05, 0.05), o.trunk * H, o.tw, o.depth ?? 4);
  if (o.mark) { g.globalCompositeOperation = 'source-atop'; for (let y = H * 0.5; y < H; y += R.range(5, 15)) { g.fillStyle = 'rgba(30,28,28,0.75)'; const X = cx + R.range(-o.tw / 2, 0); g.fillRect(X, y, R.range(2, 5), 1.6); } g.globalCompositeOperation = 'source-over'; }
  for (const [x, y] of blobs) leafBlob(g, R, clamp(x, o.r + 2, W - o.r - 2), Math.max(o.r + 2, y), R.range(o.r * 0.7, o.r), o.pal, o.dens ?? 0.75);
  for (const b of o.fill || []) leafBlob(g, R, cx + b[0] * W, b[1] * H, b[2] * W, o.pal, o.dens ?? 0.75);
  return c;
}
/* weitere Pflanzen, von anderen Modulen eingetragen */
export const MEHRPFLANZEN = {};
export function plantCanvas(kind, seed) {
  const R = rng(seed);
  if (MEHRPFLANZEN[kind]) return MEHRPFLANZEN[kind](R);
  const birk = r => r() < 0.7 ? '#dcd8cc' : '#b8b2a4', brown = r => r() < 0.5 ? '#54432f' : '#675138', grey = r => r() < 0.5 ? '#6f675a' : '#857b6b';
  switch (kind) {
    case 'fichte': return conifer(R, [0x2f4a2c, 0x3b5a33, 0x466639, 0x28412a]);
    case 'laerche': return conifer(R, [0x59763a, 0x668343, 0x4c6833, 0x72904a]);
    case 'fichteS': return conifer(R, [0x33483a, 0x3d5443, 0x2b3f35], true);
    case 'kiefer': { const c = canvas(128, 256), g = c.getContext('2d'); const gr = g.createLinearGradient(0, 40, 0, 256); gr.addColorStop(0, '#b06b3c'); gr.addColorStop(0.5, '#8c5b3d'); gr.addColorStop(1, '#574536'); g.strokeStyle = gr; g.lineWidth = 7; g.beginPath(); g.moveTo(64, 256); g.quadraticCurveTo(60 + R.range(-8, 8), 140, 64, 36); g.stroke(); g.lineWidth = 2.6; for (let i = 0; i < 9; i++) { const y = 42 + i * 9, s = i % 2 ? 1 : -1; g.strokeStyle = '#94603c'; g.beginPath(); g.moveTo(63, y + 10); g.lineTo(63 + s * R.range(18, 38), y - 3); g.stroke(); } const p = [0x3f6340, 0x4c7347, 0x345538, 0x5d8052]; for (const b of [[64, 24, 24], [40, 42, 21], [90, 40, 22], [28, 66, 17], [98, 70, 19], [62, 56, 24], [44, 88, 15], [84, 98, 13]]) leafBlob(g, R, b[0] + R.range(-4, 4), b[1], b[2], p, 1.2); return c; }
    case 'birke': return broad(R, { bark: birk, tw: 6, trunk: 0.26, depth: 4, leaves: 1, r: 15, pal: [0x688a48, 0x7a9c55, 0x567840, 0x8ea766], mark: 1, dens: 0.62, fill: [[0, 0.30, 0.20], [-0.12, 0.46, 0.17], [0.14, 0.5, 0.17]] });
    case 'birkeS': return broad(R, { bark: r => r() < 0.6 ? '#d9dbe0' : '#8f8d92', tw: 5, trunk: 0.24, depth: 5, leaves: 1, r: 8, pal: [0xdfe7f1, 0xf2f6fc, 0xb8c4d4], mark: 1, dens: 0.42 });
    case "linde": {
      // Dichter Laubbaum mit geschlossener Krone (Buche, Linde, Ahorn)
      let c = canvas(208, 256),
        g = c.getContext("2d"),
        p = R.pick([
          [4615732, 5470008, 3891246, 6520903],
          [4348464, 5337907, 3557932, 6191426],
        ]),
        br = (x, y, X, Y, w) => ((g.strokeStyle = R() < 0.5 ? "#5d5446" : "#6d6352"), (g.lineWidth = w), (g.lineCap = "round"), g.beginPath(), g.moveTo(x, y), g.lineTo(X, Y), g.stroke());
      (br(104, 256, 103, 170, 9), br(103, 180, 70, 128, 5), br(103, 176, 138, 120, 5), br(103, 172, 104, 90, 6));
      for (let k = 0; k < 34; k++) {
        let a = R() * 6.283,
          q = Math.sqrt(R()),
          x = 104 + Math.cos(a) * q * 74,
          y = 104 + Math.sin(a) * q * 82;
        leafBlob(g, R, x, y, R.range(15, 25), p, 0.85);
      }
      for (let k = 0; k < 22; k++) {
        let a = (k / 22) * 6.283 + R.range(-0.1, 0.1);
        leafBlob(g, R, 104 + Math.cos(a) * R.range(72, 88), 106 + Math.sin(a) * R.range(78, 92), R.range(8, 15), p, 0.9);
      }
      // Licht von oben, Schatten unten
      let l = g.createLinearGradient(0, 14, 0, 206);
      (l.addColorStop(0, "rgba(214,226,140,0.20)"), l.addColorStop(0.4, "rgba(120,140,70,0.0)"), l.addColorStop(1, "rgba(8,18,12,0.46)"));
      ((g.globalCompositeOperation = "source-atop"), (g.fillStyle = l), g.fillRect(0, 0, 208, 256), (g.globalCompositeOperation = "source-over"));
      return c;
    }
    case  'eiche': return broad(R, { w: 224, bark: brown, tw: 11, trunk: 0.20, depth: 4, leaves: 1, r: 23, pal: [0x4f6a36, 0x5f7b40, 0x425a30, 0x748650], dens: 0.7, fill: [[0, 0.34, 0.27], [-0.2, 0.44, 0.19], [0.21, 0.42, 0.20]] });
    case 'olive': return broad(R, { w: 208, bark: grey, tw: 11, trunk: 0.17, depth: 3, leaves: 1, r: 25, pal: [0x788a6c, 0x8c9c7e, 0x64765a, 0xa2b096], dens: 0.75, fill: [[0, 0.50, 0.27], [-0.21, 0.58, 0.18], [0.21, 0.56, 0.18]] });
    case 'pinie': { const c = canvas(224, 256), g = c.getContext('2d'); g.lineCap = 'round'; g.strokeStyle = '#7b5a41'; g.lineWidth = 9; g.beginPath(); g.moveTo(110, 256); g.quadraticCurveTo(118, 170, 112, 100); g.stroke(); g.lineWidth = 4; for (const x of [-70, -38, 30, 66]) { g.beginPath(); g.moveTo(112, 134); g.quadraticCurveTo(112 + x * 0.5, 104, 112 + x, 78); g.stroke(); } const p = [0x51682f, 0x627a3a, 0x43572b, 0x758a46]; for (let i = 0; i < 15; i++) leafBlob(g, R, 30 + i * 11.6, 72 - Math.sin(i / 14 * 3.14) * 34 + R.range(-6, 6), 22, p, 1); return c; }
    case 'zypresse': { const c = canvas(72, 256), g = c.getContext('2d'); g.fillStyle = '#54432f'; g.fillRect(32, 220, 8, 36); const p = [0x32482c, 0x3e5733, 0x2a3e28]; for (let i = 0; i < 30; i++) { const t = i / 29; leafBlob(g, R, 36 + R.range(-3, 3), 12 + t * 218, 5 + 17 * Math.sin(Math.min(1, t * 1.35 + 0.05) * 1.75), p, 0.9); } return c; }
    case 'busch': { const c = canvas(128, 96), g = c.getContext('2d'), p = [0x506d3c, 0x607f47, 0x415b34, 0x778f5a]; for (const b of [[36, 60, 26], [66, 46, 32], [96, 62, 24], [64, 72, 30], [24, 78, 16], [104, 78, 17]]) leafBlob(g, R, b[0], b[1], b[2], p, 0.9); return c; }
    case 'buschS': { const c = canvas(128, 96), g = c.getContext('2d'); for (let i = 0; i < 46; i++) { const a = -Math.PI / 2 + R.range(-1.1, 1.1), l = R.range(30, 72); g.strokeStyle = R() < 0.5 ? '#6d655f' : '#8b857f'; g.lineWidth = R.range(0.8, 2); g.beginPath(); g.moveTo(64, 96); g.quadraticCurveTo(64 + Math.cos(a) * l * 0.3, 96 - l * 0.6, 64 + Math.cos(a) * l, 96 + Math.sin(a) * l); g.stroke(); } leafBlob(g, R, 64, 84, 30, [0xeaf1fa, 0xf7fafe, 0xc9d6e6], 0.7); leafBlob(g, R, 34, 88, 16, [0xeaf1fa, 0xc9d6e6], 0.8); return c; }
    case 'farn': { const c = canvas(128, 80), g = c.getContext('2d'); for (let i = 0; i < 20; i++) { const a = -Math.PI / 2 + R.range(-1.25, 1.25), l = R.range(34, 66), q = px(R.pick([0x628444, 0x779654, 0x4f703a, 0x8a905a])); for (let t = 0; t < 1; t += 0.05) { const X = 64 + Math.cos(a) * l * t, Y = 80 + Math.sin(a) * l * t + t * t * 18, w = 8 * (1 - t) + 1; g.strokeStyle = jit(R, q, 20); g.lineWidth = 1.5; g.beginPath(); g.moveTo(X - w, Y + 3); g.lineTo(X, Y); g.lineTo(X + w, Y + 3); g.stroke(); } } return c; }
    case 'gras': { const c = canvas(96, 48), g = c.getContext('2d'); for (let i = 0; i < 90; i++) { const x = R.range(8, 88), l = R.range(14, 42), b = R.range(-12, 12), q = px(R.pick([0x788c50, 0x949868, 0x657f44, 0xa6a680])); g.strokeStyle = jit(R, q, 20); g.lineWidth = R.range(0.9, 1.9); g.beginPath(); g.moveTo(x, 48); g.quadraticCurveTo(x, 48 - l * 0.6, x + b, 48 - l); g.stroke(); } return c; }
  }
}
export function groupCanvas(theme, seed) {
  const R = rng(seed), W = 512, H = 256, c = canvas(W, H), g = c.getContext('2d');
  const k = { wald: ['fichte', 'kiefer', 'birke', 'fichte', 'fichte'], sued: ['olive', 'pinie', 'zypresse', 'olive'], moor: ['eiche', 'kiefer', 'birke', 'eiche'], schnee: ['fichteS', 'fichteS', 'birkeS', 'fichteS'], bayern: ['fichte', 'linde', 'fichte', 'linde', 'linde', 'eiche'], zone: ['kiefer', 'birke', 'kiefer', 'linde', 'birke', 'kiefer'], alpen: ['fichte', 'fichte', 'laerche', 'fichte', 'fichte', 'laerche', 'fichte'], tundra: ['birke', 'birke', 'fichte', 'birke'] }[theme];
  const im = {}; for (const q of new Set(k)) im[q] = [plantCanvas(q, seed + 3), plantCanvas(q, seed + 8)];
  for (let row = 0; row < 3; row++) { const n = 9 - row; for (let i = 0; i < n; i++) { const s = R.pick(im[R.pick(k)]), h = R.range(150, 225) * (0.86 + row * 0.07), w = s.width / s.height * h; g.globalAlpha = 1; g.drawImage(s, (i + 0.5) / n * (W - 70) + 35 - w / 2 + R.range(-14, 14), H - h, w, h); } g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(20,28,24,${0.26 - row * 0.11})`; if (row < 2) g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; }
  return c;
}
/* Zuschauer aus gemeinfreien Fotos: oben von vorne, unten von hinten, je 8 Personen */
import fanUrl from './zuschauer.webp';
let fanImg = null;
export async function loadFans() { const i = new Image(); i.src = fanUrl; await i.decode(); fanImg = i; }
export function fanCanvas() { const c = canvas(928, 424); if (fanImg) c.getContext('2d').drawImage(fanImg, 0, 0); return c; }

/* Bauteilbögen: gemeinsame Textur für Häuser, Schilder, Holz, Mauern */
export const ATLAS = { size: 512, wandA: [0, 0, 192, 128], wandB: [192, 0, 192, 128], dach: [384, 0, 128, 128], tuer: [0, 128, 64, 96], holz: [64, 128, 128, 96], enden: [192, 128, 96, 96], fels: [288, 128, 96, 96], heu: [384, 128, 128, 96], pfeilL: [0, 224, 96, 64], pfeilR: [96, 224, 96, 64], start: [0, 288, 512, 56], ziel: [0, 344, 512, 56], mauer: [0, 400, 256, 72], metall: [256, 400, 128, 72], band: [384, 400, 128, 32], tafel: [192, 224, 96, 64], plane: [288, 224, 112, 64], van: [400, 224, 112, 64], brett: [384, 432, 128, 40], dunkel: [0, 480, 32, 32], weiss: [32, 480, 32, 32], rot: [64, 480, 32, 32], bandeA: [96, 480, 208, 32], bandeB: [304, 480, 208, 32] };
export function atlasCanvas(theme) {
  const S = 512, c = canvas(S, S), g = c.getContext('2d'), R = rng(77);
  const T = { wald: { w: 0x8e3b2c, f: '#efe8d8', d: 0x4c4640 }, sued: { w: 0xd8cfc0, f: '#5e7f86', d: 0xb4623f }, moor: { w: 0xc9c7bd, f: '#3d4a44', d: 0x5c6168 }, schnee: { w: 0x6d4a33, f: '#e8e2d2', d: 0xe9f0f8 }, bayern: { w: 0xdfd4cb, f: '#efe8d8', d: 0x8e4e3a }, zone: { w: 0xd2cfc6, f: '#d8d4c8', d: 0x6a6862 }, tundra: { w: 0xc9c5ba, f: '#d8d4c8', d: 0x66686a } }[theme];
  const noise = (r, col, amp) => { const [n] = base(64, col, amp, 3 + r[0], 8, 3); g.drawImage(n, r[0], r[1], r[2], r[3]); };
  for (const [k, two] of [['wandA', 0], ['wandB', 1]]) {
    const r = ATLAS[k]; noise(r, T.w, 14); g.save(); g.beginPath(); g.rect(...r); g.clip();
    if (theme === 'wald' || theme === 'schnee') for (let x = r[0]; x < r[0] + r[2]; x += 8) { g.fillStyle = 'rgba(0,0,0,0.24)'; if (theme === 'schnee') g.fillRect(r[0], r[1] + (x - r[0]) * 0.8, r[2], 1.6); else g.fillRect(x, r[1], 1.6, r[3]); }
    else for (let i = 0; i < 130; i++) { const q = px(T.w), k2 = R.range(0.72, 1.1); g.fillStyle = C(q[0] * k2, q[1] * k2, q[2] * k2, 0.7); g.fillRect(r[0] + R() * r[2], r[1] + R() * r[3], R.range(5, 16), R.range(3, 8)); }
    const gr = g.createLinearGradient(0, r[1] + 80, 0, r[1] + r[3]); gr.addColorStop(0, 'rgba(40,34,26,0)'); gr.addColorStop(1, 'rgba(40,34,26,0.42)'); g.fillStyle = gr; g.fillRect(...r);
    for (const x of two ? [34, 128] : [22, 80, 138]) { const X = r[0] + x, Y = r[1] + 38; g.fillStyle = T.f; g.fillRect(X - 4, Y - 4, 40, 46); const a = g.createLinearGradient(X, Y, X + 32, Y + 38); a.addColorStop(0, '#57697a'); a.addColorStop(0.5, '#27313c'); a.addColorStop(1, '#1b222b'); g.fillStyle = a; g.fillRect(X, Y, 32, 38); g.fillStyle = T.f; g.fillRect(X + 15, Y, 2.6, 38); g.fillRect(X, Y + 14, 32, 2.6); }
    g.restore();
  }
  let r = ATLAS.dach; noise(r, T.d, 18); for (let y = 0; y < r[3]; y += 10) { g.fillStyle = 'rgba(0,0,0,0.20)'; if (theme !== 'schnee') { g.fillRect(r[0], r[1] + y, r[2], 2); for (let x = (y % 20) * 0.6; x < r[2]; x += 12) g.fillRect(r[0] + x, r[1] + y, 1.4, 10); } }
  r = ATLAS.tuer; g.fillStyle = T.f; g.fillRect(...r); g.fillStyle = theme === 'sued' ? '#4f6a55' : '#5b4431'; g.fillRect(r[0] + 6, r[1] + 6, r[2] - 12, r[3] - 6); g.fillStyle = 'rgba(0,0,0,0.3)'; for (let y = 14; y < 90; y += 26) g.fillRect(r[0] + 14, r[1] + y, 36, 18);
  r = ATLAS.holz; noise(r, 0x6d543a, 22); for (let i = 0; i < 46; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '30,22,14' : '170,140,100'},0.3)`; g.fillRect(r[0] + R() * 100, r[1] + R() * r[3], R.range(14, 60), 1.4); }
  r = ATLAS.enden; g.fillStyle = '#3a2d20'; g.fillRect(...r); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const X = r[0] + 12 + x * 24, Y = r[1] + 12 + y * 24; g.fillStyle = '#5c452f'; g.beginPath(); g.arc(X, Y, 11.6, 0, 7); g.fill(); g.fillStyle = R.pick(['#d1ac76', '#c49a64', '#dcbc8a']); g.beginPath(); g.arc(X, Y, 9.6, 0, 7); g.fill(); g.strokeStyle = 'rgba(120,80,40,0.55)'; g.lineWidth = 1; for (const q of [3, 6]) { g.beginPath(); g.arc(X, Y, q, 0, 7); g.stroke(); } }
  r = ATLAS.fels; noise(r, { wald: 0x85837c, sued: 0xa89e90, moor: 0x77796f, schnee: 0x8b919b , bayern: 11116175, zone: 0xa39d92, tundra: 0x8f8d88 }[theme], 40); for (let i = 0; i < 16; i++) { g.strokeStyle = 'rgba(30,28,26,0.4)'; g.beginPath(); const X = r[0] + R() * 90, Y = r[1] + R() * 90; g.moveTo(X, Y); g.lineTo(X + R.range(-20, 20), Y + R.range(-14, 14)); g.stroke(); } if (theme === 'schnee') { g.fillStyle = 'rgba(240,246,253,0.95)'; g.fillRect(r[0], r[1], r[2], 34); }
  r = ATLAS.heu; noise(r, 0xc4a553, 26); for (let i = 0; i < 260; i++) { g.strokeStyle = R() < 0.5 ? 'rgba(236,212,136,0.6)' : 'rgba(110,84,34,0.5)'; g.beginPath(); const X = r[0] + R() * 120, Y = r[1] + R() * 90; g.moveTo(X, Y); g.lineTo(X + R.range(-8, 8), Y + R.range(-4, 4)); g.stroke(); }
  for (const [k, s] of [['pfeilL', 1], ['pfeilR', -1]]) { r = ATLAS[k]; g.save(); g.beginPath(); g.rect(...r); g.clip(); g.fillStyle = '#f2e24a'; g.fillRect(...r); g.fillStyle = '#1f2126'; g.translate(r[0] + 48, r[1] + 32); g.scale(s, 1); for (const o of [-26, 14]) { g.beginPath(); g.moveTo(o + 14, -26); g.lineTo(o - 10, 0); g.lineTo(o + 14, 26); g.lineTo(o + 26, 26); g.lineTo(o + 3, 0); g.lineTo(o + 26, -26); g.fill(); } g.restore(); }
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [k, t, a, b] of [['start', 'START', '#2d7a4f', '#f6f1e2'], ['ziel', 'ZIEL', '#d4452b', '#f6f1e2']]) { r = ATLAS[k]; g.fillStyle = a; g.fillRect(...r); g.fillStyle = 'rgba(0,0,0,0.14)'; for (let x = 0; x < 512; x += 40) { g.beginPath(); g.moveTo(x, r[1] + 56); g.lineTo(x + 22, r[1] + 56); g.lineTo(x + 42, r[1]); g.lineTo(x + 20, r[1]); g.fill(); } g.fillStyle = b; g.font = 'italic 800 46px "Saira Extra Condensed", sans-serif'; g.fillText(t, 256, r[1] + 31); g.font = 'italic 700 26px "Saira Extra Condensed", sans-serif'; g.fillText('McKENNA\u2019S', 92, r[1] + 30); g.fillText('RALLYE 1995', 420, r[1] + 30); }
  r = ATLAS.mauer; const mc = { wald: 0x7f7a70, sued: 0xb3aa9b, moor: 0x7d7d73, schnee: 0x858a92 , bayern: 11445655, zone: 0xaaa69c, tundra: 0x8c8a86 }[theme]; g.fillStyle = C(...px(mc).map(v => v * 0.45)); g.fillRect(...r); for (let y = 0; y < 5; y++) { let x = -R() * 20; while (x < 256) { const w = R.range(14, 36), k9 = R.range(0.74, 1.16), q = px(mc).map(v => v * k9); g.save(); g.beginPath(); g.rect(...r); g.clip(); g.fillStyle = C(...q); g.fillRect(x + 1, r[1] + y * 14.4 + 1, w - 2, 12.2); g.fillStyle = 'rgba(255,255,255,0.13)'; g.fillRect(x + 1, r[1] + y * 14.4 + 1, w - 2, 2.4); g.restore(); x += w; } } if (theme === 'schnee') { g.fillStyle = '#eef4fb'; g.fillRect(r[0], r[1], r[2], 12); }
  r = ATLAS.metall; const gm = g.createLinearGradient(0, r[1], 0, r[1] + 72); ['#aab0b4', '#dfe3e5', '#878d92', '#c9ced1', '#757b80'].forEach((q, i) => gm.addColorStop(i / 4, q)); g.fillStyle = gm; g.fillRect(...r); for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(120,70,40,0.25)'; g.fillRect(r[0] + R() * 122, r[1] + R() * 60, R.range(1, 6), R.range(2, 12)); }
  r = ATLAS.band; for (let x = 0; x < 128; x += 16) { g.fillStyle = (x / 16) % 2 ? '#f4f0e4' : '#d4452b'; g.fillRect(r[0] + x, r[1], 16, 32); }
  r = ATLAS.tafel; g.fillStyle = '#f0ead8'; g.fillRect(...r); g.fillStyle = '#d4452b'; g.beginPath(); g.arc(r[0] + 48, r[1] + 32, 25, 0, 7); g.fill(); g.fillStyle = '#f0ead8'; g.beginPath(); g.arc(r[0] + 48, r[1] + 32, 18, 0, 7); g.fill(); g.fillStyle = '#22252b'; g.fillRect(r[0] + 46, r[1] + 19, 4, 14); g.fillRect(r[0] + 46, r[1] + 30, 12, 4);
  r = ATLAS.plane; for (let x = 0; x < 112; x += 28) { g.fillStyle = (x / 28) % 2 ? '#e9e3d2' : '#3d6d84'; g.fillRect(r[0] + x, r[1], 28, 64); } g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(r[0], r[1] + 52, 112, 12);
  r = ATLAS.van; g.fillStyle = '#d9d6cc'; g.fillRect(...r); g.fillStyle = '#20262e'; g.fillRect(r[0] + 4, r[1] + 9, 22, 20); g.fillRect(r[0] + 32, r[1] + 9, 26, 18); g.fillStyle = '#d4452b'; g.fillRect(r[0], r[1] + 37, 112, 8); g.fillStyle = '#2d7a4f'; g.fillRect(r[0], r[1] + 45, 112, 3); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(r[0] + 29, r[1] + 4, 1.4, 56); g.fillRect(r[0] + 62, r[1] + 4, 1.4, 56);
  r = ATLAS.brett; noise(r, 0x8d7a5e, 26); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(r[0], r[1] + 19, 128, 2);
  g.fillStyle = '#23211f'; g.fillRect(...ATLAS.dunkel); g.fillStyle = '#efeadd'; g.fillRect(...ATLAS.weiss); g.fillStyle = '#c93f28'; g.fillRect(...ATLAS.rot);
  for (const [k, t, a, b, e] of [['bandeA', 'McKENNA\u2019S  RALLYE 1995', '#efeadd', '#b83222', '#2d6a8a'], ['bandeB', "MICHELIN    CASTROL    BOSCH", '#2b6b48', '#f3edda', '#e0a52c']]) { r = ATLAS[k]; g.fillStyle = a; g.fillRect(...r); g.fillStyle = e; g.fillRect(r[0], r[1] + 28, r[2], 4); g.fillStyle = b; g.font = 'italic 800 25px "Saira Extra Condensed", sans-serif'; g.fillText(t, r[0] + r[2] / 2, r[1] + 15); }
  return c;
}

/* Himmel mit gemalten Wolken und fernem Horizont, waagrecht nahtlos */
export function skyCanvas(theme, tod, seed, berge) {
  const W = 1024, H = 384, c = canvas(W, H), g = c.getContext('2d'), im = g.createImageData(W, H), d = im.data;
  const P = {
    morgen: { top: 0x5589b8, mid: 0xaac6da, hor: 0xdfe4e6, cl: 0xfffaf4, sh: 0xa3b0c0, cov: 0.50 }, tag: { top: 0x3a78b6, mid: 0x86b4d8, hor: 0xd2e2ea, cl: 0xffffff, sh: 0x9fb0bf, cov: 0.52 },
    polar: { top: 0x5883b6, mid: 0xaec3d6, hor: 0xe9d6d0, cl: 0xfbeee8, sh: 0x9a9fb0, cov: 0.50 },
    abend: { top: 0x46629a, mid: 0xa79ab2, hor: 0xe6c6b6, cl: 0xf8dfd2, sh: 0x80789a, cov: 0.50 }, regen: { top: 0x77818a, mid: 0x98a1a6, hor: 0xb4babb, cl: 0xc3c8ca, sh: 0x656e77, cov: 0.12 },
    nebel: { top: 0xb0b8b8, mid: 0xc2c7c4, hor: 0xcfd2cc, cl: 0xd8dad5, sh: 0xaab0af, cov: 0.25 }, schneefall: { top: 0xa3aebb, mid: 0xbfc8d2, hor: 0xd8dee5, cl: 0xe2e7ed, sh: 0x9aa5b3, cov: 0.15 }, dicht: { top: 0x6f7b87, mid: 0x909ba4, hor: 0xaab3b9, cl: 0xb4bdc4, sh: 0x7c8791, cov: 0.12 }, dichtA: { top: 0x57607a, mid: 0x7d8398, hor: 0xa2a3b0, cl: 0xa0a4b4, sh: 0x626980, cov: 0.12 }, dichtS: { top: 0xa0acba, mid: 0xbcc6d1, hor: 0xd3dae2, cl: 0xdde4eb, sh: 0x96a2b1, cov: 0.15 }, dichtN: { top: 0x080b12, mid: 0x0f141e, hor: 0x1a212d, cl: 0x1c2430, sh: 0x070a11, cov: 0.12 }, nacht: { top: 0x070c1c, mid: 0x101a33, hor: 0x23314f, cl: 0x2c3b5a, sh: 0x0b1224, cov: 0.55 },
  }[tod];
  const q = Object.fromEntries(Object.entries(P).map(([k, v]) => [k, k === 'cov' ? v : px(v)]));
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = 1 - y / H, i = (y * W + x) * 4, t = v < 0.3 ? smooth(0, 0.3, v) : 1 + smooth(0.3, 1, v);
    const pr = 1.0 / (v + 0.13), cu = fbm(x / W * 10, pr * 2.6 + 3, seed, 6, 10), hi = fbm(x / W * 10 - 0.10, pr * 2.6 + 3.10, seed, 4, 10), den = smooth(P.cov, P.cov + 0.20, cu) * smooth(0.015, 0.14, v), li = sat(0.55 + (cu - hi) * 4.2);
    for (let k = 0; k < 3; k++) { const s = t < 1 ? lerp(q.hor[k], q.mid[k], t) : lerp(q.mid[k], q.top[k], t - 1), w = lerp(q.sh[k], q.cl[k], li); d[i + k] = lerp(s, w, den * 0.92); } d[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  const R = rng(seed); if (tod === 'nacht') { for (let i = 0; i < 520; i++) { g.fillStyle = C(220, 228, 255, R.range(0.25, 0.95)); g.fillRect(R() * W, R() * H * 0.72, R() < 0.12 ? 2 : 1.1, 1.1); } for (let k = 0; k < 3; k++) for (let x = 0; x < W; x += 3) { const y = H * 0.38 + Math.sin(x / W * 6.283 * (1 + k) + k * 2) * 26 + k * 12, h = 60 + 46 * vnoise(x / 14, k, 3), a = 0.13 * smooth(0.35, 0.8, vnoise(x / W * 6, k * 3, 8, 6)); const gr = g.createLinearGradient(0, y - h, 0, y); gr.addColorStop(0, C(70, 200, 160, 0)); gr.addColorStop(0.8, C(110, 230, 170, a)); gr.addColorStop(1, C(110, 230, 170, 0)); g.fillStyle = gr; g.fillRect(x, y - h, 3, h); } }
  /* Bergketten im Dunst */
  const mt = { wald: [[14, 0.7], [9, 0.45]], sued: [[62, 0.60], [38, 0.42], [20, 0.26]], moor: [[40, 0.55], [22, 0.3]], schnee: [[30, 0.6], [16, 0.38]], bayern: [[24, 0.66], [13, 0.42]], zone: [[7, 0.72], [4, 0.5]], tundra: [[16, 0.78], [8, 0.6]], flach: [[5, 0.76], [3, 0.56]] }[theme] || [], hz = q.hor, tint = { wald: [70, 96, 92], sued: [112, 114, 120], moor: [92, 98, 88], schnee: [108, 126, 142] , bayern: [78, 100, 92], zone: [80, 98, 88], tundra: [96, 104, 106], flach: [78, 100, 92] }[theme], nk = tod === 'nacht' || tod === 'dichtN' ? 0.18 : tod === 'abend' || tod === 'dichtA' ? 0.8 : 1;
  if (berge) mt.splice(0, 2, [7, 0.92]);
  mt.forEach(([h, mix], k) => { for (let x = 0; x < W; x++) { const n = fbm(x / W * 8, k * 9.1, seed + 60, 6, 8), y = H - 6 - h * (0.25 + 1.25 * n * n * 1.6), col = [0, 1, 2].map(j => lerp(tint[j] * nk, hz[j], mix)); g.fillStyle = C(...col); g.fillRect(x, y, 1, H - y); if (theme === 'schnee' || (theme === 'sued' && k === 0)) { const s2 = fbm(x / W * 64, k + 4, seed, 3, 64); g.fillStyle = C(...hz.map(v => Math.min(255, v * 1.05)), theme === 'schnee' ? 0.3 : 0.18); g.fillRect(x, y, 1, h * 0.35 * s2); } } });
  if (!berge && (theme === 'wald' || theme === 'moor' || theme === "bayern" || theme === 'zone' || theme === 'flach')) for (let x = 0; x < W; x += 2) { const h = 5 + 6 * vnoise(x / 4, 1, seed, 256) + 5 * vnoise(x / 40, 5, seed), col = tint.map((v, j) => lerp(v * 0.72 * nk, hz[j], 0.32)); g.fillStyle = C(...col); g.fillRect(x, H - h, 2.2, h); }
  return { c, hor: q.hor.map(v => v / 255), mid: q.mid.map(v => v / 255), top: q.top.map(v => v / 255) };
}
export function waterTex() { const S = 128, [c, g] = base(S, 0x5a7480, 14, 5, 8, 4), R = rng(4); for (let i = 0; i < 220; i++) { g.strokeStyle = R() < 0.5 ? 'rgba(200,220,228,0.25)' : 'rgba(30,48,58,0.25)'; const x = R() * S, y = R() * S, l = R.range(6, 22); wrap(g, S, x, y, 24, () => { g.beginPath(); g.moveTo(-l / 2, 0); g.quadraticCurveTo(0, -2, l / 2, 0); g.stroke(); }); } return toTex(c); }
export function puffTex() { const S = 64, c = canvas(S, S), g = c.getContext('2d'), im = g.createImageData(S, S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const r = Math.hypot(x - 31.5, y - 31.5) / 32, n = fbm(x / 13, y / 13, 21, 4), a = sat((1 - r) * 1.7 - (n < 0.5 ? (0.5 - n) * 2.4 : 0)) * smooth(1, 0.55, r), i = (y * S + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 200 + n * 55; im.data[i + 3] = a * 255; } g.putImageData(im, 0, 0); return toTex(c, { clampS: 1, clampT: 1 }); }
