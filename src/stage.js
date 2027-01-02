import { rng, vnoise, fbm, clamp, lerp, sat, smooth, HANDY } from './util.js';
import { RALLIES, SURF, TOD } from './rallies.js';
import { PROFIL, haftung, mische, passend, wasserkeil } from './reifen.js';
import { technik } from './technik.js';
import { karteVon, nickProps, nickBaeume, schneeArt } from './nicklgut.js';
import { ostProps } from './osten.js';
import { inselLicht, inselProps } from './island_strecken.js';
import { SUEDSTAMM } from './suedatlantik.js';
import { imHaus } from './boden.js';

const RAD = [8.8, 13.5, 21, 33, 52, 85, 140];
export { RAD };
const ANG = [[2.55, 3.1], [1.15, 1.9], [0.95, 1.75], [0.7, 1.5], [0.5, 1.2], [0.35, 0.9], [0.22, 0.55]];

function makePath(R, P, target, lead = 90) {
  const els = [];
  let h = 0, len = 0, last = 1;
  const straight = l => { els.push({ t: 's', len: l }); len += l; };
  straight(lead);
  while (len < target - 150) {
    let g = R.weighted(P.w), r = (g === 0 && lead > 100 ? 10.4 : RAD[g]) * R.range(0.92, 1.12), a = R.range(ANG[g][0], ANG[g][1]);
    let dir = R() < 0.5 - 0.42 * h / P.limit ? 1 : -1;
    if (R() < 0.25) dir = -last;
    if (Math.abs(h + dir * a) > P.limit) {
      if (Math.abs(h - dir * a) <= P.limit) dir = -dir;
      else { dir = h > 0 ? -1 : 1; if (Math.abs(h + dir * a) > P.limit) a = Math.max(0.25, P.limit - 0.05 - Math.abs(h) * 0.2); }
    }
    let mod = 0;
    if (g > 0 && g < 6 && R() < 0.2) mod = R() < 0.65 ? 1 : -1;
    const L = r * a;
    els.push({ t: 'c', dir, g, r, a, len: L, mod });
    len += L; h += dir * a; last = dir;
    const x = R();
    if (x < P.s0) straight(R.range(3, 16));
    else if (x < 0.86) straight(R.range(P.straight[0], P.straight[0] + (P.straight[1] - P.straight[0]) * 0.5));
    else straight(R.range(P.straight[1] * 0.6, P.straight[1] * 1.25));
  }
  straight(150);
  return els;
}

function integrate(els) {
  let n = 0; for (const e of els) n += e.len;
  n = Math.ceil(n) + 1;
  const k0 = new Float32Array(n);
  let s = 0;
  for (const e of els) {
    e.s0 = s; e.s1 = s + e.len;
    if (e.t === 'c') {
      const i0 = Math.round(e.s0), i1 = Math.max(i0 + 1, Math.round(e.s1)), m = i1 - i0;
      let sum = 0; const tmp = [];
      for (let i = 0; i < m; i++) { const u = (i + 0.5) / m, f = e.mod > 0 ? lerp(0.65, 1.45, smooth(0.25, 0.75, u)) : e.mod < 0 ? lerp(1.4, 0.65, smooth(0.25, 0.75, u)) : 1; tmp.push(f); sum += f; }
      for (let i = 0; i < m && i0 + i < n; i++) k0[i0 + i] = e.dir * e.a * tmp[i] / sum;
    }
    s = e.s1;
  }
  let a = k0;
  for (let p = 0; p < 2; p++) { const b = new Float32Array(n), w = 3; for (let i = 0; i < n; i++) { let q = 0; for (let j = -w; j <= w; j++) q += a[clamp(i + j, 0, n - 1)]; b[i] = q / (2 * w + 1); } a = b; }
  const x = new Float32Array(n), z = new Float32Array(n), hd = new Float32Array(n);
  let h = 0;
  for (let i = 1; i < n; i++) { const hm = h + a[i - 1] * 0.5; x[i] = x[i - 1] + Math.sin(hm); z[i] = z[i - 1] + Math.cos(hm); h += a[i - 1]; hd[i] = h; }
  return { n, k: a, x, z, h: hd };
}

function selfClear(p, x = 0) {
  const cell = new Map(), S = 20;
  for (let i = 0; i < p.n; i += 4) { const key = Math.floor(p.x[i] / S) + ',' + Math.floor(p.z[i] / S); if (!cell.has(key)) cell.set(key, []); cell.get(key).push(i); }
  for (let i = 0; i < p.n; i += 4) {
    const cx = Math.floor(p.x[i] / S), cz = Math.floor(p.z[i] / S);
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
      const l = cell.get((cx + a) + ',' + (cz + b)); if (!l) continue;
      for (const j of l) { const ds = j - i; if (ds < 30) continue; const d = Math.hypot(p.x[i] - p.x[j], p.z[i] - p.z[j]); if (ds > 110 ? d < 36 + x * 2 : ds > 45 && d < 13.5 + x) return false; }
    }
  }
  return true;
}

/* Leitplanken, Banden und Fangnetze geben selbst nach. ko: Steifigkeit in N/m, tief: weiter als das nie, mu: Reibung am Blech */
const NACHGIEBIG = { planke: { ko: 250e3, tief: 0.45, mu: 0.3 }, gelaender: { ko: 250e3, tief: 0.4, mu: 0.3 }, bande: { ko: 110e3, tief: 0.5, mu: 0.35 }, netz: { ko: 90e3, tief: 0.9, mu: 0.35 } };
export class Stage {
  constructor(rally, def) {
    this.rally = rally; this.def = def; this.theme = rally.theme; this.tod = TOD[def.tod]; this.wet = 0; this.wx = { rain: 0, snow: 0 };
    this.surfMain = SURF[rally.surf]; this.surfAlt = rally.alt ? SURF[rally.alt] : this.surfMain; this.surfOff = SURF[def.off || rally.off];
    let seed = def.seed, path, els; if (rally.geo) {
      this.nick = karteVon(def); this.schnee = rally.theme === 'schnee';
      let g = (this.geo = this.nick.weg(def));
      ((path = g.path), (els = g.els), (this.tries = 0));
      this.zeit(def.tod);
    } 
    for (let t = 0; t < 400 && !this.geo ; t++) {
      const R = rng(seed + t * 7919);
      els = makePath(R, rally.path, def.len, def.race ? 136 : 90); path = integrate(els);
      if (selfClear(path, def.race ? 3.4 : 0)) { this.tries = t; break; }
    }
    this.els = els; Object.assign(this, { n: path.n, k: path.k, x: path.x, z: path.z, h: path.h });
    this.R = rng(def.seed ^ 0x5bd1e995);
    this.start = def.race ? 80 : 34; this.finish = this.n - 95; this.length = this.finish - this.start;
    this.splits = [0.27, 0.52, 0.77].map(f => Math.round(this.start + this.length * f));
    this.buildWidth(); this.buildHeight(); this.buildGrid(); this.buildNotes(); this.buildProps(); this.buildShade();
  }
  /* Tageszeit, auf echtem Gelände mit weiterer Sicht */
  zeit(k) {
    const t = TOD[k];
    this.def = { ...this.def, tod: k };
    this.tod = !this.geo ? t : { ...t, fog: this.nick.pan ? [t.fog[0] * 7, t.night ? 6000 : this.nick.dunst || 11000] : this.nick.fern ? (t.night ? [50, 900] : [240, this.nick.fern]) : HANDY ? [t.fog[0], t.fog[1] + 60] : [t.fog[0] * 1.5, 860] };
    if (this.geo && this.nick.insel) this.tod = inselLicht(t, k, this.nick.sued);
  }

  natural(x, z) { if (this.geo) return this.nick.hoehe(x, z); 
    const H = this.rally.hills, s = this.def.seed % 977;
    let y = (fbm(x / H.l + 31.7, z / H.l + 11.3, s, 3) - 0.5) * 2 * H.a;
    y += (fbm(x / H.l2 + 5.1, z / H.l2 + 71.9, s + 5, 3) - 0.5) * 2 * H.a2;
    y += (vnoise(x / 22, z / 22, s + 9) - 0.5) * 1.1;
    return y;
  }

  buildWidth() {
    const { n } = this, P = this.rally.path, sd = this.def.seed;
    this.hw = new Float32Array(n); this.bank = new Float32Array(n); this.alt = new Float32Array(n); this.rgh = new Float32Array(n);
    if (this.geo) {
      const g = this.geo, e = g.e, marke = L => { const m = new Uint8Array(n); for (const [a, b] of L || []) m.fill(1, a, b + 1); return m; };
      this.br = e.br?.length ? marke(e.br) : null; this.tor = marke(e.tor);
      /* Steile Feldwege sind befestigt, Schotter würde dort beim ersten Regen ausgewaschen */
      const al = Uint8Array.from(g.al); if (!this.schnee && (this.def.tyre || this.rally.tyre) === 'asphalt') { let z = -99; for (let i = 6; i < n - 6; i++) if (!al[i] && Math.abs(g.y[i + 6] - g.y[i - 6]) > 1.8) { al.fill(1, i - z < 50 ? z : i - 8, i + 9); z = i; } }
      this.fest = al;
      /* Platz neben der Fahrbahn: zwischen Häusern und auf Brücken bleibt die echte Breite */
      const platz = new Float32Array(n).fill(1); for (const [a, b] of [...(e.eng || []), ...(e.tor || []), ...(e.br || [])]) for (let i = Math.max(0, a - 16); i < Math.min(n, b + 17); i++) platz[i] = Math.min(platz[i], sat((i < a ? a - i : i > b ? i - b : 0) / 14 - 0.1));
      const pf = marke(e.pf), S = this.pf = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        let a = 0, p = 0; for (let j = -3; j <= 3; j++) { const q = clamp(i + j, 0, n - 1); a += al[q] || pf[q]; p += pf[q]; }
        this.alt[i] = this.schnee ? 0 : a / 7; S[i] = this.schnee ? 0 : p / 7;
        this.hw[i] = g.w[i] + ((this.def.race ? 1.2 : 0) + sat(Math.abs(this.k[i]) * 14 - 0.35) * 0.55) * platz[i];
        this.bank[i] = clamp(-this.k[i] * 0.7, -0.035, 0.035);
        this.rgh[i] = lerp(lerp(0.55 + 0.9 * sat(vnoise(i / 60, 8.8, sd + 3) * 1.7 - 0.55), 0.6, this.alt[i]), 1.7, S[i]);
      }
      return;
    }
    for (let i = 0; i < n; i++) {
      this.hw[i] = lerp(P.width[0], P.width[1], vnoise(i / 90, 3.3, sd)) + (this.def.race ? 1.7 : 0) + sat(Math.abs(this.k[i]) * 14 - 0.35) * 0.9;
      this.bank[i] = clamp(-this.k[i] * 0.9, -0.05, 0.05);
      this.rgh[i] = 0.55 + 1.3 * sat(vnoise(i / 60, 8.8, sd + 3) * 1.7 - 0.55);
    }
    const m = this.def.mixed || 0;
    if (m) {
      const R = rng(sd + 77); let s = m === 2 ? 0 : R.range(400, 800), on = 1;
      while (s < n) { const L = on ? R.range(500, 1100) : R.range(350, 900); if (on) for (let i = Math.floor(s); i < Math.min(n, s + L); i++) this.alt[i] = 1; s += L; on = 1 - on; }
      const a = this.alt.slice(); for (let i = 0; i < n; i++) { let q = 0; for (let j = -3; j <= 3; j++) q += a[clamp(i + j, 0, n - 1)]; this.alt[i] = q / 7; }
      for (let i = 0; i < n; i++) this.rgh[i] = lerp(this.rgh[i], 0.6, this.alt[i]);
    }
  }

  buildHeight() { if (this.geo) {
      ((this.water = -1e4), (this.crests = []), (this.fords = (this.geo.e.furt || []).map(f => (Array.isArray(f) ? { s: f[0], half: f[1], y: this.geo.y[f[0]] + 0.2 } : { ...f }))));
      return this.kuppen(this.geo.y);
    } 
    const { n } = this, H = this.rally.hills, y = new Float32Array(n);
    for (let i = 0; i < n; i++) y[i] = this.natural(this.x[i], this.z[i]);
    let lo = Infinity, hi = -Infinity; for (const v of y) { if (v < lo) lo = v; if (v > hi) hi = v; }
    this.water = this.rally.water ? lerp(lo, hi, this.rally.water) - 1.6 : -1e4;
    if (this.rally.water) for (let i = 0; i < n; i++) y[i] = Math.max(y[i], this.water + 1.7);
    const blur = (a, w) => { const b = new Float32Array(n), c = new Float64Array(n + 1); for (let i = 0; i < n; i++) c[i + 1] = c[i] + a[i]; for (let i = 0; i < n; i++) { const p = Math.max(0, i - w), q = Math.min(n, i + w + 1); b[i] = (c[q] - c[p]) / (q - p); } return b; };
    let a = blur(blur(y, 16), 14);
    const g = H.grade;
    for (let p = 0; p < 3; p++) { for (let i = 1; i < n; i++) a[i] = clamp(a[i], a[i - 1] - g, a[i - 1] + g); for (let i = n - 2; i >= 0; i--) a[i] = clamp(a[i], a[i + 1] - g, a[i + 1] + g); }
    a = blur(blur(a, 9), 9);
    /* Kuppen und Senken */
    const R = rng(this.def.seed + 501); this.crests = []; this.fords = [];
    const bump = (s0, A, w) => { for (let i = Math.max(0, Math.floor(s0 - w * 3)); i < Math.min(n, s0 + w * 3); i++) { const u = (i - s0) / w; a[i] += A * Math.exp(-u * u); } };
    let lastS = 0;
    for (const e of this.els) {
      if (e.s0 < 160 || e.s1 > n - 220) continue;
      if (e.t === 's' && e.len > 42 && R() < this.rally.path.crest && e.s0 - lastS > 120) {
        const big = e.len > 85 && R() < 0.5, s0 = e.s0 + e.len * R.range(0.4, 0.6);
        bump(s0, big ? R.range(1.25, 1.75) : R.range(0.7, 1.1), big ? R.range(11, 14) : R.range(11, 15));
        if (R() < 0.4) bump(s0 + R.range(34, 44), R.range(0.5, 0.9), 11);
        lastS = s0;
      } else if (e.t === 'c' && e.g >= 5 && R() < this.rally.path.crest * 0.5 && e.s0 - lastS > 120) { const s0 = (e.s0 + e.s1) / 2; bump(s0, R.range(0.6, 0.95), 14); lastS = s0; }
      else if (this.rally.ford && e.t === 's' && e.len > 45 && R() < 0.4 && e.s0 - lastS > 150) { const s0 = Math.round(e.s0 + e.len * 0.5); bump(s0, -1.15, 12); this.fords.push({ s: s0, half: 5.2, y: a[s0] + 0.20 }); lastS = s0; }
    }
    this.kuppen(a);
  }
  /* Höhenprofil übernehmen, Steigung und Kuppen ableiten */
  kuppen(a) {
    const { n } = this;
    this.y = a;
    this.g = new Float32Array(n); for (let i = 0; i < n; i++) this.g[i] = (a[Math.min(n - 1, i + 1)] - a[Math.max(0, i - 1)]) / 2;
    for (let i = 8; i < n - 8; i++) { const c = (a[i + 7] - 2 * a[i] + a[i - 7]) / 49; if (c < -0.0085 && (!this.crests.length || i - this.crests[this.crests.length - 1].s > 40)) { let b = i, bc = c; for (let j = i; j < Math.min(n - 8, i + 22); j++) { const q = (a[j + 7] - 2 * a[j] + a[j - 7]) / 49; if (q < bc) { bc = q; b = j; } } this.crests.push({ s: b, c: bc, jump: bc < -0.0165 }); i = b + 10; } }
  }

  /* Querprofil der Fahrbahn relativ zur Mittellinie */
  profile(i, d) {
    const hw = this.hw[i], a = Math.abs(d), b = this.bank[i] * clamp(d, -hw, hw);
    if (a <= hw || this.br?.[i]) return b - 0.014 * a;
    const o = a - hw;
    if (this.theme === 'schnee') return b - 0.05 + 0.66 * smooth(0.15, 1.5, o) - 0.10 * smooth(1.7, 3.6, o);
    if (this.theme === 'sued') return b - 0.05 - 0.10 * smooth(0, 1.4, o);
    const dit = this.theme === 'moor' ? 0.22 : this.geo ? 0.15 :  0.34;
    return b - 0.05 - dit * smooth(0.5, 1.5, o) * (1 - smooth(2.2, 3.6, o)) + 0.06 * smooth(2, 3.6, o);
  }

  sideBank(i, sgn) { if (this.geo) return 0; 
    const sd = this.def.seed + (sgn > 0 ? 11 : 29);
    const v = vnoise(i / 55, sgn * 7.7, sd) * 2 - 1;
    const A = this.theme === 'sued' ? 3.8 : this.theme === 'moor' ? 1.4 : this.theme === 'schnee' ? 1.2 : 1.7;
    return v > 0 ? A * v * v * 1.6 : -A * 0.8 * v * v;
  }

  buildGrid() {
    const { n } = this, C = this.cell = 4, M = 170;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < n; i += 4) { x0 = Math.min(x0, this.x[i]); x1 = Math.max(x1, this.x[i]); z0 = Math.min(z0, this.z[i]); z1 = Math.max(z1, this.z[i]); }
    this.gx0 = Math.floor((x0 - M) / C) * C; this.gz0 = Math.floor((z0 - M) / C) * C;
    const nx = this.nx = Math.ceil((x1 + M - this.gx0) / C) + 1, nz = this.nz = Math.ceil((z1 + M - this.gz0) / C) + 1, N = nx * nz;
    const acc = new Float32Array(N), wac = new Float32Array(N), T = this.T = new Float32Array(N), D = this.D = new Float32Array(N).fill(999), I = this.I = new Int32Array(N).fill(-1);
    const RAD2 = 108;
    for (let i = 0; i < n; i += 2) {
      const px = this.x[i], pz = this.z[i], ch = Math.cos(this.h[i]), sh = Math.sin(this.h[i]);
      const a0 = Math.max(0, Math.ceil((px - RAD2 - this.gx0) / C)), a1 = Math.min(nx - 1, Math.floor((px + RAD2 - this.gx0) / C));
      const b0 = Math.max(0, Math.ceil((pz - RAD2 - this.gz0) / C)), b1 = Math.min(nz - 1, Math.floor((pz + RAD2 - this.gz0) / C));
      const eL = this.profile(i, this.hw[i] + 3.6), eR = this.profile(i, -this.hw[i] - 3.6), bruecke = this.br?.[i];
      for (let b = b0; b <= b1; b++) for (let c = a0; c <= a1; c++) {
        const dx = this.gx0 + c * C - px, dz = this.gz0 + b * C - pz, d2 = dx * dx + dz * dz;
        if (d2 > RAD2 * RAD2) continue;
        const q = b * nx + c, w = 1 / ((d2 + 6) * (d2 + 6) * (d2 + 6)), sd = dx * ch - dz * sh;
        if (!bruecke) { acc[q] += w * (this.y[i] + (sd > 0 ? eL : eR)); wac[q] += w; }
        if (d2 < D[q] * D[q]) { D[q] = Math.sqrt(d2); I[q] = i; }
      }
    }
    /* Haupttal des Geländes jenseits der Straße */
    this.far = new Uint8Array(N); const fluss = this.geo && this.nick.fluss;
    for (let b = 0; b < nz; b++) for (let c = 0; c < nx; c++) {
      const q = b * nx + c, X = this.gx0 + c * C, Z = this.gz0 + b * C, N0 = this.natural(X, Z);
      if (I[q] < 0 || (fluss && this.nass(X, Z))) { T[q] = N0; if (I[q] >= 0 && this.br?.[I[q]]) T[q] = Math.min(N0, this.y[I[q]] - 1.2); continue; }
      if (this.br?.[I[q]]) { T[q] = D[q] < this.hw[I[q]] + 3 ? Math.min(N0, this.y[I[q]] - 0.6) : N0; continue; }
      const i = I[q], hw = this.hw[i], d = D[q], road = acc[q] / wac[q];
      const sd = (X - this.x[i]) * Math.cos(this.h[i]) - (Z - this.z[i]) * Math.sin(this.h[i]);
      const u = this.geo ? smooth(hw + 3, hw + 12 + clamp(Math.abs(N0 - road) * 3, 0, 12), d) : smooth(hw + 4, clamp(Math.abs(N0 - road) * 5, 52, 106), d), bk = this.sideBank(i, sd > 0 ? 1 : -1) * smooth(hw + 2.5, hw + 8, d) * (1 - smooth(16, 42, d));
      T[q] = lerp(road, N0, u) + bk;
    }
    /* Flüsse: Grund unter dem Wasserspiegel absenken */
    if (fluss) {
      const w = new Uint8Array(N), W = this.tief = new Float32Array(N);
      for (let b = 0; b < nz; b++) for (let c = 0; c < nx; c++) w[b * nx + c] = this.nass(this.gx0 + c * C, this.gz0 + b * C) ? 1 : 0;
      for (let b = 1; b < nz - 1; b++) for (let c = 1; c < nx - 1; c++) { const q = b * nx + c; let s = 0; for (let j = -1; j <= 1; j++) for (let l = -1; l <= 1; l++) s += w[q + j * nx + l]; if (s === 9) { W[q] = 1.7; T[q] -= 1.7; } }
    }
    /* entfernte Zellen ausblenden */
    const f = this.keep = new Uint8Array(N), W = Math.ceil(150 / C);
    for (let i = 0; i < n; i += 24) {
      const c = Math.round((this.x[i] - this.gx0) / C), b = Math.round((this.z[i] - this.gz0) / C);
      for (let j = Math.max(0, b - W); j <= Math.min(nz - 1, b + W); j++) for (let l = Math.max(0, c - W); l <= Math.min(nx - 1, c + W); l++) f[j * nx + l] = 1;
    }
    /* Suchraster für die Straßenprojektion */
    this.hs = 16; this.hash = new Map();
    for (let i = 0; i < n; i += 3) { const key = Math.floor(this.x[i] / 16) * 100003 + Math.floor(this.z[i] / 16); let l = this.hash.get(key); if (!l) this.hash.set(key, l = []); l.push(i); }
  }

  gridT(x, z) {
    const C = this.cell, u = (x - this.gx0) / C, v = (z - this.gz0) / C, a = Math.floor(u), b = Math.floor(v), fx = u - a, fz = v - b, q = b * this.nx + a, T = this.T;
    if (a < 0 || b < 0 || a >= this.nx - 1 || b >= this.nz - 1) { const p = this.node(a + 1, b), r = this.node(a, b + 1); if (fx + fz <= 1) { const o = this.node(a, b); return o + (p - o) * fx + (r - o) * fz; } const o = this.node(a + 1, b + 1); return o + (r - o) * (1 - fx) + (p - o) * (1 - fz); }
    /* gleiche Dreiecksteilung wie das Netz */
    return fx + fz <= 1 ? T[q] + (T[q + 1] - T[q]) * fx + (T[q + this.nx] - T[q]) * fz
      : T[q + this.nx + 1] + (T[q + this.nx] - T[q + this.nx + 1]) * (1 - fx) + (T[q + 1] - T[q + this.nx + 1]) * (1 - fz);
  }
  /* Höhe eines Netzknotens, außerhalb des Rasters geht das Gelände endlos weiter */
  node(a, b) {
    if (a >= 0 && b >= 0 && a < this.nx && b < this.nz) return this.T[b * this.nx + a]; if (this.geo) return this.nick.hoehe(this.gx0 + a * this.cell, this.gz0 + b * this.cell); 
    const F = this.farT || (this.farT = new Map()), k = (a + 500000) * 1000003 + b; let y = F.get(k); if (y === undefined) { if (F.size > 90000) F.clear(); y = this.natural(this.gx0 + a * this.cell, this.gz0 + b * this.cell); F.set(k, y); } return y;
  }
  forest(x, z) { if (this.geo) return this.nick.wald(x, z);
    return sat((fbm(x / 170, z / 170, this.def.seed + 40, 2) - 0.5) * 3.2 + this.rally.forest); }
  distAt(x, z) {
    const C = this.cell, a = Math.round((x - this.gx0) / C), b = Math.round((z - this.gz0) / C);
    if (a < 0 || b < 0 || a >= this.nx || b >= this.nz) return 999;
    return this.D[b * this.nx + a];
  }

  nearest(x, z) {
    let best = -1, bd = Infinity;
    const cx = Math.floor(x / 16), cz = Math.floor(z / 16);
    for (let r = 0; r < 9; r++) {
      for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
        if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue;
        const l = this.hash.get((cx + a) * 100003 + cz + b); if (!l) continue;
        for (const i of l) { const d = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2; if (d < bd) { bd = d; best = i; } }
      }
      if (best >= 0 && Math.sqrt(bd) < r * 16) break;
    }
    if (best < 0) { for (let i = 0; i < this.n; i += 6) { const d = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2; if (d < bd) { bd = d; best = i; } } }
    return best;
  }
  /* Projektion mit Startindex: liefert Index, Bruchteil, seitlichen Abstand (links positiv) */
  project(x, z, hint, out) {
    let i = hint < 0 ? this.nearest(x, z) : hint, n = this.n;
    let d = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2;
    for (let g = 0; g < 60; g++) {
      const a = i > 0 ? (this.x[i - 1] - x) ** 2 + (this.z[i - 1] - z) ** 2 : Infinity, b = i < n - 1 ? (this.x[i + 1] - x) ** 2 + (this.z[i + 1] - z) ** 2 : Infinity;
      if (a < d && a <= b) { i--; d = a; } else if (b < d) { i++; d = b; } else break;
    }
    const sh = Math.sin(this.h[i]), ch = Math.cos(this.h[i]), dx = x - this.x[i], dz = z - this.z[i];
    const t = dx * sh + dz * ch; out.d = dx * ch - dz * sh;
    /* in der Kurve ist der Weg innen kürzer und außen länger als auf der Mittellinie */
    out.i = i; out.t = clamp(t / Math.max(0.2, 1 - this.k[i] * out.d), -1, 1); out.s = i + out.t;
    if (Math.abs(t) > 1.5) out.d = Math.sign(out.d || 1) * Math.sqrt(d);
    return out;
  }
  yAt(s) { const i = clamp(Math.floor(s), 0, this.n - 2), t = clamp(s - i, 0, 1); return this.y[i] + (this.y[i + 1] - this.y[i]) * t; }

  /* Bodenhöhe für Physik und Netz */
  /* Schnee gibt nach: Räder und Blech sinken in Wall und Tiefschnee ein */
  soil(x, z, p) { const y = this.heightP(x, z, p); if (this.theme !== 'schnee') return y; const o = Math.abs(p.d) - this.hw[p.i]; return o < 0.15 ? y : y - 0.36 * smooth(0.15, 1.5, o) + 0.26 * smooth(2, 6.5, o); }
  heightP(x, z, p) {
    const i = p.i, hw = this.hw[i], a = Math.abs(p.d), W0 = hw + 3.6, W1 = hw + 7;
    /* Querneigung stufenlos zwischen den Stützstellen */
    const q = clamp(p.t || 0, -0.5, 0.5), j = q > 0 ? Math.min(this.n - 1, i + 1) : Math.max(0, i - 1), pr = () => { const u = this.profile(i, p.d); return q === 0 ? u : u + (this.profile(j, p.d) - u) * Math.abs(q); };
    if (this.br?.[i]) return a <= hw + 0.86 ? this.yAt(p.s) + pr() : this.gridT(x, z);
    if (a >= W1) return this.gridT(x, z);
    const r = this.yAt(p.s) + pr();
    if (a <= W0) return r;
    return lerp(r, this.gridT(x, z), smooth(W0, W1, a));
  }
  height(x, z, hint = -1) { if (hint < 0 && this.distAt(x, z) > 20) return this.gridT(x, z); const p = { i: 0, t: 0, s: 0, d: 0 }; this.project(x, z, hint, p); return this.heightP(x, z, p); }

  /* offenes Wasser; auf Karten ohne ausgearbeitete Durchlässe nur abseits der Strecke */
  nass(x, z) { const f = this.nick?.fluss; return !!f && this.nick.klasse(x, z) === 9 && (f === 1 || this.distAt(x, z) > 24); }
  /* Wasserspiegel an einem Punkt, -1e4 ohne Wasser */
  spiegel(x, z) {
    const s = this.nick?.see; if (s && this.nick.klasse(x, z) === 11) return s.y;
    if (!this.tief) return this.water; const C = this.cell, a = Math.round((x - this.gx0) / C), b = Math.round((z - this.gz0) / C); if (a < 0 || b < 0 || a >= this.nx || b >= this.nz) return -1e4; const q = b * this.nx + a; return this.tief[q] > 0 ? this.T[q] + this.tief[q] : -1e4;
  }

  surfaceAt(p, out) {
    const hw = this.hw[p.i], a = Math.abs(p.d), off = smooth(hw - 0.1, hw + 0.9, a), al = this.alt[p.i];
    const A = this.surfMain, B = this.surfAlt, O = this.surfOff;
    const m = k => lerp(lerp(A[k], B[k], al), O[k], off);
    out.kp = m('kp'); out.ap = m('ap'); out.fall = m('fall'); out.roll = m('roll'); out.rough = m('rough') * lerp(this.rgh[p.i], 1, off); out.dust = m('dust'); out.loose = m('loose');
    out.mA = (1 - al) * (1 - off); out.mB = al * (1 - off); out.mO = off;
    out.mu = m('mu') * (1 - 0.10 * sat((a - hw * 0.62) / (hw * 0.4)) * (1 - off));
    const wet = out.wet = this.wet; if (wet > 0) { out.mu *= lerp(1, lerp(0.89, 0.72, al), wet); out.roll *= 1 + 0.35 * wet * (1 - al); } if (this.wx.snow > 0) out.mu *= 1 - 0.07 * this.wx.snow;
    out.ford = 0; for (const f of this.fords) { const q = Math.abs(p.s - f.s); if (q < f.half + 2) out.ford = Math.max(out.ford, 1 - smooth(f.half - 1.5, f.half + 1.2, q)); }
    out.col = off > 0.5 ? O.col : al > 0.5 ? B.col : A.col; out.off = off; out.al = al;
    return out;
  }

  buildNotes() {
    const N = this.notes = [], cs = this.els.filter(e => e.t === 'c' && e.s0 > this.start - 5 && e.s0 < this.finish - 4);
    const rSay = ['Kehre', 'eins', 'zwei', 'drei', 'vier', 'fünf', 'sechs'];
    for (let j = 0; j < cs.length; j++) {
      const e = cs[j], nx = cs[j + 1];
      const nt = { s: e.s0, e: e.s1, dir: e.dir, g: e.g, mod: e.mod, long: e.len > (e.g < 3 ? 34 : e.g < 5 ? 62 : 95), short: e.a < 0.5 && e.g < 5, crest: 0, gap: nx ? nx.s0 - e.s1 : this.finish - e.s1 };
      for (const c of this.crests) if (c.s > e.s0 - 12 && c.s < e.s1 + 6) nt.crest = c.jump ? 2 : 1;
      const side = e.dir > 0 ? 'Links' : 'Rechts';
      let t = e.g === 0 ? 'Kehre ' + side.toLowerCase() : side + ' ' + rSay[e.g];
      if (nt.long) t += ' lang'; else if (nt.short) t += ' kurz';
      if (e.mod > 0) t += ' macht zu'; else if (e.mod < 0) t += ' macht auf';
      if (nt.crest === 2) t += ' über Sprung'; else if (nt.crest) t += ' über Kuppe';
      nt.say = t; nt.kind = 'c'; N.push(nt);
    }
    const free = s => !cs.some(e => s > e.s0 - 12 && s < e.s1 + 6);
    for (const c of this.crests) if (free(c.s) && c.s > this.start + 60 && c.s < this.finish - 10) N.push({ kind: c.jump ? 'j' : 'k', s: c.s - 6, e: c.s + 6, say: c.jump ? 'Sprung' : 'Kuppe', gap: 999, dir: 0, g: 9 });
    for (const f of this.fords) N.push({ kind: 'w', s: f.s - 6, e: f.s + 6, say: 'Furt', gap: 999, dir: 0, g: 9 });
    for (let i = this.start + 20; i < this.finish; i++) { const a = this.alt[i - 1], b = this.alt[i]; if (a < 0.5 && b >= 0.5) N.push({ kind: 'a', s: i, e: i + 4, say: 'auf Asphalt', gap: 999, dir: 0, g: 9 }); if (a >= 0.5 && b < 0.5) N.push({ kind: 'g', s: i, e: i + 4, say: 'auf Schotter', gap: 999, dir: 0, g: 9 }); }
    N.sort((a, b) => a.s - b.s);
    for (let j = 0; j < N.length; j++) {
      const nx = N[j + 1]; const gap = nx ? nx.s - N[j].e : this.finish - N[j].e;
      N[j].gap = gap; N[j].link = gap < 14 ? 'in' : gap < 32 ? 'und' : '';
      N[j].dist = gap >= 45 ? Math.min(300, gap < 120 ? Math.round(gap / 10) * 10 : Math.round(gap / 50) * 50) : 0;
    }
  }

  buildProps() {
    const P = this.props = [], R = this.R, th = this.theme, n = this.n, rs = this.rally;
    const occ = new Map();
    const free = (x, z, r) => { const cx = Math.floor(x / 6), cz = Math.floor(z / 6); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = occ.get((cx + a) + ',' + (cz + b)); if (l) for (const o of l) if (Math.hypot(o[0] - x, o[1] - z) < r + o[2]) return false; } return true; };
    const mark = (x, z, r) => { const k = Math.floor(x / 6) + ',' + Math.floor(z / 6); if (!occ.has(k)) occ.set(k, []); occ.get(k).push([x, z, r]); };
    const at = (i, d) => { i = clamp(Math.round(i), 0, n - 1); return [this.x[i] + Math.cos(this.h[i]) * d, this.z[i] - Math.sin(this.h[i]) * d]; };
    const clear = (x, z, m) => { const D = this.distAt(x, z); if (D > 55) return true; const p = {}; this.project(x, z, this.nearest(x, z), p); return Math.abs(p.d) > this.hw[p.i] + m; };
    const add = (type, i, d, o = {}) => {
      const [x, z] = at(i, d), m = o.m ?? 1.2; if (!clear(x, z, m)) return null;
      const r = o.occ ?? 1; if (!o.force && !free(x, z, r)) return null;
      if (this.geo && type !== 'gate' && (this.nick.klasse(x, z) === 9 || imHaus(this, x, z, o.haus ?? 0.35))) return null;
      const y = this.height(x, z, -1); if (y < this.water + 0.25 && !o.force) return null; if (d && this.br?.[clamp(Math.round(i), 0, n - 1)] && y < this.y[clamp(Math.round(i), 0, n - 1)] - 1.2) return null;
      const pr = { type, x, y, z, ry: (o.ry ?? 0) + (o.rel === false ? 0 : this.h[clamp(Math.round(i), 0, n - 1)]), s: o.scale ?? 1, i: Math.round(i), d, v: o.v ?? R(), sx: o.sx };
      P.push(pr); mark(x, z, r); return pr;
    };
    this.walls = [];
    const wall = (kind, i0, i1, D, h) => { /* folgt der Straße in Stücken von 4 m, Abstand fest oder je Stelle */
      const ab = typeof D === 'function' ? D : () => D; for (let i = i0; i < i1; i += 4) { const d = ab(i), a = at(i, d), b = at(Math.min(i + 4, i1), ab(Math.min(i + 4, i1))); if (!clear((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.35)) continue; const ya = this.height(a[0], a[1], i), yb = this.height(b[0], b[1], i + 4); this.walls.push({ kind, ax: a[0], az: a[1], ay: ya, bx: b[0], bz: b[1], by: yb, h, i, alive: true, d }); mark(a[0], a[1], 1.2); mark(b[0], b[1], 1.2); }
    };
    if (this.geo) nickProps(this, P, R, add, at, clear, mark, free, wall);
    if (this.nick?.insel) inselProps(this, P, R, add, at, clear, mark, free);
    /* Zelt und Begleitfahrzeuge brauchen eine halbwegs ebene, freie Stelle */
    const park = (type, s, sg, ab, o) => {
      let b = null, bq = 1e9; for (const [k, e] of [0, 5, -5, 10, -10, 15].entries()) for (const t of [sg, -sg]) { const i = clamp(s + e, 4, n - 5), [x, z] = at(i, t * (this.hw[i] + ab)); if (!clear(x, z, o.m) || !free(x, z, o.occ) || (this.geo && (this.nick.klasse(x, z) === 9 || imHaus(this, x, z, o.haus)))) continue; const H = [[2, 2], [2, -2], [-2, 2], [-2, -2]].map(([a, c]) => this.height(x + a, z + c, -1)), q = Math.max(...H) - Math.min(...H) + k * 0.12 + (t === sg ? 0 : 0.3) + (Math.abs(H[0] + H[3] - H[1] - H[2]) > 0.5 ? 1 : 0); if (q < bq) { bq = q; b = [i, t]; } }
      return b && bq < 2.6 ? add(type, b[0], b[1] * (this.hw[b[0]] + ab), o) : null;
    };
    /* Start, Ziel, Zwischenzeiten */
    add('gate', this.start + 4, 0, { force: true, m: -99, v: 0 }); add('gate', this.finish, 0, { force: true, m: -99, v: 1 });
    for (const s of this.splits) for (const d of [1, -1]) add('board', s, d * (this.hw[s] + 1.7), { force: true, m: 0.5, v: 0.1 });
    for (const [s, v] of [[this.start - 8, 0], [this.finish + 26, 1]]) { park('tent', s, 1, 5.5, { v, m: 2.4, occ: 4, haus: 3, ry: Math.PI / 2 }); park('van', s + 14, -1, 5, { m: 2, occ: 4, haus: 2, v }); park('van', s - 9, 1, 5.5, { m: 2, occ: 4, haus: 2, v: R() }); }
    /* Kurvenbezogene Kulisse */
    this.crowds = []; let bag = []; const who = () => { if (bag.length < 3) { const add8 = [0, 1, 2, 3, 4, 5, 6, 7].sort(() => R() - 0.5).filter(q => !bag.includes(q)); bag = add8.concat(bag); } return (Math.floor(R() * 7) + (bag.pop() + R.range(0.1, 0.9)) / 8) / 7.31; };
    const crowd = (i0, sd, half = 14) => {
      if (this.nick?.leer && i0 > this.start + 60 && i0 < this.finish - 60) return;
      const i1 = clamp(Math.round(i0), 24, n - 24), d = sd * (this.hw[i1] + 4.2), n0 = P.length;
      for (let j = -half; j < half; j += 4) {
        const i = clamp(i1 + j, 6, n - 12), a = at(i, d), b = at(i + 4, d), l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 1.5 || l > 7) continue; let ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; const o = Math.sign(sd), nx = uz * o, nz = -ux * o;
        const H = q => this.height(mx + nx * q, mz + nz * q, -1), y0 = H(0); if (Math.max(Math.abs(H(0.6) - y0), Math.abs(H(1.4) - y0)) > 0.34 || y0 < this.water + 0.4 || (this.geo && (this.nick.klasse(mx + nx, mz + nz) === 9 || imHaus(this, mx + nx, mz + nz, 1.6) || imHaus(this, mx, mz, 1.9))) || !clear(mx, mz, 3) || !free(mx + nx, mz + nz, 1.6)) continue;
        const w0 = this.walls.length; wall(((i >> 2) & 1) ? 'bandeA' : 'bandeB', i, i + 4, d, 1.05); if (this.walls.length === w0) continue;
        for (const [q, pr] of [[0.55, 0.74], [1.25, 0.50]]) for (let u = 0.4; u < l - 0.25; u += 0.70) { if (R() > pr) continue; const uu = (u + R.range(-0.12, 0.12)) / l, x = lerp(a[0], b[0], uu) + nx * q, z = lerp(a[1], b[1], uu) + nz * q, yw = lerp(this.walls[w0].ay, this.walls[w0].by, uu); if (this.geo && this.nick.klasse(x, z) === 9) continue; P.push({ type: 'fan', x, y: yw + clamp(this.height(x, z, -1) - yw, -0.22, 0.28), z, ry: Math.atan2(-nx, -nz) + R.range(-0.18, 0.18), s: R.range(0.95, 1.04), i, d, v: who() }); mark(x, z, 0.6); }
      }
      if (P.length > n0 + 3) { const c = at(i1, d); this.crowds.push([c[0], c[1], half]); }
    };
    crowd(this.start + 26, -1, 12); crowd(this.finish - 14, 1); crowd(this.finish - 14, -1);
    for (const e of this.els) {
      if (e.t !== 'c' || e.s0 < 60 || e.s1 > n - 60) continue;
      const mid = Math.round((e.s0 + e.s1) / 2), out = -e.dir;
      if (e.g <= 2) {
        const st = e.g === 0 ? 5 : 6;
        for (let i = Math.round(e.s0 + e.len * 0.25); i < e.s1; i += st) add('arrow', i, out * (this.hw[i] + 1.9), { m: 1.2, occ: 0.6, v: e.dir > 0 ? 0 : 1, ry: Math.PI + e.dir * 0.75, force: true });
        if (R() < (e.g === 0 ? 0.95 : 0.4)) crowd(mid, out);
        if (th !== 'schnee' && R() < 0.55) for (let q = 0; q < 3; q++) add('bale', e.s0 + 2 + q * 2.2, e.dir * (this.hw[mid] + 1.3), { m: 0.7, occ: 0.8 });
      }
      if (th === 'sued' && e.g >= 1 && e.g <= 5 && R() < 0.75) { const kind = R() < 0.6 ? 'mauer' : 'planke'; wall(kind, Math.max(20, Math.round(e.s0 - 6)), Math.round(e.s1 + 8), out * (this.hw[mid] + 1.5), kind === 'mauer' ? 0.85 : 0.72); }
      if (th === 'schnee' && e.g >= 2 && e.g <= 4 && R() < 0.25) { const nz = this.nick?.berg || this.def.piste; wall(nz ? 'netz' : 'planke', Math.round(e.s0), Math.round(e.s1 + 6), out * (this.hw[mid] + 2.2), nz ? 1.7 : 0.95); }
    }
    for (const c of this.crests) if (c.jump && R() < 0.8) crowd(clamp(c.s + 10, 40, n - 40), R() < 0.5 ? 1 : -1);
    /* Mauern, Zäune, Masten, Höfe */
    let s = this.geo ? n : 120; if (this.geo) { nickBaeume(this, P, R, clear, mark, free); ostProps(this, R, add); }
    while (s < n - 160) {
      const L = Math.round(R.range(50, 150)), sd = R() < 0.5 ? 1 : -1, r = R(), i0 = Math.round(s), i1 = Math.min(n - 120, i0 + L);
      if (th === 'moor') { if (r < 0.5) { wall('mauer', i0, i1, sd * (this.hw[i0] + 2.6), 0.95); if (R() < 0.5) wall('mauer', i0, i1, -sd * (this.hw[i0] + 2.9), 0.95); } else if (r < 0.72) wall('zaun', i0, i1, sd * (this.hw[i0] + 3.2), 1.0); }
      else if (th === 'wald') { if (r < 0.30) wall('zaun', i0, i1, sd * (this.hw[i0] + 3.6), 1.0); }
      else if (th === 'sued') { if (r < 0.34) wall('mauer', i0, i1, sd * (this.hw[i0] + 2.0), 0.85); }
      else if (r < 0.2) wall('zaun', i0, i1, sd * (this.hw[i0] + 4.2), 1.1);
      if (R() < 0.33) { const m = Math.round((i0 + i1) / 2), cnt = R.int(1, 3); for (let q = 0; q < cnt; q++) add('haus', m + q * 17 - 10, -sd * (this.hw[m] + R.range(8.5, 15)), { m: 5.5, occ: 6.5, v: R(), ry: R.pick([0, Math.PI / 2, Math.PI]) + R.range(-0.15, 0.15) }); if (th === 'wald' || th === 'schnee') add('holz', m + 28, -sd * (this.hw[m] + 4.6), { m: 2.6, occ: 2.4, v: R() }); if (R() < 0.6) add('van', m - 22, -sd * (this.hw[m] + 4.8), { m: 2, occ: 3, v: R() }); }
      s += L + R.range(30, 190);
    }
    const pSide = R() < 0.5 ? 1 : -1; this.geo || (this.poles = []);
    let pole = null;
    for (let i = this.geo ? n :  70; i < n - 60; i += 34) { if (vnoise(i / 420, 1.1, this.def.seed + 71) < 0.42) { pole = null; continue; } const p = add('mast', i, pSide * (this.hw[i] + 4.4 + vnoise(i / 60, 2, 5) * 2), { m: 2.5, occ: 0.6 }); if (p && pole && Math.hypot(p.x - pole.x, p.z - pole.z) < 60) this.poles.push([pole, p]); pole = p; }
    /* Felsen */
    const rk = this.geo ? (this.nick.kalk ? 0.15 : 0) :  th === 'sued' ? 0.30 : th === 'schnee' ? 0.10 : 0.16;
    for (let i = 60; i < n - 50; i += 5) for (const sg of [1, -1]) if (R() < rk) add('fels', i, sg * (this.hw[i] + R.range(1.9, 9)), { m: 1.5, occ: 0.9, scale: R.range(0.35, 1.15), v: R(), ry: R() * 6 });
    /* Bäume, Büsche, Kraut */
    const x0 = (i, sg) => at(i, sg * (this.hw[i] + 6));
    if (this.geo)
      for (let i = 12; i < n - 6; i++)
        for (let sg of [1, -1]) {
          let k = this.nick.klasse(...x0(i, sg));
          if (k > 5 || this.schnee || this.nick.kalk || (this.nick.insel && k !== 1) || R() < 0.25) continue;
          add("gras", i, sg * (this.hw[i] + R.range(0.6, 3.6)), { m: 0.4, occ: 0.1, force: !0, scale: R.range(0.35, 0.8), v: R(), ry: R() * 3 });
        }
    let  forest = (x, z) => this.forest(x, z);
    const kinds = { wald: ['fichte', 'kiefer', 'birke', 'fichte'], sued: ['zypresse', 'olive', 'pinie', 'olive'], moor: ['kiefer', 'eiche', 'birke', 'eiche'], schnee: ['fichteS', 'fichteS', 'birkeS', 'fichteS'], bayern: ['fichte', 'eiche', 'birke', 'kiefer'] }[th];
    for (let i = 12; i < n - 6; i += 2) for (const sg of [1, -1]) {
      const near = th === 'sued' ? 3.4 : 3.3;
      for (let q = 0; q < (this.geo ? 4 : 2); q++) {
        const d = this.hw[i] + near + Math.pow(R(), 1.7) * 38, [x, z] = at(i, sg * d);
        const F = forest(x, z), pr = F * (q ? 0.42 : 0.5) * (d < this.hw[i] + 6 ? 0.6 : 1);
        if (R() < pr && !(this.nick?.ost && this.nick.blick && this.nick.sperrt(this, x, z, 9))) { const kv = vnoise(x / 60, z / 60, 91), k = this.nick?.arten ? this.nick.arten(this.nick.klasse(x, z), kv, R) : this.geo
                ? this.nick.klasse(x, z) === 2 || (this.nick.pan && R() < 0.8)
                  ? R() < (this.nick.pan ? 0.97 : 0.88) ? "fichte" : "kiefer"
                  : this.schnee && R() < 0.55 ? "fichte" : kv + R() * 0.5 > 1.04 ? "birke" : R() < 0.2 ? "fichte" : R() < 0.15 ? "eiche" : "linde"
                :  kinds[clamp(Math.floor((kv * 0.8 + R() * 0.45) * 3.3), 0, 3)]; add(this.geo && this.schnee ? schneeArt(k) : k, i, sg * d, { m: near - 0.4, occ: 1.15, scale: R.range(0.72, 1.25) * (this.nick?.wuchs || 1), v: R(), ry: R() * 3 }); }
        else if (R() < 0.17 && (!this.geo || F > 0)) add(th === 'schnee' ? 'buschS' : R() < 0.5 ? 'busch' : 'farn', i, sg * (this.hw[i] + R.range(1.7, 9)), { m: 1.1, occ: 0.5, scale: R.range(0.6, 1.2), v: R(), ry: R() * 3 });
      }
      if (th !== 'schnee' && !this.nick?.kalk && R() < 0.62 && (!this.geo || (this.nick.insel ? this.nick.klasse(...x0(i, sg)) === 1 : ![6, 7, 9, 10].includes(this.nick.klasse(...x0(i, sg)))))) add('gras', i, sg * (this.hw[i] + R.range(0.9, 5)), { m: 0.55, occ: 0.1, force: true, scale: R.range(0.6, 1.25), v: R(), ry: R() * 3 });
      /* tiefe Baumgruppen */
      if (i % 6 === 0) { const d = this.hw[i] + 36 + R() * 62, [x, z] = at(i, sg * d), F = forest(x, z); if (R() < F * 0.95 && this.distAt(x, z) > 26 && !this.nick?.lichtung?.(this, x, z, 13)) add('gruppe', i, sg * d, { m: 20, occ: 4, scale: R.range(0.85, 1.2), v: R(), ry: Math.PI / 2 * -sg + R.range(-0.5, 0.5) }); }
    }
    /* Kollisionsraster */
    const CR = this.CR = { laerche: 0.24, fichte: 0.24, kiefer: 0.24, birke: 0.18, zypresse: 0.24, olive: 0.30, pinie: 0.26, eiche: 0.36, linde: 0.3,  fichteS: 0.24, birkeS: 0.18, mast: 0.17, ...SUEDSTAMM };
    this.col = new Map(); this.CS = 12;
    const put = (x, z, o) => { const k = Math.floor(x / 12) * 100003 + Math.floor(z / 12); let l = this.col.get(k); if (!l) this.col.set(k, l = []); if (!l.includes(o)) l.push(o); };
    for (const o of this.waende || []) {
      let l = Math.max(1, Math.ceil(Math.hypot(o.bx - o.ax, o.bz - o.az) / 5));
      for (let u = 0; u <= l; u++) put(lerp(o.ax, o.bx, u / l), lerp(o.az, o.bz, u / l), o);
    }
    for (const o of this.pfosten || []) put(o.x, o.z, o);
    for (let  p of P) {
      let c = null;
      if (CR[p.type]) c = { t: 'c', r: CR[p.type] * p.s, h: 6, hard: 1, m: Infinity };
      else if (p.type === 'fels' && p.s > 0.5) c = { t: 'c', r: 0.62 * p.s, h: 0.75 * p.s, hard: 1, m: 1100 * p.s * p.s * p.s, rock: 1 };
      else if (p.type === 'bale') c = { t: 'c', r: 0.62, h: 1.1, hard: 0.25, m: 230, brk: 2.4 };
      else if (p.type === 'arrow') c = { t: 'c', r: 0.22, h: 1.2, hard: 0.2, m: 9, brk: 0.2 };
      else if (p.type === 'board') c = { t: 'c', r: 0.22, h: 1.2, hard: 0.2, m: 9, brk: 0.2 };
      else if (p.type === 'varda') c = { t: 'c', r: 0.75 * p.s, h: 1.5, hard: 1, m: 2600, rock: 1 };
      else if (p.type === "pfosten" || p.type === 'stange' || p.type === 'stika') c = { t: "c", r: 0.12, h: 1, hard: 0.1, m: 5, brk: 0.15 };
      else if (p.type ===  'holz') c = { t: 'c', r: 1.5, h: 1.7, hard: 0.9, m: Infinity };
      else if (p.type === 'van' || p.type === 'tent') c = { t: 'c', r: p.type === 'van' ? 1.5 : 1.8, h: 2, hard: 0.8, m: Infinity };
      else if (p.type === 'haus') { /* vier Wände */ const w = 4.2, l = 5.6, cs = Math.cos(p.ry), sn = Math.sin(p.ry), pt = (a, b) => [p.x + a * cs + b * sn, p.z - a * sn + b * cs]; const q = [pt(-w, -l), pt(w, -l), pt(w, l), pt(-w, l)]; for (let j = 0; j < 4; j++) { const a = q[j], b = q[(j + 1) % 4], o = { t: 's', ax: a[0], az: a[1], bx: b[0], bz: b[1], y: p.y, h: 4, hard: 1 }; for (let u = 0; u <= 1; u += 0.25) put(lerp(a[0], b[0], u), lerp(a[1], b[1], u), o); } }
      else if (p.type === 'gate') for (const sg of [1, -1]) { const [x, z] = at(p.i, sg * (this.hw[p.i] + 1.5)); put(x, z, { t: 'c', x, z, y: p.y, r: 0.3, h: 4, hard: 0.9, m: Infinity }); }
      if (c) { c.x = p.x; c.z = p.z; c.y = p.y; c.p = p; put(p.x, p.z, c); }
    }
    for (const w of this.walls) { if (w.nur) continue; const o = { t: 's', ax: w.ax, az: w.az, bx: w.bx, bz: w.bz, y: Math.min(w.ay, w.by), h: w.h, hard: w.kind === 'planke' || w.kind === 'gelaender' ? 0.55 : w.kind.startsWith('bande') ? 0.35 : w.kind === 'netz' ? 0.3 : w.kind === 'zaun' ? 0.2 : 1, brk: w.kind === 'zaun' ? 1.2 : 0, ...NACHGIEBIG[w.kind] || (w.kind.startsWith('bande') ? NACHGIEBIG.bande : null), w }; put(w.ax, w.az, o); put(w.bx, w.bz, o); }
  }

  /* Baumschatten auf Fahrbahn und Gelände */
  buildShade() {
    // kein Bewuchs unter Dach
    for (const [a, b] of this.galerie || []) this.props = this.props.filter(p => !(p.i > a - 2 && p.i < b + 2 && Math.hypot(p.x - this.x[p.i], p.z - this.z[p.i]) < this.hw[p.i] + 9.5));
    const C = this.cell, S = this.shade = new Float32Array(this.nx * this.nz), sun = this.tod.sun, q = 1 / Math.max(0.35, sun[1]);
    const k = 1; this.shadeK = k;
    const big = { laerche: 1, fichte: 1, kiefer: 0.8, birke: 0.7, zypresse: 0.7, olive: 0.7, pinie: 0.9, eiche: 1.1, linde: 1.1,  fichteS: 1, birkeS: 0.5, haus: 1.6 };
    this.shadeSrc = [];
    for (const p of this.props) {
      const b = big[p.type]; if (!b) continue;
      const H = p.type === 'haus' ? 4 : 8 * p.s;
      for (let t = 0.15; t < 1; t += 0.28) {
        const x = p.x - sun[0] * q * H * t, z = p.z - sun[2] * q * H * t, r = (p.type === 'haus' ? 5 : 2.4 * p.s) * (1.15 - t * 0.6);
        this.shadeSrc.push([x, z, r, 0.30 * b * k]);
        const a = Math.round((x - this.gx0) / C), c = Math.round((z - this.gz0) / C);
        for (let j = -1; j <= 1; j++) for (let l = -1; l <= 1; l++) { const u = a + j, v = c + l; if (u < 0 || v < 0 || u >= this.nx || v >= this.nz) continue; const d = Math.hypot(this.gx0 + u * C - x, this.gz0 + v * C - z); S[v * this.nx + u] += 0.30 * b * k * sat(1.35 - d / (r + 2)); }
      }
    }
    // unter Galerien und im Tunnel der Tauernstraße
    for (const [a, b, art] of this.galerie || []) for (let i = a + 2; i < b - 1; i += 4) this.shadeSrc.push([this.x[i], this.z[i], 6, art ? 0.55 : 0.34]);
    const hash = this.shHash = new Map();
    for (const o of this.shadeSrc) { const kx = Math.floor(o[0] / 8), kz = Math.floor(o[1] / 8); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const key = (kx + a) * 100003 + kz + b; let l = hash.get(key); if (!l) hash.set(key, l = []); l.push(o); } }
  }
  /* Freie Strecke zwischen zwei Punkten bis zur nächsten Hauswand, 0..1 */
  sicht(x0, z0, x1, z1, y, r = 0.35) {
    if (!this.waende?.length) return 1;
    const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz) || 1, m = this._si ||= new Set(); let f = 1; m.clear();
    for (let i = Math.floor(Math.min(x0, x1) / 12) - 0; i <= Math.floor(Math.max(x0, x1) / 12); i++) for (let j = Math.floor(Math.min(z0, z1) / 12); j <= Math.floor(Math.max(z0, z1) / 12); j++) for (const o of this.col.get(i * 100003 + j) || []) {
      if (o.t !== 's' || o.hard < 1 || o.y + o.h < y || m.has(o)) continue; m.add(o);
      const ex = o.bx - o.ax, ez = o.bz - o.az, l = Math.hypot(ex, ez), D = dx * ez - dz * ex; if (Math.abs(D) < 1e-6 || l < 0.05) continue;
      const qx = o.ax - x0, qz = o.az - z0, t = (qx * ez - qz * ex) / D, u = (qx * dz - qz * dx) / D, e = r / l;
      if (t > 0 && u > -e && u < 1 + e) f = Math.min(f, t - r * l / Math.abs(D));
    }
    return Math.max(0, f);
  }
  addCol(o) { const k = Math.floor(o.x / 12) * 100003 + Math.floor(o.z / 12); let l = this.col.get(k); if (!l) this.col.set(k, l = []); l.push(o); }
  dropCol(o) { const l = this.col.get(Math.floor(o.x / 12) * 100003 + Math.floor(o.z / 12)); if (l) { const i = l.indexOf(o); if (i >= 0) l.splice(i, 1); } }
  shadeAt(x, z) {
    const l = this.shHash.get(Math.floor(x / 8) * 100003 + Math.floor(z / 8)); let s = 0;
    if (l) for (const o of l) { const d = Math.hypot(o[0] - x, o[1] - z); if (d < o[2] * 1.3) s += o[3] * sat(1.3 - d / o[2]); }
    return Math.min(0.62, s);
  }
}

export function stageDef(ri, si) { return [RALLIES[ri], RALLIES[ri].stages[si]]; }

/* Schnellstmögliche Fahrt entlang der Mittellinie mit den Griffwerten der Fahrphysik: Tempo und Zeit je Meter.
   Kurven, Kuppen und Senken, Steigung, Leistung, Luftwiderstand, Lastverteilung beim Beschleunigen und Kreis aus Längs- und Seitenkraft */
export function lapSim(st, car, tyre = 'schotter') {
  const n = st.n, v = new Float32Array(n), g = 9.81, sf = {}, o = {}, r = st.rally, P = PROFIL[tyre] || PROFIL.schotter, T = technik(car), B = [passend(r.surf, tyre), passend(r.alt || r.surf, tyre), passend(r.off, tyre)];
  const mu = new Float32Array(n), mB = new Float32Array(n), /* Griff beim Tempo u, nasser Asphalt trägt schnell weniger */ mv = (i, u) => mu[i] * (1 - wasserkeil(mB[i], st.wet || 0, u, P)), kr = new Float32Array(n), ku = new Float32Array(n), rr = new Float32Array(n), D = car.drive, fest = st.nick?.fest, at = i => Math.max(0, Math.min(n - 1, i));
  for (let i = 0; i < n; i++) {
    st.surfaceAt({ i, s: i, d: 0 }, sf); mische(o, B, sf, 0, 0.3, 0, P);
    mu[i] = haftung(o, 1, lerp(0.105, 0.24, sat(o.lam * 1.8))) * car.grip * 0.97 * (1 - 0.07 * (st.wx?.snow || 0)); rr[i] = (o.rr + o.ws) * g;
    ku[i] = (st.g[at(i + 4)] - st.g[at(i - 4)]) / 8;
    let k = Math.abs(st.k[i]) * 0.86, q = 1; if (fest) { let m = 0; for (let j = i - 3; j <= i + 3; j++) m = Math.max(m, Math.abs(st.k[at(j)])); /* enge Ecken in der Stadt */ k = Math.max(k, m * smooth(0.05, 0.1, m)); q = lerp(1, st.hw[i] < 2.5 ? 0.68 : 0.82, smooth(0.05, 0.13, m)); }
    /* am Hang geht Griff für das Halten des Tempos ab */ q *= Math.pow(Math.max(0.2, 1 - Math.pow(Math.min(0.85, Math.abs(st.g[i]) / mu[i]), 2)), 0.25); kr[i] = k; mB[i] = sf.mB || 0; const zz = m => Math.min(car.vmax * 1.05, q * Math.sqrt(m * g * 0.90 / Math.max(k - m * ku[i], 1e-4))); v[i] = zz(mu[i]); if (st.wet > 0.45 && mB[i] > 0) for (let j = 0; j < 8; j++) v[i] = (v[i] + zz(mv(i, v[i]))) / 2; if (ku[i] < -0.004) v[i] = Math.min(v[i], Math.sqrt(1.5 * g / -ku[i]));
  }
  for (const c of st.crests) if (c.jump) v[c.s] = Math.min(v[c.s], 33);
  const roll = v.slice(), eck = v.slice(); v[st.start] = 0; const cw = 0.6 * T.cda / car.mass, hl = car.cgH / car.wb, quer = (i, u) => Math.sqrt(Math.max(0.06, 1 - Math.pow(Math.min(1, u * u * kr[i] / (mv(i, u) * g)), 2)));
  for (let i = st.start + 1; i < n; i++) {
    const u = Math.max(3, v[i - 1]), zug = D.f && D.r ? 0.94 : D.f ? car.cgF - mu[i] * hl * 0.8 : 1 - car.cgF + mu[i] * hl * 0.8;
    const a = Math.min(car.power * 0.80 / (car.mass * u), mv(i, u) * g * zug * quer(i, u)) - cw * u * u - rr[i] - st.g[i] * g; v[i] = Math.min(v[i], Math.sqrt(Math.max(4, v[i - 1] ** 2 + 2 * a)));
  }
  for (let i = n - 2; i >= st.start; i--) { const u = v[i + 1], a = mv(i, u) * g * (fest && st.hw[i] < 2.5 ? 0.55 : 0.80 + 0.06 * mB[i]) * (1 + 1.2 * Math.min(0, st.g[i])) * quer(i, u) + cw * u * u + st.g[i] * g * (st.g[i] < 0 ? 1 : 0.8); v[i] = Math.min(v[i], Math.sqrt(u * u + 2 * Math.max(a, 0.8))); }
  /* Tempo zum Nachfahren: hinter dem Start ohne das Anfahren aus dem Stand, wer weiter hinten steht, rollt dort schon */
  const w = Math.min(n - 2, st.start + 260); for (let i = 0; i < n; i++) if (i > w) roll[i] = v[i]; for (let i = w; i >= 0; i--) { const u = roll[i + 1], a = mv(i, u) * g * (fest && st.hw[i] < 2.5 ? 0.55 : 0.80 + 0.06 * mB[i]) * (1 + 1.2 * Math.min(0, st.g[i])) * quer(i, u) + cw * u * u + st.g[i] * g * (st.g[i] < 0 ? 1 : 0.8); roll[i] = Math.min(roll[i], Math.sqrt(u * u + 2 * Math.max(a, 0.8))); }
  /* Grenze für die schnellsten Fahrer: nur Kurven und Bremsweg, dazwischen Vollgas, soweit das Auto zieht */ for (let i = n - 2; i >= 0; i--) { const u = eck[i + 1], a = mv(i, u) * g * (fest && st.hw[i] < 2.5 ? 0.55 : 0.80 + 0.06 * mB[i]) * (1 + 1.2 * Math.min(0, st.g[i])) * quer(i, u) + cw * u * u + st.g[i] * g * (st.g[i] < 0 ? 1 : 0.8); eck[i] = Math.min(eck[i], Math.sqrt(u * u + 2 * Math.max(a, 0.8))); }
  const Z = new Float32Array(n); let t = 0;
  for (let i = st.start + 1; i < n; i++) { t += 1 / Math.max(1.5, (v[i] + v[i - 1]) / 2); Z[i] = t; }
  return { v, roll, eck, T: Z, mu, wet: st.wet || 0 };
}
