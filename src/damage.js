import { clamp, sat, lerp } from './util.js';

/* Mechanischer Zustand: 0 heil, 1 zerstört. Reparaturzeit in Minuten bei vollem Schaden. */
export const PARTS = {
  motor:    { name: 'Motor', min: 38 },
  turbo:    { name: 'Turbolader', min: 16, turbo: 1 },
  kuehler:  { name: 'Kühler', min: 11 },
  getriebe: { name: 'Getriebe', min: 21 },
  lenkung:  { name: 'Lenkung', min: 12 },
  fw0: { name: 'Fahrwerk vorne links', min: 13 }, fw1: { name: 'Fahrwerk vorne rechts', min: 13 },
  fw2: { name: 'Fahrwerk hinten links', min: 13 }, fw3: { name: 'Fahrwerk hinten rechts', min: 13 },
  bremsen:  { name: 'Bremsen', min: 9 },
  auspuff:  { name: 'Auspuff', min: 5 },
  licht:    { name: 'Scheinwerfer', min: 5 },
  scheibe:  { name: 'Scheiben', min: 7 },
  blech:    { name: 'Karosserie', min: 18 },
};

export class Damage {
  constructor(spec) {
    this.spec = spec; this.p = {}; for (const k in PARTS) this.p[k] = 0;
    this.tyre = [0, 0, 0, 0];       /* 0 heil, über 0.5 platt, 1 nur noch Felge */
    this.wheelOff = [0, 0, 0, 0];
    this.lampL = 1; this.lampR = 1;
    this.toe = [0, 0, 0, 0]; this.camber = [0, 0, 0, 0];
    this.steerPull = 0; this.coolant = 1; this.temp = 82; this.dead = false;
    this.events = [];                /* Verformungen am Blech */
    this.news = [];                  /* Meldungen für Anzeige und Beifahrer */
    this.level = 1;
  }
  say(t) { if (this.news.length < 6 && !this.news.includes(t)) this.news.push(t); }
  add(k, v) {
    const o = this.p[k], n = Math.min(1, o + v * this.level); this.p[k] = n;
    const c = (a, t) => { if (o < a && n >= a) this.say(t); };
    if (k === 'kuehler') c(0.3, 'Kühler leckt');
    if (k === 'turbo') c(0.45, 'Ladedruck fällt');
    if (k === 'getriebe') { c(0.35, 'Getriebe hakt'); c(0.75, 'Gänge fallen raus'); }
    if (k === 'lenkung') c(0.3, 'Lenkung zieht');
    if (k === 'motor') { c(0.35, 'Motor stottert'); c(0.75, 'Motor am Ende'); if (n >= 0.995 && !this.dead) { this.dead = true; this.say('Motorschaden'); } }
    if (k === 'bremsen') c(0.45, 'Bremsen schwach');
    if (k === 'auspuff') c(0.4, 'Auspuff gerissen');
    return n;
  }
  susp(i, v, lat = 0) {
    const k = 'fw' + i, o = this.p[k], n = this.add(k, v), nm = ['vorne links', 'vorne rechts', 'hinten links', 'hinten rechts'][i];
    this.toe[i] = clamp(this.toe[i] + lat * v * 0.09 * this.level, -0.14, 0.14); this.camber[i] = clamp(this.camber[i] + v * 0.22 * this.level, 0, 0.42);
    if (o < 0.4 && n >= 0.4) this.say('Aufhängung ' + nm + ' krumm');
    if (n >= 0.999 && !this.wheelOff[i]) { this.wheelOff[i] = 1; this.say('Rad ab ' + nm); return true; }
    return false;
  }
  puncture(i, v) { const o = this.tyre[i]; this.tyre[i] = Math.min(1, o + v); if (o < 0.5 && this.tyre[i] >= 0.5) this.say('Reifen platt ' + ['vorne links', 'vorne rechts', 'hinten links', 'hinten rechts'][i]); }

  /* Aufprall: Ort lokal, Richtung lokal (ins Auto hinein), Geschwindigkeitsänderung in m/s */
  impact(p, n, dv, hard, R = Math.random) {
    if (dv < 0.9) return null;
    const S = this.spec, L = S.L / 2, W = S.W / 2, e = (dv - 0.9) * (0.5 + 0.5 * hard);
    const ff = p[2] / L, sf = p[0] / W, top = p[1] > S.H * 0.78, low = p[1] < 0.28 && n[1] > 0.6;
    const out = { lost: -1 };
    if (e > 0.25) {
      const depth = Math.min(0.68, 0.030 * Math.pow(e, 1.1)) * lerp(0.55, 1, hard);
      this.events.push({ p: [p[0], p[1], p[2]], n: [n[0], n[1], n[2]], d: depth, r: 0.34 + 0.05 * Math.min(12, e) + (low ? 0.2 : 0), s: Math.floor(R() * 1e6) });
      if (this.events.length > 90) this.events.shift();
      out.deform = this.events[this.events.length - 1];
      this.add('blech', e * 0.028);
    }
    const x = Math.max(0, e - 0.6);
    if (low) {
      this.add('motor', x * 0.006); this.add('auspuff', x * 0.035); this.add('getriebe', x * 0.008); this.add('kuehler', ff > 0.4 ? x * 0.012 : 0);
    } else if (top) { this.add('scheibe', x * 0.11); }
    else {
      const front = sat((ff - 0.55) * 3), rear = sat((-ff - 0.55) * 3), side = sat((Math.abs(sf) - 0.6) * 3);
      if (front) {
        this.add('kuehler', front * x * 0.040 * (1 - 0.5 * Math.abs(sf))); this.add('motor', front * Math.max(0, x - 3) * 0.022); this.add('turbo', front * x * 0.018);
        this.add('licht', front * x * 0.07); if (sf > -0.25 && R() < x * 0.22) this.lampL = 0; if (sf < 0.25 && R() < x * 0.22) this.lampR = 0;
        this.add('scheibe', front * Math.max(0, x - 1.5) * 0.06); this.add('lenkung', front * x * (0.012 + 0.03 * Math.abs(sf)));
      }
      if (rear) { this.add('auspuff', rear * x * 0.07); this.add('scheibe', rear * Math.max(0, x - 3) * 0.04); if (this.spec.eng === 'm' || this.spec.eng === 'h') { this.add('motor', rear * x * 0.02); this.add('turbo', rear * x * 0.03); } }
      if (side > 0.2 && !front && !rear) this.add('scheibe', side * x * 0.05);
      /* Räder in der Nähe */
      for (let i = 0; i < 4; i++) {
        const wx = (i % 2 ? -1 : 1) * S.tr / 2, wz = i < 2 ? S.wb * (1 - S.cgF) : -S.wb * S.cgF;
        const q = 1 - Math.hypot(p[0] - wx, (p[2] - wz)) / 0.85; if (q <= 0) continue;
        if (this.susp(i, q * x * 0.062, Math.sign(n[0] || 1) * (i < 2 ? 1 : -1))) out.lost = i;
        if (i < 2) { this.add('lenkung', q * x * 0.03); this.steerPull = clamp(this.steerPull + n[0] * q * x * 0.012 * this.level, -0.16, 0.16); }
        this.add('bremsen', q * x * 0.014); if (hard > 0.6 && R() < q * x * 0.075) this.puncture(i, 0.6);
      }
    }
    out.e = e; return out;
  }

  step(dt, v, load, rpmF, R = Math.random) {
    if (this.p.kuehler > 0.12 && this.coolant > 0) this.coolant = Math.max(0, this.coolant - dt * this.p.kuehler * 0.009);
    const cool = (0.25 + 0.75 * this.coolant) * (1 - 0.55 * this.p.kuehler), target = 78 + 46 * load * rpmF / Math.max(0.12, cool * (0.45 + 0.55 * sat(v / 18))) * 0.62;
    const o = this.temp; this.temp += (Math.min(175, target) - this.temp) * dt * 0.035;
    if (o < 112 && this.temp >= 112) this.say('Motor überhitzt');
    if (this.temp > 118) this.add('motor', dt * (this.temp - 118) * 0.00022);
    for (let i = 0; i < 4; i++) if (this.tyre[i] >= 0.5 && this.tyre[i] < 1) this.tyre[i] = Math.min(1, this.tyre[i] + dt * v * 0.0009);
  }
  power(t) {
    if (this.dead) return 0;
    const d = this.p.motor; let k = 1 - 0.55 * d;
    if (d > 0.35) { const s = Math.sin(t * 23.1) * Math.sin(t * 7.7 + 1) * Math.sin(t * 3.1); if (s > 0.75 - d * 0.75) k *= 0.15; }
    if (this.temp > 112) k *= lerp(1, 0.6, sat((this.temp - 112) / 40));
    return k;
  }
  hurt(k) { if (k === 'reifen') return Math.max(...this.tyre); return this.p[k]; }
  repair(k, amt = 1) {
    this.p[k] = Math.max(0, this.p[k] - amt);
    if (k === 'kuehler') { this.coolant = 1; this.temp = 82; }
    if (k === 'licht') { this.lampL = this.lampR = 1; }
    if (k === 'lenkung') this.steerPull *= 1 - amt;
    if (k.startsWith('fw')) { const i = +k[2]; this.toe[i] *= 1 - amt; this.camber[i] *= 1 - amt; this.wheelOff[i] = 0; }
    if (k === 'blech') { const keep = 1 - amt; this.events = keep < 0.02 ? [] : this.events.map(e => ({ ...e, d: e.d * keep })); }
    if (k === 'motor') this.dead = false;
  }
  cost(k) { const P = PARTS[k]; return this.p[k] < 0.02 ? 0 : Math.max(2, Math.round(P.min * (0.25 + 0.75 * this.p[k]))); }
}
