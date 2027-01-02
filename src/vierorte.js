/* Spielberg, Thien, Hart bei Chieming und Einbeck: je drei Etappen auf einer gemeinsamen Karte. Eigenschaften der Gebiete und Etappen, reine Daten.
   Daten: BEV und basemap.at, Bayerische Vermessungsverwaltung, LGLN Niedersachsen (alle CC BY 4.0), Copernicus GLO-30, Sentinel 2, OpenStreetMap (ODbL) */
const land = { pflaster: 1, fest: 1, fluss: 1, foto: 1, pan: 1, lungau: 1, eigen: 1, hoch: 1.75 };
/* Bewuchs: Klasse 2 Nadelwald, 3 Laubwald, n Rauschwert, R Zufall */
const murtal = (k, n, R) => (k === 2 ? (n + R() * 0.5 > 1.08 ? 'laerche' : R() < 0.06 ? 'kiefer' : 'fichte') : n + R() * 0.5 > 0.98 ? 'birke' : R() < 0.22 ? 'eiche' : 'linde'),
  huegel = (k, n, R) => (k === 2 ? (R() < 0.45 ? 'kiefer' : 'fichte') : n + R() * 0.5 > 1.05 ? 'birke' : R() < 0.38 ? 'eiche' : 'linde'),
  chiemgau = (k, n, R) => (k === 2 ? (R() < 0.05 ? 'kiefer' : 'fichte') : n + R() * 0.5 > 1.02 ? 'birke' : R() < 0.24 ? 'eiche' : 'linde'),
  leine = (k, n, R) => (k === 2 ? (R() < 0.12 ? 'kiefer' : 'fichte') : n + R() * 0.5 > 1.08 ? 'birke' : R() < 0.26 ? 'eiche' : 'linde');
export const VIERORTE = {
  spielberg: { ...land, arten: murtal, halb: 3200, stadt: 1, fernluft: 'spielberg_fern' },
  thien: { ...land, arten: huegel, halb: 3000, stadt: 1, fernluft: 'thien_fern', gruppe: 'bayern' },
  hart: { ...land, arten: chiemgau, halb: 3400, fernluft: 'hart_fern', dunst: 17000, gruppe: 'bayern' },
  einbeck: { ...land, arten: leine, halb: 3500, stadt: 1, fernluft: 'einbeck_fern', gruppe: 'bayern', leine: 1 },
};
const STRASSE = { geo: 1, theme: 'bayern', surf: 'schotter', alt: 'asphalt', off: 'wiese', tyre: 'asphalt' };
export const VIERRALLIES = [
  {
    ...STRASSE, id: 'spielberg', name: 'Spielberg', im: 'in Spielberg', land: 'Ennstalerstraße, Österreichring, Schönberg',
    stages: [
      { name: 'Ennstalerstraße', geo: 's1', karte: 'spielberg', len: 5604, seed: 87241, tod: 'tag', wx: 'klar' },
      { name: 'Österreichring', geo: 's2', karte: 'spielberg', len: 5373, seed: 87242, tod: 'abend', wx: 'klar' },
      { name: 'Schönberg', geo: 's3', karte: 'spielberg', len: 6003, seed: 87243, tod: 'morgen', wx: 'wolkig' },
    ],
  },
  {
    ...STRASSE, id: 'thien', name: 'Thien', im: 'in Thien', land: 'Steirisches Hügelland, Thieneggberg, Gnas',
    stages: [
      { name: 'Thien', geo: 't1', karte: 'thien', len: 5111, seed: 83421, tod: 'morgen', wx: 'klar' },
      { name: 'Thieneggberg', geo: 't2', karte: 'thien', len: 5042, seed: 83422, tod: 'abend', wx: 'klar' },
      { name: 'Gnas', geo: 't3', karte: 'thien', len: 5403, seed: 83423, tod: 'tag', wx: 'wechselhaft' },
    ],
  },
  {
    ...STRASSE, id: 'hart', name: 'Hart bei Chieming', im: 'in Hart bei Chieming', land: 'Chiemsee, Ising, Chiemgauer Berge',
    stages: [
      { name: 'Hart', geo: 'h1', karte: 'hart', len: 6630, seed: 83391, tod: 'morgen', wx: 'klar' },
      { name: 'Ising', geo: 'h2', karte: 'hart', len: 5036, seed: 83392, tod: 'tag', wx: 'klar' },
      { name: 'Chieming', geo: 'h3', karte: 'hart', len: 6508, seed: 83393, tod: 'abend', wx: 'wolkig' },
    ],
  },
  {
    ...STRASSE, id: 'einbeck', name: 'Einbeck', im: 'in Einbeck', land: 'Fachwerk, Marktplatz, Hube, Leine',
    stages: [
      { name: 'Altstadt', geo: 'e1', karte: 'einbeck', len: 4590, seed: 37571, tod: 'tag', wx: 'klar' },
      { name: 'Kuventhal', geo: 'e2', karte: 'einbeck', len: 7267, seed: 37572, tod: 'morgen', wx: 'wolkig' },
      { name: 'Salzderhelden', geo: 'e3', karte: 'einbeck', len: 4708, seed: 37573, tod: 'abend', wx: 'klar' },
    ],
  },
];
