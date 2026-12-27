import { V, clamp, lerp, sat, smooth } from './util.js';

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
/* Lenkwinkel vorne zu einer Wunschkrümmung: nötige Gierrate, daraus die Seitenkraft vorne und der Schräglauf dazu.
   Bricht das Heck aus, dreht dieselbe Rechnung von selbst ins Gegenlenken. frei: Schwimmwinkel, der ungestört bleiben darf */
export function haende(c, kd, frei = 0) {
  const S = c.spec, g = 9.81, sp = Math.max(0, c.speed()), vx = V.dot(c.v, c.X), r = V.dot(c.w, c.Y), beta = sp > 2.5 ? Math.atan2(vx, sp) : 0, mu = Math.max(0.25, c.haft);
  /* Schwimmwinkel, der zur Kurve passt: hinten brauchen die Reifen ebenfalls Schräglauf */
  const weich = lerp(0.045, 0.072, c.lose), schraeg = x => { x = clamp(x, -0.985, 0.985); return weich * x / Math.sqrt(1 - 0.93 * x * x); };
  /* Gefühl für die Reifen: wie viel Schräglauf brauchen sie gerade wirklich für ihre Seitenkraft (Bremsen, Gas, Belag, Temperatur) */
  if (sp > 5) for (const h of [0, 1]) {
    const A = c.wh[h * 2], B = c.wh[h * 2 + 1], x = (A.fy + B.fy) / (mu * Math.max(A.load + B.load, c.m * g * 0.18)), al = (h ? 0 : (A.steer + B.steer) / 2) - Math.atan2(vx + r * (h ? -c.b : c.a), sp), q = Math.abs(x);
    if (q > 0.05 && q < 0.9 && x * al > 0) c.gef[h] += (clamp(al / schraeg(x), 0.7, 3.2) - c.gef[h]) * 0.10 * smooth(0.05, 0.2, q);
  }
  const ay = kd * sp * sp, db = beta - (c.b * kd - schraeg(ay / (mu * g)) * lerp(c.gef[1], 1.6, c.lose)), be = Math.sign(db) * Math.max(0, Math.abs(db) - frei);
  const rs = kd * sp + clamp(be, -0.7, 0.7) * lerp(2.6, 2.0, c.lose) * smooth(3, 8, sp), wh = c.wh, hinten = wh[2].fy + wh[3].fy, Nv = Math.max(wh[0].load + wh[1].load, c.m * g * 0.18);
  /* mehr Schräglauf als am Scheitel der Kennlinie bringt nichts mehr */ const voll = lerp(0.112, 0.25, c.lose);
  const Fv = (c.I[1] * clamp((rs - r) / 0.16, -9, 9) + hinten * c.b - c.dreh * smooth(4, 9, sp)) / c.a, d1 = Math.atan2(vx + r * c.a, Math.max(sp, 1)) + clamp(schraeg(Fv / (mu * Nv)) * c.gef[0], -voll, voll) - c.mz, d0 = Math.atan(S.wb * kd);
  return clamp(lerp(d0, d1, smooth(2, 6, sp)), -S.steer, S.steer);
}
/* Lenkarbeit eines geübten Fahrers. Aus Abstand und Kurswinkel zur Linie folgt die Wunschkrümmung. */
export function lenken(c, linie, genau = 0, vq = 0) {
  const st = c.stage, sp = Math.max(0, c.speed()), s = c.p.s, ci = q => clamp(Math.round(q), 0, st.n - 1), S = c.spec, g = 9.81;
  const beta = sp > 2.5 ? Math.atan2(V.dot(c.v, c.X), sp) : 0, kurs = Math.atan2(c.Z[0], c.Z[2]) + beta, mu = Math.max(0.25, c.haft), v2 = Math.max(sp * sp, 9);
  let kf = 0; for (let j = 0; j < 6; j++) kf += st.k[ci(s + 0.8 + sp * (0.10 + j * 0.065) * lerp(1, 0.6, genau))] / 6;
  const ld = clamp(sp * 0.72, 4.6, 20) * lerp(1, 0.72, genau), ew = wrap(kurs - st.h[ci(s + sp * 0.12)]) - /* gewollte Querbewegung */ vq / Math.max(sp, 4), ey = clamp(c.p.d - linie, -2.6, 2.6);
  const km = 1.02 * mu * g / v2, kr = kf - ey / (ld * ld) - ew * 1.7 / ld, kd = clamp(kr, -km, km);
  c.kwunsch = kd; /* Wird es weiter außen, als die Reifen halten: so schnell ginge es gerade noch */ const ko = Math.abs(kr); c.vhalt = Math.abs(ey) < 2.5 && ko > 0.004 ? Math.sqrt(0.97 * mu * g / ko) : Infinity;
  if (sp < 1.5) return clamp(Math.atan(S.wb * (kf - ey * 0.09 - ew * 0.5)), -S.steer, S.steer);
  return haende(c, kd);
}
/* Gas und Bremse zur Wunschgeschwindigkeit: wer schon viel Seitenkraft braucht, bleibt weich am Pedal */
export function pedale(c, soll, biss, I) {
  const sp = Math.max(0, c.speed()), e = soll - sp, beta = Math.abs(sp > 4 ? Math.atan2(V.dot(c.v, c.X), sp) : 0), mu = Math.max(0.25, c.haft), quer = sat(Math.max(Math.abs(c.telem.latG), Math.abs(c.kwunsch || 0) * sp * sp * 0.085) / mu), D = c.spec.drive;
  const rest = Math.sqrt(Math.max(0.04, 1 - quer * quer)), hinten = D.f === 0;
  I.throttle = c.airT > 0.05 ? 0.35 : sat(e * lerp(0.5, 0.8, biss) + 0.10 + 0.14 * sat(sp / 25)) * (hinten ? lerp(0.30, 1, rest) * (1 - 0.8 * smooth(0.14, 0.45, beta)) : lerp(0.55, 1, rest) * (beta > 0.4 ? 0.6 : 1));
  I.brake = e < -0.5 ? sat((-e - 0.3) * 0.34) * lerp(0.35, 1, rest) * (1 - 0.6 * smooth(0.2, 0.5, beta)) : 0;
}
