/* Retro Klasse: eigene Entwürfe, deren Fahrwerte sich an technischen Daten
   historischer Rallyewagen von 1964 bis 1985 orientieren. */
const r0 = v => Math.round(v / 50) * 50;
function car(o) {
  const m = o.mass, F = o.cgF, stat = q => m * 9.81 * q / 2, k = [r0(stat(F) / 0.108), r0(stat(1 - F) / 0.108)], d = k.map((v, i) => r0(2 * 0.475 * Math.sqrt(v * m * (i ? 1 - F : F) / 2)));
  const rear = o.drive.f === 0, awd = o.drive.f > 0 && o.drive.r > 0, q = m / 1300, bf = m * o.wr;
  return { retro: 1, spring: k, damp: d, travel: 0.23, arb: awd ? [7600 * q, 8000 * q] : rear ? [9000 * q, 2800 * q] : [3600 * q, 13500 * q], brake: [r0(bf * (3.4 + 5.2 * F)), r0(bf * (7.0 - 5.6 * F))], hb: r0(bf * 7.2), steer: 0.62, idle: 1100, turbo: 0, shift: 0.24, inertia: 0.12, ...o };
}
const lin = (...a) => a;
export const RETRO = [
  car({
    id: 'shrew', name: 'Shrew 1300 S', klass: 'Kleinwagen von 1964', info: 'FWD, 1,3 l Sauger, 78 PS, 650 kg', crew: 'PELL / HARGREAVE', num: 52, eng: 'v',
    mass: 760, power: 57500, vmax: 43, grip: 0.96, traction: 0.42, wb: 2.03, tr: 1.24, wr: 0.262, L: 3.12, W: 1.48, H: 1.36, cgF: 0.62, cgH: 0.44,
    drive: { f: 1, r: 0, lockF: 0.34, lockC: 0, lockR: 0 },
    torque: [[800, 62], [2000, 90], [3200, 104], [4500, 104], [5800, 95], [6600, 80], [7200, 55]], red: 6900, inertia: 0.07,
    gears: [3.25, 1.95, 1.38, 1.0], final: 4.35, sound: { cyl: 4, uneven: 0.12, rasp: 0.35, turbo: 0, whine: 0.75 },
    shape: {
      top: lin([1.56, .765], [1.53, .81], [1.24, .85], [0.93, .878], [0.87, .89], [0.38, 1.245], [0.12, 1.335], [-0.42, 1.345], [-0.74, 1.27], [-1.04, .955], [-1.10, .94], [-1.50, .90], [-1.56, .84]),
      belt: lin([1.56, .71], [1.47, .775], [0.87, .82], [0, .845], [-1.0, .87], [-1.56, .81]), sill: lin([1.56, .30], [1.42, .21], [-1.4, .22], [-1.56, .34]),
      wide: lin([1.56, .655], [1.50, .70], [1.2, .72], [0, .72], [-1.3, .71], [-1.48, .68], [-1.56, .60]),
      roofW: 0.53, flare: 0.04, cowl: 0.89, ws: 0.34, rw: -0.76, deck: -1.07, doors: 2, wing: 'ohne', tumble: 0.05, chrom: 1, grill: 'oval', lampen: 'rund1', heck: 'rund', gurt: 1, spots: [-0.30, 0.30],
    },
    paint: { base: '#7fb6b0', a: '#f3ecd8', b: '#24383a', c: '#d8553a', style: 'dach', rim: '#e9e5d8', spokes: 0 },
  }),
  car({
    id: 'belette', name: 'Belette 1800', klass: 'Heckmotor Coupé von 1973', info: 'RWD, 1,8 l Sauger, 175 PS, 730 kg', crew: 'MARCHAND / DELVAUX', num: 17, eng: 'h',
    mass: 830, power: 128500, vmax: 53, grip: 0.99, traction: 0.58, wb: 2.10, tr: 1.36, wr: 0.296, L: 3.86, W: 1.62, H: 1.24, cgF: 0.42, cgH: 0.40,
    drive: { f: 0, r: 1, lockF: 0, lockC: 0, lockR: 0.55 },
    torque: [[900, 95], [2500, 145], [4000, 178], [5200, 195], [6400, 186], [7200, 170], [7800, 135]], red: 7500, inertia: 0.09,
    gears: [3.61, 2.37, 1.70, 1.30, 1.03], final: 4.1, sound: { cyl: 4, uneven: 0.03, rasp: 0.95, turbo: 0, whine: 0.55 },
    shape: {
      top: lin([1.93, .54], [1.85, .64], [1.42, .755], [0.99, .845], [0.92, .86], [0.29, 1.165], [0.02, 1.235], [-0.40, 1.24], [-0.74, 1.185], [-1.40, .925], [-1.47, .91], [-1.85, .82], [-1.93, .70]),
      belt: lin([1.93, .50], [1.80, .60], [0.99, .785], [0, .815], [-1.3, .85], [-1.93, .68]), sill: lin([1.93, .23], [1.72, .18], [-1.66, .20], [-1.93, .36]),
      wide: lin([1.93, .60], [1.81, .72], [1.4, .775], [0, .775], [-1.35, .80], [-1.78, .78], [-1.93, .68]),
      roofW: 0.54, flare: 0.055, cowl: 0.94, ws: 0.27, rw: -0.76, deck: -1.43, doors: 2, wing: 'ohne', tumble: 0.05, lampen: 'breit', heck: 'band', lamellen: 1, spots: [-0.22, 0.22],
    },
    paint: { base: '#e2702a', a: '#f4eddc', b: '#2a211d', c: '#f4eddc', style: 'band', rim: '#d9d6cc', spokes: 4 },
  }),
  car({
    id: 'calabrone', name: 'Calabrone 2400', klass: 'Mittelmotor Coupé von 1975', info: 'RWD, 2,4 l V6, 280 PS, 880 kg', crew: 'VANNUCCI / ORSI', num: 8, eng: 'm',
    mass: 985, power: 205500, vmax: 57, grip: 1.02, traction: 0.56, wb: 2.18, tr: 1.45, wr: 0.310, L: 3.72, W: 1.78, H: 1.24, cgF: 0.41, cgH: 0.40,
    drive: { f: 0, r: 1, lockF: 0, lockC: 0, lockR: 0.58 },
    torque: [[900, 115], [2500, 190], [4000, 240], [6000, 275], [7000, 268], [7800, 251], [8500, 190]], red: 8100, inertia: 0.11,
    gears: [3.143, 2.24, 1.762, 1.417, 1.154], final: 3.824, sound: { cyl: 6, uneven: 0.08, rasp: 1, turbo: 0, whine: 0.6 },
    shape: {
      top: lin([1.86, .52], [1.77, .62], [1.32, .775], [0.99, .87], [0.92, .885], [0.30, 1.18], [0.05, 1.235], [-0.36, 1.24], [-0.62, 1.205], [-1.24, 1.02], [-1.32, 1.01], [-1.77, .985], [-1.86, .82]),
      belt: lin([1.86, .49], [1.72, .59], [0.99, .80], [0, .835], [-0.8, .92], [-1.86, .80]), sill: lin([1.86, .21], [1.66, .17], [-1.6, .20], [-1.86, .36]),
      wide: lin([1.86, .66], [1.73, .81], [1.35, .865], [0.4, .82], [-0.4, .83], [-1.1, .89], [-1.7, .885], [-1.86, .78]),
      roofW: 0.55, flare: 0.05, cowl: 0.94, ws: 0.28, rw: -0.66, deck: -1.27, doors: 2, wing: 'lippe', scoop: 3, tumble: 0.05, lampen: 'rund1', heck: 'rund', lamellen: 1, spots: [-0.42, -0.15, 0.15, 0.42],
    },
    paint: { base: '#efc02c', a: '#1c1c20', b: '#1c1c20', c: '#efc02c', style: 'keil', rim: '#c9a13a', spokes: 5 },
  }),
  car({
    id: 'stoat', name: 'Stoat 2000 TC', klass: 'Heckantrieb Limousine von 1979', info: 'RWD, 2,0 l Sauger, 250 PS, 1040 kg', crew: 'HARGREAVE / PELL', num: 29, eng: 'v',
    mass: 1130, power: 184000, vmax: 53, grip: 1.02, traction: 0.44, wb: 2.40, tr: 1.43, wr: 0.312, L: 3.98, W: 1.72, H: 1.36, cgF: 0.50, cgH: 0.46,
    drive: { f: 0, r: 1, lockF: 0, lockC: 0, lockR: 0.62 },
    torque: [[900, 105], [3000, 165], [5000, 202], [6500, 217], [8000, 209], [9000, 195], [9400, 160]], red: 9000,
    gears: [2.30, 1.80, 1.36, 1.14, 1.0], final: 5.3, sound: { cyl: 4, uneven: 0, rasp: 1.1, turbo: 0, whine: 0.7 },
    shape: {
      top: lin([1.98, .85], [1.95, .90], [1.5, .94], [0.98, .97], [0.90, .982], [0.38, 1.285], [0.12, 1.355], [-0.55, 1.36], [-0.95, 1.30], [-1.60, 1.03], [-1.68, 1.01], [-1.90, .97], [-1.98, .86]),
      belt: lin([1.98, .79], [1.88, .87], [0.98, .905], [0, .92], [-1.4, .95], [-1.98, .84]), sill: lin([1.98, .33], [1.82, .25], [-1.76, .26], [-1.98, .38]),
      wide: lin([1.98, .78], [1.93, .815], [1.55, .825], [0, .82], [-1.6, .82], [-1.88, .80], [-1.98, .74]),
      roofW: 0.57, flare: 0.075, cowl: 0.93, ws: 0.36, rw: -0.97, deck: -1.64, doors: 2, wing: 'lippe', tumble: 0.05, chrom: 1, grill: 'stab', lampen: 'rund2', heck: 'band', gurt: 1, spots: [-0.42, -0.15, 0.15, 0.42],
    },
    paint: { base: '#efe9d9', a: '#3f6b4a', b: '#d89a2c', c: '#8c2f24', style: 'flanke', rim: '#c9a13a', spokes: 8 },
  }),
  car({
    id: 'luchs', name: 'Luchs Turbo 4', klass: 'Allrad Limousine von 1983', info: '4WD, 2,1 l Turbo, 360 PS, 1100 kg', crew: 'GRUBER / ZEHETNER', num: 11, eng: 'v',
    mass: 1200, power: 264500, vmax: 55, grip: 1.02, traction: 0.92, wb: 2.52, tr: 1.48, wr: 0.318, L: 4.40, W: 1.76, H: 1.36, cgF: 0.57, cgH: 0.48,
    drive: { f: 0.5, r: 0.5, lockF: 0.28, lockC: 0.80, lockR: 0.42 },
    torque: [[800, 115], [2000, 200], [3000, 350], [4000, 450], [5000, 440], [6000, 411], [7000, 361], [7600, 240]], red: 7300, turbo: 0.9, inertia: 0.15,
    gears: [2.95, 2.02, 1.48, 1.15, 0.93], final: 4.9, sound: { cyl: 5, uneven: 0.10, rasp: 0.85, turbo: 1.4, whine: 0.6 },
    shape: {
      top: lin([2.20, .84], [2.17, .89], [1.65, .94], [1.03, .975], [0.95, .988], [0.32, 1.295], [0.05, 1.355], [-0.58, 1.36], [-0.98, 1.315], [-1.46, 1.05], [-1.54, 1.035], [-2.12, 1.01], [-2.20, .90]),
      belt: lin([2.20, .78], [2.08, .86], [1.03, .91], [0, .925], [-1.4, .955], [-2.20, .88]), sill: lin([2.20, .27], [2.0, .22], [-1.96, .24], [-2.20, .34]),
      wide: lin([2.20, .79], [2.14, .835], [1.7, .845], [0, .845], [-1.8, .845], [-2.10, .82], [-2.20, .76]),
      roofW: 0.59, flare: 0.065, cowl: 0.98, ws: 0.30, rw: -1.00, deck: -1.50, doors: 4, wing: 'hoch', tumble: 0.04, kunst: 1, grill: 'stab', lampen: 'rund2', heck: 'band', spots: [-0.42, -0.15, 0.15, 0.42],
    },
    paint: { base: '#1f3f7a', a: '#dfe3e6', b: '#e46a2a', c: '#dfe3e6', style: 'haube', rim: '#dfe3e6', spokes: 6 },
  }),
  car({
    id: 'faina', name: 'Faina 2100 K', klass: 'Mittelmotor Prototyp von 1984', info: 'RWD, 2,1 l Kompressor, 325 PS, 960 kg', crew: 'ORSI / VANNUCCI', num: 34, eng: 'm',
    mass: 1055, power: 239000, vmax: 58, grip: 1.05, traction: 0.54, wb: 2.44, tr: 1.50, wr: 0.318, L: 3.92, W: 1.84, H: 1.26, cgF: 0.43, cgH: 0.42,
    drive: { f: 0, r: 1, lockF: 0, lockC: 0, lockR: 0.58 },
    torque: [[900, 160], [2000, 235], [3500, 292], [5000, 314], [6500, 305], [8000, 285], [8600, 205]], red: 8200,
    gears: [2.75, 1.94, 1.52, 1.23, 1.03], final: 4.6, sound: { cyl: 4, uneven: 0.02, rasp: 1, turbo: 0, whine: 1.5 },
    shape: {
      top: lin([1.96, .54], [1.87, .64], [1.36, .785], [1.02, .88], [0.94, .895], [0.30, 1.20], [0.05, 1.255], [-0.34, 1.26], [-0.58, 1.215], [-1.02, 1.005], [-1.10, .995], [-1.86, .965], [-1.96, .82]),
      belt: lin([1.96, .51], [1.80, .61], [1.02, .81], [0, .845], [-0.8, .92], [-1.96, .80]), sill: lin([1.96, .20], [1.74, .16], [-1.68, .19], [-1.96, .36]),
      wide: lin([1.96, .68], [1.82, .84], [1.45, .895], [0.5, .85], [-0.4, .86], [-1.2, .92], [-1.8, .91], [-1.96, .80]),
      roofW: 0.56, flare: 0.045, cowl: 0.96, ws: 0.28, rw: -0.62, deck: -1.05, doors: 2, wing: 'gross', scoop: 3, tumble: 0.04, lampen: 'breit', heck: 'rund', lamellen: 1, spots: [-0.22, 0.22],
    },
    paint: { base: '#7a1f33', a: '#d6d2c8', b: '#26262c', c: '#d6d2c8', style: 'streifen', rim: '#d6d2c8', spokes: 5 },
  }),
  car({
    id: 'otter', name: 'Otter 3000 B6', klass: 'Heckmotor Coupé von 1984', info: 'RWD, 3,0 l Boxer, 255 PS, 1057 kg', crew: 'LINDQVIST / DAHL', num: 44, eng: 'h',
    mass: 1140, power: 188000, vmax: 56, grip: 1.02, traction: 0.60, wb: 2.27, tr: 1.44, wr: 0.315, L: 4.22, W: 1.76, H: 1.31, cgF: 0.41, cgH: 0.44,
    drive: { f: 0, r: 1, lockF: 0, lockC: 0, lockR: 0.50 },
    torque: [[800, 135], [2500, 205], [4000, 236], [5500, 250], [6500, 251], [7200, 244], [8000, 180]], red: 7600,
    gears: [3.18, 2.0, 1.52, 1.24, 1.03], final: 4.4, sound: { cyl: 6, uneven: 0, rasp: 0.7, turbo: 0, whine: 0.35 },
    shape: {
      top: lin([2.11, .75], [2.07, .81], [1.6, .87], [1.01, .908], [0.93, .922], [0.33, 1.235], [0.07, 1.305], [-0.44, 1.31], [-0.76, 1.255], [-1.18, 1.005], [-1.26, .99], [-2.02, .925], [-2.11, .80]),
      belt: lin([2.11, .69], [1.99, .77], [1.01, .848], [0, .865], [-1.1, .90], [-2.11, .78]), sill: lin([2.11, .27], [1.9, .21], [-1.86, .23], [-2.11, .38]),
      wide: lin([2.11, .72], [2.04, .79], [1.6, .82], [0, .82], [-1.3, .84], [-1.95, .82], [-2.11, .70]),
      roofW: 0.56, flare: 0.06, cowl: 0.95, ws: 0.31, rw: -0.78, deck: -1.21, doors: 2, wing: 'lippe', tumble: 0.05, chrom: 1, lampen: 'rund1', heck: 'band', lamellen: 1, spots: [-0.22, 0.22],
    },
    paint: { base: '#b9bcb6', a: '#7b3b1f', b: '#d9822b', c: '#e8c06a', style: 'band', rim: '#3a3a3e', spokes: 5 },
  }),
  car({
    id: 'badger', name: 'Badger V6 4x4', klass: 'Allrad Kompakt von 1985', info: '4WD, 3,0 l V6 Sauger, 410 PS, 1040 kg', crew: 'WHITLOCK / REEVE', num: 21, eng: 'm',
    mass: 1130, power: 305500, vmax: 56, grip: 1.05, traction: 0.95, wb: 2.39, tr: 1.53, wr: 0.318, L: 3.64, W: 1.88, H: 1.42, cgF: 0.46, cgH: 0.45,
    drive: { f: 0.35, r: 0.65, lockF: 0.28, lockC: 0.66, lockR: 0.40 }, arb: [9200, 5600],
    torque: [[1000, 170], [2000, 255], [3500, 312], [5000, 346], [6500, 366], [8000, 350], [9000, 324], [9450, 240]], red: 9000,
    gears: [2.62, 1.88, 1.47, 1.19, 1.0], final: 5.6, sound: { cyl: 6, uneven: 0.05, rasp: 1.2, turbo: 0, whine: 1.2 },
    shape: {
      top: lin([1.82, .80], [1.78, .86], [1.36, .935], [1.01, .985], [0.94, .998], [0.33, 1.345], [0.04, 1.41], [-0.70, 1.42], [-1.12, 1.365], [-1.28, 1.30], [-1.64, 1.03], [-1.71, .99], [-1.82, .86]),
      belt: lin([1.82, .74], [1.68, .83], [1.01, .92], [0, .945], [-1.2, .99], [-1.82, .84]), sill: lin([1.82, .24], [1.62, .19], [-1.56, .21], [-1.82, .34]),
      wide: lin([1.82, .82], [1.74, .905], [1.35, .925], [0.45, .85], [-0.4, .855], [-0.9, .925], [-1.62, .925], [-1.82, .80]),
      roofW: 0.60, flare: 0.05, cowl: 0.97, ws: 0.30, rw: -1.20, deck: -1.67, doors: 2, wing: 'dach', scoop: 3, tumble: 0.04, kunst: 1, lampen: 'breit', heck: 'band', spots: [-0.42, -0.15, 0.15, 0.42],
    },
    paint: { base: '#f1efe8', a: '#23a0a6', b: '#1d1f25', c: '#e84f7a', style: 'block', rim: '#f1efe8', spokes: 6 },
  }),
];
