import { lerp, sat, smooth, vnoise, rng } from './util.js';

/* Wetterlagen. Werte 0 bis 1: Wolken, Regen, Schnee, Nebel, Wind, Gewitter */
export const WX = {
  klar:        { name: 'Klar',        f: () => ({ cloud: 0.06, wind: 0.15 }) },
  wolkig:      { name: 'Wolkig',      f: (t, n) => ({ cloud: 0.42 + 0.28 * n(0.02), wind: 0.35 }) },
  regen:       { name: 'Regen',       f: (t, n) => ({ cloud: 0.92, rain: 0.40 + 0.45 * n(0.03), wind: 0.40, fog: 0.20 }), wet: 0.85, avg: 0.95 },
  gewitter:    { name: 'Gewitter',    f: (t, n) => { const k = (0.5 + 0.5 * smooth(0, 30, t)) * (1 - 0.65 * smooth(210, 270, t)); return { cloud: lerp(0.86, 1, k), rain: k * (0.75 + 0.25 * n(0.05)), wind: lerp(0.45, 1, k), storm: k, fog: 0.22 * k }; }, wet: 0.5, avg: 0.9 },
  nebel:       { name: 'Nebel',       f: (t, n) => ({ cloud: 0.80, fog: 0.62 + 0.38 * n(0.035), wind: 0.08 }), wet: 0.25, avg: 0.25 },
  wechselhaft: { name: 'Wechselhaft', f: (t, n, sd) => { const p = ((t + 30 + sd % 40) % 130) / 130, r = smooth(0.38, 0.50, p) * (1 - smooth(0.74, 0.86, p)); return { cloud: lerp(0.15, 0.95, smooth(0.22, 0.44, p) * (1 - smooth(0.80, 0.98, p))), rain: r * (0.6 + 0.3 * n(0.06)), wind: 0.35 + 0.35 * r, fog: 0.12 * r }; }, wet: 0.15, avg: 0.45 },
  schneeschauer: { name: 'Schneeschauer', f: (t, n, sd) => { const p = ((t + 30 + sd % 40) % 130) / 130, r = smooth(0.30, 0.46, p) * (1 - smooth(0.74, 0.86, p)); return { cloud: lerp(0.15, 0.92, smooth(0.20, 0.40, p) * (1 - smooth(0.80, 0.98, p))), snow: r * (0.45 + 0.3 * n(0.06)), wind: 0.3 + 0.35 * r, fog: 0.25 * r }; } },
  schneefall:  { name: 'Schneefall',  f: (t, n) => ({ cloud: 0.90, snow: 0.35 + 0.35 * n(0.03), wind: 0.30, fog: 0.30 }) },
  schneesturm: { name: 'Schneesturm', f: (t, n) => ({ cloud: 1, snow: 0.72 + 0.28 * n(0.06), wind: 0.80 + 0.2 * n(0.1), fog: 0.55 + 0.25 * n(0.05) }) },
};
const SNOWY = { regen: 'schneefall', gewitter: 'schneesturm', wechselhaft: 'schneeschauer' };
export const WXSEL = ['', 'klar', 'wolkig', 'wechselhaft', 'regen', 'gewitter', 'nebel'];
export const wxFor = (st, sel) => { const k = sel || st.def.wx || 'klar'; return st.theme === 'schnee' ? SNOWY[k] || k : k; };
export const wxNamen = theme => WXSEL.map(k => (k ? WX[wxFor({ theme }, k)].name : 'Standard'));

export class Weather {
  constructor(st, kind) { this.st = st; this.kind = kind; this.d = WX[kind]; this.sd = st.def.seed % 997; this.t = 0; this.R = rng(this.sd + 3); this.s = { cloud: 0, rain: 0, snow: 0, fog: 0, wind: 0, storm: 0 }; this.gust = 0; this.dir = 0.6 + (this.sd % 6); this.flash = 0; this.next = 6; this.bolt = null; this.thunder = []; st.wet = this.d.wet || 0; Object.assign(this.s, this.want()); st.wx = this.s; }
  want() { const n = f => vnoise(this.t * f + 3.3, 1.7, this.sd); return { cloud: 0, rain: 0, snow: 0, fog: 0, wind: 0, storm: 0, ...this.d.f(this.t, n, this.sd) }; }
  update(dt) {
    this.t += dt; const w = this.want(), k = Math.min(1, dt * 0.8), s = this.s; for (const q in s) s[q] += (w[q] - s[q]) * k; const st = this.st; st.wet = sat(st.wet + dt * (s.rain > 0.04 ? s.rain * 0.026 : -0.0045)); this.gust = s.wind * (0.35 + 1.1 * Math.pow(vnoise(this.t * 0.55, 4.4, this.sd), 2)); this.flash = Math.max(0, this.flash - dt * 5.5); this.boom = 0;
    if (s.storm > 0.45) { this.next -= dt; if (this.next <= 0) { this.next = 3.5 + this.R() * 9; const near = this.R(); this.flash = 0.7 + near * 0.6; this.again = this.R() < 0.6 ? 0.13 : 0; this.bolt = { a: this.R() * 6.28, d: 0.16 + this.R() * 0.10, near, seed: Math.floor(this.R() * 1e6), born: this.t }; this.thunder.push({ t: this.t + 0.5 + (1 - near) * 3.6, v: 0.35 + near * 0.65 }); } } if (this.again > 0) { this.again -= dt; if (this.again <= 0) this.flash = Math.max(this.flash, 0.75); } if (this.bolt && this.t - this.bolt.born > 0.22) this.bolt = null; for (let i = this.thunder.length - 1; i >= 0; i--) if (this.t > this.thunder[i].t) { this.boom = this.thunder[i].v; this.thunder.splice(i, 1); }
  }
  get wx() { return [Math.cos(this.dir) * this.gust, Math.sin(this.dir) * this.gust]; }
}
