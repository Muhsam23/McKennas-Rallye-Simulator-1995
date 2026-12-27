import { clamp, lerp, sat, smooth, rng } from './util.js';

/* Reifen und Untergrund.
   Jeder Belag besteht aus zwei Schichten, die der Reifen gleichzeitig spürt:
   fest: Gummi auf Straße oder verdichtetem Grund, Kennlinie nach Pacejka mit Maximum und Gleitbeiwert
   lose: Steine, Erde, Schnee werden geschert (Janosi/Hanamoto, Wong), Kraft steigt mit dem Schlupf und fällt nicht ab,
         dazu der Keil, den ein quer oder blockiert rutschendes Rad vor sich herschiebt */
export const BELAG = {
  /* mu Haftbeiwert fest, C Form (1.41 gleitet mit 80 %, 1.29 mit 90 %), st Schräglaufsteife, lam Anteil lose Schicht,
     ml Beiwert lose, q Kontaktlänge / Schermodul, pf Keil, rr Rollwiderstand am Rad, ws Walkarbeit im Boden, vs Abfall mit Gleittempo */
  asphalt:    { art: 'hart',   mu: 1.00, C: 1.40, st: 1.00, lam: 0.00, ml: 0.55, q: 20, pf: 0.04, rr: 0.012, ws: 0.000, vs: 0.0050 },
  schotter:   { art: 'kies',   mu: 0.72, C: 1.24, st: 0.66, lam: 0.50, ml: 0.82, q: 17, pf: 0.13, rr: 0.014, ws: 0.012, vs: 0.0015 },
  staub:      { art: 'kies',   mu: 0.68, C: 1.26, st: 0.62, lam: 0.60, ml: 0.76, q: 14, pf: 0.14, rr: 0.014, ws: 0.016, vs: 0.0015 },
  schnee:     { art: 'schnee', mu: 0.56, C: 1.28, st: 0.52, lam: 0.42, ml: 0.50, q: 12, pf: 0.10, rr: 0.013, ws: 0.016, vs: 0.0030 },
  schlamm:    { art: 'weich',  mu: 0.50, C: 1.22, st: 0.45, lam: 0.75, ml: 0.62, q: 8,  pf: 0.18, rr: 0.016, ws: 0.045, vs: 0.0010 },
  wiese:      { art: 'weich',  mu: 0.56, C: 1.30, st: 0.50, lam: 0.55, ml: 0.52, q: 10, pf: 0.14, rr: 0.016, ws: 0.052, vs: 0.0020 },
  geroell:    { art: 'kies',   mu: 0.62, C: 1.24, st: 0.52, lam: 0.70, ml: 0.66, q: 11, pf: 0.20, rr: 0.016, ws: 0.038, vs: 0.0015 },
  tiefschnee: { art: 'schnee', mu: 0.36, C: 1.18, st: 0.40, lam: 0.75, ml: 0.40, q: 6,  pf: 0.26, rr: 0.016, ws: 0.110, vs: 0.0010 },
};
/* Reifen: Faktor je Belagsart fest, dann lose Schicht, Steife, Drainage, Temperaturfenster */
export const PROFIL = {
  schotter: { hart: 0.97, kies: 1.00, schnee: 0.60, weich: 1.00, lose: { kies: 1.00, schnee: 0.80, weich: 1.00 }, st: 0.92, nass: 0.92, topt: 58, kt: 0.05, kz: 1.05 },
  asphalt:  { hart: 1.17, kies: 0.82, schnee: 0.40, weich: 0.74, lose: { kies: 0.80, schnee: 0.55, weich: 0.70 }, st: 1.20, nass: 0.70, topt: 78, kt: 0.09, kz: 1.10 },
  matsch:   { hart: 0.90, kies: 0.95, schnee: 0.68, weich: 1.10, lose: { kies: 1.02, schnee: 0.95, weich: 1.16 }, st: 0.86, nass: 1.00, topt: 52, kt: 0.05, kz: 0.98 },
  spikes:   { hart: 0.74, kies: 0.82, schnee: 1.06, weich: 0.90, lose: { kies: 0.86, schnee: 1.10, weich: 0.92 }, st: 0.80, nass: 0.95, topt: 30, kt: 0.02, kz: 0.98 },
};
const KEYS = ['mu', 'C', 'st', 'lam', 'ml', 'q', 'pf', 'rr', 'ws', 'vs'];
/* Belag aus Sicht eines bestimmten Reifens */
export const passend = (name, profil) => {
  const b = BELAG[name] || BELAG.wiese, p = PROFIL[profil] || PROFIL.schotter;
  return { ...b, mu: b.mu * p[b.art], ml: b.ml * (p.lose[b.art] || 0.9), st: b.st * p.st };
};
const kiesNass = w => 1 + 0.07 * smooth(0, 0.25, w) - 0.17 * smooth(0.25, 1, w), teerNass = (w, profil) => 1 - w * lerp(0.42, 0.22, profil.nass);
/* Mischung der drei Beläge einer Strecke unter einem Rad, dazu Nässe, Rand, freigefahrene Spur und Schmutz */
export const mische = (o, B, sf, rand, feger, dreck, profil) => {
  const a = sf.mA, b = sf.mB, c = sf.mO, A = B[0], H = B[1], O = B[2];
  for (const k of KEYS) o[k] = A[k] * a + H[k] * b + O[k] * c;
  const kies = a * (A.art === 'kies' ? 1 : A.art === 'schnee' ? 0.6 : 0);
  if (kies > 0) o.lam = clamp(o.lam + kies * (0.24 * rand - 0.26 * feger), 0, 0.95);
  const wet = sf.wet || 0;
  if (wet > 0) {
    /* feuchter Schotter bindet, nasser Schotter wird schmierig; nasser Asphalt nach Profil */
    const kf = kiesNass(wet), hf = teerNass(wet, profil), wf = 1 - 0.26 * wet;
    const soft = 1 - a - b, af = A.art === 'schnee' ? 1 - 0.12 * wet : kf;
    const f = a * af + b * hf + soft * wf;
    o.mu *= f; o.ml *= a * af + b + soft * wf; o.lam *= 1 - 0.30 * a * smooth(0, 0.4, wet); o.C += 0.05 * wet * b; o.vs += 0.006 * wet * b; o.ws += 0.012 * wet * (1 - b);
  }
  if (b > 0 && dreck > 0) { o.mu *= 1 - 0.20 * dreck * b; o.lam += 0.30 * dreck * b; }
  return o;
};

/* Wasserkeil: bei stehendem Wasser schwimmt der Reifen mit dem Tempo auf */
export const wasserkeil = (mB, wet, v, profil) => mB * wet * smooth(0.45, 0.9, wet) * smooth(21, 42, v) * (1 - 0.75 * (profil.nass - 0.7) / 0.3) * 0.45;
/* Griff bei Nässe gegenüber trocken */
export const nassgriff = (mB, wet, v, profil) => (mB * teerNass(wet, profil) + (1 - mB) * kiesNass(wet)) * (1 - wasserkeil(mB, wet, v, profil));

const E = -0.9;
/* Kennlinie der festen Schicht, z = Steife * Schlupf / (mu * Last), Anstieg 1 im Ursprung */
export const kennlinie = (z, C) => { const x = z / C; return Math.sin(C * Math.atan(x - E * (x - Math.atan(x)))); };
/* Schlupf, bei dem die feste Schicht ihr Maximum hat */
const SPITZE = Float32Array.from({ length: 101 }, (_, i) => { const C = 1.05 + i * 0.005, u = Math.tan(Math.PI / 2 / C); let x = u; for (let k = 0; k < 40; k++) x = (u - E * Math.atan(x)) / (1 - E); return x * C; });
export const zSpitze = C => SPITZE[clamp(Math.round((C - 1.05) * 200), 0, 100)];
/* lose Schicht: mittlere Scherspannung unter der Aufstandsfläche */
export const scherung = q => (q < 0.02 ? q / 2 : 1 - (1 - Math.exp(-q)) / q);
/* bezogene Seitensteife je Newton Last, nimmt mit der Last ab (Pacejka PKY1 20.5, PKY2 2.03 für 205/60 R 15) */
export const steifeY = df => { const x = df / 2.03; return 20.5 * 2 * x / (1 + x * x) / df; };
export const STEIFE_X = 21.4;
/* Auf der festen Schicht hält ein Reifen längs mehr als quer (Pacejka PDX1 1.21 gegen PDY1 0.99, Rallyereifen liegen näher beieinander) */
export const LAENGS = 1.12;

/* größter Kraftbeiwert bei gegebener Last, für Gegnerlinie und Rundenrechnung */
export const haftung = (o, df = 1, s = 0.35) => {
  const z = steifeY(df) * o.st * s / o.mu, zp = 2.1;
  const fest = o.mu * (z > zp ? kennlinie(z, o.C) : 1) * (1 - 0.13 * (df - 1) * (1 - 0.5 * o.lam));
  return (1 - o.lam) * fest + o.lam * (o.ml * scherung(o.q * s) + o.pf * smooth(0.2, 0.9, s));
};

/* ---------- Unebenheit ---------- */
/* Kachel mit dem Spektrum echter Straßen (ISO 8608, Welligkeit 2), Effektivwert 1, vom Reifen über die Aufstandsfläche geglättet */
const RN = 256, RD = 0.2;
export const RAUH = new Float32Array(RN * RN);
{
  const R = rng(1995), re = new Float32Array(RN * RN), im = new Float32Array(RN * RN), L = RN * RD;
  for (let j = 0; j < RN; j++)
    for (let i = 0; i < RN; i++) {
      const fx = (i < RN / 2 ? i : i - RN) / L, fz = (j < RN / 2 ? j : j - RN) / L, f = Math.hypot(fx, fz);
      if (f < 0.045 || f > 2.4) continue;
      const a = Math.pow(f, -1.5) * Math.exp(-((f * 0.16) ** 2) * 6), p = R() * 6.28318;
      re[j * RN + i] = a * Math.cos(p); im[j * RN + i] = a * Math.sin(p);
    }
  const fft = (o, d) => {
    for (let i = 1, j = 0; i < RN; i++) { let b = RN >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { const a = o + i * d, c = o + j * d; let t = re[a]; re[a] = re[c]; re[c] = t; t = im[a]; im[a] = im[c]; im[c] = t; } }
    for (let l = 2; l <= RN; l <<= 1) {
      const w = 6.283185307 / l;
      for (let k = 0; k < l / 2; k++) {
        const c = Math.cos(w * k), s = Math.sin(w * k);
        for (let i = k; i < RN; i += l) { const a = o + i * d, b = o + (i + l / 2) * d, x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; }
      }
    }
  };
  for (let j = 0; j < RN; j++) fft(j * RN, 1);
  for (let i = 0; i < RN; i++) fft(i, RN);
  let q = 0; for (let i = 0; i < re.length; i++) q += re[i] * re[i];
  q = 1 / Math.sqrt(q / re.length); for (let i = 0; i < re.length; i++) RAUH[i] = re[i] * q;
}
export const rauhAt = (x, z) => {
  const u = x / RD, v = z / RD, a = Math.floor(u), b = Math.floor(v), fx = u - a, fz = v - b, i = a & 255, k = b & 255, i1 = (i + 1) & 255, k1 = ((k + 1) & 255) << 8, k0 = k << 8;
  const p = RAUH[k0 | i], q = RAUH[k1 | i];
  return p + (RAUH[k0 | i1] - p) * fx + (q + (RAUH[k1 | i1] - q) * fx - (p + (RAUH[k0 | i1] - p) * fx)) * fz;
};

/* ---------- die Strecke verändert sich beim Befahren ---------- */
/* Räder fegen losen Schotter aus der Spur und tragen Erde von der Wiese auf den Asphalt */
const BAHN = 12;
export const spurVon = st => (st.spur ??= { feger: new Float32Array(((st.n >> 1) + 2) * BAHN), dreck: new Float32Array(((st.n >> 1) + 2) * BAHN) });
export const spurNeu = st => { st.spur = null; };
export const spurZelle = (st, p) => { const hw = Math.min(st.hw[p.i], 12) + 0.6, u = (p.d + hw) / (2 * hw); return u < 0 || u >= 1 ? -1 : (p.i >> 1) * BAHN + ((u * BAHN) | 0); };
export { sat };
