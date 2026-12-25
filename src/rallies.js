/* Rallye Nicklgut nach echten Straßen, dazu vier erfundene Rallyes mit je vier Etappen. */
/* Kurvengrade: 0 Kehre, 1 bis 6 von eng nach schnell */
export const SURF = {
  schotter: { name: 'Schotter', mu: 0.84, kp: 0.17, ap: 0.21, fall: 0.03, roll: 0.022, rough: 0.012, dust: 1.0, col: 0x9d948a, loose: 1 },
  staub:    { name: 'Staub',    mu: 0.79, kp: 0.18, ap: 0.23, fall: 0.03, roll: 0.024, rough: 0.014, dust: 1.6, col: 0xc4b69f, loose: 1 },
  asphalt:  { name: 'Asphalt',  mu: 1.06, kp: 0.09, ap: 0.125, fall: 0.16, roll: 0.012, rough: 0.005, dust: 0.05, col: 0x8d8a84, loose: 0 },
  schnee:   { name: 'Schnee',   mu: 0.42, kp: 0.20, ap: 0.24, fall: 0.02, roll: 0.028, rough: 0.008, dust: 1.1, col: 0xeef4fb, loose: 1 },
  schlamm:  { name: 'Schlamm',  mu: 0.62, kp: 0.22, ap: 0.25, fall: 0.02, roll: 0.038, rough: 0.015, dust: 0.35, col: 0x6b5238, loose: 1 },
  wiese:    { name: 'Wiese',    mu: 0.55, kp: 0.22, ap: 0.26, fall: 0.03, roll: 0.060, rough: 0.034, dust: 0.25, col: 0x6d6a3c, loose: 1 },
  tiefschnee:{ name: 'Tiefschnee', mu: 0.34, kp: 0.26, ap: 0.30, fall: 0.0, roll: 0.088, rough: 0.022, dust: 1.7, col: 0xf6faff, loose: 1 },
};

/* Reifenmischung wirkt als Faktor auf den Griffwert */
export const TYRES = {
  schotter: { name: 'Schotter', on: { schotter: 1, staub: 1, asphalt: 0.86, schnee: 0.80, schlamm: 0.96, wiese: 1, tiefschnee: 0.85 }, tough: 1 },
  asphalt:  { name: 'Asphalt',  on: { schotter: 0.80, staub: 0.80, asphalt: 1, schnee: 0.55, schlamm: 0.66, wiese: 0.75, tiefschnee: 0.55 }, tough: 0.55 },
  matsch:   { name: 'Matsch',   on: { schotter: 0.95, staub: 0.94, asphalt: 0.80, schnee: 0.88, schlamm: 1.12, wiese: 1.08, tiefschnee: 0.95 }, tough: 0.95 },
  spikes:   { name: 'Spikes',   on: { schotter: 0.82, staub: 0.80, asphalt: 0.62, schnee: 1.32, schlamm: 0.86, wiese: 0.9, tiefschnee: 1.1 }, tough: 0.8 },
};

export const RALLIES = [
  {
    id: "nicklgut",
      name: "Nicklgut",
      land: "Felder, Weiler, Hügel, Schotter",
      theme: "bayern",
      surf: "schotter",
      alt: "asphalt",
      off: "wiese",
      tyre: "asphalt",
      geo: 1,
      path: { w: [0.6, 0.8, 1.5, 2, 2, 1.4, 0.8], limit: 1.3, straight: [20, 140], s0: 0.32, crest: 0.45, width: [2.7, 3.2] },
      hills: { a: 1, l: 560, a2: 1, l2: 150, grade: 0.3 },
      water: 0,
      forest: 0.5,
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
      id:  'kivimets', name: 'Kivimets', land: 'Nadelwald, Seen, Kuppen', theme: 'wald',
    surf: 'schotter', off: 'wiese', tyre: 'schotter',
    path: { w: [0.2, 0.3, 0.8, 1.6, 2.4, 2.4, 1.6], limit: 1.15, straight: [25, 170], s0: 0.28, crest: 0.55, width: [2.9, 3.5] },
    hills: { a: 16, l: 420, a2: 5.5, l2: 130, grade: 0.11 }, water: 0.30, forest: 0.86,
    stages: [
      { name: 'Vanasilla', len: 3300, seed: 1108, tod: 'morgen', wx: 'wolkig' },
      { name: 'Kolmjärv', len: 3900, seed: 2231, tod: 'tag', wx: 'klar' },
      { name: 'Metsaküla', len: 3600, seed: 3307, tod: 'tag', wx: 'regen' },
      { name: 'Hirvemäe', len: 4400, seed: 4419, tod: 'abend', wx: 'wechselhaft' },
    ],
  },
  {
    id: 'sarrasco', name: 'Sarrasco', land: 'Staubige Bergstraßen, Steinmauern, Kehren', theme: 'sued',
    surf: 'staub', off: 'wiese', tyre: 'schotter', alt: 'asphalt',
    path: { w: [1.6, 1.3, 1.8, 1.9, 1.3, 0.7, 0.3], limit: 1.75, straight: [18, 105], s0: 0.34, crest: 0.22, width: [2.8, 3.2] },
    hills: { a: 95, l: 900, a2: 12, l2: 190, grade: 0.105 }, water: 0, forest: 0.52,
    stages: [
      { name: 'Valdorna', len: 3200, seed: 5512, tod: 'tag', wx: 'klar' },
      { name: 'Passo Cinghia', len: 3600, seed: 6627, tod: 'abend', wx: 'wolkig', mixed: 1 },
      { name: 'Torrebianca', len: 3500, seed: 7741, tod: 'tag', wx: 'gewitter', mixed: 2 },
      { name: 'Monte Grifo', len: 4100, seed: 8853, tod: 'morgen', wx: 'wechselhaft', mixed: 1 },
    ],
  },
  {
    id: 'aldrach', name: 'Aldrach Moor', land: 'Moor, Schlamm, Furten, Trockenmauern', theme: 'moor',
    surf: 'schlamm', off: 'wiese', tyre: 'matsch',
    path: { w: [0.6, 0.8, 1.5, 2.0, 2.0, 1.4, 0.8], limit: 1.3, straight: [20, 140], s0: 0.32, crest: 0.45, width: [2.7, 3.2] },
    hills: { a: 34, l: 560, a2: 7, l2: 150, grade: 0.12 }, water: 0.16, forest: 0.42, ford: 1,
    stages: [
      { name: 'Glen Orrin', len: 3100, seed: 9161, tod: 'morgen', wx: 'nebel' },
      { name: 'Black Cairn', len: 3700, seed: 10272, tod: 'tag', wx: 'regen' },
      { name: 'Sallow Burn', len: 3500, seed: 11383, tod: 'tag', wx: 'wechselhaft' },
      { name: 'Aldrach Head', len: 4200, seed: 12494, tod: 'abend', wx: 'gewitter' },
    ],
  },
  {
    id: 'hjelmfjell', name: 'Hjelmfjell', land: 'Schneewälle, Eis, Polarnacht', theme: 'schnee',
    surf: 'schnee', off: 'tiefschnee', tyre: 'spikes',
    path: { w: [0.4, 0.5, 1.1, 1.8, 2.3, 2.0, 1.2], limit: 1.25, straight: [25, 160], s0: 0.30, crest: 0.42, width: [3.0, 3.6] },
    hills: { a: 38, l: 620, a2: 6, l2: 140, grade: 0.10 }, water: 0, forest: 0.68, bank: 1,
    stages: [
      { name: 'Isdalen', len: 3300, seed: 13505, tod: 'morgen', wx: 'klar' },
      { name: 'Raudvatn', len: 3700, seed: 14616, tod: 'tag', wx: 'schneefall' },
      { name: 'Storskog', len: 3800, seed: 15727, tod: 'nacht', wx: 'klar' },
      { name: 'Hjelmtind', len: 4300, seed: 16838, tod: 'nacht', wx: 'schneesturm' },
    ],
  },
];

export const TOD = {
  morgen: { name: 'Morgen', sun: [0.62, 0.46, 0.35], fog: [90, 440], night: 0 },
  tag:    { name: 'Mittag', sun: [0.42, 0.80, 0.25], fog: [120, 520], night: 0 },
  abend:  { name: 'Abend',  sun: [-0.72, 0.34, 0.42], fog: [95, 450], night: 0 },
  nacht:  { name: 'Nacht',  sun: [-0.45, 0.60, 0.30], fog: [40, 290], night: 1 },
};
