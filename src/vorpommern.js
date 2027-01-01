/* Loitz Greifswald: fünf Etappen auf der L 261, von der Peene bis an den Ryck. Etappen und Eigenschaften der Gebiete, reine Daten.
   Daten: GeoBasis-DE/M-V (DGM1, DOM1, DOP20, LoD2, CC BY 4.0), OpenStreetMap (ODbL) */
const land = { pflaster: 1, fest: 1, fluss: 1, foto: 1, norden: 1, hoch: 1.72 };
/* Bewuchs: Klasse 2 Nadelwald, 3 Laubwald, n Rauschwert, R Zufall */
const arten = (k, n, R) => (k === 2 ? (R() < 0.78 ? 'kiefer' : 'fichte') : n + R() * 0.5 > 1.02 ? 'birke' : R() < 0.24 ? 'eiche' : R() < 0.1 ? 'birke' : 'linde');
export const VORPOMMERN = {
  loitz: { ...land, arten, halb: 3000 },
  vierow: { ...land, arten, halb: 3000 },
  goermin: { ...land, arten, halb: 3000 },
  dersekow: { ...land, arten },
  greifswald: { ...land, arten },
};
export const NORDRALLIES = [
  {
    id: 'loitzgreifswald', name: 'Loitz Greifswald', im: 'zwischen Loitz und Greifswald', land: 'Peene, Alleen, Dörfer, Hansestadt', geo: 1,
    theme: 'bayern', surf: 'schotter', alt: 'asphalt', off: 'wiese', tyre: 'asphalt',
    stages: [
      { name: 'Loitz', geo: 'o1', karte: 'loitz', len: 6631, seed: 17121, tod: 'morgen', wx: 'klar' },
      { name: 'Vierow', geo: 'o2', karte: 'vierow', len: 5223, seed: 17122, tod: 'tag', wx: 'wolkig' },
      { name: 'Görmin', geo: 'o3', karte: 'goermin', len: 5568, seed: 17123, tod: 'tag', wx: 'wechselhaft' },
      { name: 'Dersekow', geo: 'o4', karte: 'dersekow', len: 5898, seed: 17498, tod: 'abend', wx: 'klar' },
      { name: 'Greifswald', geo: 'o5', karte: 'greifswald', len: 6447, seed: 17489, tod: 'tag', wx: 'klar' },
    ],
  },
];
