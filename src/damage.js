import { clamp, sat, lerp, smooth } from './util.js';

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
  tank:     { name: 'Tank', min: 10 },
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
    this.beule = Array(12).fill(0);  /* tiefste Eindringung vorne, hinten, links, rechts, je drei Stellen */
    this.oel = 0; this.reib = 0;     /* Ölleck am Motor, Funken vom schleifenden Blech */
    this.krummer = 90;               /* Abgaskrümmer in Grad */
    this.brand = 0; this.herd = 0;   /* Feuer 0 bis 1, Herd 0 Motor, 1 Tank */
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
    if (k === 'tank') c(0.2, 'Tank leckt');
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

  /* Aufprall. p, n: Ort und Richtung im Auto, tief: neue bleibende Eindrückung in m, alt: was dort schon eingedrückt war,
     kraft: Spitze in N, v0: Aufprallgeschwindigkeit an der Stelle, f: 0 vorne, 1 hinten, 2 links, 3 rechts, 4 Dach, 5 Unterboden.
     Kaputt geht, was im Weg des Blechs liegt: vorne erst Licht, dann Kühler, Lenkung und zuletzt der Motor */
  aufprall({ p, n, dv, v0, tief, alt, kraft, breit, hart, f, anteil = 1 }, R = Math.random) {
    const S = this.spec, L = S.L / 2, W = S.W / 2, x = alt + tief, out = { lost: -1 }, stufe = (a, b) => smooth(a, b, x) - smooth(a, b, alt), von = (a, b) => stufe(a, b) * anteil, sf = clamp(p[0] / W, -1, 1), mitte = 1 - 0.5 * Math.abs(sf), heck = S.eng === 'm' || S.eng === 'h';
    if (tief > 0.012 || dv > 2.2) {
      const d = Math.max(tief, Math.min(0.04, dv * 0.008));
      /* von vorne, hinten und seitlich formt das Hindernis das Blech auf seiner Breite b: d ist dann die ganze Tiefe, j der Anteil dieses Stoßes */
      this.events.push({ p: [...p], n: [...n], d, ...(f < 4 ? { d: alt + d, j: d, b: breit / 2 } : null), r: clamp(0.3 + 0.32 * breit, 0.36, 0.78) + 0.35 * d, s: Math.floor(R() * 1e6) });
      if (this.events.length > 90) this.events.shift();
      out.deform = this.events[this.events.length - 1];
      this.add('blech', tief * (f > 3 ? 0.9 : 0.6) * anteil);
    }
    const rad = (i, dz) => i < 2 ? S.wb * (1 - S.cgF) : -S.wb * S.cgF;
    /* Lenker und Federbeine knicken, sobald das Blech oder die Kraft sie erreicht */
    const achse = (i, v, quer) => {
      if (v <= 0.004) return;
      if (this.susp(i, v, quer)) out.lost = i;
      if (i < 2) { this.add('lenkung', v * 0.5); this.steerPull = clamp(this.steerPull + n[0] * v * 0.14 * this.level, -0.16, 0.16); }
      this.add('bremsen', v * 0.2);
    };
    if (f === 0) {
      const naehe = l => Math.abs(p[0] - l * W * 0.62) < breit / 2 + 0.16; if (x > 0.04 || v0 > 5) { if (naehe(1)) this.lampL = 0; if (naehe(-1)) this.lampR = 0; }
      this.add('licht', von(0.02, 0.2) * 0.6); this.add('kuehler', von(0.14, 0.52) * (heck ? 0.7 : 1) * mitte); this.add('turbo', von(0.2, 0.6) * (heck ? 0 : 0.7)); this.add('lenkung', von(0.25, 0.8) * (0.35 + 0.65 * Math.abs(sf)));
      if (!heck) { this.add('motor', von(0.46, 1.02) * mitte); this.add('getriebe', von(0.6, 1.1) * 0.5); this.oel = Math.max(this.oel, smooth(0.5, 0.95, x) * mitte); }
      this.add('scheibe', von(0.35, 0.8));
      const vor = L - rad(0) - S.wr; for (const i of [0, 1]) if (Math.abs(p[0] - (i ? -1 : 1) * S.tr / 2) < breit / 2 + 0.2) achse(i, stufe(vor + 0.03, vor + 0.5) * 0.95, i ? -1 : 1);
    } else if (f === 1) {
      this.add('auspuff', von(0.05, 0.35)); this.add('scheibe', von(0.3, 0.7) * 0.8); this.add('tank', von(0.42, 0.85) * (heck ? 0.5 : 1));
      if (heck) { this.add('motor', von(0.36, 0.95) * mitte); this.add('turbo', von(0.2, 0.7)); this.oel = Math.max(this.oel, smooth(0.5, 0.95, x)); }
      const vor = L + rad(2) - S.wr; for (const i of [2, 3]) if (Math.abs(p[0] - (i === 3 ? -1 : 1) * S.tr / 2) < breit / 2 + 0.2) achse(i, stufe(vor + 0.03, vor + 0.5) * 0.95, i === 3 ? 1 : -1);
    } else if (f < 4) {
      this.add('scheibe', von(0.08, 0.4) * 0.8);
      /* seitlich am Rad: Querlenker halten rund 25 kN aus */
      for (const i of f === 2 ? [0, 2] : [1, 3]) { const q = 1 - Math.max(0, Math.abs(p[2] - rad(i)) - breit / 2) / (S.wr + 0.15); if (q <= 0) continue; achse(i, sat((kraft * q - 25e3) / 230e3), Math.sign(n[0] || 1) * (i < 2 ? 1 : -1)); if (hart > 0.6 && R() < q * smooth(4, 14, v0) * 0.6) this.puncture(i, 0.6); }
    } else if (f === 4) this.add('scheibe', smooth(0.02, 0.14, tief) * 0.7);
    else { this.add('auspuff', smooth(0.02, 0.12, tief) * 0.4); this.add('motor', smooth(0.05, 0.2, tief) * 0.2); this.add('getriebe', smooth(0.05, 0.2, tief) * 0.15); if (p[2] > L * 0.4) this.add('kuehler', smooth(0.04, 0.16, tief) * 0.25); }
    /* Funken beim harten Aufprall zünden auslaufendes Benzin */
    if (this.p.tank > 0.25 && v0 > 8 && R() < 0.35 * this.p.tank * this.level) this.zuenden(1);
    return out;
  }
  zuenden(herd) { if (this.brand > 0) return; this.brand = 0.12; this.herd = herd; this.say(herd ? 'Tank brennt' : 'Motor brennt'); }
  /* Heißer Krümmer und Öl oder Benzin: Öl entzündet sich dort ab gut 300 Grad, Benzin erst ab rund 590 (University of Washington, Vehicle Fire Investigation) */
  feuer(dt, v, load, R) {
    const benzin = this.p.tank > 0.2 ? this.p.tank : 0;
    const last = this.dead ? 0 : load, ziel = this.dead ? 20 : 240 + 620 * last; this.krummer += (ziel - this.krummer) * dt / (ziel > this.krummer ? 14 : 45 + 60 / (1 + v * 0.2));
    /* ein geplatzter Motor verliert Öl, brennt aber nur selten */
    if (this.p.motor > 0.97) this.oel = Math.max(this.oel, 0.12);
    if (!this.brand) {
      const T = this.krummer, g = this.oel * smooth(300, 560, T) * 0.055 + benzin * (smooth(590, 760, T) * 0.25 + this.reib * 0.35);
      if (g > 0 && R() < g * dt * this.level) this.zuenden(benzin > this.oel ? 1 : 0); return;
    }
    /* Motorbrände wachsen über Minuten, brennendes Benzin in Sekunden */
    const g = this.herd ? 0.35 : 0.055; this.brand = Math.min(1, this.brand + this.brand * (1.02 - this.brand) * g * dt * 1.6 + dt * 0.002);
    this.add('motor', dt * this.brand * (this.herd ? 0.02 : 0.035)); if (this.brand > 0.5) this.add('scheibe', dt * 0.03 * this.brand); if (this.brand > 0.6) for (const i of this.herd ? [2, 3] : [0, 1]) if (this.tyre[i] < 1 && R() < dt * 0.03) this.puncture(i, 0.6);
  }

  step(dt, v, load, rpmF, R = Math.random) {
    if (this.p.kuehler > 0.12 && this.coolant > 0) this.coolant = Math.max(0, this.coolant - dt * this.p.kuehler * 0.009);
    const cool = (0.25 + 0.75 * this.coolant) * (1 - 0.55 * this.p.kuehler), target = 78 + 46 * load * rpmF / Math.max(0.12, cool * (0.45 + 0.55 * sat(v / 18))) * 0.62;
    const o = this.temp; this.temp += (Math.min(175, target) - this.temp) * dt * 0.035;
    if (o < 112 && this.temp >= 112) this.say('Motor überhitzt');
    if (this.temp > 118) this.add('motor', dt * (this.temp - 118) * 0.00022);
    for (let i = 0; i < 4; i++) if (this.tyre[i] >= 0.5 && this.tyre[i] < 1) this.tyre[i] = Math.min(1, this.tyre[i] + dt * v * 0.0009);
    this.feuer(dt, v, load * rpmF, R);
  }
  power(t) {
    if (this.dead) return 0;
    const d = this.p.motor; let k = 1 - 0.55 * d;
    if (d > 0.35) { const s = Math.sin(t * 23.1) * Math.sin(t * 7.7 + 1) * Math.sin(t * 3.1); if (s > 0.75 - d * 0.75) k *= 0.15; }
    if (this.temp > 112) k *= lerp(1, 0.6, sat((this.temp - 112) / 40));
    /* im Feuer verschmoren Schläuche und Kabel */
    if (this.brand > 0.35 && !this.herd) k *= lerp(1, 0.45, sat((this.brand - 0.35) / 0.65));
    return k;
  }
  hurt(k) { if (k === 'reifen') return Math.max(...this.tyre); return this.p[k]; }
  repair(k, amt = 1) {
    this.p[k] = Math.max(0, this.p[k] - amt);
    if (k === 'kuehler') { this.coolant = 1; this.temp = 82; }
    if (k === 'licht') { this.lampL = this.lampR = 1; }
    if (k === 'lenkung') this.steerPull *= 1 - amt;
    if (k.startsWith('fw')) { const i = +k[2]; this.toe[i] *= 1 - amt; this.camber[i] *= 1 - amt; this.wheelOff[i] = 0; }
    if (k === 'blech') { const keep = 1 - amt; this.events = keep < 0.02 ? [] : this.events.map(e => ({ ...e, d: e.d * keep, ...(e.j ? { j: e.j * keep } : null) })); this.beule = this.beule.map(b => b * keep); }
    if (k === 'motor') { this.dead = false; this.oel = 0; }
    if (k === 'motor' || k === 'tank') { this.brand = 0; this.krummer = 90; }
  }
  cost(k) { const P = PARTS[k]; return this.p[k] < 0.02 ? 0 : Math.max(2, Math.round(P.min * (0.25 + 0.75 * this.p[k]))); }
}
