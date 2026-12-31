/* Laufen und Graz, St. Helena, Ascension und Tristan da Cunha: Etappen und Eigenschaften der Gebiete, reine Daten.
   Daten: BEV und basemap.at (CC BY 4.0), Bayerische Vermessungsverwaltung (CC BY 4.0), Copernicus GLO-30, Sentinel 2, ESA WorldCover (CC BY 4.0), OpenStreetMap (ODbL) */
import { insel } from './island_strecken.js';

const stadt = { pflaster: 1, stadt: 1, fest: 1, fluss: 1, foto: 1 };
export const GRENZE = { laufen: { ...stadt }, graz: { ...stadt }, plabutsch: { ...stadt } };

/* Bewuchs: Klasse 2 Nadelwald, 3 Laubwald, n Rauschwert, R Zufall */
const helena = (k, n, R) => (k === 2 ? 'norfolk' : n + R() * 0.7 > 0.95 ? 'eukalyptus' : R() < 0.4 ? 'akazie' : R() < 0.35 ? 'norfolk' : R() < 0.3 ? 'palme' : 'eukalyptus'),
  jamestown = (k, n, R) => (R() < 0.34 ? 'palme' : R() < 0.45 ? 'akazie' : n + R() * 0.5 > 0.8 ? 'norfolk' : 'feige'),
  ascension = (k, n, R) => (k === 2 ? 'norfolk' : n + R() * 0.6 > 0.85 ? 'banane' : R() < 0.5 ? 'akazie' : R() < 0.4 ? 'norfolk' : 'eukalyptus'),
  tristan = (k, n, R) => (R() < 0.12 ? 'norfolk' : 'phylica');
const sued = o => insel({ sued: 1, foto: 1, wuchs: 0.8, ...o });
export const ATLANTIK = {
  jamestown: sued({ arten: jamestown, strauch: ['kaktus', 'flachs'], gras: 'trocken' }),
  sandybay: sued({ arten: helena, strauch: ['flachs', 'flachs'], gras: 'gruen', schafe: 3 }),
  ascension: sued({ arten: ascension, strauch: ['akaziebusch', 'kaktus'], gras: 'trocken', schafe: 4 }),
  tristan: sued({ arten: tristan, strauch: ['tussock', 'flachs'], gras: 'gruen', schafe: 14, wuchs: 0.6 }),
};

const STRASSE = { geo: 1, theme: 'bayern', surf: 'schotter', alt: 'asphalt', off: 'wiese', tyre: 'asphalt' };
export const NEURALLIES = [
  {
    ...STRASSE, id: 'laufen', name: 'Laufen', im: 'in Laufen', land: 'Salzach, Altstadt, Lepperding, Seen',
    stages: [
      { name: 'Länderbrücke', geo: 'c1', karte: 'laufen', len: 5266, seed: 83410, tod: 'tag', wx: 'klar' },
      { name: 'Lepperding', geo: 'c2', karte: 'laufen', len: 5736, seed: 83411, tod: 'abend', wx: 'klar' },
      { name: 'Abtsdorfer See', geo: 'c3', karte: 'laufen', len: 5474, seed: 83416, tod: 'morgen', wx: 'wolkig' },
    ],
  },
  {
    ...STRASSE, id: 'graz', name: 'Graz', im: 'in Graz', land: 'Altstadt, Schlossberg, Leechwald, Plabutsch',
    stages: [
      { name: 'Hauptplatz', geo: 'a1', karte: 'graz', len: 4851, seed: 80101, tod: 'tag', wx: 'klar' },
      { name: 'Schlossberg', geo: 'a2', karte: 'graz', len: 4216, seed: 80102, tod: 'abend', wx: 'klar' },
      { name: 'Leechwald', geo: 'a3', karte: 'graz', len: 5527, seed: 80103, tod: 'morgen', wx: 'wolkig' },
      { name: 'Plabutsch', geo: 'b1', karte: 'plabutsch', len: 6233, seed: 80510, tod: 'tag', wx: 'wechselhaft' },
    ],
  },
  {
    ...STRASSE, id: 'atlantik', name: 'St. Helena, Ascension, Tristan da Cunha', im: 'im Südatlantik', land: 'Schluchten, Vulkane, Nebelwald, Kehren', off: 'lava',
    stages: [
      { name: 'Jamestown', geo: 'h1', karte: 'jamestown', len: 6532, seed: 12900, tod: 'tag', wx: 'klar', weg: 0x8a6f5a },
      { name: 'Ladder Hill', geo: 'h2', karte: 'jamestown', len: 6479, seed: 12901, tod: 'abend', wx: 'klar', weg: 0x8a6f5a },
      { name: 'Sandy Bay', geo: 's1', karte: 'sandybay', len: 6943, seed: 12910, tod: 'tag', wx: 'wechselhaft', weg: 0x86664f },
      { name: 'Green Mountain', geo: 'n1', karte: 'ascension', len: 5286, seed: 97530, tod: 'morgen', wx: 'wolkig', weg: 0x7c5645 },
      { name: 'Donkey Plain', geo: 'n2', karte: 'ascension', len: 7002, seed: 97531, tod: 'tag', wx: 'klar', weg: 0x7c5645 },
      { name: 'Tristan da Cunha', geo: 't1', karte: 'tristan', len: 6425, seed: 75800, tod: 'tag', wx: 'wechselhaft', weg: 0x5c524a },
    ],
  },
];
