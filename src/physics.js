import { V, Q, clamp, lerp, sat, smooth } from './util.js';
import { TYRES } from './rallies.js';
import { Damage } from './damage.js';
import { LAENGS, PROFIL, STEIFE_X, mische, passend, rauhAt, spurVon, spurZelle, steifeY, wasserkeil, zSpitze } from './reifen.js';
import { rampe, technik } from './technik.js';
import { haende, lenken, pedale } from './fahrer.js';

/* Fahrdynamik.
   Aufbau als starrer Körper mit sechs Freiheitsgraden, dazu vier Räder mit eigener Masse, die senkrecht zum Aufbau schwingen
   und sich drehen, und die Kurbelwelle. Der Reifen trägt als Feder mit Felgenanschlag, seine Kräfte laufen über die
   Verformung der Karkasse verzögert ein und halten das Auto auch im Stand am Hang.
   Motor, Kupplung, Sperren und Bremsen sind Reibelemente mit Haften und Gleiten und werden je Schritt gemeinsam gelöst. */
const G = 9.81, DT = 1 / 240, RHO = 1.2, U = 9.5493;

export class Vehicle {
  constructor(spec, stage, opt = {}) {
    this.spec = spec; this.stage = stage;
    this.setup = Object.assign({ tyre: 'schotter', spring: 0, ride: 0, gear: 0, brake: 0, diff: 0 }, opt.setup);
    this.dmg = opt.damage || new Damage(spec);
    this.assist = opt.assist ?? 0.55; this.auto = opt.auto ?? true;
    this.pos = [0, 0, 0]; this.q = [0, 0, 0, 1]; this.v = [0, 0, 0]; this.w = [0, 0, 0];
    this.X = [1, 0, 0]; this.Y = [0, 1, 0]; this.Z = [0, 0, 1];
    const S = spec, T = (this.T = technik(S)), m = S.mass, st = this.setup, r = stage.rally;
    const a = (this.a = S.wb * (1 - S.cgF)), b = (this.b = S.wb * S.cgF);
    this.m = m; this.ms = m - 2 * (T.u[0] + T.u[1]);
    /* Trägheiten um Quer-, Hoch- und Längsachse; die senkrecht beweglichen Räder zählen beim Nicken und Wanken nicht zum Aufbau */
    this.I = [0.823 * m * (S.L * S.L + S.H * S.H) / 12 - 2 * (T.u[0] * a * a + T.u[1] * b * b), 0.852 * m * (S.L * S.L + S.W * S.W) / 12 * T.iz, 0.757 * m * (S.W * S.W + S.H * S.H) / 12 - (T.u[0] + T.u[1]) * S.tr * S.tr / 2];
    this.ty = TYRES[st.tyre]; this.prof = PROFIL[st.tyre] || PROFIL.schotter;
    this.B = [passend(r.surf, st.tyre), passend(r.alt || r.surf, st.tyre), passend(r.off, st.tyre)];
    this.rideH = 0.17 + st.ride * 0.018; this.cgH = S.cgH + st.ride * 0.018;
    const kS = 1 + st.spring * 0.13, luft = stage.theme === 'schnee' ? -4 : 18; this.luft = luft;
    this.wh = [];
    for (let i = 0; i < 4; i++) {
      const fr = i < 2 ? 0 : 1, stat = m * G * (fr ? a : b) / S.wb / 2, k = S.spring[fr] * kS, u = T.u[fr], kt = 196000 * T.b[fr] * (S.wr / 0.31) * this.prof.kz, sag = (stat - u * G) / k, dst = stat / kt;
      this.wh.push({
        x: (i % 2 ? -1 : 1) * S.tr / 2, z: fr ? -b : a, cg: T.cg[fr] * 2 / S.tr, c0: fr && T.starr ? 0 : 0.023, k, c: S.damp[fr] * Math.sqrt(kS), sag, u, kt, dst, top: S.wr - dst - this.cgH - sag, iw: 1.15 * T.b[fr] * Math.pow(S.wr / 0.31, 3.5), n0: 4200 * T.b[fr] * S.wr / 0.31,
        om: 0, rot: 0, comp: sag, cv: 0, load: stat, defl: dst, slip: 0, slipV: 0, kap: 0, alp: 0, ks: 0, ts: 0, fx: 0, fy: 0, on: true, steer: 0, temp: 80, tt: this.prof.topt * 0.35 + 14 + luft * 0.4, dreck: 0,
        R: S.wr, vl: 0, vs: 0, sp: 0.2, surf: {}, o: {}, p: { i: -1, t: 0, s: 0, d: 0 }, y: 0, n: [0, 1, 0], F: [0, 0, 1], S: [1, 0, 0], r: [0, 0, 0], rl: [0, 0, 0], c3: [0, 0, 0], bot: 0, tb: 0,
      });
    }
    this.rpm = S.idle; this.gear = 1; this.shiftT = 0; this.nextGear = 1; this.boost = 0; this.kup = 0; this.thr = 0; this.brk = 0; this.hb = 0; this.hebel = 1; this.b0 = this.bv = 0; this.steer = 0; this.steerIn = 0; this.fg = 1; this.fb = 0.96; this.Td = 0; this.mz = 0; this.haft = 0.8; this.lose = 0.5; this.gef = [1.4, 1.4]; this.dreh = 0;
    this.p = { i: -1, t: 0, s: 0, d: 0 }; this.surf = {}; this.events = []; this.t = 0; this.acc = 0; this.hold = true; this.airT = 0; this.cut = 0; this.pop = 0; this.scrape = 0; this.upside = 0;
    this.fin = S.final * (1 - st.gear * 0.05); this.tmax = Math.max(...S.torque.map(t => t[1])); this.je = T.je;
    /* Bremsbalance: auf Asphalt so, dass bei voller Verzögerung vorne und hinten zugleich ans Limit kommen, sonst Schottereinstellung */
    this.bb = clamp((st.tyre === 'asphalt' ? this.b / S.wb + 1.12 * this.cgH / S.wb + [0.015, -0.01, 0][+(S.drive.f > 0) + (S.drive.f > 0 && S.drive.r > 0)] : T.bb + (st.tyre === 'spikes' ? -0.03 : 0)) + st.brake * 0.025, 0.4, 0.8);
    this.hull = []; const L = S.L / 2, W = S.W / 2 - 0.04, H = S.H - this.cgH, B = 0.20 - this.cgH;
    for (const z of [L - 0.06, -L + 0.06]) for (const x of [W - 0.08, -W + 0.08]) { this.hull.push([x, B + 0.05, z]); this.hull.push([x, 0.62 - this.cgH, z]); }
    for (const x of [W, -W]) for (const z of [0.0, 0.62, -0.62]) this.hull.push([x, B, z]);
    for (const x of [0.54, -0.54]) for (const z of [0.25, -0.75]) this.hull.push([x, H, z]);
    for (const x of [W - 0.05, -W + 0.05]) this.hull.push([x, 0.92 - this.cgH, 0]);
    this.touch = new Float32Array(this.hull.length);
    this.telem = { latG: 0, lonG: 0 };
    this.E = new Kopplung();
  }
  ruhe() { for (const W of this.wh) { W.om = 0; W.ks = W.ts = 0; W.fx = W.fy = 0; W.cv = 0; W.comp = W.sag; W.defl = W.dst; } this.v.fill(0); this.w.fill(0); this.rpm = this.spec.idle; this.gear = 1; this.zurueck = false; this.shiftT = 0; this.kup = 0; this.Td = 0; this.upside = 0; this.steer = 0; this.steerIn = 0; this.fg = this.fb = 1; }
  place(s, lat = 0) {
    const st = this.stage, i = clamp(Math.round(s), 0, st.n - 1), h = st.h[i];
    const x = st.x[i] + Math.cos(h) * lat, z = st.z[i] - Math.sin(h) * lat;
    const sl = Math.atan(st.g[i]);
    const F = [Math.sin(h) * Math.cos(sl), Math.sin(sl), Math.cos(h) * Math.cos(sl)], X = [Math.cos(h), 0, -Math.sin(h)], Y = [0, 0, 0]; V.cross(Y, F, X);
    Q.fromBasis(this.q, X, Y, F); Q.axes(this.q, this.X, this.Y, this.Z);
    const p = {}; st.project(x, z, i, p);
    this.pos[0] = x; this.pos[2] = z; this.pos[1] = st.heightP(x, z, p) + this.cgH + 0.01;
    this.ruhe(); for (const w of this.wh) w.p.i = i; this.p.i = i;
    st.project(x, z, i, this.p);
  }
  /* an Ort und Stelle wieder auf die Räder stellen */
  flip() { const st = this.stage, h = Math.atan2(this.Z[0], this.Z[2]) || 0, F = [Math.sin(h), 0, Math.cos(h)], X = [Math.cos(h), 0, -Math.sin(h)]; Q.fromBasis(this.q, X, [0, 1, 0], F); Q.axes(this.q, this.X, this.Y, this.Z); this.pos[1] = Math.max(...[-1.6, 0, 1.6].map(a => st.height(this.pos[0] + F[0] * a, this.pos[2] + F[2] * a, this.p.i))) + this.cgH + 0.25; this.ruhe(); }
  speed() { return V.dot(this.v, this.Z); }

  torqueAt(rpm) { const T = this.spec.torque; if (rpm <= T[0][0]) return T[0][1] * sat(rpm / T[0][0]); for (let i = 1; i < T.length; i++) if (rpm < T[i][0]) return lerp(T[i - 1][1], T[i][1], (rpm - T[i - 1][0]) / (T[i][0] - T[i - 1][0])); return 0; }

  shift(d) { if (this.shiftT > 0) return; this.zurueck = false; const n = clamp(this.gear + d, -1, this.spec.gears.length); if (n === this.gear) return; if (n === -1 && this.speed() > 3) return; const g = this.dmg.p.getriebe; if (g > 0.4 && Math.random() < (g - 0.4) * 0.5) { this.events.push({ k: 'grind' }); this.shiftT = 0.25; this.nextGear = this.gear; return; } this.nextGear = n; this.shiftT = this.spec.shift * (1 + g * 4); this.events.push({ k: 'shift', d }); }
  ratio(g = this.gear) { return g === 0 ? 0 : (g < 0 ? -this.spec.gears[0] * 1.05 : this.spec.gears[g - 1]) * this.fin; }

  update(dt, inp) {
    this.acc += Math.min(dt, 0.1); let k = 0;
    while (this.acc >= DT && k < 30) { this.step(DT, inp); this.acc -= DT; k++; }
    if (k === 30) this.acc = 0;
  }

  /* Hände und Füße des Fahrers. inp.hilf: wie weit der rechte Fuß Schlupf selbst ausregelt, inp.direkt: Lenkwinkel ohne Umrechnung */
  control(dt, inp) {
    const S = this.spec, D = this.dmg, v = this.speed(), sp = Math.hypot(this.v[0], this.v[2]), hilf = inp.hilf ?? this.assist, frei = inp.analog && !inp.direkt; /* frei: Stick und Trigger, Gas dosiert man dort selbst besser */
    let thr = inp.throttle, brk = inp.brake;
    /* Rückwärtsgang auf eigener Taste, er geht erst fast im Stand hinein. Die Bremse bremst nur */
    const rk = inp.rueck || 0;
    if (rk > 0.3 && thr < 0.1) {
      if (this.gear >= 0) { if (v < 1.2 && !this.hold) { this.revT = (this.revT || 0) + dt; if (this.revT > 0.12) { this.gear = -1; this.shiftT = 0; this.zurueck = true; this.revT = 0; this.events.push({ k: 'shift', d: -1 }); } } else this.revT = 0; }
      else thr = rk;
    } else { this.revT = 0; if (this.gear < 0 && (this.auto || this.zurueck) && thr > 0.2) { if (v > -1.2) { this.gear = 1; this.zurueck = false; } else { brk = Math.max(brk, thr); thr = 0; } } }
    this.hilf = hilf; const vx = V.dot(this.v, this.X), wy = V.dot(this.w, this.Y), beta = sp > 3 && v > 1 ? Math.atan2(vx, v) : 0;
    /* Gasfuß: bei durchdrehenden Rädern lupfen, bei Heckantrieb auch im tiefen Drift */
    if (hilf > 0 && this.gear !== 0) {
      const rad = 1.25 + 1.5 * (1 - hilf), quer = inp.direkt ? sat(Math.abs(this.telem.latG) / this.haft * 1.4) : Math.abs(this.steerIn), gerade = this.lose * (1 - quer); let q = 0, b = 0, m = 9, su = 0, sn = 0;
      for (let i = 0; i < 4; i++) {
        const W = this.wh[i]; if (!W.on) continue;
        if (S.drive[i < 2 ? 'f' : 'r'] > 0.1) { const y = Math.abs(W.ts) / W.sp, k = 1 / W.sp / Math.sqrt(Math.max(0.12, 1 - y * y / (rad * rad))), u = Math.abs(W.ks) * k, z = Math.max(0, Math.abs(W.ks) - 0.5 / Math.max(2, sp)) * k; q = Math.max(q, u); m = Math.min(m, z); su += z * W.load; sn += W.load; }
        b = Math.max(b, -W.ks / (W.sp * (i < 2 ? 1.25 : lerp(1, 3, gerade))));
      }
      /* im Schritttempo darf ein entlastetes Rad durchdrehen, solange das andere noch zieht */
      if (sn > 0 && sp < 9) q = lerp(Math.min(q, (m + su / sn) / 2), q, smooth(5, 9, sp));
      /* wer lenkt, braucht den Griff für die Kurve */
      const ziel = (S.drive.f === 0 ? 1.0 - 0.45 * smooth(0.12, 0.5, Math.abs(beta)) : 1.25) * (inp.direkt ? 1 : 1 - 0.68 * Math.abs(this.steerIn) * smooth(5, 12, sp));
      this.fg = clamp(this.fg + clamp((ziel - q) * 7, -7, 2.4) * dt, 0.15, 1);
      const w = smooth(0.3, 2, sp); thr *= 1 - hilf * (frei ? 0.5 : 1) * w * (1 - this.fg);
      /* Bremsfuß: gleich so viel Druck, wie die Reifen tragen, dann am Schlupf nachgefühlt; auf losem Grund bremsen fast blockierte Räder am besten;
         wer dabei lenkt, lässt vorne Griff für die Kurve übrig */
      const db = lerp(1, 2.4, gerade) * (1 - 0.35 * quer) - b, p0 = LAENGS * this.haft * this.m * G * S.wr / (2 * (S.brake[0] + S.brake[1]));
      this.fb = brk < 0.05 ? 0.96 : clamp(this.fb + clamp(db * 3, -4, 1.6) * dt, 0.35, 1.6); if (v > 0) brk = lerp(brk, Math.min(brk, p0 * (this.fb + clamp(db, -0.8, 0.2) * 0.5)), Math.min(1, hilf * 1.35) * w);
    }
    this.thr += clamp(thr - this.thr, -dt * 9, dt * 6); this.brk += clamp(brk - this.brk, -dt * 12, dt * 8); this.hb += clamp(inp.hand - this.hb, -dt * 12, dt * (inp.analog ? 12 : 7));
    /* Lenkung. Das Rad dreht sich von selbst in die Rutschrichtung der Hinterachse, die Hand gibt den Schräglauf vorne dazu */
    const max = S.steer; let lim;
    if (inp.direkt) lim = max;
    else if (!inp.analog) lim = Math.min(max, S.wb * this.haft * G / Math.max(sp * sp, 1) + lerp(0.09, 0.17, this.lose));
    else lim = lerp(lerp(max, max * 0.62, smooth(8, 42, sp)), Math.min(max, S.wb * this.haft * G / Math.max(sp * sp, 1) + lerp(0.09, 0.17, this.lose)), Math.max(smooth(0.05, 0.4, this.hb), smooth(0.10, 0.28, Math.abs(beta))) * this.assist);
    const heck = sp > 2 && v > 1 ? Math.atan2(vx - wy * this.b, v) : 0, selbst = inp.direkt ? 0 : clamp(heck, -0.6, 0.6) * this.assist * smooth(3, 9, sp);
    const rate = inp.analog ? 9 : (Math.abs(inp.steer) > Math.abs(this.steerIn) && inp.steer * this.steerIn >= 0 ? 2.7 : 7.5);
    this.steerIn += clamp(inp.steer - this.steerIn, -dt * rate, dt * rate);
    const pl = D.p.lenkung, play = pl > 0.2 ? Math.sin(this.t * 9 + this.pos[0]) * 0.025 * pl * sat(sp / 10) : 0;
    /* Fahrhilfe: die Taste sagt, wohin es gehen soll, die Hände erledigen das Gegenlenken */
    let soll = this.steerIn * lim + selbst;
    this.hebel = 1;
    if (!inp.direkt && this.assist > 0 && v > 2) {
      /* An der Handbremse kommt das Heck in Lenkrichtung, bei Tempo aber nur so weit, wie es ein Fahrer noch hält. Langsam, in der Kehre, darf das Auto ganz herum */
      const zug = smooth(0.05, 0.4, this.hb), e = Math.abs(this.steerIn), kehre = smooth(13, 8.5, sp), wild = zug * e * kehre, ab = Math.abs(beta), kann = smooth(0.2, lerp(0.9, 0.7, zug), this.assist);
      /* kommt das Auto quer genug, lässt er den Hebel rechtzeitig nach, damit die Hinterräder wieder führen */
      this.bv += ((beta - this.b0) / dt - this.bv) * Math.min(1, dt * 20); this.hebel = 1 - kann * (1 - kehre) * smooth(0.36, 0.56, Math.abs(beta + 0.2 * clamp(this.bv, -2, 2)));
      const h = (frei ? lerp(0.6, 1, Math.max(zug, smooth(0.10, 0.28, ab))) : 1) * kann * smooth(4, 9, v) * smooth(lerp(1.25, 1.55, zug), lerp(0.8, 1.25, zug), ab) * (1 - wild);
      const k = this.steerIn * Math.min(lerp(1.04, 0.78, this.lose) * this.haft * G / Math.max(sp * sp, 9) + 0.6 * zug / Math.max(sp, 4), max / S.wb);
      /* Taste losgelassen: das Auto wird wieder gerade gezogen */
      if (h > 0) soll = lerp(soll, haende(this, k, (0.06 + 0.14 * this.lose) * lerp(0.12, 1, e)), h);
    }
    this.b0 = beta;
    const target = clamp(soll * (1 - 0.35 * pl) + D.steerPull * 0.8 + play, -max, max), sr = 3.4 * (1 - 0.45 * pl);
    this.steer += clamp(target - this.steer, -dt * sr, dt * sr);
    /* Schalten */
    if (this.shiftT > 0) { this.shiftT -= dt; if (this.shiftT <= 0) this.gear = this.nextGear; }
    else if (this.auto && this.gear > 0) {
      const r = this.ratio(), vg = Math.max(v, 0) / S.wr * r * U;
      if ((this.rpm > S.red * 0.955 && vg > S.red * 0.76 || vg > S.red * 0.955) && this.gear < S.gears.length) this.shift(1);
      else if (this.gear > 1) { const lo = vg / S.gears[this.gear - 1] * S.gears[this.gear - 2]; if (lo < S.red * (this.thr > 0.6 ? 0.68 : this.brk > 0.3 ? 0.74 : 0.55)) this.shift(-1); }
    }
    const g = D.p.getriebe; if (g > 0.75 && this.gear > 1 && this.thr > 0.6 && Math.random() < dt * 0.25 * g) { this.gear = 0; this.nextGear = Math.max(1, this.lastGear || 1); this.shiftT = 0.5; this.events.push({ k: 'grind' }); }
    if (this.gear !== 0) this.lastGear = this.gear;
  }

  step(dt, inp) {
    const S = this.spec, T = this.T, D = this.dmg, st = this.stage, X = this.X, Y = this.Y, Z = this.Z, v = this.v, w = this.w, pos = this.pos, wh = this.wh, E = this.E;
    this.t += dt; this.control(dt, inp);
    st.project(pos[0], pos[2], this.p.i, this.p);
    /* freie Fahrt: nächstes Straßenstück neu suchen */
    if (this.free && Math.abs(this.p.d) > st.hw[this.p.i] + 3 && (this.rq = (this.rq || 0) + 1) % 30 === 0) { const j = st.nearest(pos[0], pos[2]), D = i => Math.hypot(st.x[i] - pos[0], st.z[i] - pos[2]); if (Math.abs(j - this.p.i) > 20 && D(j) < D(this.p.i) - 1.5) { st.project(pos[0], pos[2], j, this.p); for (const W of wh) W.p.i = this.p.i; } }
    const wx = V.dot(w, X), wy = V.dot(w, Y), wz = V.dot(w, Z), takt = (this.takt = (this.takt | 0) + 1), P2 = this._p2 || (this._p2 = {}), sw = this.steer + this.mz, schnee = st.wx?.snow || 0;
    let ground = 0;

    /* ---------- Räder: Boden, Reifenfeder, Radaufhängung, Schlupf ---------- */
    for (let i = 0; i < 4; i++) {
      const W = wh[i], ax = i >> 1, off = D.wheelOff[i], flat = D.tyre[i], n = W.n, hy = W.top + W.comp;
      const R = (W.R = off ? S.wr * 0.42 : S.wr - (flat >= 0.5 ? 0.035 * flat : 0));
      const hx = X[0] * W.x + Y[0] * hy + Z[0] * W.z, hh = X[1] * W.x + Y[1] * hy + Z[1] * W.z, hz = X[2] * W.x + Y[2] * hy + Z[2] * W.z, tx = pos[0] + hx, tz = pos[2] + hz;
      st.project(tx, tz, W.p.i < 0 ? this.p.i : W.p.i, W.p);
      const sf = W.surf, ys = st.soil(tx, tz, W.p);
      if (((takt + i) & 1) || W.p.i !== W.pi) {
        /* Belag und Neigung ändern sich langsam, jeder zweite Schritt genügt */
        W.pi = W.p.i; st.surfaceAt(W.p, sf); const e = 0.35;
        st.project(tx + e, tz, W.p.i, P2); const yx = st.soil(tx + e, tz, P2); st.project(tx, tz + e, W.p.i, P2); const yz = st.soil(tx, tz + e, P2);
        V.set(n, -(yx - ys) / e, 1, -(yz - ys) / e); V.norm(n, n); this.boden(W, dt * 2, schnee);
      }
      const o = W.o, y0 = ys + sf.rough * rauhAt(tx, tz), h = (pos[1] + hh - y0) * n[1], defl = R - h, yn = V.dot(Y, n);
      W.y = y0; W.on = defl > 0 && yn > 0.2;
      W.r[0] = hx - n[0] * h; W.r[1] = hh - n[1] * h; W.r[2] = hz - n[2] * h; W.c3[0] = pos[0] + W.r[0]; W.c3[1] = y0; W.c3[2] = pos[2] + W.r[2];
      /* Reifenfeder mit Durchschlag bis auf die Felge */
      let N = 0; const kt = flat >= 0.5 ? W.kt * 0.4 : W.kt;
      if (W.on) {
        const d = Math.min(defl, 0.16), rate = clamp(W.defl > 0 ? (defl - W.defl) / dt : -(v[0] + w[1] * hz - w[2] * hh) * n[0] - (v[1] + w[2] * hx - w[0] * hz + W.cv) * n[1] - (v[2] + w[0] * hh - w[1] * hx) * n[2], -7, 7), rim = d - (flat >= 0.5 ? 0.045 : 0.072) * R / 0.31;
        N = kt * d + 520 * rate; if (rim > 0) { N += rim * 1.1e6; if (rim > 0.012 && !W.rim && !off) { W.rim = 1; if (rate > 1.2 && Math.random() < (rim - 0.008) * 9 * (1.35 - this.ty.tough) * D.level) D.puncture(i, 0.6); } } else W.rim = 0;
        N = clamp(N, 0, 42000); ground++;
      }
      W.defl = defl; W.load = N;
      /* Feder, Zuganschlag, Druckanschlag, Dämpfer mit weicher werdender Kennlinie */
      const fd = D.p['fw' + i], c = W.comp, cv = W.cv, tr = S.travel, bs = c - (tr - 0.05), cd = W.c * (1 - 0.5 * fd) * (0.40 + 0.95 / (1 + Math.abs(cv) / 0.28)) * (cv > 0 ? 1 : 1.5) + (bs > 0 && cv > 0 ? bs * 9e4 : 0);
      let Fe = c > 0 ? W.k * (1 - 0.4 * fd) * c : 9e4 * c; if (bs > 0) { Fe += bs * 5e4 + bs * bs * 3.6e6; if (cv > 1.6 && !W.bot) { W.bot = 1; this.events.push({ k: 'bottom', i, v: cv }); } } else if (bs < -0.04) W.bot = 0;
      Fe += (i & 1 ? -1 : 1) * (wh[ax * 2].comp - wh[ax * 2 + 1].comp) * S.arb[ax];
      /* Lenker leiten einen Teil der Seiten- und Längskraft direkt in den Aufbau: Rollzentrum, Brems- und Anfahrnickausgleich */
      let Fj = (i & 1 ? 1 : -1) * W.fy * T.rz[ax] / (S.tr / 2) + (W.fx < 0 ? (ax ? 0.10 : -0.07) : ax ? 0.09 : -0.02) * W.fx;
      if (T.starr && ax) Fj += (i & 1 ? -1 : 1) * this.Td / this.fin / S.tr;
      Fe += Fj; const mc = this.ms / 4, cn = (cv + dt * ((N * yn - Fe) / W.u - Fe / mc)) / (1 + dt * cd * (1 / W.u + 1 / mc));
      W.fs = Fe + cd * cn;
      /* Radrichtung mit Ackermann, Vorspur und verbogener Aufhängung */
      let sa = ax ? (i & 1 ? 0.002 : -0.002) : sw; if (!ax && Math.abs(sa) > 0.02) { const Rr = S.wb / Math.tan(Math.abs(sa)); sa = Math.sign(sa) * Math.atan(S.wb / (Rr - W.x * Math.sign(sa) * 0.6)); } sa += D.toe[i] * D.p['fw' + i]; W.steer = sa;
      const cs = Math.cos(sa), sn = Math.sin(sa), f = W.F, s = W.S;
      f[0] = Z[0] * cs + X[0] * sn; f[1] = Z[1] * cs + X[1] * sn; f[2] = Z[2] * cs + X[2] * sn; const dn = V.dot(f, n); f[0] -= n[0] * dn; f[1] -= n[1] * dn; f[2] -= n[2] * dn; V.norm(f, f); V.cross(s, n, f);
      const r = W.r, ux = v[0] + w[1] * r[2] - w[2] * r[1], uy = v[1] + w[2] * r[0] - w[0] * r[2], uz = v[2] + w[0] * r[1] - w[1] * r[0], vl = (W.vl = ux * f[0] + uy * f[1] + uz * f[2]), vs = (W.vs = ux * s[0] + uy * s[1] + uz * s[2]);
      E.D[i] = 0; E.F[i] = 0; W.lx = W.ly = 0; W.rm = 0; W.ws = 0;
      if (!W.on) { const q = 1 - dt * 6; W.ks *= q; W.ts *= q; W.kap = W.alp = W.slip = W.slipV = 0; W.fy = 0; W.dk = 0; continue; }
      /* Schlupf läuft über die Reifenverformung ein (Einlauflänge rund ein Radradius) */
      const Re = (W.Re = R - defl * 0.33), om = off ? 0 : W.om, df = N / W.n0, vg = om * Re - vl, vT = Math.hypot(Math.max(Math.abs(vl), Math.abs(om * Re)), vs), weich = 1 - 0.55 * sat(W.slip), sy = Re * (0.35 + 0.65 * Math.min(df, 1.8)) * weich, sx = sy * 0.6, qx = 1 / (1 + dt * vT / sx), qy = 1 / (1 + dt * vT / sy);
      const ks = (W.ks + dt * vg / sx) * qx, ts = (W.ts - dt * vs / sy) * qy, dk = (dt * Re / sx) * qx, kd = 0.06 * (1 - smooth(0.4, 3, vT));
      W.ks = clamp(ks, -1.2, 1.2); W.ts = clamp(ts, -1.2, 1.2); W.dk = dk; W.slipV = Math.hypot(vg, vs);
      /* Sturz: statisch, aus Wanken und Einfedern, verbogen */
      const zu = W.cg * (c - W.sag), li = i & 1 ? 1 : -1, nei = clamp(V.dot(Y, s) + li * (W.c0 + D.camber[i] * 0.6 + zu), -0.5, 0.5);
      const kx = W.ks + kd * vg, ky = W.ts - kd * vs, zu2 = 0.85 * nei * (1 - 0.4 * o.lam);
      let mu = o.mu * (1 - 0.13 * (Math.min(df, 3) - 1) * (1 - 0.5 * o.lam)) * W.mf * (1 - 1.1 * nei * nei) * Math.max(0.72, 1 - o.vs * W.slipV), g = W.mf;
      if (flat >= 0.5) { const q = lerp(0.62, 0.42, flat); mu *= q; g *= q; } if (off) { mu = 0.35; g = 0.4; }
      const Kx = STEIFE_X * o.st, Ky = steifeY(Math.max(df, 0.05)) * o.st, zx = Kx * kx / LAENGS, zy = Ky * ky + zu2, z = Math.hypot(zx, zy) / mu + 1e-9, C = o.C, x = z / C, at = Math.atan(x), q = 1.9 * x - 0.9 * at, ph = C * Math.atan(q), sF = Math.sin(ph), tF = Math.max(0, Math.cos(ph)) * (1.9 - 0.9 / (1 + x * x)) / (1 + q * q);
      const sl = Math.hypot(kx, ky) + 1e-9, Q1 = o.q * sl, ex = Math.exp(-Math.min(Q1, 40)), sch = Q1 < 0.02 ? Q1 / 2 : 1 - (1 - ex) / Q1, tch = Q1 < 0.02 ? 0.5 : (1 - ex - Q1 * ex) / (Q1 * Q1), L = (o.ml * sch + o.pf * smooth(0.2, 0.9, sl)) * g, la = o.lam, cx = zx / (z * mu), cx2 = cx * cx;
      const Fh = (1 - la) * mu * sF * N, Fl = la * L * N;
      W.lx = Fh * cx * LAENGS + Fl * kx / sl; W.ly = Fh * zy / (z * mu) + Fl * ky / sl;
      E.F[i] = W.lx; E.D[i] = off ? 0 : N * ((1 - la) * Kx * (tF * cx2 + sF / z * (1 - cx2)) + la * g * o.ml * (tch * o.q * cx2 + sch / sl * (1 - cx2))) * (dk + kd * Re);
      W.kap = W.ks; W.alp = W.ts; W.slip = lerp(z / W.zp, sl / 0.2, la);
      /* Rollwiderstand am Rad, Walkarbeit im Boden, Furt */
      W.rm = (o.rr + (flat >= 0.5 ? 0.035 : 0) + sat(Math.abs(D.camber[i]) - 0.2) * 0.05) * N * Re * clamp(om * 2, -1, 1);
      W.ws = (off ? 0.3 : o.ws * (1 + 1.2 * sl) + sf.ford * 0.22 * sat(Math.abs(vl) / 8)) * N * clamp(vl * 2, -1, 1);
      /* Rückstellmoment aus Reifennachlauf und Nachlaufwinkel */
      W.mzr = -W.ly * (0.032 * Math.sqrt(Math.max(df, 0)) * Math.max(0, 1 - z / 3.2) + 0.026);
    }
    this.mz += (clamp((wh[0].on ? wh[0].mzr : 0) + (wh[1].on ? wh[1].mzr : 0) + (wh[0].fx - wh[1].fx) * -0.035, -700, 700) / 19000 - this.mz) * dt * 30;

    /* ---------- Antrieb und Bremsen ---------- */
    this.antrieb(dt);

    /* ---------- Kräfte am Aufbau, im Fahrzeugsystem ---------- */
    let FX = 0, FY = 0, FZ = 0, MX = 0, MY = 0, MZ = 0, dO = 0, sO = 0;
    for (let i = 0; i < 4; i++) {
      const W = wh[i], dom = E.u[i] - W.om; dO += W.iw * dom; W.om = clamp(E.u[i], -330, 330); if (D.wheelOff[i]) W.om = 0; W.rot += W.om * dt; sO += W.iw * W.om;
      FY += W.fs; MX -= W.z * W.fs; MZ += W.x * W.fs; W.ty = 0;
      if (!W.on) { W.fx = 0; continue; }
      const fx = W.lx + E.D[i] * dom; W.ks = clamp(W.ks + W.dk * dom, -1.2, 1.2); W.fx = fx; W.fy = W.ly; const n = W.n, a = W.F, b = W.S, N = W.load, fl = fx - W.ws, kx = n[0] * N + a[0] * fl + b[0] * W.fy, ky = n[1] * N + a[1] * fl + b[1] * W.fy, kz = n[2] * N + a[2] * fl + b[2] * W.fy;
      const tx = kx * X[0] + ky * X[1] + kz * X[2], ty = kx * Y[0] + ky * Y[1] + kz * Y[2], tz = kx * Z[0] + ky * Z[1] + kz * Z[2], r = W.r, rx = V.dot(r, X), ry = V.dot(r, Y), rz = V.dot(r, Z);
      FX += tx; FZ += tz; W.ty = ty; MX += ry * tz - (rz - W.z) * ty; MY += rz * tx - rx * tz; MZ += (rx - W.x) * ty - ry * tx;
      /* Lauffläche: Reibleistung heizt, Fahrtwind und Nässe kühlen */
      W.tt += ((Math.abs(fx * W.slipV * 0.6) + Math.abs(W.fy * W.vs)) * (1 - 0.85 * W.o.lam) / 11000 - (W.tt - this.luft) * (0.004 + Math.abs(W.vl) * 0.0007) * (1 + 1.5 * (W.surf.wet || 0))) * dt;
    }
    /* Drehmasse von Rädern und Motor stützt sich am Aufbau ab: im Sprung hebt Gas die Nase, Bremse senkt sie; dazu Kreiselmoment */
    MX -= dO / dt; MY -= wz * sO; MZ += wy * sO;
    const dw = E.u[4] - this.we, Le = this.je * E.u[4]; if (T.lage === 'q') MX -= this.je * dw / dt; else { MZ += this.je * dw / dt; MX += wy * Le; MY -= wx * Le; }
    this.we = E.u[4]; this.rpm = Math.max(0, this.we * U);
    /* Luft: Widerstand, Seitenkraft, Ab- und Auftrieb je Achse, Wind */
    const wi = this.wind, ax = v[0] - (wi ? wi[0] * 11 : 0), az = v[2] - (wi ? wi[1] * 11 : 0), lx = ax * X[0] + v[1] * X[1] + az * X[2], ly = ax * Y[0] + v[1] * Y[1] + az * Y[2], lz = ax * Z[0] + v[1] * Z[1] + az * Z[2], q = 0.5 * RHO * Math.hypot(lx, ly, lz), cl = T.cl, blech = 1 + 0.25 * D.p.blech;
    const FQ = -q * S.L * S.H * 0.8 * lx, FA = -q * T.cda * blech * lz, qd = lz > 0 ? 0.5 * RHO * lz * lz : 0, vf = qd * cl[0], hf = qd * cl[1] * (1 - 0.6 * D.p.blech);
    FX += FQ; FZ += FA; FY += -q * S.L * S.W * 1.1 * ly - vf - hf; MX += this.a * vf - this.b * hf + (S.H * 0.45 - this.cgH) * FA; MY += (0.16 - 0.35 * cl[1]) * FQ;

    /* ---------- Bewegung ---------- */
    const aX = FX / this.m, aY = FY / this.ms, aZ = FZ / this.m, I = this.I, sp = V.len(v);
    this.telem.latG += (aX / G - this.telem.latG) * 0.05; this.telem.lonG += (aZ / G - this.telem.lonG) * 0.05;
    for (let k = 0; k < 3; k++) v[k] += (X[k] * aX + Y[k] * aY + Z[k] * aZ) * dt; v[1] -= G * dt;
    /* was das Auto außer den Seitenkräften noch dreht oder gerade hält: Sperre, Bremsen, Hang */ this.dreh += (clamp(MY - (wh[0].fy + wh[1].fy) * this.a + (wh[2].fy + wh[3].fy) * this.b, -6000, 6000) - this.dreh) * dt * 9;
    const al = (MX - (I[2] - I[1]) * wy * wz) / I[0], am = (MY - (I[0] - I[2]) * wx * wz) / I[1], an = (MZ - (I[1] - I[0]) * wx * wy) / I[2], ld = 1 - dt * 0.05;
    const nx = clamp((wx + al * dt) * ld, -14, 14), ny = clamp((wy + am * dt) * ld, -14, 14), nz = clamp((wz + an * dt) * ld, -14, 14);
    for (let k = 0; k < 3; k++) w[k] = X[k] * nx + Y[k] * ny + Z[k] * nz;
    for (let i = 0; i < 4; i++) {
      const W = wh[i]; W.cv = clamp(W.cv + dt * ((W.ty - W.fs) / W.u - aY - an * W.x + al * W.z), -9, 9); W.comp += W.cv * dt;
      const hi = S.travel + 0.05; if (W.comp > hi) { W.comp = hi; W.cv = Math.min(W.cv, 0); } else if (W.comp < -0.05) { W.comp = -0.05; W.cv = Math.max(W.cv, 0); }
    }
    if (this.hold) { v[0] = v[2] = 0; w[1] = 0; for (const W of wh) W.ks = W.ts = 0; }
    for (let k = 0; k < 3; k++) pos[k] += v[k] * dt;
    Q.spin(this.q, w, dt); Q.axes(this.q, X, Y, Z);
    this.airT = ground ? 0 : this.airT + dt;
    this.collide(dt); D.step(dt, sp, this.thr, this.rpm / S.red);
    this.upside = Y[1] < 0.25 ? this.upside + dt : 0; this.scrape *= 1 - dt * 8;
    /* Schubknallen beim Lupfen: mit Umluftanlage kräftiger und länger, sonst nur kurz */
    this.popT = Math.max(0, (this.popT || 0) - dt); if (this.thr < 0.15 && this._pt > 0.6 && !this.popT && this.rpm > S.red * 0.62) { this.pop = 0.35 + 0.4 * T.als; this.popT = 1.6 - 0.6 * T.als; } this._pt = lerp(this._pt || 0, this.thr, dt * 9);
    if (this.pop > 0) { this.pop -= dt; if (Math.random() < dt * (12 + 10 * T.als)) this.events.push({ k: 'pop' }); }
  }

  /* Griff unter einem Rad: Belag, Spur, Schmutz, Temperatur, Wasserkeil */
  boden(W, dt, schnee) {
    const st = this.stage, sf = W.surf, hw = st.hw[W.p.i], a = Math.abs(W.p.d), sp = spurVon(st), z = spurZelle(st, W.p), o = W.o, P = this.prof;
    mische(o, this.B, sf, sat((a - hw * 0.62) / (hw * 0.4)), z < 0 ? 0 : sp.feger[z], (z < 0 ? 0 : sp.dreck[z]) * 0.7 + W.dreck * 0.6, P);
    const v = Math.abs(W.vl), k = v * dt;
    if (z >= 0 && W.on && k > 0) {
      if (sf.mA > 0.5) sp.feger[z] += (1 - sp.feger[z]) * k * (0.012 + 0.03 * sat(W.slipV / 7)); else if (sf.mB > 0.5 && W.dreck > 0.02) sp.dreck[z] += (1 - sp.dreck[z]) * W.dreck * k * 0.06;
    }
    if (sf.mO > 0.4) W.dreck = Math.min(1, W.dreck + k * 0.25); else W.dreck *= 1 - Math.min(0.5, k / (sf.mB > 0.5 ? 26 : 12));
    const i = this.wh.indexOf(W), kalt = clamp((W.tt - P.topt) / 45, -1, 1.4), keil = wasserkeil(sf.mB, sf.wet, v, P);
    W.mf = this.spec.grip * (1 - P.kt * kalt * kalt) * (1 - 0.18 * this.dmg.p['fw' + i]) * (1 - keil) * (1 - 0.07 * schnee);
    W.zp = zSpitze(o.C); W.sp = lerp(0.105, o.q > 14 ? 0.27 : 0.24, sat(o.lam * 1.8));
    if (i < 2) { this.haft += (lerp(o.mu, o.ml, o.lam) * W.mf - this.haft) * 0.05; this.lose += (sat(o.lam * 1.8) - this.lose) * 0.05; }
  }

  /* Motor, Lader, Kupplung, Getriebe, Differenziale und Bremsen in einem Gleichungssystem */
  antrieb(dt) {
    const S = this.spec, T = this.T, D = this.dmg, wh = this.wh, E = this.E, dr = S.drive, wf = dr.f / 2, wr = dr.r / 2, schalt = this.shiftT > 0, r = this.ratio(), hoch = this.nextGear > this.gear;
    this.we = this.rpm / U; const rpm = this.rpm, axO = (wh[0].om + wh[1].om) * wf + (wh[2].om + wh[3].om) * wr, wg = axO * r, pw = D.power(this.t);
    const start = lerp(S.idle * 1.25, S.red * (S.turbo ? 0.70 : 0.64) * (1 - 0.45 * D.p.motor), this.thr);
    if (rpm > S.red || this.hold && rpm > Math.max(S.idle * 1.2, start * 1.03)) this.cut = 0.03; if (this.cut > 0) this.cut -= dt;
    let gas = this.cut > 0 || schalt && hoch ? 0 : this.thr; if (this.hilf > 0 && Math.abs(this.gear) === 1 && Math.abs(wg) * U < rpm * 0.9) gas *= 1 - this.hilf * 0.85 * smooth(start * 1.02, start * 1.25, rpm);
    /* Ladedruck folgt dem Abgasstrom */
    if (S.turbo) { const n = rpm / S.red, tg = Math.max(sat((n - 0.22) / 0.33) * (0.12 + 0.88 * this.thr), T.als * smooth(0.40, 0.60, n)), tau = tg > this.boost ? T.lag * (0.35 + 0.65 * sat((0.95 - n) / 0.6)) : 0.22; this.boost += (tg - this.boost) * Math.min(1, dt / tau); }
    const bf = S.turbo ? lerp(0.42, 1, this.boost) * (1 - 0.45 * D.p.turbo) : 1, n3 = rpm / 1000, reib = (0.97 + 0.15 * n3 + 0.05 * n3 * n3) * 1e5 * T.hub * 1e-3 / 12.566, drossel = 0.65e5 * T.hub * 1e-3 / 12.566;
    let Te = (D.dead ? 0 : gas) * (pw * this.torqueAt(rpm) * bf + reib) - (reib + drossel * (1 - gas)) * (D.dead ? 2.5 : 1);
    if (rpm < S.idle && !D.dead) Te += Math.min(90, (S.idle - rpm) * 0.35);
    /* Zwischengas beim Zurückschalten */
    if (schalt && !hoch && this.nextGear > 0) { const z = Math.min(S.red, Math.abs(axO * this.ratio(this.nextGear)) * U); if (z > rpm) Te += (z - rpm) / U * this.je * 26; }
    /* Kupplung: beim Anfahren schleifend, Handbremse trennt */
    let e = 0; const gr = wg * U;
    if (!schalt && r !== 0 && !this.hold && !D.dead) { /* quält sich der Motor unter Vollgas weit unter seinem Drehmoment, lässt der Fahrer die Kupplung schleifen */
      const biss = Math.pow(sat((rpm - S.idle * 1.1) / (start * 1.12 - S.idle * 1.1)), 2.2), fest = smooth(S.idle * 0.7, S.idle * 1.25, gr) * (1 - smooth(0.4, 0.75, this.thr) * (Math.abs(this.gear) === 1 ? 1 : 0) * (1 - smooth(start * 0.46, start * 0.62, gr)));
      e = gr >= rpm * 0.97 ? Math.max(biss, fest) : Math.max(biss, smooth(0.86, 0.98, gr / Math.max(rpm, 1)) * fest); e *= 1 - smooth(0.25, 0.75, this.hb); }
    this.kup += clamp(e - this.kup, -dt * 45, dt * (T.sync ? 9 : 16)); this.clutch = this.kup;
    const A = E; A.n = 0; const eta = (dr.f && dr.r ? 0.87 : 0.90); let Tk = this.kup * this.tmax * 1.45 * (S.turbo ? lerp(0.7, 1, this.boost) : 1);
    /* unter der Anfahrdrehzahl bekommt die Kupplung nur einen Teil des Motormoments, sonst käme ein müder Motor nie auf Touren */
    if (Math.abs(this.gear) === 1 && Math.abs(wg) * U < rpm * 0.9) Tk = Math.min(Tk, Math.max(0, Te) * (lerp(0.5, 0.95, smooth(start * 0.5, start * 0.95, rpm)) + 4 * smooth(start * 0.95, start * 1.2, rpm)));
    /* Anfahren mit Gefühl: nur so viel Kupplung, wie die Antriebsräder übertragen können */
    if (this.hilf > 0 && Math.abs(this.gear) === 1) { const N = (dr.f ? wh[0].load + wh[1].load : 0) + (dr.r ? wh[2].load + wh[3].load : 0), zug = this.haft * N * S.wr / (Math.abs(r) * eta) * (1.22 + 0.06 * this.lose) * (1 - 0.5 * smooth(lerp(0.4, 1.5, this.lose), lerp(3, 7, this.lose), Math.abs(wg) * S.wr - Math.abs(this.speed()))); Tk = Math.min(Tk, zug * lerp(4, 1, smooth(0.2, 0.7, this.hilf)) * (1 + 3 * smooth(4, 10, Math.abs(wg) * S.wr))); }
    for (let i = 0; i < 4; i++) {
      const W = wh[i], heat = lerp(1, 0.5, sat((W.temp - 560) / 330)), S0 = S.brake[0] + S.brake[1]; let Tb = S0 * (i < 2 ? this.bb : 1 - this.bb) * this.brk * heat * (1 - 0.6 * D.p.bremsen); if (i > 1) Tb = Math.max(Tb, S.hb * this.hb * this.hebel); if (this.hold) Tb = 6000; if (D.wheelOff[i]) Tb = 0; W.tb = Tb;
      W.temp += (Math.min(Tb, 3000) * Math.abs(W.om) * sat(Math.abs(W.vl)) / 6200 - (W.temp - 20) * (0.010 + Math.abs(W.vl) * 0.0011)) * dt;
      const J = W.iw / dt, dq = E.D[i] * (W.Re || S.wr); A.a[i] = J + dq; A.b[i] = J * W.om - (W.on ? E.F[i] * W.Re + W.rm : 0) + dq * W.om; A.u[i] = W.om;
    }
    A.a[4] = this.je / dt; A.b[4] = this.je / dt * this.we + Te; A.u[4] = this.we;
    /* Reibelemente: Drehzahldifferenz g, Moment h, Haltemoment */
    if (Tk > 0.5) { const h = this.Td >= 0 ? eta : 1 / eta; A.add(0, 3e3, Tk, [-r * wf, -r * wf, -r * wr, -r * wr, 1], [-r * wf * h, -r * wf * h, -r * wr * h, -r * wr * h, 1]); }
    const zug = this.Td >= 0 ? 0 : 1, Ta = Math.abs(this.Td), dk = Math.max(0.1, 1 + this.setup.diff * 0.45);
    if (dr.f) A.add(1, 1e4, (T.dv ? (T.dv[2] + rampe(T.dv[zug]) * Ta * dr.f) * dk : 20) / 2, VORN, VORN);
    if (dr.r) A.add(2, 1e4, (T.dh ? (T.dh[2] + rampe(T.dh[zug]) * Ta * dr.r) * dk : 20) / 2, HINTEN, HINTEN);
    if (dr.f && dr.r) {
      const m = T.dm, d = Math.max(0.25, Math.abs((wh[0].om + wh[1].om - wh[2].om - wh[3].om) / 2));
      if (m.typ === 'visko') A.add(3, m.k * dk * Math.pow(d, -0.4), 3000, MITTE, MITTE);
      else if (m.typ === 'aktiv') A.add(3, 1e4, m.max * dk * (0.10 + 0.50 * this.thr + 0.25 * this.brk) * (1 - 0.35 * Math.abs(this.steer) / S.steer) * (1 - smooth(0.2, 0.6, this.hb)), MITTE, MITTE);
      else A.add(3, 1e4, m.max * (1 - 0.85 * smooth(0.2, 0.6, this.hb)), MITTE, MITTE);
    }
    for (let i = 0; i < 4; i++) if (wh[i].tb > 0.5) A.add(4 + i, 1e6, wh[i].tb, RAD[i], RAD[i]);
    A.solve();
    this.Td = Tk > 0.5 ? A.t[0] * r : 0; if (E.u[4] < 0) E.u[4] = 0; if (D.dead) E.u[4] = Math.max(0, E.u[4] - dt * 260);
  }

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
const VORN = [1, -1, 0, 0, 0], HINTEN = [0, 0, 1, -1, 0], MITTE = [0.5, 0.5, -0.5, -0.5, 0], RAD = [0, 1, 2, 3].map(i => [0, 1, 2, 3, 4].map(k => +(k === i)));

/* Vier Räder und Kurbelwelle, dazwischen Reibelemente. Jedes haftet, bis sein Moment die Grenze erreicht, dann gleitet es.
   Welche haften, wird ausprobiert, meist stimmt der Zustand vom letzten Schritt. */
class Kopplung {
  constructor() { this.a = new Float64Array(5); this.b = new Float64Array(5); this.u = new Float64Array(5); this.D = new Float64Array(4); this.F = new Float64Array(4); this.z = new Int8Array(8); this.t = new Float64Array(8); this.n = 0; this.id = new Int8Array(8); this.k = new Float64Array(8); this.c = new Float64Array(8); this.g = []; this.h = []; this.M = new Float64Array(25); this.y = new Float64Array(5); }
  add(id, k, cap, g, h) { const n = this.n++; this.id[n] = id; this.k[n] = k; this.c[n] = cap; this.g[n] = g; this.h[n] = h; }
  solve() {
    const { M, y, a, b, u, z, t, n, id, k, c, g, h } = this;
    for (let it = 0; it < 7; it++) {
      M.fill(0); for (let i = 0; i < 5; i++) { M[i * 6] = a[i]; y[i] = b[i]; }
      for (let q = 0; q < n; q++) { const G = g[q], H = h[q], s = z[id[q]]; if (s) { const m = s * c[q]; for (let i = 0; i < 5; i++) y[i] -= m * H[i]; } else for (let i = 0; i < 5; i++) if (H[i]) for (let j = 0; j < 5; j++) M[i * 5 + j] += k[q] * H[i] * G[j]; }
      loese(M, y);
      let neu = 0;
      for (let q = 0; q < n; q++) {
        const G = g[q], j = id[q]; let d = 0; for (let i = 0; i < 5; i++) d += G[i] * y[i];
        if (z[j]) { t[j] = z[j] * c[q]; if (d * z[j] < -1e-6) { z[j] = 0; neu = 1; } }
        else { t[j] = k[q] * d; if (Math.abs(t[j]) > c[q] * 1.0001) { z[j] = d > 0 ? 1 : -1; t[j] = z[j] * c[q]; neu = 1; } }
      }
      if (!neu) break;
    }
    for (let i = 0; i < 5; i++) u[i] = y[i];
  }
}
function loese(A, b) {
  const n = 5;
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r * n + c]) > Math.abs(A[p * n + c])) p = r;
    if (p !== c) { for (let k = c; k < n; k++) { const t = A[c * n + k]; A[c * n + k] = A[p * n + k]; A[p * n + k] = t; } const t = b[c]; b[c] = b[p]; b[p] = t; }
    const d = A[c * n + c] || 1e-9; for (let r = c + 1; r < n; r++) { const f = A[r * n + c] / d; if (!f) continue; for (let k = c; k < n; k++) A[r * n + k] -= f * A[c * n + k]; b[r] -= f * b[c]; }
  }
  for (let r = n - 1; r >= 0; r--) { let s = b[r]; for (let k = r + 1; k < n; k++) s -= A[r * n + k] * b[k]; b[r] = s / (A[r * n + r] || 1e-9); }
}

/* Fahrer für Vorführung, Wiederholung und Tests */
export class Pilot {
  constructor(veh, prof, skill = 0.9) { this.v = veh; this.prof = prof; this.k = skill; this.inp = { steer: 0, throttle: 0, brake: 0, hand: 0, analog: true, direkt: true, hilf: 1 }; }
  drive() {
    const c = this.v, st = c.stage, sp = Math.max(0, c.speed()), s = c.p.s, ci = q => clamp(Math.round(q), 0, st.n - 1), I = this.inp, ia = ci(s + 2 + sp * 0.3);
    let kf = 0; for (let j = 0; j < 5; j++) kf += st.k[ci(s + 1 + sp * (0.12 + j * 0.09))] / 5;
    let vt = Infinity; for (let j = 0; j < 8; j++) vt = Math.min(vt, this.prof.v[ci(s + sp * 0.10 * j + 1)] * this.k);
    /* leicht kurveninnen bleiben */
    I.steer = lenken(c, clamp(kf * 38, -1, 1) * (st.hw[ia] - 1.35) * 0.55) / c.spec.steer; pedale(c, Math.max(vt, 5), 0.6, I); I.hand = 0; return I;
  }
}
