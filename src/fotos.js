/* Autos nach echten Vorbildern: Maße, Umriss und Lackierung stammen aus Fotos, siehe QUELLEN.md */
import * as THREE from 'three';
import FOTO from './autos/autos.json';
import { FOTO_BILD } from './autobilder.js';
import { CARS } from './cars.js';
import { ALLTAG } from './alltag.js';
import { ALLTAG_FORM, ALLTAG_BILD } from './alltagbilder.js';
import { VANS } from './vans.js';

Object.assign(FOTO, ALLTAG_FORM);
Object.assign(FOTO_BILD, ALLTAG_BILD);
export { FOTO };

/* Name, Kurzname, Klasse, Team, Startnummer, Grundfarbe, Akzent, Felge */
for (const [id, name, short, klass, crew, num, base, akz, rim] of [
  ['shrew', 'Mini Cooper S', 'Mini', 'Kleinwagen von 1964', 'HOPKIRK / LIDDON', 37, '#b3162e', '#f1ead6', '#e9e3d0'],
  ['belette', 'Alpine A110 1800', 'Alpine', 'Heckmotor-Coupé von 1973', 'THÉRIER / JAUBERT', 50, '#1c4f9c', '#f3f0e6', '#c9ccd0'],
  ['calabrone', 'Lancia Stratos HF', 'Stratos', 'Mittelmotor-Coupé von 1975', 'MUNARI / MAIGA', 1, '#f2f1ec', '#14632f', '#c9962a'],
  ['stoat', 'Ford Escort RS1800', 'Escort', 'Heckantrieb-Limousine von 1979', 'VATANEN / RICHARDS', 3, '#f1f1ee', '#1c4fd0', '#6fb4dc'],
  ['luchs', 'Audi quattro A2', 'quattro', 'Allrad-Coupé von 1983', 'BLOMQVIST / CEDERBERG', 1, '#eeeae0', '#f2c313', '#f1f1ee'],
  ['faina', 'Lancia Rally 037', '037', 'Mittelmotor-Prototyp von 1984', 'ALÉN / KIVIMÄKI', 1, '#f1f1ee', '#c3212b', '#f1f1ee'],
  ['otter', 'Porsche 911 SC RS', '911', 'Heckmotor-Coupé von 1984', 'TOIVONEN / GRINDROD', 7, '#f1f1ee', '#1d2c5e', '#f1f1ee'],
  ['badger', 'MG Metro 6R4', 'Metro', 'Allrad-Prototyp von 1985', 'POND / ARTHUR', 10, '#f1f1ee', '#c3212b', '#f1f1ee'],
  ['tarvas', 'Subaru Impreza 555', 'Impreza', 'Allrad-Limousine von 1995', 'McRAE / RINGER', 4, '#173a9c', '#f0d21c', '#d8a92a'],
  ['lumikko', 'Lancia Delta Integrale', 'Delta', 'Allrad-Kompaktwagen von 1992', 'KANKKUNEN / PIIRONEN', 6, '#f1f1ee', '#c3212b', '#f1f1ee'],
  ['cicala', 'Citroën Saxo Kit Car', 'Saxo', 'Frontantrieb-Kitcar', 'BUGALSKI / CHIARONI', 26, '#c8202a', '#f1f1ee', '#f1f1ee'],
  ['skarv', 'Opel Kadett GT/E', 'Kadett', 'Heckantrieb-Coupé von 1976', 'RÖHRL / BERGER', 204, '#f2c313', '#17171a', '#d9dbdd'],
  ['tatzel', 'Peugeot 205 T16', '205 T16', 'Mittelmotor-Prototyp von 1985', 'SALONEN / HARJANNE', 91, '#eceae4', '#1c3f8c', '#f1f1ee'],
  ...ALLTAG.map(c => [c.id, c.name, c.short, c.klass, c.crew, c.num, ALLTAG_FORM[c.id]?.lack, '#1b1c1e', '#c4c8cb']),
]) {
  const c = CARS.find(q => q.id === id),
    f = FOTO[id];
  Object.assign(c, { name, short, klass, crew, num });
  if (!f) continue;
  const { wb, wr, rim: fd, z0, nr, reifen, dreh, paint, ...form } = f;
  Object.assign(c, { wb, wr, L: +(form.top[0][0] - form.top[form.top.length - 1][0] + 0.04).toFixed(2) });
  c.shape = { flare: 0.05, tumble: 0.03, doors: 2, wing: 'ohne', ...form };
  c.paint = { base, a: akz, b: akz, c: base, style: 'foto', rim, spokes: 6, ...paint };
  f.fr = fd / 2 / wr;
}

export async function ladeAutofotos() {
  const vb = new Image();
  vb.src = VANS.bild;
  await vb.decode();
  VANS.tex = new THREE.Texture(vb);
  VANS.tex.anisotropy = 8;
  VANS.tex.needsUpdate = true;
  await Promise.all(
    Object.keys(FOTO_BILD).map(async id => {
      if (!FOTO[id]) return;
      const b = await Promise.all(
        FOTO_BILD[id].map(
          u =>
            new Promise((ok, no) => {
              const i = new Image();
              i.onload = () => ok(i);
              i.onerror = no;
              i.src = u;
            }),
        ),
      );
      FOTO[id].bild = b;
    }),
  );
}
