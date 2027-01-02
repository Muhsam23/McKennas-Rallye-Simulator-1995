/* Lungau: sechs Etappen rund um Tamsweg. Eigenschaften der Gebiete und Etappen, reine Daten.
   Daten: BEV (ALS Gelände und Oberfläche 1 m, CC BY 4.0), basemap.at (Orthofoto, CC BY 4.0), OpenStreetMap (ODbL) */
const land = { pflaster: 1, fest: 1, fluss: 1, foto: 1, pan: 1, lungau: 1, hoch: 1.75 };
/* Bewuchs: Klasse 2 Nadelwald mit Fichte und Lärche, 3 Laubholz im Tal, n Rauschwert, R Zufall */
const arten = (k, n, R) => (k === 2 ? (n + R() * 0.45 > 0.98 ? 'laerche' : R() < 0.05 ? 'kiefer' : 'fichte') : n + R() * 0.5 > 0.95 ? 'birke' : R() < 0.16 ? 'eiche' : 'linde');
export const LUNGAU = {
  tamsweg: { ...land, arten, stadt: 1 },
  prebersee: { ...land, arten, halb: 3000 },
  ramingstein: { ...land, arten, halb: 3000 },
  mauterndorf: { ...land, arten, halb: 3000, stadt: 1 },
  katschberg: { ...land, arten, halb: 3000 },
  tauernpass: { ...land, arten, halb: 3200 },
};
/* gemeinsames Luftbild der Gegend ringsum, je Gegend nur einmal im Speicher */
let fern = null,
  welches = '';
export const lungauFern = (block, name = 'lungau_fern') => {
  if (welches !== name) [fern, welches] = [null, name];
  return (fern ??= (async () => {
    const im = new Image();
    im.src = 'data:image/webp;base64,' + (await block(`${name}-webp`));
    await im.decode();
    return im;
  })().catch(e => {
    fern = null;
    throw e;
  }));
};
export const LUNGAURALLIES = [
  {
    id: 'lungau', name: 'Lungau', im: 'im Lungau', land: 'Murtal, Tauern, Burgen, Almen', geo: 1,
    theme: 'bayern', surf: 'schotter', alt: 'asphalt', off: 'wiese', tyre: 'asphalt',
    stages: [
      { name: 'Tamsweg', geo: 't1', karte: 'tamsweg', len: 5533, seed: 55801, tod: 'tag', wx: 'klar' },
      { name: 'Prebersee', geo: 't2', karte: 'prebersee', len: 6254, seed: 55802, tod: 'morgen', wx: 'wolkig' },
      { name: 'Ramingstein', geo: 't3', karte: 'ramingstein', len: 6044, seed: 55803, tod: 'abend', wx: 'klar' },
      { name: 'Mauterndorf', geo: 't4', karte: 'mauterndorf', len: 7141, seed: 55804, tod: 'tag', wx: 'klar' },
      { name: 'Katschberg', geo: 't5', karte: 'katschberg', len: 6683, seed: 55805, tod: 'morgen', wx: 'klar' },
      { name: 'Tauernpass', geo: 't6', karte: 'tauernpass', len: 6891, seed: 55806, tod: 'tag', wx: 'wechselhaft' },
    ],
  },
];
