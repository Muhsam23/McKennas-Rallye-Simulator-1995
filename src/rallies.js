/* Rallyes auf echten Straßen: Niederbayern, die Zugspitze im Winter und im Sommer, das Eismeer, Tschernobyl und Island. */
/* Kurvengrade: 0 Kehre, 1 bis 6 von eng nach schnell */
import { OSTRALLIES } from './ostrallies.js';
export const SURF = {
  schotter: { name: 'Schotter', mu: 0.84, kp: 0.17, ap: 0.21, fall: 0.03, roll: 0.022, rough: 0.012, dust: 1.0, col: 0x9d948a, loose: 1 },
  staub:    { name: 'Staub',    mu: 0.79, kp: 0.18, ap: 0.23, fall: 0.03, roll: 0.024, rough: 0.014, dust: 1.6, col: 0xc4b69f, loose: 1 },
  asphalt:  { name: 'Asphalt',  mu: 1.06, kp: 0.09, ap: 0.125, fall: 0.16, roll: 0.012, rough: 0.005, dust: 0.05, col: 0x8d8a84, loose: 0 },
  schnee:   { name: 'Schnee',   mu: 0.42, kp: 0.20, ap: 0.24, fall: 0.02, roll: 0.028, rough: 0.008, dust: 1.1, col: 0xeef4fb, loose: 1 },
  schlamm:  { name: 'Schlamm',  mu: 0.62, kp: 0.22, ap: 0.25, fall: 0.02, roll: 0.038, rough: 0.015, dust: 0.35, col: 0x6b5238, loose: 1 },
  wiese:    { name: 'Wiese',    mu: 0.55, kp: 0.22, ap: 0.26, fall: 0.03, roll: 0.060, rough: 0.034, dust: 0.25, col: 0x6d6a3c, loose: 1 },
  geroell:  { name: 'Geröll',   mu: 0.70, kp: 0.21, ap: 0.25, fall: 0.02, roll: 0.045, rough: 0.036, dust: 0.9, col: 0xb7b1a6, loose: 1 },
  tiefschnee:{ name: 'Tiefschnee', mu: 0.34, kp: 0.26, ap: 0.30, fall: 0.0, roll: 0.088, rough: 0.022, dust: 1.7, col: 0xf6faff, loose: 1 },
};

/* Reifenmischung wirkt als Faktor auf den Griffwert */
export const TYRES = {
  schotter: { name: 'Schotter', on: { schotter: 1, staub: 1, asphalt: 0.86, schnee: 0.80, schlamm: 0.96, wiese: 1, geroell: 1, tiefschnee: 0.85 }, tough: 1 },
  asphalt:  { name: 'Asphalt',  on: { schotter: 0.80, staub: 0.80, asphalt: 1, schnee: 0.55, schlamm: 0.66, wiese: 0.75, geroell: 0.8, tiefschnee: 0.55 }, tough: 0.55 },
  matsch:   { name: 'Matsch',   on: { schotter: 0.95, staub: 0.94, asphalt: 0.80, schnee: 0.88, schlamm: 1.12, wiese: 1.08, geroell: 0.96, tiefschnee: 0.95 }, tough: 0.95 },
  spikes:   { name: 'Spikes',   on: { schotter: 0.82, staub: 0.80, asphalt: 0.62, schnee: 1.32, schlamm: 0.86, wiese: 0.9, geroell: 0.82, tiefschnee: 1.1 }, tough: 0.8 },
};

export const RALLIES = [
  {
    id: "nicklgut",
      name: "Nicklgut",
      im: "in Nicklgut",
      land: "Felder, Weiler, Hügel, Schotter",
      theme: "bayern",
      surf: "schotter",
      alt: "asphalt",
      off: "wiese",
      tyre: "asphalt",
      geo: 1,
      stages: [
        { name: "Hausbach", geo: "h1", karte: "hausbach", len: 5664, seed: 94474, tod: "tag", wx: "klar", tyre: "asphalt" },
        { name: "Ortenburg", geo: "o1", karte: "schloss", len: 4608, seed: 94495, tod: "tag", wx: "wolkig", tyre: "asphalt" },
        { name: "Nicklgut", geo: "e1", len: 3289, seed: 94496, tod: "tag", wx: "klar", tyre: "asphalt" },
        { name: "Eichetberg", geo: "e2", len: 4216, seed: 94497, tod: "morgen", wx: "wolkig", tyre: "schotter" },
        { name: "Neustift", geo: "e3", len: 4769, seed: 94498, tod: "tag", wx: "wechselhaft", tyre: "asphalt" },
        { name: "Isarhofen", geo: "e4", len: 4097, seed: 94499, tod: "abend", wx: "klar", tyre: "asphalt" },
      ],
    },
  {
    id: 'vilshofen', name: 'Vilshofen', im: 'in Vilshofen', land: 'Donau, Altstadt, Dörfer, Bachtäler', geo: 1,
    theme: 'bayern', surf: 'schotter', alt: 'asphalt', off: 'wiese', tyre: 'asphalt',
    stages: [
      { name: 'Donaubrücke', geo: 'v1', karte: 'vilshofen', len: 3362, seed: 94474, tod: 'tag', wx: 'klar' },
      { name: 'Schweiklberg', geo: 'v2', karte: 'vilshofen', len: 3448, seed: 94475, tod: 'morgen', wx: 'wolkig' },
      { name: 'Windorf', geo: 'w1', karte: 'windorf', len: 4676, seed: 94575, tod: 'tag', wx: 'wechselhaft' },
      { name: 'Perlbachtal', geo: 'w2', karte: 'windorf', len: 5681, seed: 94576, tod: 'abend', wx: 'klar' },
    ],
  },
  {
    id: 'passau', name: 'Passau', im: 'in Passau', land: 'Drei Flüsse, Altstadt, Veste, Ilz', geo: 1,
    theme: 'bayern', surf: 'schotter', alt: 'asphalt', off: 'wiese', tyre: 'asphalt',
    stages: [
      { name: 'Veste Oberhaus', geo: 'p1', karte: 'passau', len: 5076, seed: 94032, tod: 'tag', wx: 'klar' },
      { name: 'Altstadt', geo: 'p2', karte: 'passau', len: 4027, seed: 94033, tod: 'abend', wx: 'wolkig' },
      { name: 'Ilztal', geo: 'p3', karte: 'passau', len: 3221, seed: 94034, tod: 'morgen', wx: 'nebel' },
      { name: 'Hacklberg', geo: 'p4', karte: 'passau', len: 5129, seed: 94036, tod: 'tag', wx: 'regen' },
    ],
  },
  {
    id: 'donauisar', name: 'Donau und Isar', im: 'an Donau und Isar', land: 'Burgen, Kloster, Kehren, Auwald', geo: 1,
    theme: 'bayern', surf: 'schotter', alt: 'asphalt', off: 'wiese', tyre: 'asphalt',
    stages: [
      { name: 'Befreiungshalle', geo: 'k1', karte: 'kelheim', len: 3275, seed: 93309, tod: 'tag', wx: 'klar' },
      { name: 'Weltenburg', geo: 'k2', karte: 'kelheim', len: 6216, seed: 93310, tod: 'morgen', wx: 'wolkig' },
      { name: 'Bogenberg', geo: 'b1', karte: 'bogen', len: 4890, seed: 94327, tod: 'tag', wx: 'wechselhaft' },
      { name: 'Trausnitz', geo: 'l1', karte: 'landshut', len: 3553, seed: 84028, tod: 'abend', wx: 'klar' },
    ],
  },
  {
    id: 'bayerwald', name: 'Bayerischer Wald', im: 'im Bayerischen Wald', land: 'Schnee, Eis, Bergwald, Pässe', geo: 1,
    theme: 'schnee', surf: 'schnee', off: 'tiefschnee', tyre: 'spikes',
    stages: [
      { name: 'Ruselberg', geo: 'r1', karte: 'rusel', len: 4791, seed: 94469, tod: 'tag', wx: 'klar', schnee: 1 },
      { name: 'Arbersee', geo: 'a1', karte: 'arber', len: 5206, seed: 94252, tod: 'morgen', wx: 'wolkig', schnee: 1 },
      { name: 'Dreisessel', geo: 'd1', karte: 'dreisessel', len: 5782, seed: 94089, tod: 'abend', wx: 'regen', schnee: 1 },
      { name: 'Sonnenwald', geo: 'j1', karte: 'brotjackl', len: 5637, seed: 94572, tod: 'nacht', wx: 'klar', schnee: 1 },
    ],
  },
  {
    id: 'zugspitze', name: 'Zugspitze Winter', im: 'auf der Zugspitze', land: 'Gletscher, Schnee, Fels, Kehren', geo: 1,
    theme: 'schnee', surf: 'schnee', off: 'tiefschnee', tyre: 'spikes',
    stages: [
      { name: 'Zugspitzplatt', geo: 'z1', karte: 'zugspitze', len: 6615, seed: 82475, tod: 'tag', wx: 'klar', schnee: 1 },
      { name: 'Wetterwandeck', geo: 'z2', karte: 'zugspitze', len: 3916, seed: 82476, tod: 'morgen', wx: 'wolkig', schnee: 1 },
      { name: 'Riffelabfahrt', geo: 'w2', karte: 'eibsee_w', len: 3733, seed: 82491, tod: 'tag', wx: 'klar', schnee: 1, piste: 1 },
      { name: 'Grainau', geo: 'w1', karte: 'eibsee_w', len: 4125, seed: 82492, tod: 'abend', wx: 'regen', schnee: 1 },
    ],
  },
  {
    id: 'zugspitzesommer', name: 'Zugspitze Sommer', im: 'an der Zugspitze', land: 'Kalk, Geröll, Bergwald, Eibsee', geo: 1,
    theme: 'bayern', surf: 'schotter', alt: 'asphalt', off: 'wiese', tyre: 'schotter',
    stages: [
      { name: 'Eibsee', geo: 'g1', karte: 'eibsee', len: 6055, seed: 82493, tod: 'tag', wx: 'klar', tyre: 'asphalt' },
      { name: 'Riffelwald', geo: 'g2', karte: 'eibsee', len: 5311, seed: 82494, tod: 'morgen', wx: 'wolkig' },
      { name: 'Nordufer', geo: 'g3', karte: 'eibsee', len: 5271, seed: 82495, tod: 'abend', wx: 'klar' },
      { name: 'Zugspitzplatt', geo: 's1', karte: 'zugspitze_s', len: 5683, seed: 82496, tod: 'tag', wx: 'klar', off: 'geroell' },
    ],
  },
  ...OSTRALLIES,
];

import { ISLAND, ISLAND_SURF } from './island_strecken.js';
import { NEURALLIES } from './neustrecken.js';
import { NORDRALLIES } from './vorpommern.js';
import { LUNGAURALLIES } from './lungau.js';
import { VIERRALLIES } from './vierorte.js';
Object.assign(SURF, ISLAND_SURF); for (const t of Object.values(TYRES)) t.on.lava = t.on.staub * 0.92;
RALLIES.push(...ISLAND, ...NEURALLIES, ...NORDRALLIES, ...LUNGAURALLIES, ...VIERRALLIES);

export const TOD = {
  morgen: { name: 'Morgen', sun: [0.62, 0.46, 0.35], fog: [90, 440], night: 0 },
  tag:    { name: 'Mittag', sun: [0.42, 0.80, 0.25], fog: [120, 520], night: 0 },
  abend:  { name: 'Abend',  sun: [-0.72, 0.34, 0.42], fog: [95, 450], night: 0 },
  polar:  { name: 'Mitternachtssonne', sun: [0.34, 0.24, 0.90], fog: [110, 500], night: 0 },
  nacht:  { name: 'Nacht',  sun: [-0.45, 0.60, 0.30], fog: [40, 290], night: 1 },
};
