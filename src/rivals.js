import { V, clamp, lerp, sat, smooth, rng } from './util.js';

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
/* Fahrer eines Gegners: Ideallinie, Bremspunkte, Ausweichen, Überholen, eigene Fehler */
export class Rival {
  constructor(v, prof, o) { this.v = v; this.prof = prof; this.k = o.k; this.name = o.name; this.car = o.car; this.R = rng(o.seed); this.off = o.lane || 0; this.want = this.off; this.agg = o.agg ?? 0.5; this.react = 0.06 + this.R() * lerp(0.40, 0.14, this.agg); this.block = 0; this.heat = 0; this.def = 0; this.defT = 0; this.inp = { steer: 0, throttle: 0, brake: 0, hand: 0, analog: true }; this.err = 0; this.errT = 8 + this.R() * 25; this.stuck = 0; this.t = null; this.t0 = 0; this.side = 0; this.rev = 0; }
  drive(dt, field, player, race) {
    const c = this.v, st = c.stage, sp = Math.max(0, c.speed()), s = c.p.s, I = this.inp, ci = q => clamp(Math.round(q), 0, st.n - 1); I.hand = 0;
    if (race.t < this.react) { I.steer = 0; I.throttle = race.t < 0 ? 0.7 : 0; I.brake = 0; return I; }
    const hd = Math.atan2(c.Z[0], c.Z[2]), beta = sp > 4 ? Math.atan2(V.dot(c.v, c.X), sp) : 0, /* Gasse: hintereinander, mittig, genau auf der Linie */ gasse = st.nick?.fest ? smooth(2.95, 2.5, Math.min(st.hw[ci(s)], st.hw[ci(s + 6 + sp)])) : 0; let genau = gasse; if (st.nick?.fest) { let m = 0; for (let x = -6; x <= 4 + sp * 0.9; x += 2) m = Math.max(m, Math.abs(st.k[ci(s + x)])); genau = Math.max(gasse, 0.85 * smooth(0.028, 0.055, m)); } const ia = ci(s + lerp(2 + sp * 0.32, 0.2 + sp * 0.11, genau)), hw = st.hw[ia]; let kf = 0; for (let j = 0; j < 5; j++) kf += st.k[ci(s + 1 + sp * (0.12 + j * 0.09) * lerp(1, 0.5, genau))] / 5;
    /* gelegentliche Fahrfehler */
    this.errT -= dt; if (this.errT < 0) { this.err = this.R.range(0.5, 1.4) * (1 - 0.35 * this.agg); this.errT = this.R.range(16, 46) * (1 + 0.5 * this.agg); } this.err = Math.max(0, this.err - dt * 0.7);
    let line = clamp(kf * 38, -1, 1) * (hw - 1.45) * 0.62, lim = Infinity, near = null, nd = 1e9, behind = null, bd = 1e9, beside = null; const A = this.agg, base = line;
    /* Krümmung der nächsten Kurve: dort liegt die Innenbahn zum Reinbremsen */ let kn = 0; for (let j = 1; j < 9; j++) { const q = st.k[ci(s + 8 + sp * 0.28 * j)]; if (Math.abs(q) > Math.abs(kn)) kn = q; }
    /* Verkehr: vorausfahrende Autos auf gleicher Spur überholen oder dahinter bleiben */
    const all = field; for (const o of all) { if (o === c) continue; const ds = o.p.s - s; if (ds > -5.2 && ds < 4 + sp * 1.25) { const dl = o.p.d - c.p.d, os = o.speed(); if (ds > 1.2) { const need = Math.abs((this.want ?? 0) - o.p.d) < 2.25 || Math.abs(dl) < 2.0; if (need && ds < nd) { nd = ds; near = o; } } else if (Math.abs(ds) <= 5.2 && Math.abs(dl) < 3.2) { /* nebeneinander: nur so viel Platz wie nötig, Angriffslustige lehnen sich an */ beside = o; const lean = lerp(2.35, 1.72, A) - (this.heat > 0.6 ? 0.14 * A : 0), w = o.p.d + (dl > 0 ? -lean : lean); line = dl > 0 ? Math.min(line, w) : Math.max(line, w); } } else if (ds <= -4.4 && ds > -(9 + sp * 0.45) && -ds < bd && o.speed() > sp - 2.5) { bd = -ds; behind = o; } }
    if (near) { const os = Math.max(0, near.speed()), clos = sp - os, od = near.p.d, L = hw - lerp(1.05, 0.72, A), rl = L - od, rr = od + L; if (!this.side || Math.abs(this.sideS - s) > lerp(90, 45, A)) { const inn = Math.abs(kn) > 0.012 ? Math.sign(kn) * 2.2 * A : 0; this.side = rl + inn > rr - inn ? 1 : -1; this.sideS = s; } if ((this.side > 0 ? rl : rr) < 1.9 && (this.side > 0 ? rr : rl) > 2.2) this.side = -this.side; const tgt = clamp(od + this.side * lerp(2.45, 2.08, A), -L, L), room = Math.abs(tgt - od); if (nd < 8 + sp * (0.55 + 0.75 * A)) line = tgt; this.heat = Math.min(1, this.heat + dt * (0.25 + 0.75 * A) * sat(1.6 - nd / 16)); const lat = Math.abs(c.p.d - od); if (lat < 1.85 && nd < 6.5 + Math.max(0, clos) * 1.1) { this.block += dt; const push = A * smooth(0.7, 2.4, this.block); lim = os + (nd - lerp(5.2, 4.55, A)) * lerp(0.9, 1.9, A) - (room < 1.85 ? 0.8 * (1 - A) : 0) + push * 2.4; } else this.block = Math.max(0, this.block - dt * 0.6); } else { this.side = 0; this.heat = Math.max(0, this.heat - dt * 0.25); this.block = Math.max(0, this.block - dt * 0.6); }
    /* Tür zumachen: ein Spurwechsel vor den Angreifer, danach Linie halten */
    this.defT -= dt; if (behind && !beside && !near && this.t == null && A > 0.45) { if (this.defT <= 0) { const inn = Math.abs(kn) > 0.014 ? Math.sign(kn) * (hw - 1.5) * 0.6 : behind.p.d; this.def = clamp(lerp(behind.p.d, inn, 0.5), -hw + 1.3, hw - 1.3); this.defT = lerp(3.4, 1.5, A); } line = lerp(line, this.def, sat((A - 0.35) * 1.15) * smooth(24, 9, bd)); }
    if (this.t != null) line = (this.rank % 2 ? 1 : -1) * (hw - 1.3);
    if (gasse > 0 && this.t == null) { line *= 1 - 0.85 * gasse; if (near) { lim = Math.min(lim, Math.max(0, near.speed()) + (nd - 6.2) * 0.8); this.heat *= 1 - gasse; } }
    let eng = hw - 1.1; if (st.nick?.fest) for (let x = 0; x <= 8 + sp * 1.4; x += 3) eng = Math.min(eng, st.hw[ci(s + x)] - 1.3 + x * 0.09); /* Engstelle voraus */
    eng = Math.max(eng, 0.3); line = clamp(line, -eng, eng); this.want = line; const qs = dt * (1.2 + sp * 0.075) * (1 + 0.55 * A * (near || behind ? 1 : 0)); this.off += clamp(line - this.off, -qs, qs);
    const he = wrap(st.h[ia] - hd - beta * 0.75), le = clamp(this.off - c.p.d, -3, 3), wy = V.dot(c.w, c.Y), ff = Math.atan(c.spec.wb * kf) + kf * sp * sp * 0.0042;
    let str = ff + he * 0.85 + Math.atan(le * lerp(0.55, 1.5, genau) / (2.5 + sp * 0.55)) - (wy - kf * sp) * 0.07 - c.dmg.steerPull * 0.7;
    /* Tempo: Profil mal Können, Schaden macht vorsichtig */
    let k = this.k * (1 + 0.10 * this.err) * (1 - 0.10 * c.dmg.p.lenkung - 0.06 * Math.max(...c.dmg.tyre)); if (race.keep && player) { const g = player.p.s - s; k *= 1 + clamp((Math.abs(g) - 35) * Math.sign(g) * 0.00050, -0.060, 0.050 + 0.025 * A); }
    /* Angriff: später bremsen, früher ans Gas, solange einer in Reichweite ist */ if (this.t == null) k *= 1 + 0.040 * A * this.heat + (beside ? 0.022 * A : 0) + (behind && !near ? 0.018 * A : 0);
    let vt = Infinity; for (let j = 0; j < 8; j++) vt = Math.min(vt, this.prof.v[ci(s + sp * 0.10 * j + 1)] * k); vt = Math.max(vt, gasse > 0.5 ? 3.6 : 5); vt = Math.min(vt, Math.max(gasse > 0.5 ? 0 : 2, lim)); if (this.t != null) { const e = race.park(this) - s; vt = Math.min(vt, Math.sqrt(Math.max(0, e) * 5)); if (e < 1.2) { I.steer = 0; I.throttle = 0; I.brake = 1; I.hand = 1; return I; } }
    const e = vt - sp, ab = Math.abs(beta), D = c.spec.drive, edge = Math.abs(c.p.d) > hw - 0.5; let q = 0; for (let j = 0; j < 4; j++) if (D[j < 2 ? 'f' : 'r'] > 0.1) q = Math.max(q, Math.abs(c.wh[j].kap) / 0.2);
    I.throttle = c.airT > 0.05 ? 0.4 : sat(e * lerp(0.5, 0.85, A) + 0.16) * (ab > 0.35 ? 0.5 : 1) * (edge ? 0.6 : 1) * clamp(1 - (q - (D.f === 0 ? 1 : 1.7)) * 0.5, sp < 6 ? 0.45 : 0.2, 1); if (D.f === 0) I.throttle *= 1 - 0.55 * smooth(0.15, 0.5, ab); I.brake = e < -0.6 ? sat(-e * 0.30) : 0;
    this.zeit = race.t; if (!(s < this.vs + 8)) { this.vs = s; this.vz = race.t; }
    /* festgefahren: zurücksetzen, sonst Helfer */
    if (gasse > 0) { if (!(Math.abs(s - this.fs) < 1.5)) { this.fs = s; this.ft = race.t; } else if (race.t - this.ft > 3 && this.rev <= 0 && race.t > 4 && this.t == null && !(near && nd < 7.5 && race.t - this.ft < 9)) { this.rev = 1.1 + this.R() * 0.6; this.tries = (this.tries || 0) + 1; this.ft = race.t; } }
    if (sp < 0.9 && Math.abs(c.speed()) < 0.9 && race.t > 3 && this.t == null && this.rev <= 0 && !(gasse > 0.5 && near && nd < 7.5 && this.stuck < 0.01 && (this.wart = (this.wart || 0) + dt) < 6)) { this.stuck += dt; if (this.stuck > 1.0) { this.rev = 1.3; this.tries = (this.tries || 0) + 1; this.stuck = 0; } } else if (sp > 4) { this.stuck = 0; this.tries = 0; this.wart = 0; }
    if (this.rev > 0) { this.rev -= dt; I.throttle = 0; I.brake = 1; str = -str; }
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
