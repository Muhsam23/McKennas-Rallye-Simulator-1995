/* Unfallmechanik: Das Blech gibt nach, statt dass ein Stoß das Auto schlagartig anhält.
   Kraft über Eindrücktiefe nach dem linearen Modell der Unfallrekonstruktion (Campbell, CRASH3): F = m b1² s, davon federt ein kleiner Teil zurück.
   Vorne b1 = 21 1/s nach der CRASH3 Tabelle für Klein- und Kompaktwagen (arXiv physics/0511127), Seite, Heck und Dach geschätzt.
   Stoßzahl e = 0,1 + 0,9 exp(-0,76 v) mit v in m/s, angepasst an Stoßstangenversuche (US 6885981). */
import { clamp, sat, lerp, smooth } from './util.js';

/* b: Steifigkeit gegen vorne, el: federnder Weg, k2: ab hier trifft es Motor, Schweller oder Käfig, q: um so viel steifer wird es dort, max: weiter gibt nichts nach */
export const ZONEN = [
  { b: 1, el: 0.16, k2: 0.68, q: 1.4, max: 1.5 }, // vorne
  { b: 0.8, el: 0.16, k2: 0.7, q: 1.6, max: 1.4 }, // hinten
  { b: 0.7, el: 0.08, k2: 0.24, q: 4, max: 0.62 }, // links
  { b: 0.7, el: 0.08, k2: 0.24, q: 4, max: 0.62 }, // rechts
];
export const stosszahl = v => 0.1 + 0.9 * Math.exp(-0.76 * v);
/* bleibende Eindrückung nach dem Zurückfedern */
export const rest = (z, s) => (s > 0 ? (s * s) / (s + z.el) : 0);
const kurve = (z, s) => s + z.q * Math.max(0, s - z.k2);
const arbeit = (z, s) => (s * s + z.q * Math.max(0, s - z.k2) ** 2) / 2;
/* wie tief drückt die Energie E = e K ein */
export const weg = (z, e) => (e <= (z.k2 * z.k2) / 2 ? Math.sqrt(2 * Math.max(0, e)) : (z.q * z.k2 + Math.sqrt(Math.max(0, (z.q * z.k2) ** 2 - (1 + z.q) * (z.q * z.k2 * z.k2 - 2 * e)))) / (1 + z.q));
/* Kraft durch K bei Eindringung s gegen die Außenhaut, sm: tiefste bisherige Eindringung */
const last = (z, s, sm) => {
  if (s >= sm) return kurve(z, s);
  const r = rest(z, sm);
  return s <= r ? 0 : (kurve(z, sm) * (s - r)) / (sm - r);
};
/* Beim Zurückfedern kommt nur e² der Arbeit wieder heraus, die dieser Stoß hineingesteckt hat.
   c merkt sich dafür die Arbeit (geteilt durch K) und den Umkehrpunkt */
const halten = (c, z, sm, x, vn, dt) => {
  if (vn < 0) {
    c.arb = (c.arb || 0) - last(z, x, sm) * vn * dt;
    c.um = x;
  }
  const r = rest(z, sm),
    u = c.um - r,
    g = u > 1e-4 ? Math.min(1, (2 * c.e * c.e * c.arb * (sm - r)) / Math.max(1e-7, kurve(z, sm) * u * u)) : 1;
  return lerp(g, 1, sat(0.5 - vn / 0.2));
};
/* Steifigkeit je Meter Breite */
export const steif = (a, f) => (441 * a.m * ZONEN[f].b) / a.spec.W;

/* ---------- Gedächtnis des Blechs: je Seite drei Stellen ---------- */
const lage = u => (clamp(u, -1, 1) + 1);
export const beule = (a, f, u) => {
  const B = a.dmg.beule, x = lage(u), i = Math.min(1, Math.floor(x));
  return lerp(B[f * 3 + i], B[f * 3 + i + 1], x - i);
};
const druecke = (a, f, u, s) => {
  const B = a.dmg.beule, x = lage(u);
  for (let i = 0; i < 3; i++) B[f * 3 + i] = Math.max(B[f * 3 + i], s - Math.abs(i - x) * 0.5);
};

/* ---------- Kraftstoß am starren Körper ---------- */
const lok = (a, x, y, z) => [x * a.X[0] + y * a.X[1] + z * a.X[2], x * a.Y[0] + y * a.Y[1] + z * a.Y[2], x * a.Z[0] + y * a.Z[1] + z * a.Z[2]];
export const traege = (a, rx, ry, rz, nx, ny, nz) => {
  const c = lok(a, ry * nz - rz * ny, rz * nx - rx * nz, rx * ny - ry * nx);
  return 1 / a.m + (c[0] * c[0]) / a.I[0] + (c[1] * c[1]) / a.I[1] + (c[2] * c[2]) / a.I[2];
};
export const schub = (a, rx, ry, rz, jx, jy, jz) => {
  const c = lok(a, ry * jz - rz * jy, rz * jx - rx * jz, rx * jy - ry * jx),
    { v, w, X, Y, Z, I } = a;
  v[0] += jx / a.m;
  v[1] += jy / a.m;
  v[2] += jz / a.m;
  for (let k = 0; k < 3; k++) w[k] += (X[k] * c[0]) / I[0] + (Y[k] * c[1]) / I[1] + (Z[k] * c[2]) / I[2];
};
const tempo = (a, rx, ry, rz) => [a.v[0] + a.w[1] * rz - a.w[2] * ry, a.v[1] + a.w[2] * rx - a.w[0] * rz, a.v[2] + a.w[0] * ry - a.w[1] * rx];

/* Seite des Autos, auf die eine Kraft in Richtung N trifft: 0 vorne, 1 hinten, 2 links, 3 rechts */
const seite = (a, nx, nz) => {
  const f = nx * a.Z[0] + nz * a.Z[2], s = nx * a.X[0] + nz * a.X[2];
  return Math.abs(f) > Math.abs(s) ? (f < 0 ? 0 : 1) : s < 0 ? 2 : 3;
};

const neu = (a, f, u, s, vn, dt) => ({ f, sm: beule(a, f, u), vor: Math.max(0, s - Math.max(0, -vn) * dt * 2 - 0.05), e: stosszahl(Math.abs(vn)), puls: false, takt: 0 });

/* Aufprall melden: Schaden und Verformung folgen aus der Energie, die das Blech gleich schluckt */
const melden = (a, c, z, K, E, dv, v0, r, N, u, breit, hart, art, haupt = true, anteil = 1) => {
  const alt = rest(z, c.sm),
    frei = (kurve(z, c.sm) * (c.sm - alt)) / 2,
    s = Math.min(z.max, weg(z, E / K + arbeit(z, c.sm) - frei)),
    tief = Math.max(0, rest(z, s) - alt);
  a.treffer(r, N, { dv: haupt ? dv : Math.min(dv, 0.5), v0, tief, alt, kraft: K * kurve(z, s), breit, hart, art, f: c.f, u, anteil });
};

/* eine Berührung mit einem festen Hindernis über einen Zeitschritt. s: Eindringung, N: vom Hindernis zum Auto, ko: Nachgiebigkeit des Hindernisses */
export function druck(a, c, s, w, rx, ry, rz, nx, nz, u, dt, { mu = 0.5, ko = Infinity, tief = 9, hart = 1, art, anteil = 1 }) {
  const z = ZONEN[c.f], K = steif(a, c.f) * w, q = ko === Infinity ? 1 : ko / (K + ko), V = tempo(a, rx, ry, rz), vn = V[0] * nx + V[2] * nz, m1 = traege(a, rx, ry, rz, nx, 0, nz);
  /* steckte das Auto schon beim ersten Berühren im Hindernis, wird es sanft hinausgeschoben */
  if (c.vor > 0) {
    const g = Math.min(c.vor, dt * 1.2);
    c.vor -= g;
    a.pos[0] += nx * g;
    a.pos[2] += nz * g;
    s -= g;
  }
  let x = (s - c.vor) * q;
  if (x <= rest(z, c.sm)) {
    c.arb = 0;
    return 0;
  }
  if (vn > -0.1) c.puls = false;
  else if (vn < -0.55 && !c.puls) {
    c.puls = true;
    c.e = stosszahl(-vn);
    melden(a, c, z, K, (0.5 * vn * vn * q * anteil) / m1, ((1 + c.e) * -vn) / m1 / a.m, -vn, [rx, ry, rz], [nx, 0, nz], u, w, hart, art, c.haupt !== false, anteil);
  }
  if (x > c.sm) {
    c.sm = Math.min(x, z.max);
    druecke(a, c.f, u, c.sm);
  }
  let j = K * last(z, Math.min(x, z.max), c.sm) * halten(c, z, c.sm, Math.min(x, z.max), vn, dt) * dt;
  /* Fahrgastzelle erreicht: hier gibt nichts mehr nach */
  const zuviel = Math.max(x - z.max, s - c.vor - tief);
  if (zuviel > 0) {
    j = Math.max(j, -vn / m1);
    a.pos[0] += nx * zuviel * 0.5;
    a.pos[2] += nz * zuviel * 0.5;
  }
  if (j <= 0) return 0;
  schub(a, rx, ry, rz, nx * j, 0, nz * j);
  reibe(a, rx, ry, rz, V[0] - vn * nx, V[1], V[2] - vn * nz, j, mu);
  return j;
}
const reibe = (a, rx, ry, rz, tx, ty, tz, j, mu) => {
  const l = Math.hypot(tx, ty, tz);
  if (l < 0.02) return;
  tx /= l;
  ty /= l;
  tz /= l;
  const t = Math.min(mu * j, l / traege(a, rx, ry, rz, tx, ty, tz));
  schub(a, rx, ry, rz, -tx * t, -ty * t, -tz * t);
  a.scrape = Math.max(a.scrape, Math.min(1, l * 0.06 * Math.min(1, (j / a.m) * 60)));
};

/* ---------- Baum, Pfosten, Fels, Mauerecke ---------- */
export function pfahl(a, o, hw, hl, dt) {
  const dx = o.x - a.pos[0], dz = o.z - a.pos[2];
  if (dx * dx + dz * dz > (hl + hw + o.r) ** 2) return;
  /* Längs- und Querachse in der Ebene, auch wenn das Auto auf der Seite oder auf dem Dach liegt */
  const zl = Math.hypot(a.Z[0], a.Z[2]) || 1, bx = a.Z[0] / zl, bz = a.Z[2] / zl, sg = a.X[0] * bz - a.X[2] * bx < 0 ? -1 : 1, ax = bz * sg, az = -bx * sg, lx = dx * ax + dz * az, lz = dx * bx + dz * bz, r = o.r;
  if (Math.abs(lx) > hw + r || Math.abs(lz) > hl + r) return;
  const cx = clamp(lx, -hw, hw), cz = clamp(lz, -hl, hl);
  if (cx !== lx && cz !== lz && Math.hypot(cx - lx, cz - lz) > r) return;
  const ry = clamp(o.y + Math.min(o.h * 0.5, 0.55) - a.pos[1], -0.35, 0.35);
  if (o.brk) return brich(a, o, cx * ax + cz * bx, ry, cx * az + cz * bz, cx - lx, cz - lz, lx, lz, hw, hl, [ax, az, bx, bz]);
  let c = a.kc.get(o);
  /* Eindringung von vorne oder hinten und von der Seite */
  const sf = hl + r - Math.abs(lz), ss = hw + r - Math.abs(lx);
  if (!c || a.takt - c.takt > 3) {
    const V = tempo(a, cx * ax + cz * bx, 0, cx * az + cz * bz), vz = V[0] * bx + V[2] * bz, vx = V[0] * ax + V[2] * az, vorn = sf / Math.max(0.3, vz * Math.sign(lz)) < ss / Math.max(0.3, vx * Math.sign(lx)), f = vorn ? (lz > 0 ? 0 : 1) : lx > 0 ? 2 : 3;
    c = neu(a, f, vorn ? lx / hw : lz / hl, vorn ? sf : ss, vorn ? -vz * Math.sign(lz) : -vx * Math.sign(lx), dt);
    a.kc.set(o, c);
  } else if (c.f < 2 && sf > 2.2 * ss + 0.35) {
    /* nur die Ecke gestreift: der Stamm rutscht an der Seite entlang */
    c = neu(a, lx > 0 ? 2 : 3, lz / hl, ss, 0, dt);
    a.kc.set(o, c);
  }
  c.takt = a.takt;
  const vorn = c.f < 2, s = vorn ? (c.f ? hl + r + lz : hl + r - lz) : c.f === 2 ? hw + r - lx : hw + r + lx, n = vorn ? (c.f ? 1 : -1) : c.f === 2 ? -1 : 1, nx = n * (vorn ? bx : ax), nz = n * (vorn ? bz : az), voll = Math.min(1, (vorn ? hw + r - Math.abs(lx) : hl + r - Math.abs(lz)) / (2 * r)), px = vorn ? cx : -n * (hw - 0.02), pz = vorn ? -n * (hl - 0.02) : cz;
  druck(a, c, s, (2 * r + 0.28) * voll, px * ax + pz * bx, ry, px * az + pz * bz, nx, nz, vorn ? lx / hw : lz / hl, dt, { mu: 0.5, ko: o.ko, hart: o.hard, art: o.p?.type || 'pfosten' });
}

/* leichte Dinge brechen ab: sie nehmen Impuls mit und kosten Bruchenergie */
function brich(a, o, rx, ry, rz, ex, ez, lx, lz, hw, hl, [ax, az, bx, bz]) {
  let l = Math.hypot(ex, ez);
  if (l < 1e-4) hw - Math.abs(lx) < hl - Math.abs(lz) ? ((ex = -Math.sign(lx || 1)), (ez = 0)) : ((ex = 0), (ez = -Math.sign(lz || 1))), (l = 1);
  ex /= l;
  ez /= l;
  abraeumen(a, o, rx, ry, rz, ex * ax + ez * bx, ex * az + ez * bz, o.m || 10, o.p?.type === 'bale' ? 0 : o.p?.type === 'arrow' || o.p?.type === 'board' ? 500 : 60, 2 * o.r + 0.3, o.p?.type);
}
function abraeumen(a, o, rx, ry, rz, nx, nz, mo, bruch, w, art) {
  const V = tempo(a, rx, ry, rz), vn = -(V[0] * nx + V[2] * nz), m1 = traege(a, rx, ry, rz, nx, 0, nz);
  if (vn <= 0) return;
  const j = Math.min(vn / m1, vn / (m1 + 1 / mo) + bruch / Math.max(vn, 0.5));
  schub(a, rx, ry, rz, nx * j, 0, nz * j);
  if (vn < 1.2) return;
  o.gone = true;
  a.events.push({ k: 'break', o, v: [a.v[0], a.v[1], a.v[2]] });
  const f = seite(a, nx, nz), z = ZONEN[f], K = steif(a, f) * w, s = weg(z, (0.3 * ((0.5 * vn * vn) / (m1 + 1 / mo) + bruch)) / K), p = lok(a, rx, ry, rz);
  a.treffer([rx, ry, rz], [nx, 0, nz], { dv: j / a.m + 0.6, v0: vn, tief: Math.min(0.2, rest(z, s)), alt: 0, kraft: K * s, breit: w, hart: o.hard, art, f, u: f < 2 ? p[0] / (a.spec.W / 2) : p[2] / (a.spec.L / 2) });
}

/* ---------- Wände, Leitplanken, Zäune ---------- */
const KNOTEN = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
/* tiefste Wand je Punkt am Umfang suchen */
export function wandSuche(a, o, hw, hl) {
  let ex = o.bx - o.ax, ez = o.bz - o.az;
  const L = Math.hypot(ex, ez) || 1;
  ex /= L;
  ez /= L;
  const cx = a.pos[0] - o.ax, cz = a.pos[2] - o.az, sd = cx * ez - cz * ex;
  if (Math.abs(sd) > hl + 0.6) return;
  const al = cx * ex + cz * ez;
  if (al < -hl - 0.5 || al > L + hl + 0.5) return;
  const X = a.X, Z = a.Z, sg = sd < 0 ? -1 : 1;
  for (let q = 0; q < 8; q++) {
    const A = KNOTEN[q][0] * hw, B = KNOTEN[q][1] * hl, rx = X[0] * A + Z[0] * B, rz = X[2] * A + Z[2] * B, px = cx + rx, pz = cz + rz, u = px * ex + pz * ez;
    if (u < -0.02 || u > L + 0.02) continue;
    const c = a.kw[q];
    /* steckt das Blech schon in dieser Wand, bleibt die Seite dieselbe */
    let g = sg, nx = ez * g, nz = -ex * g;
    if (c && a.takt - c.takt <= 3 && Math.abs(c.nx * nx + c.nz * nz) > 0.8 && c.nx * nx + c.nz * nz < 0) (g = -g), (nx = -nx), (nz = -nz);
    const s = 0.16 - (px * nx + pz * nz);
    if (s <= 0 || s > 1.75) continue;
    const t = a.wt[q];
    if (!t.o || s > t.s) {
      t.o = o;
      t.s = s;
      t.nx = nx;
      t.nz = nz;
      t.rx = rx;
      t.rz = rz;
    }
  }
}
export function wandDruck(a, hw, hl, dt) {
  const W = a.spec.W, L = a.spec.L;
  let summe = 0, erster = true;
  for (let q = 0; q < 8; q++) {
    const t = a.wt[q], o = t.o;
    if (!o) continue;
    if (o.brk) {
      if (!o.gone) abraeumen(a, o, t.rx, clamp(o.y + 0.45 - a.pos[1], -0.3, 0.3), t.rz, t.nx, t.nz, 25, 1500, 0.5, 'zaun');
      t.o = null;
      continue;
    }
    const f = seite(a, t.nx, t.nz), [A, B] = KNOTEN[q];
    /* der Punkt gehört nur zu den Seiten, an denen er liegt */
    if ((f < 2 && B !== (f ? -1 : 1)) || (f > 1 && A !== (f === 2 ? 1 : -1))) {
      t.o = null;
      continue;
    }
    t.f = f;
    t.w = f < 2 ? (A ? W / 4 + t.s * 0.5 : W / 2) : B ? L / 5 : (L * 3) / 5;
    summe += t.w;
  }
  /* zusammen nie breiter als das Auto */
  const voll = f => Math.min(1, (f < 2 ? W : L) / summe);
  for (let q = 0; q < 8; q++) {
    const t = a.wt[q], o = t.o;
    if (!o) continue;
    const u = t.f < 2 ? KNOTEN[q][0] : KNOTEN[q][1], ry = clamp(o.y + Math.min(0.5, o.h * 0.6) - a.pos[1], -0.3, 0.3);
    let c = a.kw[q];
    if (!c || a.takt - c.takt > 3 || c.f !== t.f || c.nx * t.nx + c.nz * t.nz < 0.85) {
      const V = tempo(a, t.rx, ry, t.rz);
      c = a.kw[q] = neu(a, t.f, u, t.s, V[0] * t.nx + V[2] * t.nz, dt);
    }
    c.takt = a.takt;
    c.nx = t.nx;
    c.nz = t.nz;
    c.haupt = erster;
    const p0 = c.puls;
    druck(a, c, t.s, t.w * voll(t.f), t.rx, ry, t.rz, t.nx, t.nz, u, dt, { mu: o.mu ?? 0.45, ko: o.ko, tief: o.tief, hart: o.hard, art: o.w?.kind || 'wand', anteil: t.w / summe });
    if (c.puls && !p0) erster = false;
    t.o = null;
  }
}

/* ---------- Auto gegen Auto ---------- */
const achsen = c => {
  const l = Math.hypot(c.Z[0], c.Z[2]) || 1, fx = c.Z[0] / l, fz = c.Z[2] / l;
  return [[fx, fz, c.spec.L / 2 - 0.02], [fz, -fx, c.spec.W / 2 - 0.02]];
};
export function carHit(a, b, dt = 1 / 120) {
  const dx = b.pos[0] - a.pos[0], dz = b.pos[2] - a.pos[2], dy = b.pos[1] - a.pos[1];
  if (dx * dx + dz * dz > 30 || Math.abs(dy) > 1.25) return 0;
  const A = achsen(a), B = achsen(b), ALLE = [...A, ...B];
  let c = a.kp.get(b), pen = 1e9, k = -1, sg = 1;
  const alt = c && a.takt - c.takt <= 5 ? c : null;
  for (let i = 0; i < 4; i++) {
    const [x, z] = ALLE[i];
    let r = 0;
    for (const [u, w, h] of ALLE) r += Math.abs(u * x + w * z) * h;
    const d = dx * x + dz * z, p = r - Math.abs(d);
    if (p <= 0) return 0;
    /* die einmal getroffene Seite bleibt es, solange sich die Autos berühren */
    if (alt ? i === alt.k : p < pen) (k = i), (sg = d < 0 ? 1 : -1), (pen = p);
  }
  if (alt && alt.sg !== sg) (pen = 0.02), (sg = alt.sg);
  const nx = ALLE[k][0] * sg, nz = ALLE[k][1] * sg, tx = -nz, tz = nx;
  /* Kontaktpunkt: Mittel der Ecken, die im anderen Rechteck liegen */
  let cx = 0, cz = 0, n = 0;
  const ecken = (P, p, Q, q) => {
    for (const i of [1, -1]) for (const j of [1, -1]) {
      const x = p.pos[0] + P[0][0] * P[0][2] * i + P[1][0] * P[1][2] * j, z = p.pos[2] + P[0][1] * P[0][2] * i + P[1][1] * P[1][2] * j, ux = x - q.pos[0], uz = z - q.pos[2];
      if (Math.abs(ux * Q[0][0] + uz * Q[0][1]) < Q[0][2] + 0.05 && Math.abs(ux * Q[1][0] + uz * Q[1][1]) < Q[1][2] + 0.05) (cx += x), (cz += z), n++;
    }
  };
  ecken(A, a, B, b);
  ecken(B, b, A, a);
  if (!n) (cx = (a.pos[0] + b.pos[0]) / 2), (cz = (a.pos[2] + b.pos[2]) / 2), (n = 1);
  cx /= n;
  cz /= n;
  /* Breite der Berührung: flach aneinander die ganze Überdeckung, über Eck ein Keil */
  const halb = P => P.reduce((r, [u, w, h]) => r + Math.abs(u * tx + w * tz) * h, 0), ha = halb(A), hb = halb(B), dt0 = dx * tx + dz * tz, breit = Math.max(0.2, Math.min(ha, dt0 + hb) - Math.max(-ha, dt0 - hb)), w = Math.min(breit, lerp(breit, 0.4 + 2 * pen, sat(Math.max(...[A, B].map(P => Math.min(Math.abs(P[0][0] * nx + P[0][1] * nz), Math.abs(P[1][0] * nx + P[1][1] * nz)))) / 0.2)));
  const ra = [cx - a.pos[0], cz - a.pos[2]], rb = [cx - b.pos[0], cz - b.pos[2]], vel = (q, r) => [q.v[0] + q.w[1] * r[1], q.v[2] - q.w[1] * r[0]], va = vel(a, ra), vb = vel(b, rb), rvx = va[0] - vb[0], rvz = va[1] - vb[1], vn = rvx * nx + rvz * nz;
  const inv = (q, r, x, z) => 1 / q.m + (r[1] * x - r[0] * z) ** 2 / q.I[1], schieb = (q, r, jx, jz) => {
    q.v[0] += jx / q.m;
    q.v[2] += jz / q.m;
    const t = (r[1] * jx - r[0] * jz) / q.I[1];
    for (let i = 0; i < 3; i++) q.w[i] += q.Y[i] * t;
  };
  const fa = seite(a, nx, nz), fb = seite(b, -nx, -nz), ort = (q, r, f) => (f < 2 ? (r[0] * q.X[0] + r[1] * q.X[2]) / (q.spec.W / 2) : (r[0] * q.Z[0] + r[1] * q.Z[2]) / (q.spec.L / 2)), ua = ort(a, ra, fa), ub = ort(b, rb, fb);
  if (!alt) {
    c = { k, sg, a: { f: fa, sm: beule(a, fa, ua) }, b: { f: fb, sm: beule(b, fb, ub) }, e: stosszahl(Math.abs(vn)), puls: false };
    c.vor = Math.max(0, pen - Math.max(0, -vn) * dt * 2 - 0.05 - rest(ZONEN[fa], c.a.sm) - rest(ZONEN[fb], c.b.sm));
    a.kp.set(b, c);
  }
  c.takt = a.takt;
  const za = ZONEN[c.a.f], zb = ZONEN[c.b.f], Ka = steif(a, c.a.f) * w, Kb = steif(b, c.b.f) * w, m1 = inv(a, ra, nx, nz) + inv(b, rb, nx, nz), teil = 1 / a.m / (1 / a.m + 1 / b.m);
  const raus = g => {
    a.pos[0] += nx * g * teil;
    a.pos[2] += nz * g * teil;
    b.pos[0] -= nx * g * (1 - teil);
    b.pos[2] -= nz * g * (1 - teil);
  };
  if (c.vor > 0) {
    const g = Math.min(c.vor, dt * 1.5);
    c.vor -= g;
    raus(g);
    pen -= g;
  }
  const s = pen - c.vor;
  if (s <= rest(za, c.a.sm) + rest(zb, c.b.sm)) {
    c.arb = 0;
    return 0;
  }
  /* beide Bleche tragen dieselbe Kraft: Eindringung so aufteilen */
  let lo = 0, hi = s;
  for (let i = 0; i < 11; i++) {
    const m = (lo + hi) / 2;
    if (Ka * last(za, m, c.a.sm) < Kb * last(zb, s - m, c.b.sm)) lo = m;
    else hi = m;
  }
  const sa = (lo + hi) / 2, sb = s - sa, F = (Ka * last(za, Math.min(sa, za.max), c.a.sm) + Kb * last(zb, Math.min(sb, zb.max), c.b.sm)) / 2;
  let staerke = 0;
  if (vn > -0.1) c.puls = false;
  else if (vn < -0.55 && !c.puls && F > 0) {
    c.puls = true;
    c.e = stosszahl(-vn);
    const E = (0.5 * vn * vn) / m1, j = ((1 + c.e) * -vn) / m1, tief = 0;
    melden(a, c.a, za, Ka, (E * Kb) / (Ka + Kb), j / a.m, -vn, [ra[0], tief, ra[1]], [nx, 0, nz], ua, w, 0.45, 'auto');
    melden(b, c.b, zb, Kb, (E * Ka) / (Ka + Kb), j / b.m, -vn, [rb[0], tief, rb[1]], [-nx, 0, -nz], ub, w, 0.45, 'auto');
    staerke = Math.max(j / a.m, j / b.m);
  }
  if (sa > c.a.sm) druecke(a, c.a.f, ua, (c.a.sm = Math.min(sa, za.max)));
  if (sb > c.b.sm) druecke(b, c.b.f, ub, (c.b.sm = Math.min(sb, zb.max)));
  /* gemeinsame Rechnung für beide Bleche: Arbeit beim Eindrücken und Rückweg */
  if (vn < 0) (c.arb = (c.arb || 0) - F * vn * dt), (c.um = pen);
  const ra0 = rest(za, c.a.sm) + rest(zb, c.b.sm), ruck = c.um > ra0 + 1e-4 ? Math.min(1, (c.e * c.e * c.arb) / Math.max(1e-6, (F * (s - ra0)) / 2 * ((c.um - ra0) / Math.max(1e-4, s - ra0)) ** 2)) : 1;
  let j = F * lerp(ruck, 1, sat(0.5 - vn / 0.2)) * dt;
  const zuviel = Math.max(sa - za.max, sb - zb.max);
  if (zuviel > 0) {
    j = Math.max(j, -vn / m1);
    raus(zuviel * 0.5);
  }
  if (j <= 0) return staerke;
  schieb(a, ra, nx * j, nz * j);
  schieb(b, rb, -nx * j, -nz * j);
  let qx = rvx - vn * nx, qz = rvz - vn * nz;
  const l = Math.hypot(qx, qz);
  if (l > 0.03) {
    qx /= l;
    qz /= l;
    const t = Math.min(0.3 * j, l / (inv(a, ra, qx, qz) + inv(b, rb, qx, qz)));
    schieb(a, ra, -qx * t, -qz * t);
    schieb(b, rb, qx * t, qz * t);
    a.scrape = Math.max(a.scrape, Math.min(0.6, l * 0.05));
  }
  return staerke;
}

/* ---------- Aufbau gegen Boden: Dach, Schweller, Unterboden ---------- */
/* Reibung von Blech auf dem Belag und wie viel der Energie im Auto bleibt */
export const GRUND = { asphalt: [0.42, 1], schotter: [0.5, 0.75], staub: [0.5, 0.75], schlamm: [0.5, 0.4], wiese: [0.6, 0.45], schnee: [0.2, 0.35], tiefschnee: [0.25, 0.15], geroell: [0.6, 0.6], lava: [0.6, 0.6] };
/* Käfig trägt nach FIA Vorschrift das 7,5fache Gewicht bei höchstens 50 mm Verformung */
export const dachweg = (a, E, oben) => Math.sqrt((2 * E) / ((oben ? (7.5 * 9.81 * a.m) / 0.05 / 2 : 900 * a.m)));
