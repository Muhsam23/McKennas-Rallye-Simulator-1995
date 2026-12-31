/* Island: zwei Rallyes auf echten Straßen, dazu alles, was die Strecken ohne Grafik brauchen.
   Daten: Náttúrufræðistofnun (IslandsDEM, Luftbilder, CC BY 4.0), ArcticDEM (PGC, CC BY 4.0), Copernicus Sentinel 2, OpenStreetMap (ODbL) */
import { BELAG } from './reifen.js';
import { clamp, lerp, sat, smooth, vnoise, HANDY } from './util.js';

/* Lose Lava, Asche und Geröll neben der Straße */
export const ISLAND_SURF = { lava: { name: 'Lava', mu: 0.60, kp: 0.21, ap: 0.25, fall: 0.03, roll: 0.052, rough: 0.036, dust: 0.9, col: 0x4a443e, loose: 1 } };
BELAG.lava = { art: 'kies', mu: 0.58, C: 1.26, st: 0.52, lam: 0.70, ml: 0.66, q: 11, pf: 0.17, rr: 0.016, ws: 0.046, vs: 0.0015 };

const RALLYE = { geo: 1, theme: 'bayern', surf: 'schotter', alt: 'asphalt', off: 'lava', tyre: 'schotter' };
export const ISLAND = [
  {
    ...RALLYE, id: 'islandsued', name: 'Island Süd', im: 'in Islands Süden', land: 'Lava, Hochland, Furt, Küste',
    stages: [
      { name: 'Djúpavatn', geo: 'i1', karte: 'djupavatn', len: 5966, seed: 63930, tod: 'tag', wx: 'wolkig', weg: 0x7b6455 },
      { name: 'Kaldidalur', geo: 'i2', karte: 'kaldidalur', len: 5514, seed: 64580, tod: 'abend', wx: 'klar', weg: 0x7d7266 },
      { name: 'Landmannalaugar', geo: 'i3', karte: 'landmannalaugar', len: 5576, seed: 64010, tod: 'tag', wx: 'klar', weg: 0x7c7467 },
      { name: 'Reynisfjall', geo: 'i4', karte: 'vik', len: 5766, seed: 63420, tod: 'tag', wx: 'wechselhaft', weg: 0x6f675c },
      { name: 'Reynisfjara', geo: 'i4b', karte: 'vik', len: 3971, seed: 63421, tod: 'abend', wx: 'klar', tyre: 'asphalt', weg: 0x5a5754 },
    ],
  },
  {
    ...RALLYE, id: 'islandost', name: 'Island Ost', im: 'in Islands Osten', land: 'Eislagune, Fjorde, Schwefel',
    stages: [
      { name: 'Jökulsárlón', geo: 'i5', karte: 'jokulsarlon', len: 5633, seed: 64050, tod: 'tag', wx: 'klar', weg: 0x77726a },
      { name: 'Mjóifjörður', geo: 'i6', karte: 'mjoifjordur', len: 7281, seed: 65180, tod: 'morgen', wx: 'klar', weg: 0x7a7062 },
      { name: 'Seyðisfjörður', geo: 'i7', karte: 'seydisfjordur', len: 7480, seed: 65250, tod: 'tag', wx: 'wechselhaft', tyre: 'asphalt', weg: 0x77726a },
      { name: 'Krafla', geo: 'i8', karte: 'krafla', len: 7791, seed: 65660, tod: 'tag', wx: 'klar', weg: 0x7e6a58 },
    ],
  },
];

/* Fassaden aus Wellblech und Holz */
export const INSELFARBEN = [[1, 1, 0.98], [0.95, 0.92, 0.83], [0.80, 0.84, 0.86], [0.74, 0.24, 0.20], [0.36, 0.52, 0.70], [0.90, 0.76, 0.46]];

/* Fernes Gelände in drei Ringen: 40 m Raster bis 6 km, 125 m bis 16 km, 500 m bis 64 km */
const probe = (F, r, n, x, z) => {
  const c = (2 * r) / (n - 1), u = clamp((x + r) / c, 0, n - 1.001), v = clamp((z + r) / c, 0, n - 1.001), a = Math.floor(u), b = Math.floor(v), k = b * n + a, fx = u - a, fz = v - b;
  return lerp(lerp(F[k], F[k + 1], fx), lerp(F[k + n], F[k + n + 1], fx), fz);
};
export const fernHoehe = (N, x, z) => { const m = Math.max(Math.abs(x), Math.abs(z)), [n0, r0, n1, r1, n2, r2] = N.J.fern; return m < r0 - 60 ? probe(N.F0, r0, n0, x, z) : m < r1 - 200 ? probe(N.F1, r1, n1, x, z) : probe(N.F2, r2, n2, x, z); };
/* Zusätzliche Abschnitte hinter den Häusern lesen */
export const inselLesen = async (N, T) => {
  const f = (lo, hi, n) => { const F = new Float32Array(n * n), q = new Int32Array(n * n); lo = new Uint8Array(lo); hi = new Uint8Array(hi); for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) { const v = lo[k] | (hi[k] << 8), d = (v >> 1) ^ -(v & 1); q[k] = d + (i ? q[k - 1] : 0) + (j ? q[k - n] : 0) - (i && j ? q[k - n - 1] : 0); F[k] = q[k]; } return F; };
  const [n0, , n1, , n2] = N.J.fern; N.F0 = f(T[0], T[1], n0); N.F1 = f(T[2], T[3], n1); N.F2 = f(T[4], T[5], n2);
  /* Lavafelder sind zerklüfteter, als ein 5 m Raster zeigt */
  const { nx, nz, gx0, gz0, c } = N.J, K = N.K, H = N.H; for (let j = 2, k; j < nz - 2; j++) for (let i = 2; i < nx - 2; i++) { k = j * nx + i; if (K[k] !== 11 && K[k] !== 12) continue; let w = 0; for (const o of [0, 1, -1, nx, -nx, 2, -2, 2 * nx, -2 * nx]) w += K[k + o] === 11 ? 1 : K[k + o] === 12 ? 0.75 : 0; w /= 9; const x = gx0 + i * c, z = gz0 + j * c, a = vnoise(x / 13, z / 13, 31), b = vnoise(x / 27, z / 27, 33); H[k] += w * w * ((Math.abs(a - 0.5) * -3.4 + 0.85) * 1.15 + (b - 0.5) * 1.5); }
  if (typeof createImageBitmap === 'function') N.fernBild = await createImageBitmap(new Blob([T[6]], { type: 'image/webp' }), { imageOrientation: 'flipY' });
};

export const insel = o => ({
  insel: 1, pflaster: 1, fest: 1, fluss: 1, ...o,
  /* außerhalb des Luftbilds: Meer unter dem Meeresspiegel */
  aussen(x, z) { return fernHoehe(this, x, z) + this.J.y0 < 0.6 ? 9 : 0; },
  /* Anteile Moos und Lava, weich zwischen den Rasterfeldern */
  mix(x, z) { let m = 0, l = 0; for (const [a, b] of [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]]) { const k = this.klasse(x + a, z + b); if (k === 1) m += 0.2; else if (k === 12) { m += 0.12; l += 0.10; } else if (k === 11) l += 0.2; } return [m, l]; },
  /* Wasseranteil mit weicher Uferlinie */
  nass(x, z) { const { gx0, gz0, c, nx, nz } = this.J, u = (x - gx0) / c, v = (z - gz0) / c, a = Math.floor(u), b = Math.floor(v); if (a < 1 || b < 1 || a >= nx - 2 || b >= nz - 2) return this.klasse(x, z) === 9 ? 1 : 0; const fx = u - a, fz = v - b, K = this.K, w = k => ((K[k] === 9) * 2 + (K[k + 1] === 9) + (K[k - 1] === 9) + (K[k + nx] === 9) + (K[k - nx] === 9)) / 6, k = b * nx + a; return lerp(lerp(w(k), w(k + 1), fx), lerp(w(k + nx), w(k + nx + 1), fx), fz); },
  /* Felsbrocken je nach Untergrund */
  brocken(x, z, r) { const k = this.klasse(x, z); return r < (k === 11 ? 0.95 : k === 12 ? 0.45 : k === 0 ? 0.30 : k === 1 ? 0.05 : 0); },
});
export const INSELN = {
  djupavatn: insel({ schafe: 5 }), kaldidalur: insel({ varden: 1 }), landmannalaugar: insel({}), vik: insel({ schafe: 9, lupinen: 1 }),
  jokulsarlon: insel({ schafe: 2 }), mjoifjordur: insel({ schafe: 9, lupinen: 1 }), seydisfjordur: insel({ schafe: 7, lupinen: 1 }), krafla: insel({ schafe: 4 }),
};

/* Sonnenstand und klare Fernsicht. Im Spiel zeigt x nach Westen und z nach Norden */
const SONNE = { morgen: [-0.78, 0.40, -0.30], tag: [0.16, 0.66, -0.70], abend: [0.86, 0.27, 0.22], nacht: [0.45, 0.60, -0.30] };
/* auf der Südhalbkugel steht die Sonne mittags im Norden */
export const inselLicht = (t, k, sued) => ({ ...t, sun: sued ? [SONNE[k][0], SONNE[k][1], -SONNE[k][2]] : SONNE[k], fog: t.night ? [60, 5200] : k === 'tag' ? [500, 34000] : [350, 27000] });

export const inselProps = (st, P, R, add, at, clear, mark, free) => {
  const N = st.nick, n = st.n, I = N.J.isl || {}, setz = st.setz, dicht = HANDY ? 0.5 : 1;
  /* Kirchen: Wände als Hindernis, Bau in island.js */
  st.kirchen = [];
  for (const [x, z, w, l, ry, name] of I.kirchen || []) {
    if (l === undefined) continue;
    const y = Math.min(...[[-w, -l], [w, -l], [w, l], [-w, l]].map(([a, b]) => N.hoehe(x + (Math.cos(ry) * a) / 2 + (Math.sin(ry) * b) / 2, z - (Math.sin(ry) * a) / 2 + (Math.cos(ry) * b) / 2)));
    st.kirchen.push({ x, z, y, w, l, ry, name });
    const E = [[-w, -l], [w, -l], [w, l], [-w, l]].map(([a, b]) => [x + (Math.cos(ry) * a) / 2 + (Math.sin(ry) * b) / 2, z - (Math.sin(ry) * a) / 2 + (Math.cos(ry) * b) / 2]);
    if (st.distAt(x, z) < 90) E.forEach((a, i) => { const b = E[(i + 1) % 4]; st.waende.push({ t: 's', ax: a[0], az: a[1], bx: b[0], bz: b[1], y, h: 6, hard: 1 }); });
    mark(x, z, Math.max(w, l) / 2 + 2);
  }
  /* Schilder an einspurigen Brücken und unübersichtlichen Kuppen */
  const schild = (i, name, zeile) => { const d = -(st.hw[i] + 1.5), [x, z] = at(i, d); if (i < st.start + 25 || !clear(x, z, 0.7) || !free(x, z, 1)) return; st.schilder.push({ art: 'ort', name, zeile, kreis: '', gross: 1, x, z, y: st.height(x, z, -1), ry: st.h[i], i }); mark(x, z, 1.4); };
  if (!N.sued) for (const [a] of st.geo.e.br || []) schild(a - 90, 'Einbreið brú', 'Single lane bridge');
  let letzte = -900; for (const c of st.crests) if (!N.sued && c.c < -0.011 && c.s - letzte > 700 && c.s < st.finish - 60) { schild(c.s - 85, 'Blindhæð', 'Blind summit'); letzte = c.s; }
  /* Randsteine und Geröll am Schotterrand, Brocken in Lava und Moos */
  for (let i = 14; i < n - 8; i += 2) for (const sg of [1, -1]) {
    if (st.br?.[i]) continue;
    const nah = st.hw[i] + R.range(0.35, 1.7), [x, z] = at(i, sg * nah), k = N.klasse(x, z);
    if (k === 6 || k === 10 || k === 9) continue;
    if (!st.fest[i] && R() < 0.34 * dicht) setz('fels', x, z, { frei: 1, occ: 0.05, s: R.range(0.10, 0.27), ry: R() * 6 });
    for (let q = 0; q < 3; q++) {
      if (R() > dicht) continue;
      const d = st.hw[i] + 2.4 + R() ** 1.8 * 46, [a, b] = at(i, sg * d), kk = N.klasse(a, b), p = kk === 11 ? 0.62 : kk === 12 ? 0.26 : kk === 0 ? 0.13 : kk === 1 ? 0.022 : 0;
      if (R() < p) { const s = kk === 11 ? R.range(0.45, 1.75) * (R() < 0.1 ? 1.6 : 1) : R.range(0.2, 0.95); setz('fels', a, b, { m: s > 0.5 ? 1.1 + s : 0.9, occ: 0.45 * s, s, ry: R() * 6 }); }
    }
    /* Lupinen und Wollgras auf Moos und Wiese */
    if (N.lupinen && i % 4 === 0) { const d = st.hw[i] + R.range(1.6, 16), [a, b] = at(i, sg * d); if (N.klasse(a, b) === 1 && vnoise(a / 38, b / 38, 17) > 0.60) for (let q = 0; q < 3; q++) { const e = a + R.range(-1.6, 1.6), f = b + R.range(-1.6, 1.6); if (clear(e, f, 0.9)) setz('lupine', e, f, { frei: 1, occ: 0.05, s: R.range(0.75, 1.25), ry: R() * 3 }); } }
  }
  /* Steinwarten am alten Reiseweg */
  if (N.varden) { const sd = R() < 0.5 ? 1 : -1; for (let i = 160; i < n - 120; i += Math.round(R.range(230, 330))) { const [x, z] = at(i, sd * (st.hw[i] + R.range(5, 11))); if (N.klasse(x, z) !== 9) setz('varda', x, z, { m: 3, occ: 1.6, ry: R() * 6, s: R.range(0.85, 1.2) }); } }
  /* Schafe in kleinen Gruppen abseits der Straße */
  st.schafe = [];
  for (let g = 0, t = 0; g < (N.schafe || 0) && t < 400; t++) {
    const i = R.int(120, n - 130), sg = R() < 0.5 ? 1 : -1, [x, z] = at(i, sg * (st.hw[i] + R.range(10, 34)));
    if (N.klasse(x, z) !== 1 || st.distAt(x, z) < 8) continue; g++;
    for (let q = R.int(2, 4); q > 0; q--) { const a = x + R.range(-5, 5), b = z + R.range(-5, 5); if (N.klasse(a, b) === 1 && clear(a, b, 4)) st.schafe.push({ x: a, z: b, ry: R() * 6.28, s: q === 1 ? 0.72 : R.range(0.92, 1.08), f: R() < 0.68 ? 0 : R() < 0.5 ? 1 : 2 }); }
  }
};
