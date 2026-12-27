/* Technik der 13 Autos für die Fahrphysik. Massen sind Renngewichte mit Fahrer, Beifahrer, Ersatzrad und Sprit.
   Quellen: Datenblätter und Homologation der Vorbilder, Setupblätter Citroën C3 R5, Peugeot 208 R2 und Corsa Rally4
   (Federn, Sperren, Sturz, Bremsverteilung auf Schotter), Trägheiten nach Previati, Mastinu und Gobbi 2024.

   hub Hubraum l, cda Luftwiderstandsfläche m², cl Abtriebsfläche m² vorne/hinten (negativ = Auftrieb),
   u ungefederte Masse je Rad kg, b Reifenbreite gegen 205er, rz Rollzentrum m, cg Sturzgewinn (1 = Rad bleibt aufrecht),
   iz Faktor Gierträgheit, lage Motor l(ängs)/q(uer), dv/dh Sperre [Zug °, Schub °, Vorspannung Nm], dm Mitteldifferenzial,
   lag Ladedruckaufbau s, als Umluftsystem hält Ladedruck, bb Bremsanteil vorne auf Schotter, sync Schaltklauen 0 / Synchronringe 1 */
const std = { b: [1, 1], u: [40, 38], rz: [0.07, 0.10], cg: [0.35, 0.5], iz: 1, lage: 'l', starr: 0, dv: null, dh: null, dm: null, lag: 0, als: 0, bb: 0.61, sync: 0, je: 0.14 };
import { ALLTAG_TECHNIK } from './alltag.js';
import { passend } from './reifen.js';
export const TECHNIK = {
  ...ALLTAG_TECHNIK,
  /* Subaru Impreza 555 */
  tarvas: { hub: 2.0, cda: 0.82, cl: [-0.03, 0.24], dv: [35, 60, 60], dh: [45, 60, 100], dm: { typ: 'aktiv', max: 1100 }, lag: 0.55, als: 0.75, je: 0.16, u: [41, 38] },
  /* Lancia Delta HF Integrale */
  lumikko: { hub: 2.0, cda: 0.80, cl: [-0.03, 0.20], lage: 'q', dv: [60, 60, 40], dh: [40, 40, 60], dm: { typ: 'visko', k: 190 }, lag: 0.55, als: 0.6, je: 0.15, u: [42, 39] },
  /* Citroën Saxo Kit Car */
  cicala: { hub: 1.6, cda: 0.70, cl: [0.05, 0.14], lage: 'q', b: [0.98, 0.93], u: [34, 26], dv: [40, 63, 110], bb: 0.64, je: 0.075, rz: [0.06, 0.05], cg: [0.35, 0.1] },
  /* Opel Kadett GT/E */
  skarv: { hub: 1.9, cda: 0.80, cl: [-0.10, 0.02], b: [0.95, 1.04], u: [35, 57], starr: 1, rz: [0.10, 0.27], cg: [0.6, 1], dh: [45, 60, 90], sync: 0.4, je: 0.13, bb: 0.60 },
  /* Peugeot 205 Turbo 16 E2 */
  tatzel: { hub: 1.8, cda: 0.98, cl: [0.24, 0.62], lage: 'q', b: [1.02, 1.08], u: [40, 41], cg: [0.6, 0.6], iz: 0.94, dv: [60, 75, 40], dh: [45, 60, 80], dm: { typ: 'visko', k: 170 }, lag: 0.95, als: 0.1, je: 0.12, bb: 0.56 },
  /* Mini Cooper S */
  shrew: { hub: 1.3, cda: 0.72, cl: [-0.10, -0.08], lage: 'q', b: [0.72, 0.68], u: [23, 18], dv: [55, 65, 50], rz: [0.04, 0.0], cg: [0.6, 0.1], sync: 1, je: 0.075, bb: 0.65 },
  /* Alpine A110 1800 */
  belette: { hub: 1.8, cda: 0.55, cl: [-0.14, -0.04], b: [0.86, 1.08], u: [26, 31], rz: [0.08, 0.12], cg: [0.6, 0.5], iz: 1.02, dh: [45, 60, 70], sync: 0.6, je: 0.095, bb: 0.52 },
  /* Lancia Stratos */
  calabrone: { hub: 2.4, cda: 0.68, cl: [0.02, 0.24], lage: 'q', b: [0.98, 1.20], u: [33, 38], cg: [0.6, 0.45], iz: 0.86, dh: [40, 60, 90], sync: 0.3, je: 0.12, bb: 0.52 },
  /* Ford Escort RS1800 */
  stoat: { hub: 2.0, cda: 0.84, cl: [-0.13, 0.05], b: [0.97, 1.09], u: [35, 60], starr: 1, rz: [0.08, 0.26], cg: [0.35, 1], dh: [40, 60, 90], sync: 0.3, je: 0.12, bb: 0.60 },
  /* Audi quattro A2 */
  luchs: { hub: 2.1, cda: 0.90, cl: [-0.10, 0.12], u: [41, 40], iz: 1.08, dv: null, dh: [35, 45, 120], dm: { typ: 'fest', max: 2600 }, lag: 0.95, je: 0.17, sync: 0.6, bb: 0.62 },
  /* Lancia 037 */
  faina: { hub: 2.1, cda: 0.78, cl: [0.05, 0.36], b: [1.0, 1.18], u: [34, 38], cg: [0.6, 0.6], iz: 0.92, dh: [45, 60, 90], sync: 0.4, je: 0.13, bb: 0.52 },
  /* Porsche 911 SC RS */
  otter: { hub: 3.0, cda: 0.66, cl: [-0.12, 0.06], b: [0.98, 1.20], u: [33, 39], rz: [0.08, 0.10], cg: [0.35, 0.25], iz: 1.06, dh: [50, 60, 60], sync: 1, je: 0.14, bb: 0.52 },
  /* MG Metro 6R4 */
  badger: { hub: 3.0, cda: 1.02, cl: [0.52, 0.68], b: [1.02, 1.08], u: [40, 41], cg: [0.6, 0.6], iz: 0.92, dv: [55, 70, 50], dh: [45, 60, 80], dm: { typ: 'visko', k: 170 }, je: 0.12, bb: 0.57 },
};
export const technik = S => ({ ...std, hub: 2, cda: 0.8, cl: [0, 0], ...(TECHNIK[S.id] || { dv: S.drive.f ? [45, 60, 60] : null, dh: S.drive.r ? [45, 60, 60] : null, dm: S.drive.f && S.drive.r ? { typ: 'visko', k: 180 } : null }) });
/* Lamellensperre: Sperrmoment je Eingangsmoment aus dem Rampenwinkel */
export const rampe = g => (g >= 89 ? 0 : Math.min(0.8, 0.38 / Math.tan(g * Math.PI / 180)));
/* Traktion für die Autoauswahl: Anteil des Gewichts, den die Antriebsräder beim Herausbeschleunigen aus einer Kurve auf Schotter als Vortrieb übertragen.
   Rechnet mit denselben Werten wie die Fahrphysik: Gewichtsverteilung, Schwerpunkt, Reifenbreite, Sperren und Momentverteilung. */
const KIES = passend('schotter', 'schotter');
export const traktion = (S, quer = 0.3) => {
  const T = technik(S), G = S.mass * 9.81, R = S.wr, { f, r } = S.drive;
  const griff = (N, b) => S.grip * ((1 - KIES.lam) * KIES.mu * (1 - 0.13 * (Math.min(N / (4200 * b * R / 0.31), 3) - 1) * (1 - 0.5 * KIES.lam)) + KIES.lam * KIES.ml * 0.9);
  const rad = (N, b) => N * Math.sqrt(Math.max(0, griff(N, b) ** 2 - quer * quer));
  const achse = (N, b, D) => { const d = N * Math.min(0.5, quer * S.cgH / S.tr), innen = rad(N / 2 - d, b), aussen = rad(N / 2 + d, b); return Math.min(innen + aussen, (2 * innen + (D ? D[2] : 20) / R) / (1 - (D ? rampe(D[0]) : 0))); };
  const m = T.dm, M = f && r ? (m.typ === 'visko' ? m.k * 2.3 : m.typ === 'aktiv' ? m.max * 0.6 : m.max) / R : 0;
  let F = 0;
  for (let i = 0; i < 12; i++) {
    const last = F * S.cgH / S.wb, v = f ? achse(G * S.cgF - last, T.b[0], T.dv) : 0, h = r ? achse(G * (1 - S.cgF) + last, T.b[1], T.dh) : 0;
    F = Math.min(v + h, f ? (v + M) / f : Infinity, r ? (h + M) / r : Infinity);
  }
  return F / G;
};
