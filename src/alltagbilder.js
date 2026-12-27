/* Klasse Alltag: je Auto Lackbild, Maske (Glas, Bremslicht, Scheinwerfer) und Felge */
import FORM from './autos/alltag.json';
import golf from './autos/auto_golf.webp';
import golfM from './autos/auto_golf_m.png';
import golfR from './autos/rad_golf.webp';
import panda from './autos/auto_panda.webp';
import pandaM from './autos/auto_panda_m.png';
import pandaR from './autos/rad_panda.webp';
import kadett from './autos/auto_kadett.webp';
import kadettM from './autos/auto_kadett_m.png';
import kadettR from './autos/rad_kadett.webp';
import sierra from './autos/auto_sierra.webp';
import sierraM from './autos/auto_sierra_m.png';
import sierraR from './autos/rad_sierra.webp';
import bx from './autos/auto_bx.webp';
import bxM from './autos/auto_bx_m.png';
import bxR from './autos/rad_bx.webp';
import e30 from './autos/auto_e30.webp';
import e30M from './autos/auto_e30_m.png';
import e30R from './autos/rad_e30.webp';
import benz from './autos/auto_benz.webp';
import benzM from './autos/auto_benz_m.png';
import benzR from './autos/rad_benz.webp';
import volvo from './autos/auto_volvo.webp';
import volvoM from './autos/auto_volvo_m.png';
import volvoR from './autos/rad_volvo.webp';
import lada from './autos/auto_lada.webp';
import ladaM from './autos/auto_lada_m.png';
import ladaR from './autos/rad_lada.webp';
import twingo from './autos/auto_twingo.webp';
import twingoM from './autos/auto_twingo_m.png';
import twingoR from './autos/rad_twingo.webp';

export const ALLTAG_FORM = FORM;
export const ALLTAG_BILD = {
  golf: [golf, golfM, golfR],
  panda: [panda, pandaM, pandaR],
  kadett: [kadett, kadettM, kadettR],
  sierra: [sierra, sierraM, sierraR],
  bx: [bx, bxM, bxR],
  e30: [e30, e30M, e30R],
  benz: [benz, benzM, benzR],
  volvo: [volvo, volvoM, volvoR],
  lada: [lada, ladaM, ladaR],
  twingo: [twingo, twingoM, twingoR],
};
/* andere Serienfarben für die Gegner: nur die Lackfläche wird umgerechnet, Glas, Leuchten und Kunststoff bleiben */
export const seriendruck = (g, bild, maske, von, nach) => {
  const h = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)),
    a = h(von),
    b = h(nach),
    f = b.map((v, i) => v / Math.max(8, a[i])),
    c = document.createElement('canvas');
  c.width = 1024;
  c.height = 424;
  const q = c.getContext('2d', { willReadFrequently: true });
  q.drawImage(maske, 0, 0, 1024, 424);
  const m = q.getImageData(0, 0, 1024, 424).data;
  q.drawImage(bild, 0, 0, 1024, 424);
  const D = q.getImageData(0, 0, 1024, 424),
    d = D.data;
  for (let i = 0; i < d.length; i += 4) if (m[i] > 70 && m[i] < 110 && m[i + 1] < 30 && m[i + 2] < 30) for (let k = 0; k < 3; k++) {
    /* dunkle Fugen bleiben dunkel, Glanzkanten hell */
    const v = d[i + k], u = a[k];
    d[i + k] = v <= u ? v * f[k] : b[k] + ((v - u) / (256 - u)) * (255 - b[k]);
  }
  q.putImageData(D, 0, 0);
  g.drawImage(c, 0, 0);
};

/* Innenraum: Kunststoffarmaturen, Stoffhimmel und Türverkleidung in der Farbe der Sitze statt Käfig, Flock und Blech */
const zahl = f => [1, 3, 5].map(i => parseInt(f.slice(i, i + 2), 16) / 255);
export function serienstoff(k, D, foto) {
  const s = zahl(foto?.sitz || '#4a4f55'),
    n = {
      flock: ['gummi', foto?.brett || [0.19, 0.19, 0.2], 0.9, 0.03, 20, 0.35],
      suede: ['gummi', [0.14, 0.14, 0.145], 0.5, 0.025, 22, 0.35],
      tuer: ['stoff', s.map(v => v * 1.25), 0.8, 0.004, 8, 0.1],
      blech: ['flock', [0.60, 0.59, 0.56], 0.5, 0, 6, 0],
      himmel: ['flock', [0.52, 0.51, 0.49], 0.5, 0, 6, 0],
      gelb: ['gummi', [0.16, 0.16, 0.165], 0.5, 0.025, 22, 0.35],
      rot: ['gummi', [0.16, 0.16, 0.165], 0.5, 0.025, 22, 0.35],
      gurt: ['gurt', [0.16, 0.16, 0.17], 0.9, 0.02, 20, 0.3],
    }[k];
  if (n) n.forEach((v, i) => (D[i] = v));
}
