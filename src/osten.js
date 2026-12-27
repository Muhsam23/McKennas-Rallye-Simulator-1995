/* Rallyes Eismeer und Tschernobyl: Plattenbauten, Ruinen, Bauwerke, Gleise, Leitungen und Fernsicht.
   Daten: OpenStreetMap (ODbL), ArcticDEM (Polar Geospatial Center), Copernicus DEM und Sentinel 2 (ESA), WorldCover (CC BY 4.0) */
import * as THREE from 'three';
import { canvas, toTex, MEHRPFLANZEN } from './tex.js';
import { rng, lerp, clamp, vnoise, HANDY } from './util.js';
import { mat } from './world.js';

const S = 512,
  Z = 128,
  rgba = (r, g, b, a = 1) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;

/* ---------- Texturen ---------- */
const flecken = (g, R, n, w, h, a, dunkel = 0.7) => {
  for (let i = 0; i < n; i++) {
    g.fillStyle = R() < dunkel ? rgba(30, 28, 24, R() * a) : rgba(255, 255, 250, R() * a);
    g.fillRect(R() * S, R() * S, R.range(1, w), R.range(1, h));
  }
};
const grund = (g, R, v, a = 0.1) => {
  g.fillStyle = rgba(v, v, v - 3);
  g.fillRect(0, 0, S, S);
  flecken(g, R, 2600, 3, 3, a);
  for (let i = 0; i < 60; i++) {
    const x = R() * S,
      y = R() * S,
      l = R.range(20, 120),
      q = g.createLinearGradient(0, y, 0, y + l);
    q.addColorStop(0, rgba(40, 36, 30, 0.14));
    q.addColorStop(1, rgba(40, 36, 30, 0));
    g.fillStyle = q;
    g.fillRect(x, y, R.range(2, 9), l);
  }
};
const fugen = (g, x, y, w, h) => {
  g.fillStyle = 'rgba(40,38,34,0.55)';
  g.fillRect(x, y, w, 2.4);
  g.fillRect(x, y, 2.4, h);
  g.fillStyle = 'rgba(255,255,255,0.18)';
  g.fillRect(x + 2.4, y + 2.4, w - 2.4, 1.4);
};
const loch = (g, R, x, y, w, h, rahmen) => {
  const q = g.createLinearGradient(x, y, x + w * 0.4, y + h);
  q.addColorStop(0, '#0d0f11');
  q.addColorStop(1, '#2a2c2c');
  g.fillStyle = q;
  g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(120,116,106,0.35)';
  g.fillRect(x + w * 0.62, y + h * 0.3, w * 0.38, h * 0.7);
  g.fillStyle = 'rgba(0,0,0,0.5)';
  g.fillRect(x, y, w, 4);
  if (rahmen) {
    g.fillStyle = R() < 0.6 ? '#b9b3a3' : '#7c6a52';
    g.fillRect(x, y, 3, h);
    g.fillRect(x + w - 3, y, 3, h);
    g.fillRect(x, y, w, 3);
    if (R() < 0.7) g.fillRect(x + w * R.pick([0.4, 0.5, 0.62]), y, 3, h);
    if (R() < 0.4) g.fillRect(x, y + h * 0.32, w, 3);
    if (R() < 0.35) {
      g.fillStyle = 'rgba(150,168,176,0.55)';
      g.fillRect(x + 4, y + 4, w * 0.4, h * R.range(0.4, 0.95));
    }
  }
};
const scheibe = (g, R, x, y, w, h) => {
  const q = g.createLinearGradient(x, y, x + w, y + h);
  q.addColorStop(0, '#73889a');
  q.addColorStop(0.5, '#33424d');
  q.addColorStop(1, '#1d262d');
  g.fillStyle = '#eceae2';
  g.fillRect(x - 3, y - 3, w + 6, h + 6);
  g.fillStyle = q;
  g.fillRect(x, y, w, h);
  if (R() < 0.7) {
    g.fillStyle = R.pick(['rgba(236,232,220,0.75)', 'rgba(214,196,160,0.6)', 'rgba(190,206,214,0.6)']);
    g.fillRect(x, y, w * R.range(0.18, 0.4), h);
    g.fillRect(x + w * R.range(0.62, 0.8), y, w * 0.2, h);
  }
  g.fillStyle = '#eceae2';
  g.fillRect(x + w * R.pick([0.36, 0.5, 0.64]), y, 4, h);
};
const balkon = (g, R, x, y, w, bewohnt) => {
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.fillRect(x + 2, y + 5, w, 9);
  g.fillStyle = bewohnt ? R.pick(['#c9c2b2', '#8fa3ad', '#b99a7c', '#d6d2c6', '#7f9a84']) : '#a7a397';
  if (bewohnt || R() < 0.55) g.fillRect(x, y - 38, w, 38);
  else
    for (let i = 0; i <= w; i += 6) {
      g.fillRect(x + i, y - 38, 1.8, 38);
      g.fillRect(x, y - 38, w, 2.6);
    }
  g.fillStyle = '#8d897e';
  g.fillRect(x - 2, y - 2, w + 4, 7);
  if (!bewohnt) {
    g.fillStyle = 'rgba(110,62,30,0.35)';
    for (let i = 0; i < 5; i++) g.fillRect(x + R() * w, y + 4, 2, R.range(8, 34));
  }
};
const MALER = {
  /* Plattenbau mit leeren Fenstern: 4 Achsen zu 3,2 m, 4 Geschosse */
  platte: (g, R) => {
    grund(g, R, 196, 0.16);
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 4; i++) {
        const x = i * Z,
          y = j * Z;
        g.fillStyle = rgba(R() < 0.5 ? 0 : 255, R() < 0.5 ? 0 : 255, 240, R() * 0.05);
        g.fillRect(x, y, Z, Z);
        fugen(g, x, y, Z, Z);
        if (i === 3) for (const k of [0, 1]) loch(g, R, x + 44, y + 12 + k * 58, 40, 42, R() < 0.4);
        else if (i === 0) loch(g, R, x + 40, y + 34, 50, 56, R() < 0.75);
        else {
          loch(g, R, x + (i === 1 ? 26 : 34), y + 30, 66, i === 1 ? 86 : 60, R() < 0.7);
          if (i === 1) balkon(g, R, x + 6, y + 118, 116, 0);
        }
        if (R() < 0.22) {
          g.fillStyle = 'rgba(24,20,16,0.28)';
          g.beginPath();
          g.ellipse(x + 64, y + 26, R.range(20, 40), R.range(12, 24), 0, 0, 7);
          g.fill();
        }
      }
  },
  /* bewohnter Plattenbau */
  wplatte: (g, R) => {
    grund(g, R, 224, 0.07);
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 4; i++) {
        const x = i * Z,
          y = j * Z;
        fugen(g, x, y, Z, Z);
        if (i === 3) scheibe(g, R, x + 40, y + 20, 48, 40);
        else if (i === 1) {
          scheibe(g, R, x + 22, y + 26, 84, 84);
          balkon(g, R, x + 8, y + 118, 112, 1);
        } else scheibe(g, R, x + 32, y + 32, 64, 60);
      }
  },
  /* fensterlose Stirnwand aus Platten */
  stirn: (g, R) => {
    grund(g, R, 210, 0.11);
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 4; i += 2) {
        g.fillStyle = rgba(120, 130, 136, R() * 0.1);
        g.fillRect(i * Z, j * Z, 2 * Z, Z);
        fugen(g, i * Z, j * Z, 2 * Z, Z);
      }
  },
  /* Ziegelbau mit abgeplatztem Putz */
  ruine: (g, R) => {
    MALER.putzalt(g, R);
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 4; i++) {
        const x = i * Z + 38,
          y = j * Z + 34;
        g.fillStyle = 'rgba(226,220,206,0.8)';
        g.fillRect(x - 6, y - 7, 64, 7);
        g.fillStyle = 'rgba(96,60,46,0.7)';
        g.fillRect(x - 4, y + 66, 60, 6);
        loch(g, R, x, y, 52, 66, R() < 0.8);
      }
  },
  putzalt: (g, R) => {
    g.fillStyle = '#5c382c';
    g.fillRect(0, 0, S, S);
    for (let y = 0; y < 64; y++)
      for (let x = -1; x < 22; x++) {
        const k = R.range(0.75, 1.15);
        g.fillStyle = rgba(118 * k, 70 * k, 54 * k);
        g.fillRect((x + (y % 2) / 2) * 24.4 + 1, y * 8 + 1, 22.4, 6.2);
      }
    const c = canvas(S, S),
      p = c.getContext('2d');
    grund(p, R, 188, 0.2);
    for (let i = 0; i < 26; i++) {
      p.fillStyle = `rgba(${R.pick(['92,86,74', '120,108,90', '70,72,62'])},${R.range(0.08, 0.24)})`;
      p.beginPath();
      p.ellipse(R() * S, R() * S, R.range(20, 90), R.range(14, 60), R() * 3, 0, 7);
      p.fill();
    }
    p.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 15; i++) {
      const x = R() * S,
        y = R() * S,
        r = i < 5 ? R.range(46, 84) : R.range(8, 30);
      for (const a of [-S, 0, S])
        for (const b of [-S, 0, S])
          for (let k = 0; k < 7; k++) {
            p.beginPath();
            p.ellipse(x + a + Math.cos(k * 1.9 + i) * r * 0.6, y + b + Math.sin(k * 2.3 + i) * r * 0.5, r * 0.5, r * 0.36, k, 0, 7);
            p.fill();
          }
    }
    g.fillStyle = 'rgba(96,92,82,0.55)';
    for (let i = 0; i < 40; i++) g.fillRect(R() * S, R() * S, R.range(20, 90), R.range(10, 50));
    g.drawImage(c, 0, 0);
  },
  /* Industriehalle: Betonplatten und Fensterbänder */
  halle: (g, R) => {
    grund(g, R, 206, 0.1);
    for (let j = 0; j < 4; j++) {
      for (let i = 0; i < 4; i++) fugen(g, i * Z, j * Z, Z, Z);
      if (j % 2) continue;
      g.fillStyle = '#23282b';
      g.fillRect(0, j * Z + 24, S, 84);
      for (let i = 0; i < 32; i++)
        for (let k = 0; k < 3; k++) {
          const v = R.range(60, 150);
          g.fillStyle = R() < 0.24 ? '#101315' : rgba(v * 0.86, v * 0.97, v);
          g.fillRect(i * 16 + 1.5, j * Z + 26 + k * 27, 13, 24);
        }
    }
  },
  /* öffentliche Bauten mit hoher Verglasung: 4 Felder zu 3 m, 2 Geschosse */
  glas: (g, R) => {
    grund(g, R, 216, 0.1);
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 4; i++) {
        loch(g, R, i * Z + 6, j * 256 + 54, Z - 12, 176, 0);
        g.fillStyle = '#cfcabb';
        g.fillRect(i * Z, j * 256 + 46, 8, 190);
        g.fillRect(i * Z, j * 256 + 46, Z, 8);
        g.fillRect(i * Z, j * 256 + 112, Z, 5);
        g.fillRect(i * Z + 62, j * 256 + 54, 4, 176);
        if (R() < 0.5) {
          g.fillStyle = 'rgba(140,160,170,0.5)';
          g.fillRect(i * Z + 9, j * 256 + 56, 52, R.pick([55, 170]));
        }
      }
  },
  garage: (g, R) => {
    grund(g, R, 208, 0.12);
    g.fillStyle = '#6d5a4a';
    g.fillRect(70, 130, 372, 382);
    for (let x = 70; x < 442; x += 23) {
      g.fillStyle = `rgba(0,0,0,${R.range(0.12, 0.35)})`;
      g.fillRect(x, 130, 3, 382);
    }
    g.fillStyle = 'rgba(120,66,34,0.35)';
    for (let i = 0; i < 40; i++) g.fillRect(70 + R() * 372, 130 + R() * 380, R.range(4, 22), R.range(4, 40));
  },
  beton: (g, R) => {
    grund(g, R, 214, 0.13);
    flecken(g, R, 260, 26, 40, 0.06);
  },
  /* Blechbahnen mit Rostfahnen */
  metall: (g, R) => {
    grund(g, R, 200, 0.06);
    for (let x = 0; x < S; x += 32)
      for (let y = 0; y < S; y += 128) {
        const v = R.range(-16, 16);
        g.fillStyle = v < 0 ? rgba(0, 0, 0, -v / 110) : rgba(255, 255, 255, v / 110);
        g.fillRect(x, y, 32, 128);
        g.fillStyle = 'rgba(0,0,0,0.28)';
        g.fillRect(x, y, 1.6, 128);
        g.fillRect(x, y, 32, 1.4);
        if (R() < 0.34) {
          const q = g.createLinearGradient(0, y, 0, y + 100);
          q.addColorStop(0, 'rgba(126,70,34,0.5)');
          q.addColorStop(1, 'rgba(126,70,34,0)');
          g.fillStyle = q;
          g.fillRect(x + R() * 20, y, R.range(4, 14), 100);
        }
      }
  },
  teer: (g, R) => {
    g.fillStyle = '#5d5b57';
    g.fillRect(0, 0, S, S);
    flecken(g, R, 5000, 4, 4, 0.18, 0.55);
    g.fillStyle = 'rgba(0,0,0,0.25)';
    for (let x = 0; x < S; x += 64) g.fillRect(x, 0, 2, S);
    g.fillStyle = 'rgba(78,96,58,0.35)';
    for (let i = 0; i < 26; i++) {
      g.beginPath();
      g.ellipse(R() * S, R() * S, R.range(8, 40), R.range(6, 26), R(), 0, 7);
      g.fill();
    }
  },
  ringel: g => {
    g.fillStyle = '#e4e1da';
    g.fillRect(0, 0, S, S);
    g.fillStyle = '#b8402f';
    g.fillRect(0, 0, S, 256);
    g.fillStyle = 'rgba(0,0,0,0.12)';
    g.fillRect(0, 0, S, 10);
    g.fillRect(0, 256, S, 10);
  },
  weiss: g => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, S, S);
  },
  /* Schotterbett, Schwellen, zwei Schienen, 3,6 m breit und lang */
  gleis: (g, R) => {
    g.fillStyle = '#6f675c';
    g.fillRect(0, 0, S, S);
    flecken(g, R, 9000, 5, 5, 0.4, 0.55);
    for (let i = 0; i < 6; i++) {
      g.fillStyle = R.pick(['#57483a', '#64574a', '#4b4038']);
      g.fillRect(70, i * 85.3 + 26, 372, 34);
    }
    for (const x of [142, 354]) {
      g.fillStyle = '#4a3a30';
      g.fillRect(x, 0, 16, S);
      g.fillStyle = '#a79a8d';
      g.fillRect(x + 5, 0, 6, S);
    }
  },
  /* Warntafel Strahlung */
  strahl: g => {
    g.fillStyle = '#e8c51c';
    g.fillRect(0, 0, S, S);
    g.strokeStyle = '#1a1814';
    g.lineWidth = 18;
    g.strokeRect(14, 14, S - 28, S - 28);
    g.fillStyle = '#b3261c';
    for (let k = 0; k < 3; k++) {
      const a = (k * 2 * Math.PI) / 3 - Math.PI / 2 - Math.PI / 6;
      g.beginPath();
      g.arc(256, 256, 170, a, a + Math.PI / 3);
      g.arc(256, 256, 58, a + Math.PI / 3, a, true);
      g.fill();
    }
    g.beginPath();
    g.arc(256, 256, 36, 0, 7);
    g.fill();
  },
};
/* durchsichtige Texturen: Dachgerippe, Gitterträger, Antennenfeld */
const LOCH = {
  sparren: (g, R) => {
    for (let x = 6; x < S; x += 46) {
      g.fillStyle = R.pick(['#6e665a', '#8a8172', '#5b5349']);
      g.fillRect(x, 0, 15, S);
    }
    for (let y = 10; y < S; y += 58) {
      g.fillStyle = R.pick(['#7a7164', '#948a7a']);
      g.fillRect(0, y, S, 13);
    }
    for (let i = 0; i < 34; i++) {
      const v = R.range(70, 120);
      g.fillStyle = rgba(v, v * 0.96, v * 0.9);
      g.fillRect(Math.floor(R() * 11) * 46, Math.floor(R() * 9) * 58, 46 * Math.ceil(R() * 3), 58);
    }
  },
  prypjat: g => {
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.font = '900 112px "Saira Extra Condensed", "Arial Black", Arial, sans-serif';
    g.save();
    g.scale(1, 2.1);
    g.fillText('ПРИПЯТЬ', 256, 118, 500);
    g.fillText('1970', 256, 232, 300);
    g.restore();
  },
  gitter: g => {
    g.strokeStyle = g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 60, S);
    g.fillRect(S - 60, 0, 60, S);
    g.fillRect(0, 0, S, 40);
    g.lineWidth = 38;
    g.beginPath();
    g.moveTo(20, 0);
    g.lineTo(S - 20, S);
    g.moveTo(S - 20, 0);
    g.lineTo(20, S);
    g.stroke();
  },
  /* ein Feld der Antenne: Träger, Seile und Käfigdipole */
  dugafeld: g => {
    g.fillStyle = g.strokeStyle = '#ffffff';
    for (let y = 0; y < S; y += 128) g.fillRect(0, y, S, 9);
    for (let x = 0; x < S; x += 256) g.fillRect(x, 0, 7, S);
    g.lineWidth = 4;
    for (const x of [128, 384])
      for (let y = 40; y < S; y += 128)
        for (const s of [-1, 1]) {
          for (const k of [-1, -0.36, 0.36, 1]) {
            g.beginPath();
            g.moveTo(x + s * 5, y + 24);
            g.lineTo(x + s * 26, y + 24 + k * 19);
            g.lineTo(x + s * 96, y + 24 + k * 19);
            g.lineTo(x + s * 112, y + 24);
            g.stroke();
          }
          for (const q of [26, 61, 96]) g.fillRect(x + s * q - 2, y + 4, 4, 40);
        }
  },
  dugaseil: g => {
    g.fillStyle = '#ffffff';
    for (let y = 0; y < S; y += 32) g.fillRect(0, y, S, 4);
    for (let x = 0; x < S; x += 128) g.fillRect(x, 0, 5, S);
  },
};
export const OSTCUT = new Set(Object.keys(LOCH));
const TEX = {};
export const ostTextur = k => {
  if (!MALER[k] && !LOCH[k]) return null;
  if (TEX[k]) return TEX[k];
  const c = canvas(S, S),
    g = c.getContext('2d');
  (MALER[k] || LOCH[k])(g, rng(k.length * 91 + k.charCodeAt(0) * 7 + k.charCodeAt(1)));
  return (TEX[k] = toTex(c, { aniso: 8, pre: LOCH[k] ? 1 : 0 }));
};
/* Fahrbahn aus Betonplatten, zwei Reihen, 3,75 m lang */
export const plattenTex = () => {
  const c = canvas(S, S),
    g = c.getContext('2d'),
    R = rng(405);
  grund(g, R, 158, 0.16);
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 2; i++) {
      const v = R.range(-12, 12);
      g.fillStyle = v < 0 ? rgba(0, 0, 0, -v / 90) : rgba(255, 255, 255, v / 90);
      g.fillRect(i * 256, j * 256, 256, 256);
      for (let k = 0; k < 5; k++) {
        g.strokeStyle = 'rgba(40,36,30,0.5)';
        g.lineWidth = 1.2;
        g.beginPath();
        let x = i * 256 + R() * 256,
          y = j * 256 + R() * 256;
        g.moveTo(x, y);
        for (let q = 0; q < 5; q++) g.lineTo((x += R.range(-24, 24)), (y += R.range(-24, 24)));
        g.stroke();
      }
    }
  for (const q of [0, 256]) {
    g.fillStyle = 'rgb(66,70,48)';
    g.fillRect(0, q - 3, S, 7);
    g.fillStyle = 'rgba(96,110,60,0.6)';
    for (let i = 0; i < 90; i++) g.fillRect(R() * S, q + R.range(-7, 5), R.range(2, 6), R.range(2, 6));
  }
  g.fillStyle = 'rgb(66,70,48)';
  g.fillRect(252, 0, 8, S);
  const d = g.getImageData(0, 0, S, S).data;
  for (let y = 0; y < S; y++)
    for (let x = 0; x < S; x++) {
      const e = Math.min(x, S - 1 - x) / S + (vnoise(x / 9, y / 9, 4) - 0.5) * 0.03;
      d[(y * S + x) * 4 + 3] = clamp((e - 0.02) / 0.03, 0, 1) * 255;
    }
  const t = new THREE.DataTexture(new Uint8Array(d.buffer.slice(0)), S, S, THREE.RGBAFormat);
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
};

/* ---------- Häuser: Wand, Dach und Farbe nach Bauart ---------- */
/* 20 leerer Plattenbau, 21 bewohnter Plattenbau, 22 Ziegelruine, 23 Halle, 24 verglaster Bau, 25 Nebenbau, 26 kleines Wohnhaus, 29 Kamin */
export const ostWand = (h, L, eh) => {
  const n = (w, k) => Math.max(1, Math.round(L / w)) / k,
    v = (w, k) => Math.max(1, Math.round(eh / w)) / k,
    ende = h.r > 17 && L > 7 && L < 16;
  switch (h.art) {
    case 20:
      return L < 2.2 ? ['beton', 0, 0, 1] : [ende ? 'stirn' : 'platte', n(3.2, 4), v(2.85, 4), 0];
    case 21:
      return L < 2.2 ? ['beton', 0, 0, 1] : [ende ? 'stirn' : 'wplatte', n(3.2, 4), v(2.9, 4), 0];
    case 22:
      return L < 2 ? ['putzalt', 0, 0, 1] : ['ruine', n(2.8, 4), v(3.2, 4), 0];
    case 23:
      return L < 2.5 ? ['beton', 0, 0, 1] : ['halle', n(3, 4), v(3, 4), 0];
    case 24:
      return L < 2.5 ? ['beton', 0, 0, 1] : ['glas', n(3, 4), v(3.5, 2), 0];
    case 26:
      return L < 2.4 ? ['beton', 0, 0, 1] : ['fenster', n(3.1, 1), v(2.75, 1), 0];
    case 29:
      return ['back', 0, 0, 1];
    default:
      return L > 2.4 && L < 6.5 && eh < 5 && (h.x * 7.3 + L * 3.1) % 1 < 0.6 ? ['garage', 1, 1, 0] : ['beton', 0, 0, 1];
  }
};
export const ostDach = h => (h.art === 26 ? 'blech' : 'sparren');
const HELL = [1, 1, 1],
  rot = [0.62, 0.36, 0.3];
export const ostDachfarbe = (h, schraeg) => (schraeg && h.art === 26 ? ((h.x * 3.7) % 1 < 0.4 ? rot : [0.56, 0.6, 0.6]) : HELL);
export const ostFarbe = h => (h.art === 29 ? [0.72, 0.68, 0.66] : h.c.map(v => v * 1.12));

/* ---------- Pflanzen der Tundra ---------- */
export const OSTPFLANZE = {
  weideros: R => {
    const c = canvas(96, 112),
      g = c.getContext('2d');
    for (let i = 0; i < 17; i++) {
      const x = R.range(12, 84),
        h = R.range(58, 104),
        b = R.range(-9, 9),
        o = h * R.range(0.32, 0.5);
      g.strokeStyle = R.pick(['#5d6b3a', '#6d5a3c', '#4f6236']);
      g.lineWidth = 1.8;
      g.beginPath();
      g.moveTo(x, 112);
      g.lineTo(x + b, 112 - h);
      g.stroke();
      for (let t = 0; t < 1; t += 0.07) {
        const X = x + b * t,
          Y = 112 - h * t,
          s = 1 - t;
        if (h * (1 - t) < o) {
          g.fillStyle = R.pick(['#c0458f', '#d565a6', '#a83c86', '#b9529a']);
          g.beginPath();
          g.arc(X + R.range(-4, 4) * (s + 0.3), Y, 2.8 + s * 2, 0, 7);
          g.fill();
        } else {
          g.fillStyle = R.pick(['#5f7c3e', '#6f8a49', '#7a6a42']);
          g.save();
          g.translate(X, Y);
          g.rotate(R() < 0.5 ? 0.5 : 2.6);
          g.fillRect(0, -1.4, 12, 2.8);
          g.restore();
        }
      }
    }
    return c;
  },
  wollgras: R => {
    const c = canvas(96, 64),
      g = c.getContext('2d');
    for (let i = 0; i < 46; i++) {
      const x = R.range(6, 90),
        h = R.range(24, 56),
        b = R.range(-7, 7);
      g.strokeStyle = R.pick(['#8c8a52', '#7b8346', '#a3965e']);
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(x, 64);
      g.quadraticCurveTo(x, 64 - h * 0.6, x + b, 64 - h);
      g.stroke();
      if (i % 3 === 0) {
        g.fillStyle = '#efeee6';
        g.beginPath();
        g.ellipse(x + b, 64 - h, 3.4, 4.6, 0, 0, 7);
        g.fill();
      }
    }
    return c;
  },
};
Object.assign(MEHRPFLANZEN, OSTPFLANZE);
/* Bewuchs und Steine am Straßenrand */
export const ostProps = (st, R, add) => {
  const N = st.nick;
  if (!N.ost) return;
  const tundra = st.theme === 'tundra';
  for (let i = 14; i < st.n - 8; i += 2)
    for (const s of [1, -1]) {
      const d = st.hw[i] + R.range(1.6, 11),
        x = st.x[i] + Math.cos(st.h[i]) * s * d,
        z = st.z[i] - Math.sin(st.h[i]) * s * d,
        k = N.klasse(x, z),
        v = vnoise(x / 26, z / 26, 71),
        q = vnoise(x / 40, z / 40, 17);
      if (k === 9 || k === 4 || k === 10) continue;
      const o = (m, occ, a, b) => ({ m, occ, scale: R.range(a, b), v: R(), ry: R() * 6 });
      if (R() < (N.fels || 0) * (0.35 + v)) add('fels', i, s * (d + 0.6), o(1.5, 0.9, 0.3, 1.25));
      if (tundra) {
        if (N.rosen && q * N.rosen > 0.36 && R() < 0.75) add('weideros', i, s * d, { ...o(0.6, 0.2, 0.7, 1.25), force: true });
        if (v < 0.42 && R() < 0.5) add('wollgras', i, s * d, { ...o(0.5, 0.2, 0.8, 1.4), force: true });
        if (R() < 0.16 + 0.2 * v) add('busch', i, s * (d + 0.4), o(1, 0.4, 0.3, 0.85));
      } else {
        if (R() < 0.1) add('busch', i, s * d, o(1, 0.5, 0.6, 1.5));
        if (k === 6 && R() < 0.05) add(R() < 0.6 ? 'birke' : 'linde', i, s * (d + 1.5), o(2, 1.1, 0.35, 0.8));
      }
      if (N.leer && k === 6 && R() < 0.07) add('fels', i, s * d, o(1.2, 0.5, 0.18, 0.42));
    }
};

/* ---------- Bauteile ---------- */
class Bau {
  constructor(w) {
    this.w = w;
    this.st = w.st;
    this.E = new Map();
  }
  netz(k, x, z) {
    const q = `${k}|${Math.floor(x / 420)},${Math.floor(z / 420)}`;
    let e = this.E.get(q);
    if (!e) this.E.set(q, (e = { k, p: [], n: [], u: [], c: [] }));
    return e;
  }
  /* Viereck A B C D, uv je Ecke aus [u0, v0, u1, v1] */
  flaeche(k, A, B, C, D, [u0, v0, u1, v1] = [0, 0, 1, 1], f = HELL) {
    const e = this.netz(k, (A[0] + C[0]) / 2, (A[2] + C[2]) / 2),
      a = [C[0] - A[0], C[1] - A[1], C[2] - A[2]],
      b = [D[0] - B[0], D[1] - B[1], D[2] - B[2]],
      n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
      l = Math.hypot(...n) || 1;
    for (const [q, u, v] of [
      [A, u0, v0],
      [B, u1, v0],
      [C, u1, v1],
      [A, u0, v0],
      [C, u1, v1],
      [D, u0, v1],
    ]) {
      e.p.push(...q);
      e.n.push(n[0] / l, n[1] / l, n[2] / l);
      e.u.push(u, v);
      e.c.push(...f);
    }
  }
  /* Block über vier Ecken (gegen den Uhrzeiger in x, z), Höhen unten und je Ecke oben, s Meter je Textur */
  block(k, E, y0, y1, f = HELL, s = 6, dach = k) {
    const o = Array.isArray(y1) ? y1 : [y1, y1, y1, y1];
    let mx = 0,
      mz = 0;
    for (const q of E) {
      mx += q[0] / 4;
      mz += q[1] / 4;
    }
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4,
        A = E[i],
        B = E[j],
        l = Math.hypot(B[0] - A[0], B[1] - A[1]),
        aus = (B[1] - A[1]) * ((A[0] + B[0]) / 2 - mx) - (B[0] - A[0]) * ((A[1] + B[1]) / 2 - mz) < 0,
        P = [[A[0], y0, A[1]], [B[0], y0, B[1]], [B[0], o[j], B[1]], [A[0], o[i], A[1]]],
        q = aus ? P : [P[1], P[0], P[3], P[2]];
      this.flaeche(k, ...q, [0, 0, l / s, (Math.max(o[i], o[j]) - y0) / s], f);
    }
    const t = [0, 1, 2, 3].map(i => [E[i][0], o[i], E[i][1]]),
      b = Math.hypot(E[1][0] - E[0][0], E[1][1] - E[0][1]) / s,
      t2 = Math.hypot(E[2][0] - E[1][0], E[2][1] - E[1][1]) / s,
      hoch = (t[2][2] - t[0][2]) * (t[3][0] - t[1][0]) - (t[2][0] - t[0][0]) * (t[3][2] - t[1][2]) > 0;
    this.flaeche(dach, ...(hoch ? t : [t[3], t[2], t[1], t[0]]), [0, 0, b, t2], f);
  }
  /* gedrehter Quader um x, z: halbe Breite a quer, halbe Länge b längs */
  kiste(k, x, z, ry, a, b, y0, y1, f, s, dx = 0, dz = 0) {
    const c = Math.cos(ry),
      q = Math.sin(ry),
      p = (u, v) => [x + (u + dx) * c + (v + dz) * q, z - (u + dx) * q + (v + dz) * c];
    this.block(k, [p(-a, -b), p(a, -b), p(a, b), p(-a, b)], y0, y1, f, s);
  }
  /* Vierkantstab von P nach Q */
  stab(k, P, Q, r, f = HELL) {
    const d = [Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]],
      l = Math.hypot(...d) || 1,
      n = d.map(v => v / l),
      h = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let a = [n[1] * h[2] - n[2] * h[1], n[2] * h[0] - n[0] * h[2], n[0] * h[1] - n[1] * h[0]];
    const la = Math.hypot(...a);
    a = a.map(v => (v / la) * r);
    const b = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]],
      e = (X, s, t) => [X[0] + a[0] * s + b[0] * t, X[1] + a[1] * s + b[1] * t, X[2] + a[2] * s + b[2] * t],
      U = [
        [1, 1],
        [-1, 1],
        [-1, -1],
        [1, -1],
      ];
    for (let i = 0; i < 4; i++) {
      const [s, t] = U[i],
        [s2, t2] = U[(i + 1) % 4];
      this.flaeche(k, e(P, s2, t2), e(P, s, t), e(Q, s, t), e(Q, s2, t2), [0, 0, 0.2, l / 4], f);
    }
  }
  /* Gitterkasten: vier Seiten mit Fachwerk, unten Breite b0, oben b1 */
  turm(x, z, ry, y0, y1, b0, b1, f, feld = 1.1) {
    const c = Math.cos(ry),
      s = Math.sin(ry),
      p = (u, v, y) => [x + u * c + v * s, y, z - u * s + v * c],
      U = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ],
      m = Math.max(1, Math.round((y1 - y0) / (Math.max(b0, 2) * feld)));
    for (let i = 0; i < 4; i++) {
      const [u, v] = U[i],
        [u2, v2] = U[(i + 1) % 4],
        a = b0 / 2,
        o = b1 / 2;
      this.flaeche('gitter', p(u * a, v * a, y0), p(u2 * a, v2 * a, y0), p(u2 * o, v2 * o, y1), p(u * o, v * o, y1), [0, 0, 1, m], f);
    }
  }
  /* liegender Gitterträger von P nach Q, Höhe h */
  traeger(P, Q, h, f, feld = 1.2) {
    const l = Math.hypot(Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]),
      m = Math.max(1, Math.round(l / (h * feld))),
      a = Math.atan2(Q[0] - P[0], Q[2] - P[2]),
      c = (Math.cos(a) * h) / 2,
      s = (Math.sin(a) * h) / 2;
    for (const k of [1, -1]) {
      const v = (X, y) => [X[0] + c * k, X[1] + y, X[2] - s * k];
      this.flaeche('gitter', v(P, 0), v(P, h), v(Q, h), v(Q, 0), [0, 0, 1, m], f);
    }
    for (const y of [0, h]) this.flaeche('gitter', [P[0] - c, P[1] + y, P[2] + s], [P[0] + c, P[1] + y, P[2] - s], [Q[0] + c, Q[1] + y, Q[2] - s], [Q[0] - c, Q[1] + y, Q[2] + s], [0, 0, 1, m], f);
  }
  rohr(k, x, z, y0, y1, r0, r1, n, wdh, f = HELL) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2,
        b = ((i + 1) / n) * Math.PI * 2,
        p = (w, r, y) => [x + Math.cos(w) * r, y, z + Math.sin(w) * r];
      this.flaeche(k, p(b, r0, y0), p(a, r0, y0), p(a, r1, y1), p(b, r1, y1), [(i + 1) / n, 0, i / n, wdh], f);
    }
  }
  fertig() {
    for (const e of this.E.values()) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(e.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(e.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(e.u, 2));
      g.setAttribute('farbe', new THREE.Float32BufferAttribute(e.c, 3));
      const M = (this.w.ostM ??= {}),
        me = new THREE.Mesh(g, (M[e.k] ??= mat(OSTCUT.has(e.k) ? ['VFARBE', 'CUT'] : ['VFARBE'], { map: ostTextur(e.k) }, { side: THREE.DoubleSide })));
      this.w.addMesh(me);
      let hoch = 0;
      for (let i = 1; i < e.p.length; i += 3) hoch = Math.max(hoch, e.p[i]);
      /* hohe Bauten bleiben über die normale Sichtweite hinaus stehen */
      me.userData.weit = hoch - e.p[1] > 40 ? 3600 : 0;
    }
  }
}

/* Hindernis mit vier Seiten in die Wandliste eintragen */
const zaun = (st, x, z, ry, a, b, y, h) => {
  const c = Math.cos(ry),
    s = Math.sin(ry),
    p = (u, v) => [x + u * c + v * s, z - u * s + v * c],
    E = [p(-a, -b), p(a, -b), p(a, b), p(-a, b)];
  E.forEach((A, i) => {
    const B = E[(i + 1) % 4];
    st.waende.push({ t: 's', ax: A[0], az: A[1], bx: B[0], bz: B[1], y, h, hard: 1 });
  });
};
const STUETZEN = [-20, -10, 0, 10, 20].flatMap(a => [-8, 0, 8].map(b => [a, b]));
/* Hindernisse der Bauwerke, vor dem Aufbau des Kollisionsrasters */
export const ostWaende = st => {
  const O = st.nick.J.ost;
  if (!O) return;
  const setz = (x, z, ry, a, b, h) => {
    if (st.distAt(x, z) < 90) zaun(st, x, z, ry, a, b, st.height(x, z, -1) - 0.5, h);
  };
  for (const M of O.duga || []) for (const [x, z] of M) setz(x, z, Math.PI / 4, 2.4, 2.4, 8);
  for (const L of O.strom || []) for (const [x, z] of L) setz(x, z, 0, 1.8, 1.8, 8);
  if (O.bunker) for (const [a, b] of STUETZEN) setz(O.bunker[0] + a, O.bunker[1] + b, 0, 0.6, 0.6, 7);
  for (const [x, z] of O.kran || []) setz(x, z, 0, 5, 5, 8);
  if (O.sarko)
    for (const [e0, n0, e1, n1] of [
      [1391, -885, 1540, -757],
      [1532, -885, 1634, -793],
    ])
      setz(-(e0 + e1) / 2, (n0 + n1) / 2, 0, (e1 - e0) / 2, (n1 - n0) / 2, 40);
};

/* ---------- Bauwerke ---------- */
const boden = (st, x, z) => st.height(x, z, -1);
/* Reaktorblock 3 und 4 mit Schutzhülle, Stand 1995. Angaben in Metern nach Ost, Nord */
const sarkophag = (B, st) => {
  const y = boden(st, -1480, -800),
    E = (a, b, c, d) => [
      [-a, b],
      [-c, b],
      [-c, d],
      [-a, d],
    ],
    bl = (k, a, b, c, d, u, o, f, s) => B.block(k, E(a, b, c, d), y + u, Array.isArray(o) ? o.map(v => y + v) : y + o, f, s),
    grau = [0.86, 0.87, 0.88],
    dunkel = [0.62, 0.62, 0.63],
    hell = [0.98, 0.98, 0.96];
  /* Turbinenhalle vor Block 4 */
  bl('halle', 1340, -951, 1533, -885, 0, 34, [0.92, 0.92, 0.9], 12);
  /* Zentralsaal und Dach aus Rohren, leicht nach Norden fallend */
  bl('metall', 1450, -878, 1532, -806, 0, [60, 60, 54, 54], grau, 16);
  bl('metall', 1462, -870, 1520, -818, 54, [66, 66, 61, 61], hell, 16);
  /* schräge Schürze zur Turbinenhalle */
  bl('metall', 1446, -888, 1532, -872, 30, [36, 36, 57, 57], grau, 14);
  /* Westwand mit Strebepfeilern */
  bl('beton', 1438, -872, 1450, -806, 0, 55, dunkel, 12);
  for (let n = -868; n < -806; n += 7.6) bl('beton', 1431, n, 1438, n + 2.6, 0, [50, 55, 55, 50], [0.72, 0.72, 0.72], 8);
  /* Kaskadenwand im Norden, vier Stufen */
  [
    [-806, -794, 46],
    [-794, -782, 34],
    [-782, -770, 23],
    [-770, -757, 12],
  ].forEach(([a, b, h], i) => bl('beton', 1442 - i * 1.5, a, 1532, b, 0, h, [0.78 + i * 0.03, 0.78 + i * 0.03, 0.77 + i * 0.03], 12));
  /* Block 3 und Zwischentrakt */
  bl('beton', 1532, -885, 1570, -793, 0, 58, hell, 14);
  bl('halle', 1570, -878, 1611, -796, 0, 71, [1, 1, 0.98], 14);
  bl('beton', 1611, -885, 1634, -807, 0, 42, hell, 14);
  bl('beton', 1532, -793, 1570, -758, 0, 36, [0.9, 0.9, 0.88], 14);
};
const kamin = (B, st, [x, z, u, h, r, ringel]) => {
  const y = boden(st, x, z);
  B.rohr(ringel ? 'ringel' : 'beton', x, z, y + u - 1, y + h, r, r * (ringel ? 1 : 0.72), 14, ringel ? 4 : 5);
  if (!ringel) return;
  /* Fachwerk um den Lüftungskamin */
  B.turm(x, z, 0.4, y + u - 2, y + u + 58, 17, 13.5, [0.8, 0.42, 0.34], 0.9);
  for (const k of [16, 34, 57]) B.rohr('metall', x, z, y + u + k, y + u + k + 1.2, 7.4, 7.4, 14, 1, [0.6, 0.6, 0.6]);
};
const riesenrad = (B, st, [x, z, w]) => {
  /* w: Richtung der Radebene in Grad von Nord nach Ost */
  const a = (w * Math.PI) / 180,
    ux = -Math.sin(a),
    uz = Math.cos(a),
    y = boden(st, x, z),
    m = y + 14.4,
    r = 11.6,
    N = 20,
    p = (t, q, s) => [x + ux * Math.cos(t) * q + uz * s, m + Math.sin(t) * q, z + uz * Math.cos(t) * q - ux * s],
    weiss = [0.82, 0.84, 0.84],
    gelb = [1.02, 0.78, 0.12];
  for (const s of [-0.9, 0.9]) {
    for (let i = 0; i < 40; i++) for (const q of [r, r - 1.3]) B.stab('metall', p((i / 40) * 6.2832, q, s), p(((i + 1) / 40) * 6.2832, q, s), 0.09, weiss);
    for (let i = 0; i < N; i++) B.stab('metall', p(0, 0, s), p((i / N) * 6.2832, r, s), 0.06, weiss);
    for (const k of [-1, 1]) B.stab('metall', [x + ux * 6.4 * k + uz * s * 3.4, y - 0.4, z + uz * 6.4 * k - ux * s * 3.4], [x + uz * s * 1.6, m, z - ux * s * 1.6], 0.26, [0.66, 0.68, 0.7]);
  }
  B.stab('metall', p(0, 0, -1.8), p(0, 0, 1.8), 0.42, weiss);
  for (let i = 0; i < N; i++) {
    const c = p((i / N) * 6.2832, r, 0),
      g = Math.atan2(ux, uz),
      e = 0.86;
    B.stab('metall', p((i / N) * 6.2832, r, -0.9), p((i / N) * 6.2832, r, 0.9), 0.07, weiss);
    B.kiste('weiss', c[0], c[2], g, e, e, c[1] - 2.3, c[1] - 1.35, gelb, 2);
    for (const [q, v] of [
      [-e, -e],
      [e, -e],
      [e, e],
      [-e, e],
    ]) {
      const X = c[0] + q * Math.cos(g) + v * Math.sin(g),
        Zz = c[2] - q * Math.sin(g) + v * Math.cos(g);
      B.stab('metall', [X, c[1] - 1.4, Zz], [X, c[1] - 0.35, Zz], 0.04, gelb);
      const [q2, v2] = [-v, q],
        X2 = c[0] + q2 * Math.cos(g) + v2 * Math.sin(g),
        Z2 = c[2] - q2 * Math.sin(g) + v2 * Math.cos(g);
      B.flaeche('weiss', [X, c[1] - 0.35, Zz], [X2, c[1] - 0.35, Z2], [c[0], c[1] + 0.15, c[2]], [c[0], c[1] + 0.15, c[2]], [0, 0, 1, 1], [0.98, 0.72, 0.1]);
    }
  }
};
const autodrom = (B, st, [x, z, w]) => {
  const y = boden(st, x, z),
    a = (w * Math.PI) / 180,
    R = rng(12);
  B.kiste('beton', x, z, a, 14, 7.5, y - 0.4, y + 0.35, [0.7, 0.68, 0.64], 5);
  for (const u of [-13.4, -4.5, 4.5, 13.4]) for (const v of [-7, 7]) B.kiste('metall', x, z, a, 0.1, 0.1, y, y + 3.6, [0.5, 0.44, 0.4], 2, u, v);
  for (const v of [-7, 0, 7]) B.kiste('metall', x, z, a, 13.5, 0.1, y + 3.5, y + 3.7, [0.5, 0.44, 0.4], 2, 0, v);
  for (const u of [-13.4, -4.5, 4.5, 13.4]) B.kiste('metall', x, z, a, 0.1, 7, y + 3.5, y + 3.7, [0.5, 0.44, 0.4], 2, u, 0);
  for (let i = 0; i < 8; i++) {
    const f = R.pick([
        [0.75, 0.22, 0.16],
        [0.2, 0.42, 0.62],
        [0.85, 0.66, 0.16],
        [0.28, 0.5, 0.32],
      ]),
      X = x + R.range(-10, 10) * Math.cos(a) + R.range(-5, 5) * Math.sin(a),
      Zz = z - R.range(-10, 10) * Math.sin(a) + R.range(-5, 5) * Math.cos(a),
      q = R() * 6;
    B.kiste('weiss', X, Zz, q, 0.55, 0.9, y + 0.4, y + 0.85, f, 2);
    B.kiste('weiss', X, Zz, q, 0.45, 0.12, y + 0.8, y + 1.25, f, 2, 0, -0.6);
  }
};
const karussell = (B, st, [x, z]) => {
  const y = boden(st, x, z);
  B.rohr('metall', x, z, y, y + 3.4, 0.5, 0.4, 8, 1, [0.7, 0.5, 0.3]);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * 6.2832,
      X = x + Math.cos(a) * 5.6,
      Zz = z + Math.sin(a) * 5.6;
    B.stab('metall', [x, y + 3.2, z], [X, y + 3, Zz], 0.08, [0.6, 0.6, 0.6]);
    B.stab('metall', [X, y + 3, Zz], [X, y + 1.1, Zz], 0.04, [0.6, 0.6, 0.6]);
    B.kiste('weiss', X, Zz, -a, 0.5, 0.5, y + 0.55, y + 1.1, i % 2 ? [0.8, 0.6, 0.2] : [0.3, 0.5, 0.62], 2);
  }
};
/* Hafenkran mit Portal und Wippausleger */
const kran = (B, st, [x, z, w], k) => {
  const y = boden(st, x, z),
    a = (w * Math.PI) / 180,
    f = [
      [0.74, 0.62, 0.28],
      [0.46, 0.56, 0.62],
      [0.62, 0.38, 0.3],
    ][k % 3],
    c = Math.cos(a),
    s = Math.sin(a),
    p = (u, v, h) => [x + u * c + v * s, y + h, z - u * s + v * c];
  for (const u of [-4.6, 4.6]) for (const v of [-4.6, 4.6]) B.stab('metall', p(u, v, -0.5), p(u * 0.45, v * 0.45, 11), 0.36, f);
  B.kiste('metall', x, z, a, 3.4, 3.4, y + 10.6, y + 12, f, 4);
  B.kiste('metall', x, z, a, 2.1, 3.8, y + 12, y + 16.4, f, 4, 0, -1.2);
  B.kiste('glas', x, z, a, 0.9, 0.9, y + 13, y + 15.6, HELL, 3, 1.6, 3.2);
  B.turm(...[p(0, -1, 0)[0], p(0, -1, 0)[2]], a, y + 16.4, y + 26, 2.6, 1.2, f);
  const n = 11;
  for (let i = 0; i < n; i++) {
    const q = t => p(0, 2 + t * 21, 15 + t * 19),
      A = q(i / n),
      C = q((i + 1) / n),
      b = lerp(1.7, 0.6, i / n);
    for (const u of [-0.5, 0.5]) B.stab('metall', [A[0] + c * u * b, A[1], A[2] - s * u * b], [C[0] + c * u * b, C[1], C[2] - s * u * b], 0.13, f);
    B.stab('metall', [A[0] + c * 0.5 * b, A[1], A[2] - s * 0.5 * b], [C[0] - c * 0.5 * b, C[1], C[2] + s * 0.5 * b], 0.07, f);
  }
  B.stab('metall', p(0, -1, 26), p(0, 23, 34), 0.07, [0.3, 0.3, 0.3]);
  B.stab('metall', p(0, 23, 34), p(0, 23, 13), 0.05, [0.2, 0.2, 0.2]);
};
/* Antennenwand der Duga: jeder Mast an seiner echten Stelle */
const duga = (B, st, gruppen) => {
  const farbe = [0.66, 0.64, 0.6],
    feld = [0.6, 0.6, 0.58];
  for (const M of gruppen) {
    const a = M[0],
      e = M[M.length - 1],
      l = Math.hypot(e[0] - a[0], e[1] - a[1]),
      tx = (e[0] - a[0]) / l,
      tz = (e[1] - a[1]) / l,
      ry = Math.atan2(tx, tz),
      H = a[2],
      mx = (a[0] + e[0]) / 2,
      mz = (a[1] + e[1]) / 2;
    let nx = tz,
      nz = -tx;
    if (st.distAt(mx + nx * 26, mz + nz * 26) > st.distAt(mx - nx * 26, mz - nz * 26)) [nx, nz] = [-nx, -nz];
    M.forEach(([x, z], i) => {
      const y = boden(st, x, z);
      B.turm(x, z, ry, y - 1, y + H, H > 100 ? 4.4 : 3.4, H > 100 ? 2.6 : 2.2, farbe);
      B.kiste('beton', x, z, ry, 3.2, 3.2, y - 1, y + 0.7, [0.8, 0.79, 0.76], 4);
      for (let h = H / 12; h <= H; h += H / 12) B.traeger([x - nx * 2, y + h - 2, z - nz * 2], [x + nx * 7.5, y + h - 2, z + nz * 7.5], 1.5, farbe);
      if (i === M.length - 1) return;
      const [X, Zz] = M[i + 1],
        Y = boden(st, X, Zz),
        n = H / 25,
        o = (px, py, pz, d, h) => [px + nx * d, py + h, pz + nz * d];
      B.flaeche('dugafeld', o(x, y, z, 7.2, 6), o(X, Y, Zz, 7.2, 6), o(X, Y, Zz, 7.2, H), o(x, y, z, 7.2, H), [0, 0, 1, n], feld);
      B.flaeche('dugaseil', o(x, y, z, -1.6, 5), o(X, Y, Zz, -1.6, 5), o(X, Y, Zz, -1.6, H), o(x, y, z, -1.6, H), [0, 0, 1, n], [0.52, 0.52, 0.51]);
      for (let h = H / 6; h <= H + 0.1; h += H / 6) B.traeger([x, y + h - 2.4, z], [X, Y + h - 2.4, Zz], 2, farbe);
    });
  }
};
const bunker = (B, st, [x, z, w]) => {
  const y = boden(st, x, z),
    a = (w * Math.PI) / 180,
    f = [0.95, 0.93, 0.89];
  for (const [u, v] of STUETZEN) B.kiste('beton', x, z, a, 0.55, 0.55, y - 1, y + 6.5, f, 4, u, v);
  B.kiste('ruine', x, z, a, 23, 10, y + 6.4, y + 14.2, f, 11);
  B.kiste('ruine', x, z, a, 15, 7, y + 14.2, y + 18.6, f, 11, 3, 0);
  B.kiste('ruine', x, z, a, 7, 5, y + 18.6, y + 22.6, f, 11, 6, 0);
};
const signal = (B, st, [x, z]) => {
  const i = st.nearest(x, z),
    d = st.hw[i] + 3.4,
    X = st.x[i] - Math.cos(st.h[i]) * d,
    Zz = st.z[i] + Math.sin(st.h[i]) * d,
    y = boden(st, X, Zz),
    a = st.h[i];
  B.turm(X, Zz, a, y - 0.6, y + 7.6, 0.55, 0.42, [0.66, 0.66, 0.64], 1.5);
  B.kiste('weiss', X, Zz, a, 0.6, 0.06, y + 6.1, y + 8.2, [0.07, 0.07, 0.08], 2, 0, -0.35);
  for (const h of [6.7, 7.5]) B.kiste('weiss', X, Zz, a, 0.15, 0.1, y + h - 0.15, y + h + 0.15, [0.75, 0.78, 0.78], 2, 0, -0.42);
};
/* Ortszeichen von Prypjat: Sockel, schräger Betonkeil und frei stehende Buchstaben */
const stele = (B, st, [x, z]) => {
  const i = st.nearest(x, z),
    a = st.h[i],
    y = boden(st, x, z),
    c = Math.cos(a),
    s = Math.sin(a),
    p = (u, v, h) => [x + u * c + v * s, y + h, z - u * s + v * c],
    f = [0.95, 0.94, 0.9];
  B.kiste('beton', x, z, a, 6.6, 1.1, y - 0.8, y + 0.7, f, 5);
  for (const v of [-0.35, -0.2, -0.05, 0.1]) B.flaeche('prypjat', p(-3.4, v, 0.55), p(5.6, v, 0.55), p(5.6, v, 3.1), p(-3.4, v, 3.1), [1, 0, 0, 1], v < -0.3 ? [1.02, 1.01, 0.98] : [0.66, 0.65, 0.62]);
  B.block('beton', [p(-6.4, -0.5, 0), p(-3.9, -0.5, 0), p(-3.9, 0.5, 0), p(-6.4, 0.5, 0)].map(q => [q[0], q[2]]), y + 0.6, [y + 5.4, y + 3.2, y + 3.2, y + 5.4], f, 5);
};
/* Gleise als Band mit Schotterbett, an Übergängen unterbrochen */
const gleise = (B, st, L) => {
  for (const P of L) {
    let s = 0;
    const R = P.map(([x, z], i) => {
      const a = P[Math.max(0, i - 1)],
        b = P[Math.min(P.length - 1, i + 1)],
        l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
        nx = ((b[1] - a[1]) / l) * 1.8,
        nz = (-(b[0] - a[0]) / l) * 1.8;
      if (i) s += Math.hypot(x - P[i - 1][0], z - P[i - 1][1]);
      return { l: [x + nx, boden(st, x + nx, z + nz) + 0.16, z + nz], r: [x - nx, boden(st, x - nx, z - nz) + 0.16, z - nz], s, d: st.distAt(x, z) };
    });
    for (let i = 1; i < R.length; i++) {
      const a = R[i - 1],
        b = R[i];
      if (Math.min(a.d, b.d) < 9) continue;
      B.flaeche('gleis', a.l, a.r, b.r, b.l, [0, a.s / 3.6, 1, b.s / 3.6]);
    }
  }
};
/* Hochspannung: Gittermasten und durchhängende Seile */
const strom = (B, w, st, L) => {
  const p = [],
    f = [0.6, 0.62, 0.62];
  for (const P of L) {
    const M = P.map(([x, z], i) => {
      const a = P[Math.max(0, i - 1)],
        b = P[Math.min(P.length - 1, i + 1)],
        ry = Math.atan2(b[0] - a[0], b[1] - a[1]),
        y = boden(st, x, z),
        c = Math.cos(ry),
        s = Math.sin(ry);
      B.turm(x, z, ry, y - 0.5, y + 27, 4.6, 1.1, f);
      const E = [];
      for (const [h, b2] of [
        [18, 4.6],
        [22, 3.6],
      ]) {
        B.traeger([x - c * b2, y + h, z + s * b2], [x + c * b2, y + h, z - s * b2], 0.8, f);
        for (const k of [-1, 1]) E.push([x + c * b2 * k, y + h - 0.9, z - s * b2 * k]);
      }
      return E;
    });
    for (let i = 1; i < M.length; i++)
      M[i].forEach((B2, k) => {
        const A = M[i - 1][k],
          l = Math.hypot(B2[0] - A[0], B2[2] - A[2]);
        let v = A;
        for (let q = 1; q <= 8; q++) {
          const t = q / 8,
            u = [lerp(A[0], B2[0], t), lerp(A[1], B2[1], t) - 4 * t * (1 - t) * l * 0.028, lerp(A[2], B2[2], t)];
          p.push(...v, ...u);
          v = u;
        }
      });
  }
  if (!p.length) return;
  const n = p.length / 3,
    g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 2), 2));
  g.setAttribute('farbe', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(0.16), 3));
  w.addMesh(new THREE.LineSegments(g, mat(['VFARBE'], { map: ostTextur('weiss') })));
};
/* Warntafeln am Straßenrand */
const strahlung = (B, st) => {
  const R = rng(st.def.seed);
  for (let i = st.start + 150; i < st.finish - 60; i += 260 + Math.floor(R() * 260)) {
    const s = R() < 0.5 ? 1 : -1,
      d = st.hw[i] + 2.6,
      x = st.x[i] + Math.cos(st.h[i]) * d * s,
      z = st.z[i] - Math.sin(st.h[i]) * d * s,
      k = st.nick.klasse(x, z);
    if (k === 9 || st.waende.some(w => Math.hypot((w.ax + w.bx) / 2 - x, (w.az + w.bz) / 2 - z) < 3)) continue;
    const y = boden(st, x, z),
      a = st.h[i] + s * 0.18,
      c = Math.cos(a),
      q = Math.sin(a),
      e = 0.36,
      P = (u, h) => [x + u * c - q * 0.06, y + h, z - u * q - c * 0.06];
    B.stab('metall', [x, y - 0.3, z], [x, y + 1.5, z], 0.035, [0.5, 0.42, 0.36]);
    B.flaeche('strahl', P(e, 0.95), P(-e, 0.95), P(-e, 0.95 + 2 * e), P(e, 0.95 + 2 * e), [0, 0, 1, 1], [0.92, 0.9, 0.86]);
  }
};

/* Berge und Wälder jenseits der nahen Geländestücke, 16 km im Quadrat */
const fernsicht = w => {
  const st = w.st,
    N = st.nick,
    W = N.J.ost.weit,
    [H, F] = N.weit(),
    { n, c, x0, z0 } = W,
    p = new Float32Array(n * n * 3),
    no = new Float32Array(n * n * 3),
    f = new Float32Array(n * n * 3),
    ix = new Uint32Array((n - 1) * (n - 1) * 6),
    h = (i, j) => H[clamp(j, 0, n - 1) * n + clamp(i, 0, n - 1)] / 10;
  let q = 0;
  for (let j = 0, k = 0; j < n; j++)
    for (let i = 0; i < n; i++, k++) {
      p.set([x0 + i * c, h(i, j) - 2.5, z0 + j * c], k * 3);
      const gx = (h(i + 1, j) - h(i - 1, j)) / (2 * c),
        gz = (h(i, j + 1) - h(i, j - 1)) / (2 * c),
        l = 1 / Math.hypot(gx, 1, gz);
      no.set([-gx * l, l, -gz * l], k * 3);
      for (let v = 0; v < 3; v++) f[k * 3 + v] = (F[k * 3 + v] / 255) * 1.5;
      if (i < n - 1 && j < n - 1) {
        ix.set([k, k + n, k + 1, k + 1, k + n, k + n + 1], q);
        q += 6;
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(no, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * n * 2), 2));
  g.setAttribute('farbe', new THREE.BufferAttribute(f, 3));
  g.setIndex(new THREE.BufferAttribute(ix, 1));
  const m = mat(['VFARBE'], { map: ostTextur('weiss') });
  m.defines.FERN = (HANDY ? 560 : 850).toFixed(1);
  const me = new THREE.Mesh(g, m);
  w.addMesh(me);
  me.userData.weit = 1e6;
};

export const ostBau = w => {
  const st = w.st,
    O = st.nick.J.ost;
  if (!O) return;
  const B = new Bau(w);
  if (O.sarko) sarkophag(B, st);
  for (const k of O.kamin || []) kamin(B, st, k);
  if (O.rad) riesenrad(B, st, O.rad);
  if (O.auto) autodrom(B, st, O.auto);
  if (O.karussell) karussell(B, st, O.karussell);
  (O.kran || []).forEach((k, i) => kran(B, st, k, i));
  if (O.duga) duga(B, st, O.duga);
  if (O.bunker) bunker(B, st, O.bunker);
  for (const s of O.signal || []) signal(B, st, s);
  for (const s of O.stele || []) stele(B, st, s);
  if (O.gleise?.length) gleise(B, st, O.gleise);
  if (O.strom?.length) strom(B, w, st, O.strom);
  if (st.nick.strahl) strahlung(B, st);
  B.fertig();
  if (O.weit) fernsicht(w);
};
