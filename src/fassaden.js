/* Hauswände aus entzerrten Fotos der echten Orte, Quellen in quellen.json */
import * as THREE from 'three';
import { toTex } from './tex.js';
import { nordWand } from './nordwand.js';
import { lungauWand } from './lungauwand.js';
import { einbeckWand } from './einbeckwand.js';
import eb_apo from './fassaden/eb_apo.webp';
import eb_bro from './fassaden/eb_bro.webp';
import eb_gu1 from './fassaden/eb_gu1.webp';
import eb_gu2 from './fassaden/eb_gu2.webp';
import eb_dol from './fassaden/eb_dol.webp';
import ltam_rat from './fassaden/ltam_rat.webp';
import ltam_spk from './fassaden/ltam_spk.webp';
import ltam_ora from './fassaden/ltam_ora.webp';
import ltam_pla from './fassaden/ltam_pla.webp';
import ltam_pls from './fassaden/ltam_pls.webp';
import ltam_gam from './fassaden/ltam_gam.webp';
import p9a from './fassaden/p9a.webp';
import p9b from './fassaden/p9b.webp';
import p9c from './fassaden/p9c.webp';
import p5 from './fassaden/p5.webp';
import p16 from './fassaden/p16.webp';
import pend from './fassaden/pend.webp';
import pbraun from './fassaden/pbraun.webp';
import hotel from './fassaden/hotel.webp';
import rat from './fassaden/rat.webp';
import energetik from './fassaden/energetik.webp';
import laden from './fassaden/laden.webp';
import amt from './fassaden/amt.webp';
import garage from './fassaden/garage.webp';
import wziegel from './fassaden/wziegel.webp';
import fliese from './fassaden/fliese.webp';
import duga from './fassaden/duga.webp';
import block from './fassaden/block.webp';
import sarko from './fassaden/sarko.webp';
import hal3 from './fassaden/hal3.webp';
import hal2 from './fassaden/hal2.webp';
import halbraun from './fassaden/halbraun.webp';
import m9a from './fassaden/m9a.webp';
import m9b from './fassaden/m9b.webp';
import m5a from './fassaden/m5a.webp';
import m5b from './fassaden/m5b.webp';
import mst1 from './fassaden/mst1.webp';
import mst2 from './fassaden/mst2.webp';
import mend from './fassaden/mend.webp';
import mstirn from './fassaden/mstirn.webp';
import mholz1 from './fassaden/mholz1.webp';
import mholz2 from './fassaden/mholz2.webp';
import mwerk from './fassaden/mwerk.webp';
import mruine from './fassaden/mruine.webp';
import mhalle from './fassaden/mhalle.webp';
import mblech from './fassaden/mblech.webp';
import gh1 from './fassaden/gh1.webp';
import gh7 from './fassaden/gh7.webp';
import gb from './fassaden/gb.webp';
import gz1 from './fassaden/gz1.webp';
import gz3 from './fassaden/gz3.webp';
import gz4 from './fassaden/gz4.webp';
import gs from './fassaden/gs.webp';
import gs2 from './fassaden/gs2.webp';
import an from './fassaden/an.webp';
import la16 from './fassaden/la16.webp';
import la2 from './fassaden/la2.webp';
import la7 from './fassaden/la7.webp';
import la8 from './fassaden/la8.webp';
import la9 from './fassaden/la9.webp';
import la14 from './fassaden/la14.webp';
import la6 from './fassaden/la6.webp';
import la5 from './fassaden/la5.webp';
import la1 from './fassaden/la1.webp';
import la20 from './fassaden/la20.webp';
import nm11 from './fassaden/nm11.webp';
import nm13 from './fassaden/nm13.webp';
import nrato from './fassaden/nrato.webp';
import nratw from './fassaden/nratw.webp';
import nlrat from './fassaden/nlrat.webp';
import jc from './fassaden/jc.webp';
import jb from './fassaden/jb.webp';
import jv from './fassaden/jv.webp';
import jh from './fassaden/jh.webp';
import hr from './fassaden/hr.webp';
import th from './fassaden/th.webp';
import tm from './fassaden/tm.webp';

/* Bild, Breite der Kachel in m, Geschosse je Kachel (0: ganze Wandhöhe), erlaubte Wandenden */
const F = {
  p9a: [p9a, 24.5, 5, [0.107, 0.214, 0.321, 0.428, 0.535, 0.77, 1]],
  p9b: [p9b, 10, 4, [0.303, 0.606, 1]],
  p9c: [p9c, 12.6, 3, [0.252, 0.504, 1]],
  p5: [p5, 9, 2, [0.668, 1]],
  p16: [p16, 19, 8, [0.5, 1]],
  pend: [pend, 12, 3],
  pbraun: [pbraun, 5, 3],
  hotel: [hotel, 23, 0, [1 / 6, 2 / 6, 0.5, 4 / 6, 5 / 6, 1]],
  rat: [rat, 46, 0],
  energetik: [energetik, 12, 0, [0.5, 1]],
  laden: [laden, 9, 1, [0.343, 0.69, 1]],
  amt: [amt, 6, 1, [0.5, 1]],
  garage: [garage, 4.4, 0],
  wziegel: [wziegel, 2.3, 0],
  fliese: [fliese, 6, 0],
  duga: [duga, 3.1, 1],
  block: [block, 12, 6],
  sarko: [sarko, 8, 6, [0.38, 0.73, 1]],
  hal3: [hal3, 20, 3, [0.27, 0.55, 0.78, 1]],
  hal2: [hal2, 9, 2, [0.36, 0.62, 1]],
  eb_apo: [eb_apo, 20, 0],
  eb_bro: [eb_bro, 20, 0],
  eb_gu1: [eb_gu1, 20, 0],
  eb_gu2: [eb_gu2, 20, 0],
  eb_dol: [eb_dol, 20, 0],
  ltam_rat: [ltam_rat, 20, 0],
  ltam_spk: [ltam_spk, 20, 0],
  ltam_ora: [ltam_ora, 20, 0],
  ltam_pla: [ltam_pla, 20, 0],
  ltam_pls: [ltam_pls, 20, 0],
  ltam_gam: [ltam_gam, 20, 0],
  halbraun: [halbraun, 4, 2],
  m9a: [m9a, 24, 0, [0.24, 0.5, 0.67, 1]],
  m9b: [m9b, 20, 5, [0.155, 0.46, 0.595, 0.77, 1]],
  m5a: [m5a, 15.5, 5, [0.185, 0.36, 0.595, 0.77, 1]],
  m5b: [m5b, 25, 3, [1 / 3, 2 / 3, 1]],
  mst1: [mst1, 13.6, 0, [0.25, 0.5, 0.75, 1]],
  mst2: [mst2, 16, 0],
  mend: [mend, 3.4, 1],
  mstirn: [mstirn, 9.7, 2, [0.4, 0.7, 1]],
  mholz1: [mholz1, 3, 1],
  mholz2: [mholz2, 4.45, 2, [0.1, 1]],
  mwerk: [mwerk, 21, 2, [0.36, 0.72, 1]],
  mruine: [mruine, 25, 2, [0.33, 0.66, 1]],
  mhalle: [mhalle, 13, 0],
  mblech: [mblech, 16, 0],
};

/* Graz, Laufen, Jamestown und Tristan: Bild, Breite, Geschosse je Kachel, Wandenden, Höhe in m, Putzfarbe am Giebel */
Object.assign(F, {
  gh1: [gh1, 19, 0, [0.2, 0.4, 0.6, 0.8, 1], 19.5, [0.68, 0.68, 0.68]],
  gh7: [gh7, 19, 0, [0.585, 1], 22, [0.66, 0.64, 0.59]],
  gb: [gb, 31, 0, [0.21, 0.77, 1], 20, [0.61, 0.59, 0.55]],
  gz1: [gz1, 25, 0, [0.2, 0.44, 0.56, 0.79, 1], 17.5, [0.73, 0.62, 0.4]],
  gz3: [gz3, 24, 0, [0.32, 0.64, 1], 18, [0.64, 0.62, 0.56]],
  gz4: [gz4, 27, 2, [1, 2, 3, 4, 5, 6, 7, 8, 9].map(v => v / 9), 8.4, [0.77, 0.66, 0.51]],
  gs: [gs, 10.5, 2, [0.36, 0.68, 1], 7.4, [0.79, 0.73, 0.73]],
  gs2: [gs2, 13, 0, [0.3, 0.62, 1], 16.5, [0.66, 0.61, 0.68]],
  an: [an, 25, 0, [0.17, 0.31, 0.45, 0.58, 0.87, 1], 12, [0.81, 0.66, 0.4]],
  hr: [hr, 9.6, 2, [0.38, 0.68, 1], 7.6, [0.42, 0.29, 0.3]],
  la16: [la16, 16.5, 0, [0.22, 0.41, 0.6, 0.8, 1], 14.5, [0.75, 0.36, 0.28]],
  la2: [la2, 14, 0, [1], 15.5, [0.81, 0.66, 0.4]],
  la7: [la7, 8.6, 0, [0.35, 0.66, 1], 13, [0.58, 0.63, 0.53]],
  la8: [la8, 9.4, 0, [0.35, 0.66, 1], 11, [0.48, 0.47, 0.5]],
  la9: [la9, 8.6, 0, [0.32, 0.63, 1], 11.5, [0.73, 0.42, 0.31]],
  la14: [la14, 29, 0, [0.34, 0.61, 1], 12.5, [0.51, 0.51, 0.54]],
  la6: [la6, 15, 0, [0.36, 0.56, 1], 13, [0.77, 0.4, 0.26]],
  la5: [la5, 14, 0, [0.23, 0.44, 0.66, 1], 10.5, [0.62, 0.61, 0.58]],
  la1: [la1, 12.5, 0, [0.28, 0.56, 1], 14, [0.5, 0.47, 0.45]],
  la20: [la20, 12.5, 0, [0.48, 1], 14, [0.73, 0.75, 0.75]],
  jc: [jc, 14, 0, [0.2, 0.4, 0.6, 0.8, 1], 7, [0.79, 0.75, 0.68]],
  jb: [jb, 5, 1, [0.76, 1], 2.8, [0.66, 0.66, 0.75]],
  jv: [jv, 3.7, 1, [0.5, 1], 2.7, [0.68, 0.66, 0.75]],
  jh: [jh, 4.6, 1, [0.66, 1], 2.7, [0.46, 0.57, 0.73]],
  th: [th, 6.4, 1, [0.5, 1], 2.8, [0.33, 0.59, 0.83]],
  tm: [tm, 7.2, 1, [0.5, 1], 3.6, [0.64, 0.61, 0.48]],
  nm11: [nm11, 14.2, 0, [1], 24, [0.5, 0.3, 0.24]],
  nm13: [nm13, 12.7, 0, [1], 22, [0.5, 0.32, 0.26]],
  nrato: [nrato, 18.1, 0, [1], 25, [0.72, 0.2, 0.17]],
  nratw: [nratw, 18.2, 0, [1], 25, [0.72, 0.2, 0.17]],
  nlrat: [nlrat, 20.3, 0, [1], 9.74, [0.9, 0.72, 0.6]],
});

/* Bilder je Karte, während des Ladens entpackt */
const KARTE = {
  tschernobyl: ['p9a', 'p9b', 'p9c', 'p5', 'p16', 'pend', 'pbraun', 'hotel', 'rat', 'energetik', 'laden', 'amt', 'garage', 'wziegel', 'fliese', 'block', 'sarko', 'mend'],
  duga: ['p5', 'pbraun', 'duga', 'garage', 'wziegel', 'mblech', 'mend'],
  chalmerju: ['hal3', 'hal2', 'halbraun', 'garage', 'wziegel', 'mend'],
  murmansk: ['m9a', 'm9b', 'm5a', 'm5b', 'mst1', 'mst2', 'mend', 'mstirn', 'mholz1', 'mholz2', 'mwerk', 'mruine', 'mhalle', 'mblech', 'garage', 'wziegel'],
  graz: ['gh1', 'gh7', 'gb', 'gz1', 'gz3', 'gz4', 'gs', 'gs2', 'an', 'hr'],
  plabutsch: ['gz1', 'gz3', 'gz4'],
  laufen: ['la16', 'la2', 'la7', 'la8', 'la9', 'la14', 'la6', 'la5', 'la1', 'la20'],
  jamestown: ['jc', 'jb', 'jv', 'jh', 'th'],
  sandybay: ['jv', 'jh', 'th'],
  tristan: ['tm'],
  loitz: ['nlrat'],
  greifswald: ['nm11', 'nm13', 'nrato', 'nratw'],
};
const BILD = {},
  TEX = {};
const holen = k => (BILD[k] ??= (async () => {
  const i = new Image();
  i.src = F[k][0];
  await i.decode();
  return (BILD[k].bild = i);
})());
export const fassadenLaden = name => (typeof Image === 'undefined' ? 0 : Promise.all((KARTE[name] || []).map(k => holen(k).catch(() => 0))));
export const fassadenFrei = () => {
  for (const k in TEX) TEX[k].dispose();
};
/* Textur einer Fassade, Schlüssel mit vorangestelltem f_ */
export const fassade = q => {
  const k = q.slice(2);
  if (q[1] !== '_' || !F[k]) return null;
  if (TEX[k]) return TEX[k];
  const t = (TEX[k] = toTex(undefined, { aniso: 8 }));
  t.version = 0;
  if (typeof Image === 'undefined') return t;
  const da = i => {
    t.image = i;
    t.needsUpdate = true;
  };
  if (BILD[k]?.bild) da(BILD[k].bild);
  else holen(k).then(da, () => 0);
  return t;
};
/* Wand der Länge L mit n Geschossen belegen, Enden auf der nächsten Fuge */
const legen = (k, L, n, s = 1) => {
  const [, b, g, naht = [1]] = F[k],
    m = L / (b * s);
  let q = naht[0],
    d = 1e9;
  for (let i = 0; i <= m + 1; i++)
    for (const a of naht)
      if (Math.abs(i + a - m) < d) {
        d = Math.abs(i + a - m);
        q = i + a;
      }
  return ['f_' + k, q, g ? n / g : 1, 0];
};
const frei = (k, giebel) => ['f_' + k, 0, 0, 1, giebel];
const zufall = (h, k) => {
  const v = Math.sin(h.x * 12.9898 + h.z * 78.233 + k * 37.719) * 43758.5453;
  return v - Math.floor(v);
};
/* Bauten, die man wiedererkennt: Hotel Polissja, Stadtrat, Kulturpalast Energetik, die vier Sechzehngeschosser, Karla Libknechta 22 und Tscheljuskinzew 20 */
const BEKANNT = {
  tschernobyl: [
    [1366.6, 1119.5, 'hotel'],
    [1310.2, 1139.3, 'rat'],
    [1502.8, 1092.5, 'energetik'],
    [1422.9, 1090.3, 'laden'],
    [1534.5, 958.4, 'laden'],
    [1613, 833, 'p16'],
    [1735.6, 1011.1, 'p16'],
    [2095.6, 1563.2, 'p16'],
    [2032.8, 1605.2, 'p16'],
  ],
  murmansk: [
    [-10, -1024.4, 'mst2'],
    [16.1, -1057.6, 'mst2'],
    [800, 1350.3, 'm5a'],
    [781.8, 1418.2, 'm5a'],
    [639.3, 1638.6, 'm9a'],
    [723.5, 1589.3, 'm9a'],
    [832.6, 1533.9, 'm9a'],
  ],
  graz: [
    [667.6, -890.1, 'gh1'],
    [637.3, -935.4, 'gh7'],
    [565.6, -1031.5, 'gb'],
    [-82.7, 77.6, 'gz1'],
    [-36.2, 48.6, 'gz3'],
    [37, -560.7, 'gz4'],
    [711.5, -751, 'gs'],
    [684.4, -720, 'gs2'],
    [1246.1, -895.3, 'an'],
    [421.4, -1041.4, 'hr'],
  ],
  laufen: [
    [-868.5, 1662.1, 'la2'],
    [-917.3, 1620.3, 'la7'],
    [-915.2, 1612, 'la8'],
    [-915.5, 1605.3, 'la9'],
    [-865.5, 1590.5, 'la14'],
    [-846.8, 1632.5, 'la16'],
    [-827.9, 1670, 'la1'],
    [-833.8, 1711.1, 'la5'],
    [-884.7, 1720.3, 'la6'],
    [-905.9, 1778.4, 'la20'],
  ],
};
const bekannt = (h, name) => {
  const nah = h.art < 30 ? 4 : 8;
  let g = nah,
    w;
  for (const [x, z, k] of BEKANNT[name] || []) {
    const d = Math.abs(h.x - x) + Math.abs(h.z - z);
    if (d < g) [g, w] = [d, k];
  }
  return w;
};
/* Stirnseite: kurze Wand quer zur Längsachse des Hauses */
const stirn = (h, L, tx, tz) => {
  if (h.r < 14 || L < 6 || L > 17) return false;
  if (!h.lang) {
    let a = 0,
      b = 0,
      s = 0;
    for (const { dach, P } of h.f) {
      if (dach) continue;
      let l = 0,
        x = 0,
        z = 0;
      for (const p of P) {
        const u = p[0] - P[0][0],
          v = p[2] - P[0][2],
          q = Math.hypot(u, v);
        if (q > l) [l, x, z] = [q, u, v];
      }
      if (l < 0.3) continue;
      a += (x * x - z * z) / l;
      b += (2 * x * z) / l;
      s += l;
    }
    h.lang = [a / (s || 1), b / (s || 1)];
  }
  const [a, b] = h.lang,
    k = Math.hypot(a, b);
  return k < 0.2 ? L < 14 : ((tx * tx - tz * tz) * a + 2 * tx * tz * b) / k < -0.3;
};
const tafeln = (L, eh) => legen('block', L, Math.max(2, Math.round(eh / 1.8)));

/* Prypjat, Kraftwerk, Flusshafen */
const prypjat = (h, L, eh, z, k, ende) => {
  const n = Math.max(1, Math.round(eh / 2.9));
  if (k === 'hotel' && eh > 9) return L < 3 ? frei('mend') : legen('hotel', L, 0);
  if (k === 'rat') return L > 24 ? legen('rat', L, 0) : L < 3 ? frei('mend') : tafeln(L, eh);
  if (k === 'energetik') return L > 5 && eh > 3 ? legen('energetik', L, 0, Math.max(0.6, eh / 9.5)) : tafeln(L, eh);
  if (k === 'laden') return L < 2 ? frei('mend') : legen('laden', L, Math.max(1, Math.round(eh / 3.4)));
  switch (h.art) {
    case 20:
      if (L < 2.2) return frei('mend');
      if (k === 'p16' || n > 12) return L < 7 ? legen('pbraun', L, n) : legen('p16', L, n);
      if (ende) return z < 0.45 ? legen('pend', L, n) : legen('pbraun', L, n);
      if (L < 6) return legen('p5', L, n);
      return legen(z < 0.32 ? 'p9b' : z < 0.6 ? 'p9c' : z < 0.8 ? 'p9a' : 'p5', L, n);
    case 22:
      return L < 2 ? frei('wziegel') : legen(eh > 5.5 || z < 0.5 ? 'amt' : 'laden', L, Math.max(1, Math.round(eh / 3.2)));
    case 23:
      return L < 2.5 ? frei('mend') : eh > 8.5 ? tafeln(L, eh) : legen(z < 0.5 ? 'laden' : 'amt', L, Math.max(1, Math.round(eh / 3.4)));
    case 24:
      if (L < 2.5) return frei('mend');
      return z < 0.4 && L > 8 && eh > 3.2 ? legen('energetik', L, 0, Math.max(0.42, eh / 9.5)) : legen(z < 0.75 ? 'laden' : 'amt', L, Math.max(1, Math.round(eh / 3.4)));
    default:
      if (L > 2.4 && L < 6.5 && eh < 5 && z < 0.45) return legen('garage', L, 0);
      if (L > 4.5 && L < 9 && eh < 5 && z > 0.6) return legen('fliese', L, 0);
      return eh > 9 ? frei('mend') : frei('wziegel');
  }
};
const murmansk = (h, L, eh, z, k, ende) => {
  const n = Math.max(1, Math.round(eh / 2.9)),
    neu = Math.max(1, Math.round(eh / 2.8));
  switch (h.art) {
    case 20:
    case 21:
      if (L < 2.2) return frei('mend');
      if (k === 'm9a' || (neu > 8 && z < 0.4)) return L < 5 || ende ? legen('mend', L, neu) : legen('m9a', L, 0);
      if (neu > 5) return ende || L < 4 ? legen('mend', L, neu) : legen('m9b', L, neu);
      if (n < 3) return legen(z < 0.5 ? 'mholz1' : 'mholz2', L, n);
      /* verputzte Häuser der fünfziger Jahre stehen in der Innenstadt */
      if (k === 'mst2' || (h.z < -700 && z < 0.55)) return L < 5 ? frei('mend') : legen(k === 'mst2' || n < 5 || z < 0.2 ? 'mst2' : 'mst1', L, 0);
      if (ende) return legen(zufall(h, 2) < 0.6 ? 'mstirn' : 'mend', L, n);
      return legen(k === 'm5a' || zufall(h, 3) < 0.6 ? 'm5a' : 'm5b', L, n);
    case 22:
      return L < 2 ? frei('wziegel') : legen('mruine', L, Math.max(1, Math.round(eh / 3.4)));
    case 23:
    case 24:
      if (L < 2.5) return frei('wziegel');
      if (eh > 4.6 && eh < 10 && z < 0.3) return legen('mhalle', L, 0, Math.max(0.75, eh / 7));
      return z < 0.55 ? legen('mwerk', L, Math.max(1, Math.round(eh / 3.6))) : z < 0.8 ? legen('mruine', L, Math.max(1, Math.round(eh / 3.6))) : legen('mblech', L, 0);
    case 26:
      return L < 1.2 ? frei('wziegel') : legen(z < 0.45 ? 'mholz1' : 'mholz2', L, Math.max(1, Math.round(eh / 2.9)));
    default:
      return L > 2.4 && L < 6.5 && eh < 5 && zufall(h, L) < 0.6 ? legen('garage', L, 0) : z < 0.35 ? legen('mblech', L, 0) : frei(eh > 9 ? 'mend' : 'wziegel');
  }
};
const chalmerju = (h, L, eh, z, k, ende) => {
  const n = Math.max(1, Math.round(eh / 3.2));
  if (h.art === 25) return L > 2.4 && L < 6.5 && eh < 5 && z < 0.5 ? legen('garage', L, 0) : frei('wziegel');
  if (L < 2) return frei('halbraun');
  if (n > 2 && z < 0.6) return L < 7 ? legen('halbraun', L, n) : legen('hal3', L, n);
  return L < 4 || (ende && z < 0.5) ? legen('halbraun', L, n) : legen('hal2', L, n);
};
const radar = (h, L, eh, z, k, ende) => {
  const n = Math.max(1, Math.round(eh / 3.1));
  if (h.art === 25) return L > 2.4 && L < 6.5 && eh < 5 && z < 0.55 ? legen('garage', L, 0) : frei('wziegel');
  if (L < 2) return frei('wziegel');
  if (h.art === 20) return legen(ende ? 'pbraun' : 'p5', L, n);
  if (h.art === 23 && eh > 5) return legen('mblech', L, 0);
  return legen('duga', L, n);
};
/* Städte mit Fotowänden: das Bild, dessen Höhe zur Wand passt, sonst verputzte Wand mit Fenstern */
const kachel = (k, L, eh) => {
  const [, , g, , H] = F[k],
    n = g ? Math.max(1, Math.round((eh / H) * g)) : 0,
    O = legen(k, L, n, g ? eh / n / (H / g) : eh / H);
  O[4] = 'putz';
  O[5] = [1, 1, 1];
  O[6] = F[k][5];
  return O;
};
const passend = (l, L, eh, z) => {
  const p = l.filter(k => {
    const [, b, g, , H] = F[k],
      s = g ? 1 : eh / H;
    return s > 0.68 && s < 1.42 && L > b * s * (F[k][3][0] || 1) * 0.8;
  });
  return p.length ? p[Math.floor(z * 997) % p.length] : null;
};
const PUTZ = {
    30: [[0.98, 0.9, 0.68], [0.95, 0.93, 0.86], [0.94, 0.78, 0.66], [0.84, 0.87, 0.78], [0.9, 0.86, 0.8], [0.8, 0.82, 0.84]],
    31: [[0.95, 0.84, 0.6], [0.92, 0.9, 0.84], [0.86, 0.84, 0.76], [0.92, 0.78, 0.62], [0.82, 0.84, 0.8], [0.9, 0.88, 0.74]],
    34: [[0.98, 0.86, 0.56], [0.94, 0.92, 0.86], [0.86, 0.5, 0.36], [0.76, 0.82, 0.68], [0.95, 0.8, 0.76], [0.66, 0.67, 0.7]],
    36: [[0.98, 0.97, 0.93], [0.97, 0.92, 0.76], [0.74, 0.84, 0.94], [0.98, 0.84, 0.8], [0.97, 0.96, 0.9], [0.82, 0.88, 0.78]],
    37: [[0.98, 0.97, 0.93], [0.96, 0.9, 0.72], [0.62, 0.78, 0.92], [0.94, 0.78, 0.7], [0.97, 0.96, 0.9], [0.76, 0.86, 0.7]],
    38: [[0.98, 0.98, 0.95], [0.97, 0.96, 0.92], [0.94, 0.93, 0.86], [0.98, 0.98, 0.95], [0.86, 0.9, 0.92], [0.97, 0.95, 0.86]],
    39: [[0.98, 0.97, 0.93], [0.96, 0.92, 0.8], [0.95, 0.95, 0.93], [0.9, 0.88, 0.8], [0.98, 0.97, 0.93], [0.86, 0.9, 0.92]],
  },
  putzfarbe = (h, z) => PUTZ[h.art][Math.floor(z * 991) % 6];
const wandplan = (h, L, eh, geschoss, z, art = 'fenster', achse = 3.1) => {
  const c = putzfarbe(h, z);
  return L < 2.6 || eh < 2 ? ['putz', 1, 1, 1, 'putz', c, c] : [art, Math.max(1, Math.round(L / achse)), Math.max(1, Math.round(eh / geschoss)), 0, 'putz', c, c];
};
const ALTGRAZ = ['gh1', 'gh7', 'gs', 'gs2', 'an', 'hr', 'gz4'],
  NEUGRAZ = ['gz1', 'gz3', 'gz4', 'gh7'],
  SALZACH = ['la7', 'la8', 'la9', 'la14', 'la6', 'la20'];
/* Schauseite eines bekannten Hauses: längste Wand, die zur Strecke blickt */
const schauseite = (h, tx, tz) => {
  if (!h.schau) {
    let g = 0;
    h.schau = [0, 0];
    for (const { dach, P } of h.f) {
      if (dach) continue;
      let l = 0,
        x = 0,
        z = 0;
      for (const a of P) for (const b of P) {
        const q = Math.hypot(b[0] - a[0], b[2] - a[2]);
        if (q > l) [l, x, z] = [q, (b[0] - a[0]) / q, (b[2] - a[2]) / q];
      }
      const n = P.reduce((s, a, i) => s + (a[1] - P[(i + 1) % P.length][1]) * (a[2] + P[(i + 1) % P.length][2]), 0);
      if (n * z > 0) [x, z] = [-x, -z];
      const w = l * Math.max(0, h.vorn[1] * x - h.vorn[0] * z);
      if (w > g) [g, h.schau] = [w, [x, z]];
    }
  }
  return h.schau[0] * tx + h.schau[1] * tz > 0.97;
};
const altbau = (h, L, eh, z, k, tx, tz) => {
  if (k && L > 5 && schauseite(h, tx, tz)) return Object.assign(legen(k, L, 1), { 1: Math.max(1, Math.round(L / F[k][1])), 2: 1, 4: 'putz', 5: [1, 1, 1], 6: F[k][5] });
  if (k) return Object.assign(wandplan(h, L, eh, 3.4, z), { 5: F[k][5], 6: F[k][5] });
  const l = h.art === 34 ? SALZACH : h.art === 30 ? ALTGRAZ : NEUGRAZ,
    q = L > 5 && z < (h.art === 34 ? 0.78 : 0.62) ? passend(l, L, eh, z * 7.13 - Math.floor(z * 7.13)) : null;
  return q ? kachel(q, L, eh) : wandplan(h, L, eh, h.art === 34 ? 3 : 3.6, z, z > 0.86 && h.art !== 34 ? 'schloss' : 'fenster', 3.2);
};
const jamestown = (h, L, eh, z) => {
  const n = Math.max(1, Math.round(eh / 2.9));
  if (L < 2.6 || eh < 2) return wandplan(h, L, eh, 2.9, z);
  if (n > 1) return L > 8 && L < 30 && z < 0.12 ? kachel('jc', L, eh) : wandplan(h, L, eh, 2.9, z, 'schloss', 3);
  return z < 0.18 ? kachel('jb', L, eh) : z < 0.36 ? kachel('jv', L, eh) : z < 0.5 ? kachel('jh', L, eh) : z < 0.6 ? kachel('th', L, eh) : wandplan(h, L, eh, 2.9, z);
};
const helena = (h, L, eh, z) => (L > 3.4 && eh > 2 && z < 0.42 ? kachel(z < 0.16 ? 'th' : z < 0.3 ? 'jv' : 'jh', L, eh) : wandplan(h, L, eh, 2.8, z, 'fenster', 3.6));
const siedlung = (h, L, eh, z) => (h.r > 11 && L > 4 ? kachel('tm', L, eh) : wandplan(h, L, eh, 2.8, z, 'fenster', 3.4));
const ORT = { 36: jamestown, 37: helena, 38: siedlung, 39: (h, L, eh, z) => wandplan(h, L, eh, 2.9, z, 'fenster', 3.3) };
/* Vorpommern: bekannte Häuser mit Fotowand, sonst gemalte Wände */
const nordHaus = (h, L, eh, name, tx, tz) => {
  const k = bekannt(h, name);
  if (k && L > 5 && schauseite(h, tx, tz)) return Object.assign(legen(k, L, 1), { 1: Math.max(1, Math.round(L / F[k][1])), 2: 1, 4: 'putz', 5: [1, 1, 1], 6: F[k][5] });
  return nordWand(h, L, eh);
};
const PLAN = { tschernobyl: prypjat, duga: radar, chalmerju };
const GIEBEL = { 22: 'f_wziegel', 26: 'brett' };
/* [Schlüssel, u, v, in Weltmaßen, Giebel] */
export const fotoWand = (h, L, eh, name, tx, tz) => {
  if (h.art > 59) return einbeckWand(h, L, eh, name === 'einbeck');
  if (h.art > 49) return lungauWand(h, L, eh, name);
  if (h.art > 39) return nordHaus(h, L, eh, name, tx, tz);
  if (h.art > 29) return (ORT[h.art] || altbau)(h, L, eh, zufall(h, 1), bekannt(h, name), tx, tz);
  const O = (PLAN[name] || murmansk)(h, L, eh, zufall(h, 1), bekannt(h, name), stirn(h, L, tx, tz));
  O[4] = name === 'chalmerju' ? 'f_halbraun' : GIEBEL[h.art] || 'f_mend';
  return O;
};
/* leichte Tönung je Haus, Holzhäuser stärker */
const HOLZ = [
  [1, 1, 1],
  [0.9, 1.04, 0.94],
  [1.08, 0.98, 0.86],
  [0.9, 0.98, 1.08],
  [1.06, 0.9, 0.82],
];
const BETON = [
  [1, 1, 1],
  [1.04, 1, 0.93],
  [0.96, 1, 1.03],
  [1.03, 0.97, 0.94],
];
export const fotoFarbe = h => {
  const t = 0.92 + 0.16 * zufall(h, 5);
  return (h.art === 26 ? HOLZ[Math.floor(zufall(h, 6) * HOLZ.length)] : h.art === 21 ? BETON[Math.floor(zufall(h, 6) * BETON.length)] : BETON[0]).map(v => v * t);
};
