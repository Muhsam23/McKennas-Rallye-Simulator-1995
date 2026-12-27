/* Rallyes Eismeer und Tschernobyl: Etappen und Eigenschaften der Gebiete, reine Daten */
const nord = { pflaster: 1, fest: 1, fluss: 1, ost: 1, fern: 4200 },
  zone = { pflaster: 1, fest: 1, fluss: 1, ost: 1, fern: 2600, leer: 1 };

/* Baumarten: Klasse 2 Nadelwald, 3 Laubwald, n Rauschwert, R Zufall */
const birken = (k, n, R) => (k === 2 ? (R() < 0.7 ? 'fichte' : 'kiefer') : R() < 0.94 ? 'birke' : 'fichte'),
  polesien = (k, n, R) => (k === 2 ? (R() < 0.86 ? 'kiefer' : R() < 0.5 ? 'birke' : 'fichte') : n + R() * 0.6 > 0.72 ? 'birke' : R() < 0.55 ? 'linde' : R() < 0.5 ? 'kiefer' : 'eiche');

/* Streckenpunkte mit freiem Blick auf das Denkmal */
const reihe = (a, b, s) => Array.from({ length: Math.floor((b - a) / s) + 1 }, (_, i) => a + i * s);

export const OSTKARTEN = {
  murmansk: { ...nord, blick: { x: 618.8, z: 606.9, h: 12, r: 15, von: [...reihe(3530, 3640, 10), ...reihe(4110, 4240, 7), ...reihe(4460, 4610, 7)] }, arten: birken, wuchs: 0.62, fels: 0.05, felsen: 6 },
  mustatunturi: { ...nord, arten: birken, wuchs: 0.4, fels: 0.42, felsen: 34, rosen: 0.35 },
  chibinen: { ...nord, arten: birken, wuchs: 0.45, fels: 0.34, felsen: 30, rosen: 0.5 },
  chalmerju: { ...nord, arten: birken, wuchs: 0.4, fels: 0.05, felsen: 2, rosen: 1, leer: 1 },
  tschernobyl: { ...zone, arten: polesien, risse: 1, strahl: 1 },
  duga: { ...zone, arten: polesien, risse: 1, strahl: 1, platten: 1 },
};

export const OSTRALLIES = [
  {
    id: 'eismeer', name: 'Eismeer', im: 'am Eismeer', land: 'Hafenstadt, Tundra, Pässe, Geisterstadt', geo: 1,
    theme: 'tundra', surf: 'schotter', alt: 'asphalt', off: 'wiese', tyre: 'schotter',
    stages: [
      { name: 'Murmansk', geo: 'u1', karte: 'murmansk', len: 6614, seed: 68990, tod: 'tag', wx: 'wolkig', tyre: 'asphalt' },
      { name: 'Mustatunturi', geo: 'm1', karte: 'mustatunturi', len: 6300, seed: 69600, tod: 'polar', wx: 'klar' },
      { name: 'Chibinen', geo: 'c1', karte: 'chibinen', len: 4766, seed: 67700, tod: 'tag', wx: 'wechselhaft' },
      { name: 'Chalmer Ju', geo: 'y1', karte: 'chalmerju', len: 6437, seed: 67945, tod: 'polar', wx: 'wolkig' },
    ],
  },
  {
    id: 'tschernobyl', name: 'Tschernobyl', im: 'in Tschernobyl', land: 'Prypjat, Kraftwerk, Flusshafen, Duga', geo: 1,
    theme: 'zone', surf: 'schotter', alt: 'asphalt', off: 'wiese', tyre: 'asphalt',
    stages: [
      { name: 'Prypjat', geo: 't1', karte: 'tschernobyl', len: 6672, seed: 51405, tod: 'tag', wx: 'wolkig' },
      { name: 'Kraftwerk', geo: 't2', karte: 'tschernobyl', len: 5359, seed: 51389, tod: 'morgen', wx: 'wolkig' },
      { name: 'Flusshafen', geo: 't3', karte: 'tschernobyl', len: 6025, seed: 51410, tod: 'tag', wx: 'klar', tyre: 'schotter' },
      { name: 'Duga', geo: 'g1', karte: 'duga', len: 5948, seed: 51305, tod: 'abend', wx: 'klar' },
    ],
  },
];
