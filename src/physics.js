import { V, Q, clamp, lerp, sat, smooth, vnoise } from './util.js';
import { TYRES } from './rallies.js';
import { Damage } from './damage.js';

const G = 9.81, DT = 1 / 240;
/* Kachel mit Bodenwellen */
const RN = 128, rough = new Float32Array(RN * RN);
for (let j = 0; j < RN; j++) for (let i = 0; i < RN; i++) rough[j * RN + i] = (vnoise(i / 4, j / 4, 7, 32, 32) - 0.5) * 1.3 + (vnoise(i / 1.6, j / 1.6, 9, 80, 80) - 0.5) * 0.5;
const roughAt = (x, z) => { const u = ((x * 2) % RN + RN) % RN, v = ((z * 2) % RN + RN) % RN, a = u | 0, b = v | 0, fx = u - a, fz = v - b, a1 = (a + 1) % RN, b1 = (b + 1) % RN; return lerp(lerp(rough[b * RN + a], rough[b * RN + a1], fx), lerp(rough[b1 * RN + a], rough[b1 * RN + a1], fx), fz); };

export class Vehicle {
  constructor(spec, stage, opt = {}) {
    this.spec = spec; this.stage = stage;
    this.setup = Object.assign({ tyre: 'schotter', spring: 0, ride: 0, gear: 0, brake: 0, diff: 0 }, opt.setup);
    this.dmg = opt.damage || new Damage(spec);
    this.assist = opt.assist ?? 0.55; this.auto = opt.auto ?? true;
    this.pos = [0, 0, 0]; this.q = [0, 0, 0, 1]; this.v = [0, 0, 0]; this.w = [0, 0, 0];
    this.X = [1, 0, 0]; this.Y = [0, 1, 0]; this.Z = [0, 0, 1];
    const S = spec, m = S.mass, st = this.setup;
    this.m = m; this.I = [m * (S.L * S.L * 0.92 + S.H * S.H) / 12 * 1.05, m * (S.L * S.L + S.W * S.W) / 12 * 1.08, m * (S.W * S.W + S.H * S.H) / 12 * 1.12];
    const a = S.wb * (1 - S.cgF), b = S.wb * S.cgF;
    this.rideH = 0.17 + st.ride * 0.018;
    const kS = 1 + st.spring * 0.13;
    this.wh = [];
    for (let i = 0; i < 4; i++) {
      const fr = i < 2, k = S.spring[fr ? 0 : 1] * kS, stat = m * G * (fr ? b : a) / S.wb / 2;
      this.wh.push({ x: (i % 2 ? -1 : 1) * S.tr / 2, z: fr ? a : -b, k, c: S.damp[fr ? 0 : 1] * Math.sqrt(kS), sag: stat / k, om: 0, rot: 0, comp: stat / k, cv: 0, load: stat, slip: 0, kap: 0, alp: 0, fx: 0, fy: 0, on: true, steer: 0, temp: 80, surf: {}, p: { i: -1, t: 0, s: 0, d: 0 }, y: 0, n: [0, 1, 0], c3: [0, 0, 0], bot: 0 });
    }
    /* Höhe des Aufhängungspunkts über dem Schwerpunkt so, dass das Auto bei statischer Last steht */
    this.cgH = S.cgH + st.ride * 0.018;
    for (const w of this.wh) w.top = S.wr - this.cgH - w.sag;   /* Radmitte lokal bei voll ausgefedertem Rad */
    this.rpm = S.idle; this.gear = 1; this.shiftT = 0; this.nextGear = 1; this.boost = 0; this.clutch = 0; this.thr = 0; this.brk = 0; this.hb = 0; this.steer = 0; this.steerIn = 0;
    this.p = { i: -1, t: 0, s: 0, d: 0 }; this.surf = {}; this.events = []; this.t = 0; this.acc = 0; this.hold = true; this.airT = 0; this.cut = 0; this.pop = 0; this.scrape = 0; this.upside = 0;
    this.ty = TYRES[st.tyre]; this.fin = S.final * (1 - st.gear * 0.05);
    this.hull = []; const L = S.L / 2, W = S.W / 2 - 0.04, H = S.H - this.cgH, B = 0.20 - this.cgH;
    for (const z of [L - 0.06, -L + 0.06]) for (const x of [W - 0.08, -W + 0.08]) { this.hull.push([x, B + 0.05, z]); this.hull.push([x, 0.62 - this.cgH, z]); }
    for (const x of [W, -W]) for (const z of [0.0, 0.62, -0.62]) this.hull.push([x, B, z]);
    for (const x of [0.54, -0.54]) for (const z of [0.25, -0.75]) this.hull.push([x, H, z]);
    for (const x of [W - 0.05, -W + 0.05]) this.hull.push([x, 0.92 - this.cgH, 0]);
    this.touch = new Float32Array(this.hull.length);
    this.telem = { latG: 0, lonG: 0 };
  }
  place(s, lat = 0) {
    const st = this.stage, i = clamp(Math.round(s), 0, st.n - 1), h = st.h[i];
    const x = st.x[i] + Math.cos(h) * lat, z = st.z[i] - Math.sin(h) * lat;
    const sl = Math.atan(st.g[i]);
    const F = [Math.sin(h) * Math.cos(sl), Math.sin(sl), Math.cos(h) * Math.cos(sl)], X = [Math.cos(h), 0, -Math.sin(h)], Y = [0, 0, 0]; V.cross(Y, F, X);
    Q.fromBasis(this.q, X, Y, F); Q.axes(this.q, this.X, this.Y, this.Z);
    const p = {}; st.project(x, z, i, p);
    this.pos[0] = x; this.pos[2] = z; this.pos[1] = st.heightP(x, z, p) + this.cgH + 0.02;
    this.v.fill(0); this.w.fill(0); for (const w of this.wh) { w.om = 0; w.p.i = i; w.comp = w.sag; w.cv = 0; } this.p.i = i; this.rpm = this.spec.idle; this.gear = 1; this.shiftT = 0; this.upside = 0; this.steer = 0; this.steerIn = 0;
    st.project(x, z, i, this.p);
  }
  /* an Ort und Stelle wieder auf die Räder stellen */
  flip() { const st = this.stage, h = Math.atan2(this.Z[0], this.Z[2]) || 0, F = [Math.sin(h), 0, Math.cos(h)], X = [Math.cos(h), 0, -Math.sin(h)]; Q.fromBasis(this.q, X, [0, 1, 0], F); Q.axes(this.q, this.X, this.Y, this.Z); this.pos[1] = Math.max(...[-1.6, 0, 1.6].map(a => st.height(this.pos[0] + F[0] * a, this.pos[2] + F[2] * a, this.p.i))) + this.cgH + 0.25; this.v.fill(0); this.w.fill(0); for (const w of this.wh) { w.om = 0; w.comp = 0; w.cv = 0; } this.gear = 1; this.upside = 0; }
  speed() { return V.dot(this.v, this.Z); }

  torqueAt(rpm) { const T = this.spec.torque; if (rpm <= T[0][0]) return T[0][1] * sat(rpm / T[0][0]); for (let i = 1; i < T.length; i++) if (rpm < T[i][0]) return lerp(T[i - 1][1], T[i][1], (rpm - T[i - 1][0]) / (T[i][0] - T[i - 1][0])); return 0; }

  shift(d) { if (this.shiftT > 0) return; const n = clamp(this.gear + d, -1, this.spec.gears.length); if (n === this.gear) return; if (n === -1 && this.speed() > 3) return; const g = this.dmg.p.getriebe; if (g > 0.4 && Math.random() < (g - 0.4) * 0.5) { this.events.push({ k: 'grind' }); this.shiftT = 0.25; this.nextGear = this.gear; return; } this.nextGear = n; this.shiftT = this.spec.shift * (1 + g * 4); this.events.push({ k: 'shift', d }); }
  ratio(g = this.gear) { return g === 0 ? 0 : (g < 0 ? -this.spec.gears[0] * 1.05 : this.spec.gears[g - 1]) * this.fin; }

  update(dt, inp) {
    this.acc += Math.min(dt, 0.1); let k = 0;
    while (this.acc >= DT && k < 30) { this.step(DT, inp); this.acc -= DT; k++; }
    if (k === 30) this.acc = 0;
  }

  control(dt, inp) {
    const S = this.spec, D = this.dmg, v = this.speed(), sp = Math.hypot(this.v[0], this.v[2]);
    let thr = inp.throttle, brk = inp.brake;
    /* Rückwärts mit der Bremse bei Automatik */
    if (this.auto) {
      if (this.gear > 0 && brk > 0.3 && thr < 0.1 && v < 0.8 && !this.hold) { this.revT = (this.revT || 0) + dt; if (this.revT > 0.25) { this.gear = -1; this.shiftT = 0; } } else if (this.gear > 0) this.revT = 0;
      if (this.gear < 0) { if (thr > 0.2 && v > -1.2) { this.gear = 1; this.revT = 0; } else { const q = thr; thr = brk; brk = q; } }
    }
    if (!inp.analog && this.assist > 0 && this.gear > 0) { let q = 0; for (let i = 0; i < 4; i++) if (S.drive[i < 2 ? 'f' : 'r'] > 0.1) q = Math.max(q, Math.abs(this.wh[i].kap) / 0.2); thr *= 1 - this.assist * 0.75 * smooth(1.6, 5, q) * smooth(2, 7, sp); }
    this.thr += clamp(thr - this.thr, -dt * 9, dt * 6); this.brk += clamp(brk - this.brk, -dt * 10, dt * 6); this.hb += clamp(inp.hand - this.hb, -dt * 12, dt * 12);
    /* Lenkung: Fahrerhand plus Rückstellung in Rutschrichtung */
    const vl = V.dot(this.v, this.X), beta = sp > 3 && v > 1 ? Math.atan2(vl, v) : 0, max = S.steer;
    let lim = max; if (!inp.analog) lim = lerp(max, 0.20, smooth(7, 40, sp)); else lim = lerp(max, max * 0.62, smooth(8, 42, sp));
    const caster = clamp(beta, -0.55, 0.55) * this.assist * smooth(3, 9, sp);
    /* Gierdämpfung durch die Fahrhilfe */
    const wy = V.dot(this.w, this.Y), yaw = -wy * 0.11 * this.assist * smooth(4, 14, sp);
    const rate = inp.analog ? 9 : (Math.abs(inp.steer) > Math.abs(this.steerIn) && inp.steer * this.steerIn >= 0 ? 3.2 : 5.2);
    this.steerIn += clamp(inp.steer - this.steerIn, -dt * rate, dt * rate);
    const pl = D.p.lenkung, play = pl > 0.2 ? Math.sin(this.t * 9 + this.pos[0]) * 0.025 * pl * sat(sp / 10) : 0;
    const target = clamp(this.steerIn * lim * (1 - 0.35 * pl) + caster + yaw + D.steerPull * 0.8 + play, -max, max), sr = 7.5 * (1 - 0.45 * pl);
    this.steer += clamp(target - this.steer, -dt * sr, dt * sr);
    /* Schalten */
    if (this.shiftT > 0) { this.shiftT -= dt; if (this.shiftT <= 0) this.gear = this.nextGear; }
    else if (this.auto && this.gear > 0) {
      const r = this.ratio(), vg = Math.max(v, 0) / S.wr * r * 9.549;
      if ((this.rpm > S.red * 0.955 && vg > S.red * 0.70 || vg > S.red * 0.965) && this.gear < S.gears.length) this.shift(1);
      else if (this.gear > 1) { const lo = vg / S.gears[this.gear - 1] * S.gears[this.gear - 2]; if (lo < S.red * (this.thr > 0.6 ? 0.76 : this.brk > 0.3 ? 0.80 : 0.60)) this.shift(-1); }
    }
    const g = D.p.getriebe; if (g > 0.75 && this.gear > 1 && this.thr > 0.6 && Math.random() < dt * 0.25 * g) { this.gear = 0; this.nextGear = Math.max(1, this.lastGear || 1); this.shiftT = 0.5; this.events.push({ k: 'grind' }); }
    if (this.gear !== 0) this.lastGear = this.gear;
  }

  step(dt, inp) {
    const S = this.spec, D = this.dmg, st = this.stage, X = this.X, Y = this.Y, Z = this.Z, v = this.v, w = this.w, pos = this.pos;
    this.t += dt; this.control(dt, inp);
    st.project(pos[0], pos[2], this.p.i, this.p);
    /* freie Fahrt: nächstes Straßenstück neu suchen */
    if (this.free && Math.abs(this.p.d) > st.hw[this.p.i] + 3 && (this.rq = (this.rq || 0) + 1) % 30 === 0) { const j = st.nearest(pos[0], pos[2]), D = i => Math.hypot(st.x[i] - pos[0], st.z[i] - pos[2]); if (Math.abs(j - this.p.i) > 20 && D(j) < D(this.p.i) - 1.5) { st.project(pos[0], pos[2], j, this.p); for (const W of this.wh) W.p.i = this.p.i; } }
    const F = [0, -G * this.m, 0], M = [0, 0, 0];
    const addF = (fx, fy, fz, rx, ry, rz) => { F[0] += fx; F[1] += fy; F[2] += fz; M[0] += ry * fz - rz * fy; M[1] += rz * fx - rx * fz; M[2] += rx * fy - ry * fx; };
    /* Radaufhängung */
    let ground = 0;
    for (let i = 0; i < 4; i++) {
      const W = this.wh[i], ax = i < 2 ? 0 : 1, off = D.wheelOff[i], fd = D.p['fw' + i], flat = D.tyre[i];
      const R = W.R = off ? S.wr * 0.42 : S.wr - (flat >= 0.5 ? 0.045 + 0.035 * flat : 0);
      const tx = pos[0] + X[0] * W.x + Y[0] * W.top + Z[0] * W.z, ty = pos[1] + X[1] * W.x + Y[1] * W.top + Z[1] * W.z, tz = pos[2] + X[2] * W.x + Y[2] * W.top + Z[2] * W.z;
      st.project(tx, tz, W.p.i < 0 ? this.p.i : W.p.i, W.p);
      const sf = st.surfaceAt(W.p, W.surf), h = (a, b, p) => st.soil(a, b, p) + sf.rough * roughAt(a, b);
      const y0 = h(tx, tz, W.p), e = 0.35, P2 = this._p2 || (this._p2 = {});
      st.project(tx + e, tz, W.p.i, P2); const yx = h(tx + e, tz, P2); st.project(tx, tz + e, W.p.i, P2); const yz = h(tx, tz + e, P2);
      const n = W.n; V.set(n, -(yx - y0) / e, 1, -(yz - y0) / e); V.norm(n, n);
      /* Strahl entlang der Hochachse */
      const dn = Math.max(0.25, V.dot(Y, n)), dist = (ty - y0) * n[1] / dn;     /* Weg von der Radmitte (voll ausgefedert = sag tiefer) */
      const rideLoss = fd * 0.045;
      let comp = R - dist + W.sag * 0 - rideLoss; const free = -W.sag;            /* comp 0: Mitte am Punkt top */
      /* comp in Federkoordinaten: 0 ausgefedert */
      const c = comp + 0; W.cPrev = W.comp; W.on = c > 0 && V.dot(Y, n) > 0.2; W.y = y0;
      const tr = S.travel;
      if (W.on) {
        const cc = Math.min(c, tr + 0.08), cv = (cc - W.cPrev) / dt; W.cv = lerp(W.cv, clamp(cv, -6, 6), 0.6); W.comp = cc;
        let f = W.k * (1 - 0.4 * fd) * cc + W.c * (1 - 0.5 * fd) * (W.cv > 0 ? 0.75 : 1.25) * W.cv;
        const bs = cc - (tr - 0.05); if (bs > 0) { f += bs * bs * 2.2e6 + 40000 * bs; if (W.cv > 1.6 && !W.bot) { W.bot = 1; this.events.push({ k: 'bottom', i, v: W.cv }); } } else if (bs < -0.04) W.bot = 0;
        W.f0 = f;
      } else { W.comp = Math.max(0, W.comp - dt * 1.8); W.cv = 0; W.f0 = 0; W.load = 0; }
    }
    for (let ax = 0; ax < 2; ax++) { const a = this.wh[ax * 2], b = this.wh[ax * 2 + 1]; const t = (a.comp - b.comp) * S.arb[ax]; if (a.on) a.f0 += t; if (b.on) b.f0 -= t; }
    /* Antriebsstrang */
    const dr = S.drive, wt = [dr.f / 2, dr.f / 2, dr.r / 2, dr.r / 2], r = this.shiftT > 0 ? 0 : this.ratio();
    let axO = 0; for (let i = 0; i < 4; i++) axO += this.wh[i].om * wt[i];
    const wantRpm = Math.abs(axO * r) * 9.549, launch = r !== 0 && wantRpm < 3200 && this.thr > 0.05;
    const pw = D.power(this.t);
    let limiter = this.rpm > S.red; if (limiter) this.cut = 0.035; if (this.cut > 0) this.cut -= dt;
    const fuel = this.cut > 0 ? 0 : this.thr;
    /* Ladedruck */
    if (S.turbo) { const tg = (0.25 + 0.75 * this.thr) * sat((this.rpm - 1500) / 2600), lag = 1 / (0.18 + S.turbo * 0.55); this.boost += (tg - this.boost) * dt * (tg > this.boost ? lag * (0.6 + this.rpm / S.red) : 3.2); }
    const bf = S.turbo ? lerp(0.42, 1, this.boost) * (1 - 0.45 * D.p.turbo) : 1;
    const er = clamp(this.rpm, S.idle, 9500);
    let Te = this.torqueAt(er) * bf * fuel * pw - (1 - fuel) * (8 + 34 * er / S.red) * (D.dead ? 2 : 1);
    let engJ = 0, Td = 0;
    if (r !== 0) {
      if (launch && wantRpm < 3000) { /* schleifende Kupplung */ const tgR = lerp(1800, 4600, this.thr); this.rpm += (tgR - this.rpm) * dt * 7; const cap = this.torqueAt(Math.max(3300, this.rpm)) * bf * 1.12 * pw; Td = cap * fuel * r * 0.9; engJ = 0; }
      else { const tr2 = Math.max(wantRpm, D.dead ? 0 : S.idle * 0.9); this.rpm += (tr2 - this.rpm) * Math.min(1, dt * 40); if (wantRpm < S.idle && Te < 0) Te = 0; Td = Te * r * 0.9; engJ = S.inertia * r * r; }
    } else { const J = S.inertia * 0.8; this.rpm += Te / J * 9.549 * dt * 0.6; this.rpm = clamp(this.rpm, D.dead ? 0 : S.idle, S.red + 150); if (this.shiftT > 0 && this.nextGear > 0) { const q = Math.abs(axO * this.ratio(this.nextGear)) * 9.549; this.rpm += (Math.max(S.idle, q) - this.rpm) * dt * 14; } }
    if (D.dead) this.rpm = Math.max(0, this.rpm - dt * 2500);
    /* Reifenkräfte linearisiert */
    const A = this._A || (this._A = new Float64Array(16)), B = this._B || (this._B = new Float64Array(4)); A.fill(0);
    const Iw = 1.15;
    for (let i = 0; i < 4; i++) {
      const W = this.wh[i], n = W.n, sf = W.surf; W.load = W.on ? Math.max(0, W.f0) : 0; if (W.on) ground++;
      /* Lenkwinkel mit Ackermann und verbogener Spur */
      let sa = i < 2 ? this.steer : 0; if (i < 2 && Math.abs(sa) > 0.02) { const Rr = S.wb / Math.tan(Math.abs(sa)); sa = Math.sign(sa) * Math.atan(S.wb / (Rr - W.x * Math.sign(sa) * 0.6)); } sa += D.toe[i] * D.p['fw' + i]; W.steer = sa;
      const cs = Math.cos(sa), sn = Math.sin(sa);
      let fx = Z[0] * cs + X[0] * sn, fy = Z[1] * cs + X[1] * sn, fz = Z[2] * cs + X[2] * sn;
      const dn = fx * n[0] + fy * n[1] + fz * n[2]; fx -= n[0] * dn; fy -= n[1] * dn; fz -= n[2] * dn; const l = Math.hypot(fx, fy, fz) || 1; fx /= l; fy /= l; fz /= l;
      const lx = n[1] * fz - n[2] * fy, ly = n[2] * fx - n[0] * fz, lz = n[0] * fy - n[1] * fx;   /* seitlich links */
      W.F = [fx, fy, fz]; W.S = [lx, ly, lz];
      const dY = -(W.top * -1) , ryL = W.top - W.R + W.comp;    /* Aufstandspunkt lokal */
      const rx = X[0] * W.x + Y[0] * ryL + Z[0] * W.z, ry = X[1] * W.x + Y[1] * ryL + Z[1] * W.z, rz = X[2] * W.x + Y[2] * ryL + Z[2] * W.z; W.r = [rx, ry, rz];
      W.c3[0] = pos[0] + rx; W.c3[1] = W.y; W.c3[2] = pos[2] + rz;
      const vx = v[0] + w[1] * rz - w[2] * ry, vy = v[1] + w[2] * rx - w[0] * rz, vz = v[2] + w[0] * ry - w[1] * rx;
      const vl = vx * fx + vy * fy + vz * fz, vs = vx * lx + vy * ly + vz * lz; W.vl = vl; W.vs = vs;
      A[i * 4 + i] += Iw; B[i] = 0;
      if (!W.on) { W.fx = W.fy = 0; W.slip = 0; W.dF = 0; W.kap = 0; W.alp = 0; }
      else {
        const off = D.wheelOff[i], flat = D.tyre[i], ld = W.load, l0 = this.m * G / 4;
        let mu = sf.mu * (this.tyMix(sf)) * S.grip * (i < 2 ? 1.045 : S.drive.f === 0 ? 1.06 : 0.985) * (1 - 0.10 * (ld / l0 - 1) * (ld > l0 ? 1 : 0.6)) * (1 - 0.18 * D.p['fw' + i]); if (flat >= 0.5) mu *= lerp(0.62, 0.42, flat); if (off) mu = 0.35;
        const ref = Math.max(Math.abs(vl), 2.6), kap = off ? -Math.sign(vl) * 1 : (W.om * W.R - vl) / ref, ta = -vs / ref;
        const sx = kap / sf.kp, sy = ta / sf.ap, rho = Math.hypot(sx, sy) + 1e-6;
        const sh = rho < 1 ? rho * (1.5 - 0.5 * rho * rho) : 1 - sf.fall * sat((rho - 1) / 3), cap = mu * ld;
        /* loser Boden: Schaufelwirkung bei großem Schräglauf */
        const plow = sf.loose * 0.09 * sat((Math.abs(ta) - 0.15) * 2.2);
        W.fx = cap * sh * sx / rho; W.fy = cap * (sh + plow) * sy / rho; W.slip = rho; W.kap = kap; W.alp = ta; W.cap = cap;
        const lin = rho < 1 ? 1.5 - 0.5 * rho * rho : sh / rho; W.dF = off ? 0 : cap * lin / sf.kp * W.R / ref;
        W.slipV = Math.hypot(W.om * W.R - vl, vs);
        /* Rollwiderstand, Furt, platte Reifen */
        W.rr = (sf.roll + (flat >= 0.5 ? 0.035 : 0) + sf.ford * 0.25 + sat(Math.abs(D.camber[i]) - 0.2) * 0.05) * ld * clamp(vl, -1, 1);
      }
      /* Bremse mit Fading */
      const bb = 1 + this.setup.brake * 0.06 * (i < 2 ? 1 : -1), heat = W.temp > 520 ? lerp(1, 0.55, sat((W.temp - 520) / 350)) : 1;
      let Tb = (i < 2 ? S.brake[0] : S.brake[1]) * bb * this.brk * heat * (1 - 0.6 * D.p.bremsen); if (i > 1) Tb += S.hb * this.hb; if (this.hold) Tb = 6000; if (off_(D, i)) Tb = 0;
      const om = W.om; W.temp += (Tb * Math.abs(om) / 26000 - (W.temp - 60) * (0.012 + Math.abs(vl) * 0.0011)) * dt;
      const kb = 40; let tq = kb * om, K = kb; if (Math.abs(tq) > Tb) { tq = Tb * Math.sign(om); K = 0; } if (Tb < 1) { tq = 0; K = 0; }
      if (Tb > 1 && Math.abs(om) < 1.5) { K = Tb / 1.5; tq = K * om; }
      B[i] = Td * wt[i] - tq - W.fx * W.R - (W.on ? W.rr * W.R * 0.3 : 0); A[i * 4 + i] += dt * (W.dF * W.R + K);
    }
    /* Motorträgheit und Sperrdifferenziale */
    if (engJ) for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) A[i * 4 + j] += engJ * wt[i] * wt[j];
    const lock = (ia, ib, amt, base) => { const dO = lockDiff(this.wh, ia, ib), cmax = (base + Math.abs(Td) * amt * 0.5) * (1 + this.setup.diff * 0.25), kv = 55; let t = kv * dO, K = kv; if (Math.abs(t) > cmax) { t = cmax * Math.sign(dO); K = cmax / Math.max(0.5, Math.abs(dO)) * 0.2; }
      const sa = 1 / ia.length, sb = 1 / ib.length;
      for (const i of ia) { B[i] -= t * sa; for (const j of ia) A[i * 4 + j] += dt * K * sa * sa; for (const j of ib) A[i * 4 + j] -= dt * K * sa * sb; }
      for (const i of ib) { B[i] += t * sb; for (const j of ib) A[i * 4 + j] += dt * K * sb * sb; for (const j of ia) A[i * 4 + j] -= dt * K * sa * sb; } };
    if (dr.f) lock([0], [1], dr.lockF * dr.f, 45); if (dr.r) lock([2], [3], dr.lockR * dr.r, 60); if (dr.f && dr.r && this.hb < 0.3) lock([0, 1], [2, 3], dr.lockC, 110);
    for (let i = 0; i < 4; i++) B[i] *= dt;
    solve4(A, B);
    for (let i = 0; i < 4; i++) {
      const W = this.wh[i], dO = B[i]; W.om = clamp(W.om + dO, -320, 320); if (D.wheelOff[i]) W.om = 0; W.rot += W.om * dt;
      if (!W.on) continue;
      let f = W.fx + W.dF * dO; f = clamp(f, -W.cap, W.cap) - W.rr; W.fx = f;
      const n = W.n, L = W.load, a = W.F, b = W.S;
      addF(n[0] * L + a[0] * f + b[0] * W.fy, n[1] * L + a[1] * f + b[1] * W.fy, n[2] * L + a[2] * f + b[2] * W.fy, W.r[0], W.r[1], W.r[2]);
    }
    /* Luft */
    const sp = V.len(v), cd = 0.62; F[0] -= cd * sp * v[0]; F[1] -= cd * sp * v[1]; F[2] -= cd * sp * v[2];
    const df = 0.55 * sp * Math.max(0, V.dot(v, Z)); F[0] -= Y[0] * df; F[1] -= Y[1] * df; F[2] -= Y[2] * df;
    if (this.wind) { const wk = 210 * (0.4 + sp / 30); F[0] += this.wind[0] * wk; F[2] += this.wind[1] * wk; }
    /* Integration */
    const im = 1 / this.m, aLat = (F[0] * X[0] + (F[1] + G * this.m) * X[1] + F[2] * X[2]) * im, aLon = (F[0] * Z[0] + (F[1] + G * this.m) * Z[1] + F[2] * Z[2]) * im;
    this.telem.latG += (aLat / G - this.telem.latG) * 0.05; this.telem.lonG += (aLon / G - this.telem.lonG) * 0.05;
    for (let k = 0; k < 3; k++) v[k] += F[k] * im * dt;
    const I = this.I, wl = [V.dot(w, X), V.dot(w, Y), V.dot(w, Z)], ml = [V.dot(M, X), V.dot(M, Y), V.dot(M, Z)];
    ml[0] -= (I[2] - I[1]) * wl[1] * wl[2]; ml[1] -= (I[0] - I[2]) * wl[0] * wl[2]; ml[2] -= (I[1] - I[0]) * wl[0] * wl[1];
    for (let k = 0; k < 3; k++) wl[k] = (wl[k] + ml[k] / I[k] * dt) * (1 - dt * (ground ? 0.12 : 0.25));
    for (let k = 0; k < 3; k++) w[k] = clamp(X[k] * wl[0] + Y[k] * wl[1] + Z[k] * wl[2], -14, 14);
    if (this.hold) { v[0] = v[2] = 0; w[1] = 0; }
    for (let k = 0; k < 3; k++) pos[k] += v[k] * dt;
    Q.spin(this.q, w, dt); Q.axes(this.q, X, Y, Z);
    this.airT = ground ? 0 : this.airT + dt;
    this.collide(dt); D.step(dt, sp, this.thr, this.rpm / S.red);
    this.upside = Y[1] < 0.25 ? this.upside + dt : 0; this.scrape *= 1 - dt * 8;
    /* Schubknallen */
    if (this.thr < 0.15 && this._pt > 0.6 && this.rpm > S.red * 0.62) this.pop = 0.5; this._pt = lerp(this._pt || 0, this.thr, dt * 9);
    if (this.pop > 0) { const o = this.pop; this.pop -= dt; if (Math.random() < dt * 11) this.events.push({ k: 'pop' }); }
  }
  tyMix(sf) { const o = this.ty.on, r = this.stage.rally; return sf.mA * o[r.surf] + sf.mB * (r.alt ? o[r.alt] : 1) + sf.mO * o[r.off]; }

  impulse(rx, ry, rz, nx, ny, nz, e, mu, hard, brkV) {
    /* Stoß gegen ruhendes Hindernis, liefert die Geschwindigkeitsänderung */
    const v = this.v, w = this.w, vx = v[0] + w[1] * rz - w[2] * ry, vy = v[1] + w[2] * rx - w[0] * rz, vz = v[2] + w[0] * ry - w[1] * rx, vn = vx * nx + vy * ny + vz * nz;
    if (vn >= 0) return 0;
    const inv = (ax, ay, az) => { const cx = ry * az - rz * ay, cy = rz * ax - rx * az, cz = rx * ay - ry * ax, a = cx * this.X[0] + cy * this.X[1] + cz * this.X[2], b = cx * this.Y[0] + cy * this.Y[1] + cz * this.Y[2], c = cx * this.Z[0] + cy * this.Z[1] + cz * this.Z[2]; return 1 / this.m + a * a / this.I[0] + b * b / this.I[1] + c * c / this.I[2]; };
    const ap = (jx, jy, jz) => { v[0] += jx / this.m; v[1] += jy / this.m; v[2] += jz / this.m; const cx = ry * jz - rz * jy, cy = rz * jx - rx * jz, cz = rx * jy - ry * jx, X = this.X, Y = this.Y, Z = this.Z, a = (cx * X[0] + cy * X[1] + cz * X[2]) / this.I[0], b = (cx * Y[0] + cy * Y[1] + cz * Y[2]) / this.I[1], c = (cx * Z[0] + cy * Z[1] + cz * Z[2]) / this.I[2]; w[0] += X[0] * a + Y[0] * b + Z[0] * c; w[1] += X[1] * a + Y[1] * b + Z[1] * c; w[2] += X[2] * a + Y[2] * b + Z[2] * c; };
    let j = -(1 + e) * vn / inv(nx, ny, nz); if (brkV) j = Math.min(j, brkV * this.m);
    ap(nx * j, ny * j, nz * j);
    let tx = vx - vn * nx, ty = vy - vn * ny, tz = vz - vn * nz; const tl = Math.hypot(tx, ty, tz);
    if (tl > 0.02) { tx /= tl; ty /= tl; tz /= tl; const jt = Math.min(mu * j, tl / inv(tx, ty, tz)); ap(-tx * jt, -ty * jt, -tz * jt); this.scrape = Math.max(this.scrape, Math.min(1, tl * 0.06 * Math.min(1, j / this.m * 6))); }
    return j / this.m;
  }
  hit(rx, ry, rz, nx, ny, nz, dv, hard, kind) {
    const X = this.X, Y = this.Y, Z = this.Z, p = [rx * X[0] + ry * X[1] + rz * X[2], rx * Y[0] + ry * Y[1] + rz * Y[2] + this.cgH, rx * Z[0] + ry * Z[1] + rz * Z[2]], n = [nx * X[0] + ny * X[1] + nz * X[2], nx * Y[0] + ny * Y[1] + nz * Y[2], nx * Z[0] + ny * Z[1] + nz * Z[2]];
    const out = this.dmg.impact(p, n, dv, hard);
    this.events.push({ k: 'hit', p, n, dv, hard, kind, out, w: [this.pos[0] + rx, this.pos[1] + ry, this.pos[2] + rz] });
  }
  collide(dt) {
    const st = this.stage, pos = this.pos, X = this.X, Y = this.Y, Z = this.Z, S = this.spec, P2 = this._p3 || (this._p3 = {});
    /* Blech gegen Boden, reihum getestet */
    const low = Y[1] < 0.8 || this.wh.some(w => w.comp > S.travel - 0.02) || this.dmg.wheelOff.some(Boolean) || (this._gc = ((this._gc || 0) + 1) % 4) === 0;
    if (low) for (let q = 0; q < this.hull.length; q++) {
      const h = this.hull[q], rx = X[0] * h[0] + Y[0] * h[1] + Z[0] * h[2], ry = X[1] * h[0] + Y[1] * h[1] + Z[1] * h[2], rz = X[2] * h[0] + Y[2] * h[1] + Z[2] * h[2], x = pos[0] + rx, y = pos[1] + ry, z = pos[2] + rz;
      st.project(x, z, this.p.i, P2); const g = st.soil(x, z, P2), soft = st.theme === 'schnee' && Math.abs(P2.d) > st.hw[P2.i], d = g - y - (soft ? 0.12 : 0); if (d <= 0) { this.touch[q] = Math.max(0, this.touch[q] - dt * 4); continue; }
      const e = 0.4, yx = st.soil(x + e, z, st.project(x + e, z, P2.i, this._p2)), yz = st.soil(x, z + e, st.project(x, z + e, P2.i, this._p2)); let nx = -(yx - g) / e, ny = 1, nz = -(yz - g) / e; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
      const dv = this.impulse(rx, ry, rz, nx, ny, nz, 0.05, soft ? 0.22 : 0.45, 1);
      const c = Math.min(0.12, d) * 0.35; pos[0] += nx * c; pos[1] += ny * c; pos[2] += nz * c;
      if (dv > (soft ? 1.8 : 0.9) && this.touch[q] <= 0) { this.touch[q] = 1; this.hit(rx, ry, rz, nx, ny, nz, dv * (soft ? 0.45 : 0.9), soft ? 0.25 : 0.6, 'boden'); }
      else if (dv > 0.02) this.touch[q] = Math.max(this.touch[q], 0.3);
    }
    /* Hindernisse */
    const kx = Math.floor(pos[0] / 12), kz = Math.floor(pos[2] / 12), hw = S.W / 2, hl = S.L / 2;
    const seen = this._seen || (this._seen = new Set()); seen.clear();
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const l = st.col.get((kx + a) * 100003 + kz + b); if (!l) continue;
      for (const o of l) {
        if (o.gone || seen.has(o)) continue; seen.add(o);
        if (pos[1] - this.cgH > o.y + o.h || pos[1] + 0.9 < o.y) continue;
        if (o.t === 'c') this.hitCircle(o, hw, hl); else this.hitSeg(o, hw, hl);
      }
    }
  }
  hitCircle(o, hw, hl) {
    const X = this.X, Z = this.Z, dx = o.x - this.pos[0], dz = o.z - this.pos[2]; if (dx * dx + dz * dz > (hl + o.r + 0.5) ** 2) return;
    const xl = Math.hypot(X[0], X[2]) || 1, zl = Math.hypot(Z[0], Z[2]) || 1, ax = X[0] / xl, az = X[2] / xl, bx = Z[0] / zl, bz = Z[2] / zl, lx = dx * ax + dz * az, lz = dx * bx + dz * bz;
    const cx = clamp(lx, -hw, hw), cz = clamp(lz, -hl, hl); let nx = cx - lx, nz = cz - lz, d = Math.hypot(nx, nz), pen;
    if (d > o.r) return;
    if (d > 1e-4) { nx /= d; nz /= d; pen = o.r - d; }
    else { const px = hw - Math.abs(lx), pz = hl - Math.abs(lz); if (px < pz) { nx = -Math.sign(lx || 1); nz = 0; pen = px + o.r; } else { nx = 0; nz = -Math.sign(lz || 1); pen = pz + o.r; } }
    const N = [nx * ax + nz * bx, 0, nx * az + nz * bz], px = cx * ax + cz * bx, pz = cx * az + cz * bz, py = clamp(o.y + Math.min(o.h * 0.5, 0.55) - this.pos[1], -0.35, 0.35);
    const vn = this.v[0] * N[0] + this.v[2] * N[2];
    if (o.brk) { const dv = this.impulse(px, py, pz, N[0], 0, N[2], 0, 0.2, o.hard, o.brk); if (Math.abs(vn) > 1.2) { o.gone = true; this.events.push({ k: 'break', o, v: [this.v[0], this.v[1], this.v[2]] }); } if (dv > 0.15) this.hit(px, py, pz, N[0], 0, N[2], Math.min(dv, o.brk) * 1.0 + 0.7, o.hard, o.p?.type); return; }
    this.pos[0] += N[0] * pen; this.pos[2] += N[2] * pen;
    const dv = this.impulse(px, py, pz, N[0], 0.0, N[2], 0.12, 0.35, o.hard); if (dv > 0.9) this.hit(px, py, pz, N[0], 0, N[2], dv, o.hard, o.p?.type || 'pfosten');
  }
  hitSeg(o, hw, hl) {
    /* vier Ecken und die Seitenmitten gegen das Wandstück */
    let ex = o.bx - o.ax, ez = o.bz - o.az; const L = Math.hypot(ex, ez) || 1; ex /= L; ez /= L; let nx = ez, nz = -ex;
    const cx = this.pos[0] - o.ax, cz = this.pos[2] - o.az, sd = cx * nx + cz * nz; if (Math.abs(sd) > hl + 0.6) return; const al = cx * ex + cz * ez; if (al < -hl - 0.5 || al > L + hl + 0.5) return;
    if (sd < 0) { nx = -nx; nz = -nz; }
    const X = this.X, Z = this.Z; let best = 0, bq = null;
    for (const [a, b] of [[hw, hl], [-hw, hl], [hw, -hl], [-hw, -hl], [hw, 0], [-hw, 0], [0, hl], [0, -hl]]) {
      const rx = X[0] * a + Z[0] * b, rz = X[2] * a + Z[2] * b, px = cx + rx, pz = cz + rz, u = px * ex + pz * ez; if (u < -0.02 || u > L + 0.02) continue;
      const d = 0.16 - (px * nx + pz * nz); if (d > best && d < 1.6) { best = d; bq = [rx, rz]; }
    }
    if (!bq) return;
    const py = clamp(o.y + 0.45 - this.pos[1], -0.3, 0.3);
    if (o.brk) { const vn = this.v[0] * nx + this.v[2] * nz; this.impulse(bq[0], py, bq[1], nx, 0, nz, 0, 0.2, o.hard, o.brk); if (vn < -1) { o.gone = true; this.events.push({ k: 'break', o, v: [this.v[0], this.v[1], this.v[2]] }); this.hit(bq[0], py, bq[1], nx, 0, nz, 1.6, 0.3, 'zaun'); } return; }
    this.pos[0] += nx * best * 0.8; this.pos[2] += nz * best * 0.8;
    const dv = this.impulse(bq[0], py, bq[1], nx, 0, nz, 0.10, 0.28, o.hard); if (dv > 0.9) this.hit(bq[0], py, bq[1], nx, 0, nz, dv, o.hard, o.w?.kind || 'wand');
  }
}
const off_ = (D, i) => D.wheelOff[i];
function lockDiff(wh, a, b) { let x = 0, y = 0; for (const i of a) x += wh[i].om; for (const i of b) y += wh[i].om; return x / a.length - y / b.length; }
function solve4(A, b) {
  for (let c = 0; c < 4; c++) {
    let p = c; for (let r = c + 1; r < 4; r++) if (Math.abs(A[r * 4 + c]) > Math.abs(A[p * 4 + c])) p = r;
    if (p !== c) { for (let k = 0; k < 4; k++) { const t = A[c * 4 + k]; A[c * 4 + k] = A[p * 4 + k]; A[p * 4 + k] = t; } const t = b[c]; b[c] = b[p]; b[p] = t; }
    const d = A[c * 4 + c] || 1e-9; for (let r = c + 1; r < 4; r++) { const f = A[r * 4 + c] / d; if (!f) continue; for (let k = c; k < 4; k++) A[r * 4 + k] -= f * A[c * 4 + k]; b[r] -= f * b[c]; }
  }
  for (let r = 3; r >= 0; r--) { let s = b[r]; for (let k = r + 1; k < 4; k++) s -= A[r * 4 + k] * b[k]; b[r] = s / (A[r * 4 + r] || 1e-9); }
}

/* Fahrer für Vorführung, Wiederholung und Tests */
export class Pilot {
  constructor(veh, prof, skill = 0.9) { this.v = veh; this.prof = prof; this.k = skill; this.inp = { steer: 0, throttle: 0, brake: 0, hand: 0, analog: true }; }
  drive() {
    const c = this.v, st = c.stage, sp = Math.max(0, c.speed()), s = c.p.s, ci = q => clamp(Math.round(q), 0, st.n - 1);
    const hd = Math.atan2(c.Z[0], c.Z[2]), sl = V.dot(c.v, c.X), beta = sp > 4 ? Math.atan2(sl, sp) : 0, ia = ci(s + 2 + sp * 0.32);
    let kf = 0; for (let j = 0; j < 5; j++) kf += st.k[ci(s + 1 + sp * (0.12 + j * 0.09))] / 5;
    /* leicht kurveninnen bleiben */
    const inn = clamp(kf * 38, -1, 1) * (st.hw[ia] - 1.35) * 0.55, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
    const he = wrap(st.h[ia] - hd - beta * 0.75), le = clamp(inn - c.p.d, -3, 3), wy = V.dot(c.w, c.Y);
    const ff = Math.atan(c.spec.wb * kf) + kf * sp * sp * 0.0042, str = ff + he * 0.85 + Math.atan(le * 0.55 / (2.5 + sp * 0.55)) - (wy - kf * sp) * 0.07;
    let vt = Infinity; for (let j = 0; j < 8; j++) vt = Math.min(vt, this.prof.v[ci(s + sp * 0.10 * j + 1)] * this.k);
    vt = Math.max(vt, 5); const e = vt - sp, I = this.inp, off = Math.abs(c.p.d) > st.hw[c.p.i] - 0.7; I.steer = clamp(str / c.spec.steer, -1, 1); const ab = Math.abs(beta);
    I.throttle = c.airT > 0.05 ? 0.4 : sat(e * 0.5 + 0.12) * (ab > 0.35 ? 0.5 : 1) * (off ? 0.55 : 1); { let q = 0; for (let j = 0; j < 4; j++) if (c.spec.drive[j < 2 ? 'f' : 'r'] > 0.1) q = Math.max(q, Math.abs(c.wh[j].kap) / 0.2); const lim = c.spec.drive.f === 0 ? 1.0 : 1.7; I.throttle *= clamp(1 - (q - lim) * 0.5, sp < 6 ? 0.45 : 0.2, 1); if (c.spec.drive.f === 0) I.throttle *= 1 - 0.55 * smooth(0.15, 0.5, ab); }
    I.brake = e < -0.6 ? sat(-e * 0.30) : 0; I.hand = 0; return I;
  }
}
