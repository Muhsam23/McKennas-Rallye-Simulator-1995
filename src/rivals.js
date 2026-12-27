import { V, clamp, lerp, sat, smooth, rng } from './util.js';
import { lenken, pedale } from './fahrer.js';
import { nassgriff } from './reifen.js';

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
/* Mit kaputtem Auto: Das Auto selbst verliert Leistung, Grip und Bremse genau wie beim Spieler. Hier steht nur, wie der Fahrer sein Kurventempo daran anpasst:
   nach dem Grip der schwächeren Achse (dieselben Werte wie im Reifenmodell), dazu Lenkung, Bremsen und Sicht */
const RAD = [0, 1, 2, 3];
export const tempo = D => { const g = i => (D.wheelOff[i] ? 0.35 : D.tyre[i] >= 0.5 ? lerp(0.62, 0.42, D.tyre[i]) : 1) * (1 - 0.18 * D.p['fw' + i]), [a, b, c, d] = RAD.map(g), achse = (x, y) => 0.4 * Math.max(x, y) + 0.6 * Math.min(x, y); return Math.sqrt(Math.min(achse(a, b), achse(c, d))) * (1 - 0.14 * D.p.lenkung - 0.05 * D.p.bremsen - 0.04 * D.p.scheibe); };
/* 0 heil, 1 so kaputt, dass kein Aufholen mehr hilft */
export const wund = D => sat(2.5 * Math.max(D.p.motor, D.p.turbo, D.p.getriebe, D.p.lenkung, D.p.bremsen, D.p.fw0, D.p.fw1, D.p.fw2, D.p.fw3, ...D.tyre.map(t => (t >= 0.5 ? 1 : 0)), ...D.wheelOff));
/* Fahrer eines Gegners: Ideallinie, Bremspunkte, Ausweichen, Überholen, eigene Fehler */
/* Hinter dem Ziel sind es nur knapp 95 m: was die Reifen dort nicht mehr schaffen, bremst der Auslauf */
export function auslauf(v, e, dt) {
  const sp = Math.hypot(v.v[0], v.v[2]), a = sp * sp / (2 * Math.max(3, e)) - v.haft * 6.5; if (sp > 2 && a > 0) { const f = Math.max(0, 1 - a * dt / sp); v.v[0] *= f; v.v[2] *= f; }
}
export class Rival {
  constructor(v, prof, o) { this.v = v; this.prof = prof; this.k = o.k; this.name = o.name; this.car = o.car; this.R = rng(o.seed); this.off = o.lane || 0; this.want = this.off; this.agg = o.agg ?? 0.5; this.react = 0.06 + this.R() * lerp(0.40, 0.14, this.agg); this.block = 0; this.heat = 0; this.def = 0; this.defT = 0; this.inp = { steer: 0, throttle: 0, brake: 0, hand: 0, analog: true, direkt: true, hilf: 1 }; this.err = 0; this.errT = 8 + this.R() * 25; this.stuck = 0; this.t = null; this.t0 = 0; this.side = 0; this.rev = 0; }
  drive(dt, field, player, race) {
    const c = this.v, st = c.stage, sp = Math.max(0, c.speed()), s = c.p.s, I = this.inp, ci = q => clamp(Math.round(q), 0, st.n - 1); I.hand = 0;
    I.rueck = 0; if (race.t < this.react) { I.steer = 0; I.throttle = race.t < 0 ? 0.7 : 0; I.brake = 0; return I; }
    const hd = Math.atan2(c.Z[0], c.Z[2]), /* Gasse: hintereinander, mittig, genau auf der Linie */ gasse = st.nick?.fest ? smooth(2.95, 2.5, Math.min(st.hw[ci(s)], st.hw[ci(s + 6 + sp)])) : 0; let genau = gasse; if (st.nick?.fest) { let m = 0; for (let x = -6; x <= 4 + sp * 0.9; x += 2) m = Math.max(m, Math.abs(st.k[ci(s + x)])); genau = Math.max(gasse, 0.85 * smooth(0.028, 0.055, m)); } const ia = ci(s + lerp(2 + sp * 0.32, 0.2 + sp * 0.11, genau)), hw = st.hw[ia]; let kf = 0; for (let j = 0; j < 5; j++) kf += st.k[ci(s + 1 + sp * (0.12 + j * 0.09) * lerp(1, 0.5, genau))] / 5;
    /* gelegentliche Fahrfehler */
    this.errT -= dt; if (this.errT < 0) { this.err = this.R.range(0.5, 1.4) * (1 - 0.35 * this.agg); this.errT = this.R.range(16, 46) * (1 + 0.5 * this.agg); } this.err = Math.max(0, this.err - dt * 0.7);
    let line = clamp(kf * 38, -1, 1) * (hw - 1.45) * 0.62, lim = Infinity, near = null, nd = 1e9, behind = null, bd = 1e9, beside = null; const A = this.agg, base = line;
    /* Krümmung der nächsten Kurve: dort liegt die Innenbahn zum Reinbremsen */ let kn = 0; for (let j = 1; j < 9; j++) { const q = st.k[ci(s + 8 + sp * 0.28 * j)]; if (Math.abs(q) > Math.abs(kn)) kn = q; }
    /* wird es in den nächsten Sekunden zu eng für zwei? */ let bald = false; if (st.nick?.fest) for (let x = sp * 0.5; x < 10 + sp * 3.2; x += 5) if (st.hw[ci(s + x)] < 3.1) { bald = true; break; }
    /* Verkehr: vorausfahrende Autos auf gleicher Spur überholen oder dahinter bleiben */
    const all = field; for (const o of all) { if (o === c) continue; const ds = o.p.s - s; if (ds > -5.2 && ds < 4 + sp * 1.25) { const dl = o.p.d - c.p.d, os = o.speed(); if (ds > 1.2) { const need = o === this.geg || Math.abs((this.want ?? 0) - o.p.d) < 2.25 || Math.abs(dl) < 2.0; if (need && ds < nd) { nd = ds; near = o; } } else if (Math.abs(ds) <= 5.2 && Math.abs(dl) < 3.2) { /* nebeneinander: nur so viel Platz wie nötig, Angriffslustige lehnen sich an */ beside = o; const lean = lerp(lerp(2.35, 1.72, A) - (this.heat > 0.6 ? 0.14 * A : 0), 2.3, smooth(14, 32, sp)), w = o.p.d + (dl > 0 ? -lean : lean); line = dl > 0 ? Math.min(line, w) : Math.max(line, w); } } else if (ds <= -4.4 && ds > -(9 + sp * 0.45) && -ds < bd && o.speed() > sp - 2.5) { bd = -ds; behind = o; } }
    this.geg = near; if (near) {
      const os = Math.max(0, near.speed()), clos = sp - os, /* wohin er gerade zieht oder rutscht */ od = clamp(near.p.d + 0.45 * os * Math.sin(Math.atan2(near.v[0], near.v[2]) - st.h[near.p.i]) * (os > 3 ? 1 : 0), -hw, hw), L = hw - lerp(1.15, 1.0, A) - 0.35 * smooth(16, 34, sp), rl = L - od, rr = od + L, lat = Math.min(Math.abs(c.p.d - od), Math.abs(c.p.d - near.p.d)), neben = lat > 1.7 && nd < 7;
      /* Seite wählen und dabei bleiben */
      if (!this.side || Math.abs(this.sideS - s) > lerp(90, 60, A) && !neben) { const inn = Math.abs(kn) > 0.012 ? Math.sign(kn) * 2.2 * A : 0; this.side = rl + inn > rr - inn ? 1 : -1; this.sideS = s; }
      const weit = lerp(lerp(2.45, 2.08, A), 2.5, smooth(14, 32, sp)), ziel = q => clamp(od + q * weit, -L, L), geht = q => { const t = ziel(q); if (Math.abs(t - od) < 1.9) return false; for (const o of all) { const ds = o.p.s - s; if (o !== c && o !== near && ds > -5.5 && ds < nd + 7 && Math.abs(o.p.d - t) < 1.95) return false; } return true; };
      let frei = geht(this.side); if (!frei && !neben && s - this.sideS > 6 && geht(-this.side)) { this.side = -this.side; this.sideS = s; frei = true; }
      const tgt = ziel(this.side), dran = nd < 9 + sp * 0.18 + Math.max(0, clos) * lerp(1.7, 2.7, A);
      if (neben || frei && !bald && dran) line = tgt; else if (this.t == null && nd < 12 + sp * 0.5) lim = Math.min(lim, os + (nd - 6.2 - sp * 0.10) * 0.8);
      this.heat = Math.min(1, this.heat + dt * (0.25 + 0.75 * A) * sat(1.6 - nd / 16));
      if (lat < 1.85 && nd < 6.5 + Math.max(0, clos) * 1.3) { this.block += dt; const push = A * smooth(0.7, 2.4, this.block) * smooth(3, 10, race.t); lim = Math.min(lim, os + (nd - lerp(5.2, 4.55, A)) * lerp(0.9, 1.5, A) - (frei ? 0 : 0.8 * (1 - A)) + push * 2.4 * smooth(34, 18, sp)); } else this.block = Math.max(0, this.block - dt * 0.6);
    } else { this.side = 0; this.heat = Math.max(0, this.heat - dt * 0.25); this.block = Math.max(0, this.block - dt * 0.6); }
    /* Tür zumachen: ein Spurwechsel vor den Angreifer, danach Linie halten */
    this.defT -= dt; if (behind && !beside && !near && !bald && this.t == null && A > 0.45) { if (this.defT <= 0) { const inn = Math.abs(kn) > 0.014 ? Math.sign(kn) * (hw - 1.5) * 0.6 : behind.p.d; this.def = clamp(lerp(behind.p.d, inn, 0.5), -hw + 1.3, hw - 1.3); this.defT = lerp(3.4, 1.5, A); } line = lerp(line, this.def, sat((A - 0.35) * 1.15) * smooth(24, 9, bd)); }
    if (this.t != null) { this.seite ??= c.p.d >= 0 ? 1 : -1; line = this.seite * (hw - 1.3); }
    if (gasse > 0 && this.t == null) { line *= 1 - 0.85 * gasse; if (near) { lim = Math.min(lim, Math.max(0, near.speed()) + (nd - 6.2) * 0.8); this.heat *= 1 - gasse; } }
    let eng = hw - 1.1 - 0.35 * smooth(16, 34, sp) * (gasse ? 0 : 1); if (st.nick?.fest) for (let x = 0; x <= 8 + sp * 1.8; x += 3) { const q = x / Math.max(sp, 5); eng = Math.min(eng, st.hw[ci(s + x)] - 1.3 + Math.min(x * 0.09, q * q)); } /* Engstelle voraus */
    /* nebeneinander passt es dort nicht: der Hintere steckt zurück */ if (eng < 1.95 && this.t == null) { if (beside && beside.p.s > s) lim = Math.min(lim, Math.max(3, beside.speed() - 2.5)); else if (near && nd < 9) lim = Math.min(lim, Math.max(3, near.speed() + (nd - 6.5) * 0.9)); }
    eng = Math.max(eng, 0.3); /* schleppt sich nur noch weiter: am Rand bleiben, damit die anderen vorbeikommen */ if (this.t == null && (c.dmg.p.motor > 0.85 || c.dmg.wheelOff.some(Boolean))) line = (this.rand ??= c.p.d >= 0 ? 1 : -1) * eng; line = clamp(line, -eng, eng); if (c.dmg.dead) line = (c.p.d >= 0 ? 1 : -1) * (hw - 0.8); this.want = line; /* Seitwärts nur so schnell, wie die Reifen neben der Kurve noch Reserve zum Abfangen haben */ let ku = 0; for (let j = 0; j < 7; j++) ku = Math.max(ku, Math.abs(st.k[ci(s + sp * 0.25 * j)]));
    const qg = Math.min(1, ku * sp * sp / (Math.max(0.3, c.haft) * 9.81)), rq = Math.max(0.8, 9.81 * c.haft * 0.42 * Math.sqrt(1 - qg * qg)), weg = line - this.off, qz = Math.sign(weg) * Math.min((1.1 + sp * 0.05) * (1 + 0.35 * A * (near || behind ? 1 : 0)), Math.sqrt(2 * rq * Math.abs(weg)) * 0.85);
    const v0 = this.vq || 0, /* hinüber sanft, abfangen darf er immer kräftig */ aq = dt * (qz * v0 < 0 || Math.abs(qz) < Math.abs(v0) ? Math.max(rq * 1.2, 4.5) : rq * 1.2); this.vq = clamp(qz, v0 - aq, v0 + aq); if (Math.abs(this.off) > eng && this.off * this.vq > 0) this.vq = 0; if (Math.abs(weg) < 0.03 && Math.abs(this.vq) < 0.15) { this.vq = 0; this.off = line; } this.off += this.vq * dt;
    /* verbogene Lenkung: gegenhalten und weiter einschlagen, wie es ein Fahrer tut. Der volle Einschlag bleibt trotzdem verloren */
    let str = (lenken(c, this.off, genau, this.vq) - c.dmg.steerPull * 0.7) / (1 - 0.3 * c.dmg.p.lenkung);
    /* Tempo: Profil mal Können, Schaden macht vorsichtig */
    let k = this.k * (1 + 0.10 * this.err) * tempo(c.dmg); if (race.keep && player) { const g = player.p.s - s; k *= 1 + clamp((Math.abs(g) - 35) * Math.sign(g) * 0.00050, -0.060, (0.050 + 0.025 * A) * (1 - wund(c.dmg))); }
    /* Angriff: später bremsen, früher ans Gas, solange einer in Reichweite ist */ if (this.t == null) k *= 1 + 0.040 * A * this.heat + (beside ? 0.022 * A : 0) + (behind && !near ? 0.018 * A : 0);
    /* Straße nasser oder trockener als gedacht */ const nf = c.wh[0].surf.mB || 0; if (Math.abs(st.wet - this.prof.wet) > 0.02) k *= Math.sqrt(nassgriff(nf, st.wet, sp, c.prof) / nassgriff(nf, this.prof.wet, sp, c.prof));
    let vt = Infinity; for (let j = 0; j < 8; j++) vt = Math.min(vt, this.prof.roll[ci(s + sp * 0.10 * j + 1)] * k); vt = Math.max(vt, gasse > 0.5 ? 3.6 : 5); vt = Math.min(vt, Math.max(gasse > 0.5 ? 0 : 2, lim)); if (this.t != null) { const e = race.park(this) - s; auslauf(c, e, dt); vt = Math.min(vt, Math.sqrt(Math.max(0, e) * 5)); if (e < 1.2) { I.steer = 0; I.throttle = 0; I.brake = 1; I.hand = 1; return I; } }
    /* nachts mit kaputten Scheinwerfern nur so schnell, wie er auf Sicht anhalten kann */ if (st.tod.night && c.dmg.lampL + c.dmg.lampR < 2) vt = Math.min(vt, Math.sqrt(2 * 0.7 * Math.max(0.3, c.haft) * 9.81 * (c.dmg.lampL + c.dmg.lampR > 0 ? 48 : 20)));
    /* trägt es ihn nach außen: lupfen, nicht hineinbremsen */ if (sp > 7 && c.vhalt < sp) vt = Math.min(vt, Math.max(6, c.vhalt, sp - 0.8));
    /* mit Rädern in der Wiese: vom Gas, bis die Reifen für den Bogen zurück reichen */ const drin = Math.abs(c.p.d) + 0.8 - hw; if (drin > 0 && sp > 7) { let q = 0; for (let j = 0; j < 4; j++) q = Math.max(q, Math.abs(st.k[ci(s + sp * 0.3 * j)])); vt = Math.min(vt, Math.max(8, Math.sqrt(0.75 * Math.max(0.25, c.haft) * 9.81 / (q + 0.004 + 0.004 * sat(drin))))); }
    pedale(c, vt, A, I); if (Math.abs(c.p.d) > hw - 0.5) I.throttle *= 0.7;
    this.zeit = race.t; if (!(s < this.vs + 8)) { this.vs = s; this.vz = race.t; }
    /* festgefahren: zurücksetzen, sonst Helfer */
    if (gasse > 0) { if (!(Math.abs(s - this.fs) < 1.5)) { this.fs = s; this.ft = race.t; } else if (race.t - this.ft > 3 && this.rev <= 0 && race.t > 4 && this.t == null && !(near && nd < 7.5 && race.t - this.ft < 9)) { this.rev = 1.1 + this.R() * 0.6; this.tries = (this.tries || 0) + 1; this.ft = race.t; } }
    if (sp < 0.9 && Math.abs(c.speed()) < 0.9 && race.t > 3 && this.t == null && this.rev <= 0 && !(gasse > 0.5 && near && nd < 7.5 && this.stuck < 0.01 && (this.wart = (this.wart || 0) + dt) < 6)) { this.stuck += dt; if (this.stuck > (c.Z[1] > 0.12 ? 5 : 1.8)) { this.rev = 1.3; this.tries = (this.tries || 0) + 1; this.stuck = 0; } } else if (sp > 4) { this.stuck = 0; this.tries = 0; this.wart = 0; }
    if (this.rev > 0) { this.rev -= dt; I.throttle = 0; I.brake = c.speed() > 0.8 ? 1 : 0; I.rueck = I.brake ? 0 : 1; str = clamp(wrap(hd - st.h[ci(s)]) * 1.4 + (c.p.d - this.off) * 0.12, -1, 1) * c.spec.steer; }
    I.steer = clamp(str / c.spec.steer, -1, 1); return I;
  }
  /* kommt seit einer Weile nicht mehr voran */
  lange() { return this.t == null && this.zeit - this.vz > 14; }
  /* true, wenn das Auto auf die Strecke zurückgestellt werden muss */
  lost(st) { const c = this.v; return c.upside > 1.6 || this.lange() || (this.tries || 0) > 2 || Math.abs(c.p.d) > 34 || c.pos[1] < st.spiegel(c.pos[0], c.pos[2]) + 0.1; }
}

/* Zusammenstoß zweier Autos als gedrehte Rechtecke in der Ebene */
export function carHit(a, b, out) {
  const dx = b.pos[0] - a.pos[0], dz = b.pos[2] - a.pos[2], dy = b.pos[1] - a.pos[1]; if (dx * dx + dz * dz > 30 || Math.abs(dy) > 1.25) return 0;
  const ax = c => { const l = Math.hypot(c.Z[0], c.Z[2]) || 1, fx = c.Z[0] / l, fz = c.Z[2] / l; return [[fx, fz, c.spec.L / 2 - 0.02], [fz, -fx, c.spec.W / 2 - 0.02]]; }, A = ax(a), B = ax(b); let pen = 1e9, nx = 0, nz = 0;
  for (const [x, z] of [[A[0][0], A[0][1]], [A[1][0], A[1][1]], [B[0][0], B[0][1]], [B[1][0], B[1][1]]]) { let r = 0; for (const [u, w, h] of [...A, ...B]) r += Math.abs(u * x + w * z) * h; const d = dx * x + dz * z, p = r - Math.abs(d); if (p <= 0) return 0; if (p < pen) { pen = p; const s = d < 0 ? 1 : -1; nx = x * s; nz = z * s; } }
  /* Kontaktpunkt: Mittel der Ecken, die im anderen Rechteck liegen */
  let cx = 0, cz = 0, n = 0; const corn = (P, p, Q, q) => { for (const i of [1, -1]) for (const j of [1, -1]) { const x = p.pos[0] + P[0][0] * P[0][2] * i + P[1][0] * P[1][2] * j, z = p.pos[2] + P[0][1] * P[0][2] * i + P[1][1] * P[1][2] * j, ux = x - q.pos[0], uz = z - q.pos[2]; if (Math.abs(ux * Q[0][0] + uz * Q[0][1]) < Q[0][2] + 0.05 && Math.abs(ux * Q[1][0] + uz * Q[1][1]) < Q[1][2] + 0.05) { cx += x; cz += z; n++; } } }; corn(A, a, B, b); corn(B, b, A, a); if (!n) { cx = (a.pos[0] + b.pos[0]) / 2; cz = (a.pos[2] + b.pos[2]) / 2; n = 1; } cx /= n; cz /= n;
  const im = 1 / a.m + 1 / b.m, sh = pen * 0.8; a.pos[0] += nx * sh / a.m / im; a.pos[2] += nz * sh / a.m / im; b.pos[0] -= nx * sh / b.m / im; b.pos[2] -= nz * sh / b.m / im;
  const ra = [cx - a.pos[0], 0, cz - a.pos[2]], rb = [cx - b.pos[0], 0, cz - b.pos[2]], vel = (c, r) => [c.v[0] + c.w[1] * r[2], c.v[2] - c.w[1] * r[0]], va = vel(a, ra), vb = vel(b, rb), rvx = va[0] - vb[0], rvz = va[1] - vb[1], vn = rvx * nx + rvz * nz; if (vn >= 0) return 0;
  const inv = (c, r, x, z) => { const t = r[2] * x - r[0] * z; return 1 / c.m + t * t / c.I[1]; }, ap = (c, r, jx, jz) => { c.v[0] += jx / c.m; c.v[2] += jz / c.m; const t = (r[2] * jx - r[0] * jz) / c.I[1]; for (let k = 0; k < 3; k++) c.w[k] += c.Y[k] * t; };
  const j = -1.12 * vn / (inv(a, ra, nx, nz) + inv(b, rb, nx, nz)); ap(a, ra, nx * j, nz * j); ap(b, rb, -nx * j, -nz * j); let tx = rvx - vn * nx, tz = rvz - vn * nz; const tl = Math.hypot(tx, tz); if (tl > 0.05) { tx /= tl; tz /= tl; const jt = Math.min(0.22 * j, tl / (inv(a, ra, tx, tz) + inv(b, rb, tx, tz))); ap(a, ra, -tx * jt, -tz * jt); ap(b, rb, tx * jt, tz * jt); }
  const da = j / a.m, db = j / b.m; if (da > 0.7) a.hit(ra[0], 0.05, ra[2], nx, 0, nz, da + 0.2, 0.45, 'auto'); if (db > 0.7) b.hit(rb[0], 0.05, rb[2], -nx, 0, -nz, db + 0.2, 0.45, 'auto'); a.scrape = Math.max(a.scrape, Math.min(0.6, tl * 0.05)); return Math.max(da, db);
}
/* gemeinsamer Zeitschritt aller Autos, damit Berührungen sauber gelöst werden */
export function stepField(cars, inputs, dt) { const N = Math.max(1, Math.round(dt / (1 / 120))), h = dt / N; for (let i = 0; i < N; i++) { for (let k = 0; k < cars.length; k++) cars[k].update(h, inputs[k]); for (let a = 0; a < cars.length; a++) for (let b = a + 1; b < cars.length; b++) if (!cars[a].ghost && !cars[b].ghost) carHit(cars[a], cars[b]); } }
export function gridSpot(st, i) { const row = Math.floor(i / 2), sd = i % 2 ? -1 : 1; return { s: st.start - 2 - row * 9 - (i % 2) * 4, d: sd * Math.min(1.75, st.hw[st.start] - 1.3) }; }
