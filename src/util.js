export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const sat = v => v < 0 ? 0 : v > 1 ? 1 : v;
export const smooth = (a, b, v) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const sign = v => v < 0 ? -1 : 1;

export function rng(seed) {
  let a = (seed >>> 0) || 1;
  const f = () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.int = (lo, hi) => Math.floor(lo + (hi - lo + 1) * f());
  f.pick = arr => arr[Math.floor(f() * arr.length)];
  f.weighted = w => { let s = 0; for (const x of w) s += x; let r = f() * s; for (let i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) return i; } return w.length - 1; };
  return f;
}

function hash2(ix, iy, seed) {
  let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/* Wertrauschen, optional periodisch in x (px) und y (py) */
export function vnoise(x, y, seed = 0, px = 0, py = 0) {
  let ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  let ix1 = ix + 1, iy1 = iy + 1;
  if (px) { ix = ((ix % px) + px) % px; ix1 = ((ix1 % px) + px) % px; }
  if (py) { iy = ((iy % py) + py) % py; iy1 = ((iy1 % py) + py) % py; }
  const a = hash2(ix, iy, seed), b = hash2(ix1, iy, seed), c = hash2(ix, iy1, seed), d = hash2(ix1, iy1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
export function fbm(x, y, seed = 0, oct = 4, px = 0, py = 0) {
  let s = 0, a = 0.5, n = 0;
  for (let i = 0; i < oct; i++) {
    s += a * vnoise(x, y, seed + i * 17, px, py); n += a;
    x *= 2; y *= 2; px *= 2; py *= 2; a *= 0.5;
  }
  return s / n;
}

/* Kleine Vektorrechnung auf Arrays */
export const V = {
  set: (o, x, y, z) => { o[0] = x; o[1] = y; o[2] = z; return o; },
  copy: (o, a) => { o[0] = a[0]; o[1] = a[1]; o[2] = a[2]; return o; },
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  len: a => Math.hypot(a[0], a[1], a[2]),
  cross: (o, a, b) => { const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0]; o[0] = x; o[1] = y; o[2] = z; return o; },
  norm: (o, a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; o[0] = a[0] / l; o[1] = a[1] / l; o[2] = a[2] / l; return o; },
  addS: (o, a, b, s) => { o[0] = a[0] + b[0] * s; o[1] = a[1] + b[1] * s; o[2] = a[2] + b[2] * s; return o; },
};
export const Q = {
  norm: q => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; q[0] /= l; q[1] /= l; q[2] /= l; q[3] /= l; return q; },
  /* Spalten der Rotationsmatrix: x (links), y (oben), z (vorne) */
  axes: (q, X, Y, Z) => {
    const [x, y, z, w] = q;
    X[0] = 1 - 2 * (y * y + z * z); X[1] = 2 * (x * y + z * w); X[2] = 2 * (x * z - y * w);
    Y[0] = 2 * (x * y - z * w); Y[1] = 1 - 2 * (x * x + z * z); Y[2] = 2 * (y * z + x * w);
    Z[0] = 2 * (x * z + y * w); Z[1] = 2 * (y * z - x * w); Z[2] = 1 - 2 * (x * x + y * y);
  },
  spin: (q, w, dt) => {
    const [x, y, z, s] = q, h = dt * 0.5, a = w[0] * h, b = w[1] * h, c = w[2] * h;
    q[0] = x + a * s + b * z - c * y;
    q[1] = y + b * s + c * x - a * z;
    q[2] = z + c * s + a * y - b * x;
    q[3] = s - a * x - b * y - c * z;
    return Q.norm(q);
  },
  fromBasis: (q, X, Y, Z) => {
    const m00 = X[0], m10 = X[1], m20 = X[2], m01 = Y[0], m11 = Y[1], m21 = Y[2], m02 = Z[0], m12 = Z[1], m22 = Z[2];
    const tr = m00 + m11 + m22;
    if (tr > 0) { const s = 0.5 / Math.sqrt(tr + 1); q[3] = 0.25 / s; q[0] = (m21 - m12) * s; q[1] = (m02 - m20) * s; q[2] = (m10 - m01) * s; }
    else if (m00 > m11 && m00 > m22) { const s = 2 * Math.sqrt(1 + m00 - m11 - m22); q[3] = (m21 - m12) / s; q[0] = 0.25 * s; q[1] = (m01 + m10) / s; q[2] = (m02 + m20) / s; }
    else if (m11 > m22) { const s = 2 * Math.sqrt(1 + m11 - m00 - m22); q[3] = (m02 - m20) / s; q[0] = (m01 + m10) / s; q[1] = 0.25 * s; q[2] = (m12 + m21) / s; }
    else { const s = 2 * Math.sqrt(1 + m22 - m00 - m11); q[3] = (m10 - m01) / s; q[0] = (m02 + m20) / s; q[1] = (m12 + m21) / s; q[2] = 0.25 * s; }
    return Q.norm(q);
  },
};
export function fmtTime(t, dec = 2) {
  if (t == null || !isFinite(t)) return '';
  const m = Math.floor(t / 60), s = t - m * 60;
  return (m + ':' + s.toFixed(dec).padStart(dec ? 3 + dec : 2, '0')).replace('.', ',');
}
export function fmtDelta(d) { return (d < 0 ? '−' : '+') + Math.abs(d).toFixed(2).replace('.', ','); }
export const hex = c => [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255];
export const rgb = (c, k = 1) => `rgb(${Math.round(clamp(c[0] * k, 0, 1) * 255)},${Math.round(clamp(c[1] * k, 0, 1) * 255)},${Math.round(clamp(c[2] * k, 0, 1) * 255)})`;
export const HANDY = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
