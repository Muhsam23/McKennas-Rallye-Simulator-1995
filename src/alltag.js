/* Klasse Alltag: zehn Autos, wie sie zwischen 1980 und 1995 auf der Straße standen. Reine Daten.
   Fahrwerte nach den Serienfahrzeugen. Massen mit zwei Personen, Ersatzrad und halbem Tank. */
const r0 = v => Math.round(v / 50) * 50;
function car(o) {
  const m = o.mass,
    F = o.cgF,
    k = [r0((m * 9.81 * F) / 2 / o.weg[0]), r0((m * 9.81 * (1 - F)) / 2 / o.weg[1])],
    d = k.map((v, i) => r0(2 * 0.36 * Math.sqrt((v * m * (i ? 1 - F : F)) / 2))),
    awd = o.drive.f > 0 && o.drive.r > 0,
    q = m / 1300,
    bf = m * o.wr;
  return {
    retro: 1, alltag: 1, spring: k, damp: d, travel: 0.21,
    arb: awd ? [4200 * q, 3000 * q] : o.drive.f ? [5200 * q, 4600 * q] : [8200 * q, 2200 * q],
    brake: [r0(bf * (2.9 + 4.6 * F)), r0(bf * (5.9 - 4.9 * F))], hb: r0(bf * 5.4),
    steer: 0.60, idle: 850, turbo: 0, shift: 0.28, inertia: 0.12, ...o,
  };
}
/* Drehmomentkurve aus Höchstwerten: M bei nM, P (W) bei nP, Abregeln bei red */
const kurve = (M, nM, P, nP, red) => {
  const w = n => (n * Math.PI) / 30,
    Mp = P / w(nP);
  return [[700, 0.62], [nM * 0.45, 0.82], [nM * 0.72, 0.945], [nM, 1]].map(([n, f]) => [Math.round(n), Math.round(M * f)])
    .concat([[Math.round((nM + nP) / 2), Math.round((M * 0.52 + Mp * 0.48))], [nP, Math.round(Mp)], [red, Math.round(Mp * 0.80)], [red + 400, Math.round(Mp * 0.5)]]);
};
const FWD = { f: 1, r: 0, lockF: 0, lockC: 0, lockR: 0 },
  RWD = { f: 0, r: 1, lockF: 0, lockC: 0, lockR: 0 };
const VIER = { cyl: 4, uneven: 0.04, rasp: 0.4, turbo: 0, whine: 0.3 };

/* kW, Nm, Gänge und Maße der Serienautos */
export const ALLTAG = [
  car({
    id: 'golf', name: 'VW Golf II CL', short: 'Golf', klass: 'Kompaktwagen von 1988', info: 'FWD, 1,6 l Sauger, 75 PS, 905 kg', crew: 'HUBER / LEITNER', num: 61,
    mass: 1075, power: 55000, vmax: 46.4, grip: 0.95, traction: 0.38, wb: 2.475, tr: 1.41, wr: 0.288, L: 3.985, W: 1.68, H: 1.415, cgF: 0.60, cgH: 0.50, weg: [0.125, 0.115], drive: FWD,
    torque: kurve(125, 2700, 55000, 5200, 6100), red: 6100, gears: [3.455, 1.944, 1.286, 0.909, 0.745], final: 3.94, sound: VIER, eng: 'v',
  }),
  car({
    id: 'panda', name: 'Fiat Panda 4x4', short: 'Panda', klass: 'Allrad Kleinwagen von 1986', info: '4WD zuschaltbar, 1,0 l Sauger, 50 PS, 790 kg', crew: 'BRUNNER / KOFLER', num: 62,
    mass: 955, power: 37000, vmax: 36.1, grip: 0.95, traction: 0.80, wb: 2.17, tr: 1.26, wr: 0.284, L: 3.41, W: 1.50, H: 1.47, cgF: 0.58, cgH: 0.54, weg: [0.115, 0.105],
    drive: { f: 0.5, r: 0.5, lockF: 0, lockC: 1, lockR: 0 },
    torque: kurve(78, 3000, 37000, 5500, 6300), red: 6300, gears: [3.909, 2.055, 1.342, 0.964, 0.830], final: 5.455, sound: { ...VIER, uneven: 0.08, whine: 0.6 }, eng: 'v', inertia: 0.08,
  }),
  car({
    id: 'kadett', name: 'Opel Kadett E 1.6i', short: 'Kadett E', klass: 'Kompaktwagen von 1989', info: 'FWD, 1,6 l Sauger, 75 PS, 900 kg', crew: 'WAGNER / STEINER', num: 63,
    mass: 1070, power: 55000, vmax: 47.2, grip: 0.95, traction: 0.38, wb: 2.52, tr: 1.40, wr: 0.286, L: 3.998, W: 1.665, H: 1.40, cgF: 0.61, cgH: 0.49, weg: [0.125, 0.115], drive: FWD,
    torque: kurve(125, 2600, 55000, 5200, 6200), red: 6200, gears: [3.55, 1.96, 1.30, 0.89, 0.71], final: 3.94, sound: VIER, eng: 'v',
  }),
  car({
    id: 'sierra', name: 'Ford Sierra 2.0i', short: 'Sierra', klass: 'Mittelklasse von 1987', info: 'RWD, 2,0 l Sauger, 115 PS, 1090 kg', crew: 'BAUER / PICHLER', num: 64,
    mass: 1265, power: 85000, vmax: 52.5, grip: 0.96, traction: 0.36, wb: 2.609, tr: 1.46, wr: 0.301, L: 4.425, W: 1.694, H: 1.407, cgF: 0.54, cgH: 0.49, weg: [0.125, 0.125], drive: RWD,
    torque: kurve(160, 4000, 85000, 5500, 6200), red: 6200, gears: [3.65, 1.97, 1.37, 1.0, 0.82], final: 3.62, sound: VIER, eng: 'v',
  }),
  car({
    id: 'bx', name: 'Citroën BX 14', short: 'BX', klass: 'Schrägheck von 1987', info: 'FWD, 1,4 l Sauger, 72 PS, 900 kg', crew: 'MOSER / EDER', num: 65,
    mass: 1070, power: 53000, vmax: 45.6, grip: 0.95, traction: 0.38, wb: 2.655, tr: 1.40, wr: 0.294, L: 4.237, W: 1.66, H: 1.36, cgF: 0.61, cgH: 0.48, weg: [0.165, 0.160], drive: FWD,
    torque: kurve(111, 3000, 53000, 5750, 6300), red: 6300, gears: [3.418, 1.810, 1.276, 0.975, 0.767], final: 4.06, sound: { ...VIER, rasp: 0.3 }, eng: 'v',
  }),
  car({
    id: 'e30', name: 'BMW 318i', short: '318i', klass: 'Sportliche Limousine von 1989', info: 'RWD, 1,8 l Sauger, 113 PS, 1100 kg', crew: 'GRUBER / BERGER', num: 66,
    mass: 1270, power: 83000, vmax: 54.2, grip: 0.97, traction: 0.37, wb: 2.57, tr: 1.41, wr: 0.304, L: 4.325, W: 1.645, H: 1.38, cgF: 0.53, cgH: 0.49, weg: [0.120, 0.120], drive: RWD,
    torque: kurve(162, 4250, 83000, 5500, 6200), red: 6200, gears: [3.72, 2.02, 1.32, 1.0, 0.81], final: 4.10, sound: { ...VIER, rasp: 0.5 }, eng: 'v',
  }),
  car({
    id: 'benz', name: 'Mercedes 190 E 2.0', short: '190 E', klass: 'Limousine von 1990', info: 'RWD, 2,0 l Sauger, 118 PS, 1170 kg', crew: 'FUCHS / WIMMER', num: 67,
    mass: 1345, power: 87000, vmax: 53.6, grip: 0.96, traction: 0.37, wb: 2.665, tr: 1.43, wr: 0.311, L: 4.448, W: 1.69, H: 1.375, cgF: 0.54, cgH: 0.49, weg: [0.130, 0.130], drive: RWD,
    torque: kurve(172, 3500, 87000, 5200, 6000), red: 6000, gears: [3.91, 2.17, 1.37, 1.0, 0.78], final: 3.46, sound: { ...VIER, rasp: 0.25 }, eng: 'v',
  }),
  car({
    id: 'volvo', name: 'Volvo 240 GL Kombi', short: '240', klass: 'Kombi von 1990', info: 'RWD, 2,3 l Sauger, 115 PS, 1335 kg', crew: 'LUND / HOLM', num: 68,
    mass: 1525, power: 85000, vmax: 47.2, grip: 0.95, traction: 0.38, wb: 2.65, tr: 1.40, wr: 0.312, L: 4.79, W: 1.71, H: 1.46, cgF: 0.50, cgH: 0.54, weg: [0.130, 0.125], drive: RWD,
    torque: kurve(185, 2750, 85000, 5100, 5900), red: 5900, gears: [4.03, 2.16, 1.37, 1.0, 0.82], final: 3.54, sound: { ...VIER, rasp: 0.3 }, eng: 'v', inertia: 0.16,
  }),
  car({
    id: 'lada', name: 'Lada 2107', short: 'Lada', klass: 'Limousine von 1982', info: 'RWD, 1,5 l Sauger, 75 PS, 1045 kg', crew: 'SOKOLOW / ORLOW', num: 69,
    mass: 1210, power: 55000, vmax: 41.7, grip: 0.94, traction: 0.38, wb: 2.424, tr: 1.345, wr: 0.286, L: 4.145, W: 1.62, H: 1.446, cgF: 0.53, cgH: 0.52, weg: [0.125, 0.125], drive: RWD,
    torque: kurve(108, 3500, 55000, 5600, 6200), red: 6200, gears: [3.67, 2.10, 1.36, 1.0, 0.82], final: 4.10, sound: { ...VIER, uneven: 0.07, rasp: 0.45 }, eng: 'v',
  }),
  car({
    id: 'twingo', name: 'Renault Twingo', short: 'Twingo', klass: 'Kleinwagen von 1993', info: 'FWD, 1,2 l Sauger, 55 PS, 790 kg', crew: 'MARTIN / PETIT', num: 70,
    mass: 955, power: 40000, vmax: 41.7, grip: 0.95, traction: 0.38, wb: 2.347, tr: 1.40, wr: 0.267, L: 3.433, W: 1.63, H: 1.423, cgF: 0.63, cgH: 0.50, weg: [0.120, 0.115], drive: FWD,
    torque: kurve(90, 2800, 40000, 5300, 6000), red: 6000, gears: [3.364, 1.864, 1.321, 0.967, 0.794], final: 3.87, sound: { ...VIER, uneven: 0.06 }, eng: 'v', inertia: 0.09,
  }),
];

/* Zusatzangaben für die Fahrphysik, Bedeutung wie in technik.js */
const zahm = { sync: 1, b: [0.86, 0.86], cg: [0.45, 0.45], bb: 0.66 };
export const ALLTAG_TECHNIK = {
  golf: { ...zahm, hub: 1.6, cda: 0.65, cl: [-0.08, -0.06], lage: 'q', u: [32, 26], rz: [0.05, 0.02], cg: [0.4, 0.1], je: 0.16 },
  panda: { ...zahm, hub: 1.0, cda: 0.92, cl: [-0.10, -0.08], b: [0.74, 0.74], u: [28, 42], rz: [0.06, 0.26], cg: [0.4, 1], starr: 1, dm: { typ: 'fest', max: 1500 }, je: 0.11 },
  kadett: { ...zahm, hub: 1.6, cda: 0.60, cl: [-0.07, -0.04], lage: 'q', u: [31, 25], rz: [0.05, 0.02], cg: [0.4, 0.1], je: 0.16 },
  sierra: { ...zahm, hub: 2.0, cda: 0.67, cl: [-0.09, -0.05], b: [0.92, 0.92], u: [34, 34], rz: [0.06, 0.10], cg: [0.4, 0.6], je: 0.18, bb: 0.62 },
  bx: { ...zahm, hub: 1.4, cda: 0.63, cl: [-0.07, -0.04], lage: 'q', b: [0.82, 0.82], u: [32, 26], rz: [0.05, 0.03], cg: [0.4, 0.1], je: 0.14 },
  e30: { ...zahm, hub: 1.8, cda: 0.64, cl: [-0.10, -0.03], b: [0.96, 0.96], u: [34, 35], rz: [0.06, 0.12], cg: [0.45, 0.6], je: 0.17, bb: 0.60 },
  benz: { ...zahm, hub: 2.0, cda: 0.62, cl: [-0.08, -0.02], b: [0.92, 0.92], u: [36, 36], rz: [0.05, 0.08], cg: [0.5, 0.75], je: 0.19, bb: 0.61 },
  volvo: { ...zahm, hub: 2.3, cda: 0.86, cl: [-0.08, -0.06], b: [0.92, 0.92], u: [38, 60], rz: [0.07, 0.25], cg: [0.4, 1], starr: 1, iz: 1.12, je: 0.22, bb: 0.60 },
  lada: { ...zahm, hub: 1.5, cda: 0.93, cl: [-0.10, -0.06], u: [35, 55], rz: [0.07, 0.26], cg: [0.5, 1], starr: 1, je: 0.16, bb: 0.62 },
  twingo: { ...zahm, hub: 1.2, cda: 0.68, cl: [-0.07, -0.06], lage: 'q', b: [0.74, 0.74], u: [27, 22], rz: [0.05, 0.03], cg: [0.4, 0.1], je: 0.12 },
};
/* Klang aus den vorhandenen Aufnahmen */
export const ALLTAG_TON = {
  golf: { b: 'renault', v: 0.94, eq: [[340, 0.8, 2]], knall: 0.04 },
  panda: { b: 'bmc', v: 1.10, eq: [[700, 0.8, 2]], knall: 0.05 },
  kadett: { b: 'renault', v: 1.0, eq: [[420, 0.8, 1.5]], knall: 0.04 },
  sierra: { b: 'rallye', v: 0.90, eq: [[300, 0.8, 2]], knall: 0.05 },
  bx: { b: 'bmc', v: 0.94, eq: [[380, 0.8, 1.5]], knall: 0.04 },
  e30: { b: 'rallye', v: 1.0, eq: [[460, 0.8, 2]], knall: 0.05 },
  benz: { b: 'rallye', v: 0.86, eq: [[260, 0.8, 2]], knall: 0.03 },
  volvo: { b: 'bmc', v: 0.82, eq: [[240, 0.8, 2.5]], knall: 0.04 },
  lada: { b: 'bmc', v: 0.98, eq: [[560, 0.9, 2.5]], knall: 0.10 },
  twingo: { b: 'bmc', v: 1.04, eq: [[480, 0.8, 1.5]], knall: 0.04 },
};
