import { clamp, lerp, sat, rng } from './util.js';

/* Regie der Wiederholung.
   Aus der Aufzeichnung aller Autos werden Höhepunkte gesucht: Unfälle, Rempler, Überholmanöver, Drifts, Sprünge, Start und Ziel.
   Im Mittelpunkt stehen die Wagen der Spieler, von außen gesehen. Blicke ins Auto bleiben kurz und selten, die langen Strecken ohne Ereignis fallen weg. */

/* Aufbau eines Bildes der Aufzeichnung: Ort 0, Lage 3, Tempo 7, Räder ab 18 je fünf Werte, Strecke 38, Abstand zur Mitte 39 */
export const BILD = 0.05, S = 38;
const up = a => 1 - 2 * (a[3] * a[3] + a[5] * a[5]);
const tempo = a => Math.hypot(a[7], a[9]);
const schraeg = a => {
  const x = a[3], y = a[4], z = a[5], w = a[6];
  const vx = a[7] * (1 - 2 * (y * y + z * z)) + a[9] * 2 * (x * z - y * w), vz = a[7] * 2 * (x * z + y * w) + a[9] * (1 - 2 * (x * x + y * y));
  return Math.abs(Math.atan2(vx, vz));
};
const luft = a => a[20] + a[25] + a[30] + a[35] < 0.5;
const weg = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);

/* Vor- und Nachlauf in Sekunden je Art */
const FENSTER = { unfall: [2.8, 2.6], dach: [2.6, 3.4], rempler: [2.4, 2.0], platz: [2.8, 2.4], drift: [0.7, 1.0], sprung: [1.5, 1.7], ziel: [4.6, 2.2], sieger: [3.4, 1.6] };

/* autos: [{ f, ev }], ich: Nummern der Spieler, der wichtigste zuerst, los: Startzeit, ziel: Zielstrecke in m */
export function hoehepunkte(autos, ich, los, ziel) {
  const H = [], n = Math.min(...ich.map(i => autos[i].f.length)), bild = t => clamp(Math.round(t / BILD), 0, n - 1), mein = i => ich.includes(i);
  const da = (i, k) => autos[i].f[Math.min(k, autos[i].f.length - 1)], fin = autos.map(A => { const k = A.f.findIndex(a => a[S] >= ziel); return k < 0 ? n : k; });
  const nah = (i, k) => { let b = -1, d = 9; autos.forEach((A, j) => { if (j === i) return; const e = weg(da(i, k), da(j, k)); if (e < d) { d = e; b = j; } }); return b; };
  autos.forEach((A, i) => {
    /* Treffer kurz hintereinander gehören zusammen */
    const T = []; for (const e of A.ev) if (e.k === 'hit' && e.t < n * BILD && e.t > los && e.t < fin[i] * BILD + 1) { const g = T[T.length - 1]; if (g && e.t - g.t1 < 1.3) { g.t1 = e.t; g.n++; if (e.dv > g.dv) { g.dv = e.dv; g.t = e.t; g.art = e.art; } } else T.push({ t: e.t, t1: e.t, dv: e.dv, art: e.art, n: 1 }); }
    for (const g of T) {
      const auto = g.art === 'auto', b = auto ? nah(i, bild(g.t)) : -1, m = mein(i) || mein(b); if (g.dv < (g.art === 'boden' ? 3.2 : auto ? (m ? 0.9 : 1.5) : m ? 1.8 : 2.4)) continue;
      H.push({ t: g.t, a: mein(b) && !mein(i) ? b : i, b: mein(b) && !mein(i) ? i : b, art: g.dv > 4 ? 'unfall' : 'rempler', w: (m ? 5.2 : 3.6) + Math.min(5, g.dv * 0.8) + 0.3 * Math.min(4, g.n), stark: g.dv });
    }
    for (const e of A.ev) if (e.wheel != null && e.t < n * BILD) H.push({ t: e.t, a: i, b: -1, art: 'unfall', w: 9 + (mein(i) ? 2 : 0), stark: 6 });
    /* Dach, Drift, Sprung */
    let d0 = -1, dm = 0, l0 = -1, u0 = -1; const N = Math.min(A.f.length, n);
    for (let k = bild(los + 2); k < N; k++) {
      const a = A.f[k], v = tempo(a), b = v > 9 ? schraeg(a) : 0, q = b > 0.4 && k < fin[i], l = v > 9 && luft(a);
      if (up(a) < 0.15) { if (u0 < 0) { u0 = k; H.push({ t: k * BILD, a: i, b: -1, art: 'dach', w: 9.5 + (mein(i) ? 2 : 0), stark: 6 }); } } else if (up(a) > 0.7) u0 = -1;
      if (q) { if (d0 < 0) { d0 = k; dm = 0; } dm = Math.max(dm, b); }
      if (d0 >= 0 && (!q || k === N - 1)) { const s = (k - d0) * BILD; if (s > 0.45 && (mein(i) || dm > 0.75)) H.push({ t: d0 * BILD, a: i, b: -1, art: 'drift', dauer: Math.min(s, 3.2), w: (mein(i) ? 3.4 : 2) + Math.min(2.2, s) + Math.min(1.5, dm) }); d0 = -1; }
      if (l && l0 < 0) l0 = k; if (!l && l0 >= 0) { const s = (k - l0) * BILD; if (s > 0.24) H.push({ t: l0 * BILD, a: i, b: -1, art: 'sprung', w: (mein(i) ? 3 : 1.6) + Math.min(3, s * 4) }); l0 = -1; }
    }
  });
  /* Überholmanöver: vorher klar dahinter, nachher klar davor, beide in Fahrt */
  for (let i = 0; i < autos.length; i++) for (let j = 0; j < autos.length; j++) {
    if (i === j) continue; const A = autos[i].f, B = autos[j].f, e = Math.min(A.length, B.length, fin[i], fin[j], n); let hinten = -1;
    for (let k = bild(los + 5); k < e; k++) {
      const d = A[k][S] - B[k][S]; if (d < -1.5) hinten = k; if (!(d >= 0 && hinten >= 0)) continue;
      let ok = 0; for (let q = k; q < Math.min(e, k + 90); q++) { const x = A[q][S] - B[q][S]; if (x < -1.5) break; if (x > 3) { ok = 1; break; } }
      if (ok && k - hinten < 100 && weg(A[k], B[k]) < 9 && Math.abs(A[k][39]) < 14) { const steht = tempo(B[k]) < 4, m = mein(i) ? 8 : mein(j) ? 6.8 : 4.6; H.push({ t: k * BILD, a: mein(j) && !mein(i) ? j : i, b: mein(j) && !mein(i) ? i : j, art: 'platz', w: m - (steht ? 2.5 : 0) }); }
      hinten = -1;
    }
  }
  const t = fin[ich[0]]; for (const i of ich) if (fin[i] < n) H.push({ t: fin[i] * BILD, a: i, b: -1, art: 'ziel', w: i === ich[0] ? 99 : 98 });
  const erst = fin.indexOf(Math.min(...fin)); if (!mein(erst) && fin[erst] < n && fin[erst] < t - 100) H.push({ t: fin[erst] * BILD, a: erst, b: -1, art: 'sieger', w: 5 });
  return H;
}

/* Kameras für Fahrbilder der Spielerwagen, reihum. INNEN: Blicke ins Auto, höchstens einer je 45 Sekunden Wiederholung */
const REIHE = ['strecke', 'vorn', 'strecke', 'bug', 'folgen', 'strecke', 'seite', 'strecke', 'rad', 'vorn', 'strecke', 'folgen'], INNEN = ['bord', 'mitfahrt', 'cockpit'];
export function schnittplan(autos, ich, los, ziel, saat = 1) {
  const R = rng(saat), n = Math.min(...ich.map(i => autos[i].f.length)), ende = (n - 3) * BILD, mein = i => ich.includes(i), P = [];
  const H = hoehepunkte(autos, ich, los, ziel).sort((a, b) => b.w - a.w), rennen = Math.max(1, ende - los), L = clamp(rennen * 0.5, Math.min(rennen, 45), 105);
  const summe = f => P.reduce((s, p) => s + (f(p) ? p.t1 - p.t0 : 0), 0), frei = (a, b) => P.every(p => b <= p.t0 + 1e-6 || a >= p.t1 - 1e-6);
  const start = Math.min(ende, los + 6.6); const ab0 = Math.min(start, los + 2.6); P.push({ t0: Math.max(0, los - 1.3), t1: ab0, a: ich[0], b: -1, art: 'start', kam: 'start', t: los });
  if (start - ab0 > 1) P.push({ t0: ab0, t1: start, a: ich[1] ?? ich[0], b: -1, art: 'start', kam: 'oben', t: (ab0 + start) / 2 });
  const oft = {};
  for (const h of H) {
    const F = FENSTER[h.art]; let a = Math.max(0, h.t - F[0]), b = Math.min(ende, h.t + (h.dauer || 0) + F[1]); const muss = h.art === 'ziel';
    /* ein Stück darf wegfallen, wenn davor oder danach schon etwas läuft */
    for (const p of P) { if (p.t1 > a && p.t1 < h.t - 0.7) a = p.t1; if (p.t0 < b && p.t0 > h.t + (h.dauer || 0) + 0.7) b = p.t0; }
    if (b - a < 1.6 || !frei(a, b)) continue;
    if (!muss) { if (!mein(h.a) && !mein(h.b) && !['unfall', 'dach', 'sieger'].includes(h.art)) continue; const k = h.art + (mein(h.a) || mein(h.b)); if ((oft[k] = (oft[k] || 0) + 1) > (h.art === 'drift' || h.art === 'sprung' ? 3 : 7)) continue; if (summe(p => p.art !== 'fahrt') + b - a > L * 0.8) continue; if (!mein(h.a) && !mein(h.b) && summe(p => !mein(p.a) && !mein(p.b)) + b - a > L * 0.12) continue; }
    P.push({ ...h, t0: a, t1: b });
  }
  /* Rest mit den Spielerwagen füllen: gern in Kurven, dicht bei anderen, verteilt über das Rennen, zu zweit bekommen beide gleich viel Bildzeit */
  let nr = 0;
  while (summe(() => true) < L && nr < 40) {
    const wer = ich.reduce((x, i) => (summe(p => p.a === i) < summe(p => p.a === x) - 0.5 ? i : x), ich[0]), f = autos[wer].f, dauer = 4.4 + R() * 1.8; let best = null;
    for (let a = start; a + dauer <= ende; a += 0.8) {
      if (!frei(a, a + dauer)) continue; let q = 0; for (let t = a; t < a + dauer; t += 0.4) { const k = Math.min(f.length - 1, Math.round(t / BILD)), x = f[k], y = f[Math.min(f.length - 1, k + 4)], v = tempo(x), dreh = Math.abs(Math.atan2(x[7] * y[9] - x[9] * y[7], x[7] * y[7] + x[9] * y[9])) / 0.2; let d = 60; autos.forEach((A, j) => { if (j !== wer && A.f[k]) d = Math.min(d, weg(A.f[k], x)); }); q += sat(v / 25) * 0.5 + sat(dreh * v / 9) * 0.5 + 0.7 * sat(1.3 - d / 25) - (v < 3 ? 1.5 : 0); }
      let luecke = 14; for (const p of P) luecke = Math.min(luecke, Math.max(0, a > p.t1 ? a - p.t1 : p.t0 - a - dauer)); const w = q / (dauer / 0.4) + luecke * 0.07 + R() * 0.1; if (!best || w > best.w) best = { t0: a, t1: a + dauer, w };
    }
    if (!best) break; P.push({ ...best, a: wer, b: -1, art: 'fahrt', t: (best.t0 + best.t1) / 2 }); nr++;
  }
  P.sort((a, b) => a.t0 - b.t0);
  /* winzige Lücken schließen, lange Stücke in zwei Einstellungen teilen, Kameras verteilen */
  for (let i = 1; i < P.length; i++) if (P[i].t0 - P[i - 1].t1 < 1.2) P[i - 1].t1 = P[i].t0;
  const Q = []; let k = Math.floor(R() * REIHE.length), innen = 0, fahrten = 0; const blicke = Math.max(1, Math.round(summe(() => true) / 45)), takt = Math.max(2, Math.floor(P.filter(p => p.art === 'fahrt').length / blicke)), ab = Math.floor(R() * INNEN.length);
  const naechste = () => REIHE[k++ % REIHE.length];
  for (const p of P) {
    if (p.art === 'start') Q.push(p);
    else if (p.art === 'fahrt') {
      /* kurzer Blick ins Auto, danach gleich wieder der Wagen */
      if (fahrten++ % takt === 1 && innen < blicke) { const m = p.t0 + 2.4; Q.push({ ...p, t1: m, t: (p.t0 + m) / 2, kam: INNEN[(ab + innen++) % (p.a === ich[0] ? 3 : 2)] }); Q.push({ ...p, t0: m, t: (m + p.t1) / 2, kam: naechste() }); }
      else Q.push({ ...p, kam: naechste() });
    }
    else if (p.art === 'platz' || p.art === 'rempler') Q.push({ ...p, kam: R() < 0.45 ? 'oben' : 'strecke' });
    else if (p.art === 'drift') Q.push({ ...p, kam: R() < 0.7 ? 'strecke' : 'folgen' });
    else Q.push({ ...p, kam: 'strecke' });
  }
  /* nie zweimal hintereinander dieselbe Einstellung ohne Zeitsprung */
  for (let i = 1; i < Q.length; i++) if (Q[i].kam === Q[i - 1].kam && Q[i].t0 - Q[i - 1].t1 < 0.1) Q[i].kam = Q[i].kam === 'strecke' ? 'oben' : 'strecke';
  return Q;
}
/* Zeitlupe um einen harten Einschlag */
export const lupe = (p, t) => (p && (p.stark || 0) > 3.4 && t > p.t - 0.12 && t < p.t + 0.7 ? 0.38 : 1);

/* Leitplanke, Geländer oder Zaun zwischen Kamera und Auto */
function verdeckt(st, x0, z0, y0, x1, z1, y1) {
  const dx = x1 - x0, dz = z1 - z0, c = v => Math.floor(v / 12);
  for (let i = c(Math.min(x0, x1)); i <= c(Math.max(x0, x1)); i++) for (let j = c(Math.min(z0, z1)); j <= c(Math.max(z0, z1)); j++) for (const o of st.col.get(i * 100003 + j) || []) {
    if (o.t !== 's' || o.hard >= 1) continue; const ex = o.bx - o.ax, ez = o.bz - o.az, D = dx * ez - dz * ex; if (Math.abs(D) < 1e-6) continue;
    const qx = o.ax - x0, qz = o.az - z0, t = (qx * ez - qz * ex) / D, u = (qx * dz - qz * dx) / D; if (t > 0 && t < 1 && u >= 0 && u <= 1 && o.y + o.h > lerp(y0, y1, t) + 0.05) return true;
  }
  return false;
}
/* Standort an der Strecke: freie Sicht auf das Auto während der ganzen Einstellung, niemand fährt hindurch.
   pfade: Orte der Autos über die Zeit, das wichtige zuerst. Liefert [x, y, z] oder null. */
export function standort(st, pfade, mitte, R) {
  const X = pfade[0], [mx, , mz, ms] = mitte, i0 = clamp(Math.round(ms), 0, st.n - 1), wahl = [];
  for (const ds of [5, 11, 18, -5, 26]) for (const sd of [1, -1]) for (const [ab, ho] of [[1.5, 0.9], [2.8, 2.1], [5, 3.4], [0.4, 1.5]]) {
    const i = clamp(i0 + ds, 2, st.n - 3), d = sd * (st.hw[i] + ab), x = st.x[i] + Math.cos(st.h[i]) * d, z = st.z[i] - Math.sin(st.h[i]) * d, y = Math.max(st.height(x, z, i), st.water, st.spiegel(x, z)) + ho;
    if (y - st.y[i] > 6 || st.sicht(st.x[i], st.z[i], x, z, y, 0.6) < 0.999) continue; let sieht = 0, dm = 0, eng = 99;
    for (const f of pfade) for (const p of f) eng = Math.min(eng, Math.hypot(p[0] - x, p[2] - z)); if (eng < 2.3) continue;
    let stamm = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const o of st.col.get((Math.floor(x / 12) + a) * 100003 + Math.floor(z / 12) + b) || []) if (o.t === 'c' && Math.hypot(o.x - x, o.z - z) < o.r + 1.3) stamm = 1; if (stamm) continue;
    for (const p of X) {
      let ok = st.sicht(x, z, p[0], p[2], Math.max(y, p[1]) - 0.3, 0.1) > 0.98; const D = Math.hypot(p[0] - x, p[2] - z); dm += D / X.length; if (D > 75 || ok && verdeckt(st, x, z, y, p[0], p[2], p[1] + 0.35)) ok = false;
      for (let q = 1; ok && q < 6; q++) { const u = q / 6, a = lerp(x, p[0], u), b = lerp(z, p[2], u); if (st.height(a, b, i) > lerp(y, p[1] + 0.5, u)) ok = false; } sieht += ok ? 1 / X.length : 0;
    }
    /* andere Autos vor dem Wagen */ let zu = 0; X.forEach((p, i) => { for (let j = 1; j < pfade.length; j++) { const b = pfade[j][i]; if (!b) continue; const ex = p[0] - x, ez = p[2] - z, D = ex * ex + ez * ez, u = ((b[0] - x) * ex + (b[2] - z) * ez) / D; if (u > 0.05 && (1 - u) * Math.sqrt(D) > 1.8 && Math.abs((b[0] - x) * ez - (b[2] - z) * ex) / Math.sqrt(D) < 1.7 && lerp(y, p[1], u) < b[1] + 1.2) { zu += 1 / X.length; break; } } });
    /* Bäume im Blick */ let laub = 0; for (const p of [X[X.length >> 1]]) for (let q = 1; q < 5; q++) { const u = q / 5; laub += st.shadeAt(lerp(x, p[0], u), lerp(z, p[2], u)) * 0.25; }
    wahl.push({ p: [x, y, z], w: sieht * 4 - Math.abs(dm - 17) / 22 - laub * 0.5 - zu * 2.6 + R() * 0.7, sieht });
  }
  wahl.sort((a, b) => b.w - a.w); return wahl.length && wahl[0].sieht > 0.72 ? wahl[0].p : null;
}
