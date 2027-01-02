import { build } from 'esbuild'; import fs from 'fs'; import zlib from 'zlib';
const KARTEN = 'src/karten/', namen = fs.readdirSync(KARTEN).filter(f => f.endsWith('.bin')).map(f => f.slice(0, -4));
/* Streckenverlauf aller Etappen für die kleinen Karten im Menü */
const linien = {};
for (const k of namen) {
  const b = zlib.inflateRawSync(fs.readFileSync(`${KARTEN}${k}.bin`)), l = b.readUInt32LE(0), J = JSON.parse(b.subarray(4, 4 + l)); let o = 4 + l, p = 0; const sec = n => { const q = b.subarray(o, o + n); o += n; return q; };
  for (const e of J.st) { const dq = sec(J.sec[p++]); sec(J.sec[p++]); const br = sec(J.sec[p++]), P = [], A = []; let x = e.x, z = e.z, q = e.h; for (let i = 0; i < e.n; i++) { if (i % 6 === 0) { P.push(Math.round(x), Math.round(z)); A.push(br[i] >> 7); } x += Math.sin(q / 2e4); z += Math.cos(q / 2e4); if (i < e.n - 2) q += dq.readInt16LE(i * 2); } linien[`${k}.${e.k}`] = { n: e.n, P, A: A.join('') }; }
}
const r = await build({ entryPoints: ['src/main.js'], bundle: true, format: 'iife', write: false, minifySyntax: true, minifyWhitespace: true, charset: 'utf8', legalComments: 'none', loader: { '.webp': 'dataurl', '.mp3': 'dataurl', '.png': 'dataurl' }, plugins: [{ name: 'linien', setup(b) { b.onResolve({ filter: /^linien$/ }, () => ({ path: 'linien', namespace: 'linien' })); b.onLoad({ filter: /.*/, namespace: 'linien' }, () => ({ contents: JSON.stringify(linien), loader: 'json' })); } }] }); let js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const f = w => fs.readFileSync(`node_modules/@fontsource/saira-extra-condensed/files/saira-extra-condensed-latin-${w}-normal.woff2`).toString('base64'); const css = [600, 700, 800].map(w => `@font-face{font-family:"Saira Extra Condensed";font-weight:${w};font-display:block;src:url(data:font/woff2;base64,${f(w)}) format("woff2")}`).join('\n');
const px = [10, 15, 25].map(n => `@font-face{font-family:"Jersey ${n}";font-weight:400;font-display:block;src:url(data:font/woff2;base64,${fs.readFileSync(`node_modules/@fontsource/jersey-${n}/files/jersey-${n}-latin-400-normal.woff2`).toString('base64')}) format("woff2")}`).join('\n');
/* Gelände und Luftbilder liegen je Karte in einer eigenen Datei im Ordner karten und werden erst geladen, wenn die Etappe sie braucht.
   Als Skript, damit das Spiel auch per Doppelklick ohne Server läuft */
fs.rmSync('karten', { recursive: true, force: true }); fs.mkdirSync('karten'); let summe = 0;
for (const f of fs.readdirSync(KARTEN)) { const t = `(window.KARTENDATEN??={})["${f.replace('.', '-')}"]="${fs.readFileSync(KARTEN + f).toString('base64')}"`; fs.writeFileSync(`karten/${f.replace('.', '-')}.js`, t); summe += t.length; }
const version = JSON.parse(fs.readFileSync('package.json', 'utf8')).version;
let h = fs.readFileSync('src/page.html', 'utf8').replace('/*FONTS*/', () => css + '\n' + px).replace('/*CODE*/', () => `window.VERSION="${version}";` + js).replace('<!--KARTEN-->', ''); fs.writeFileSync('index.html', h); console.log('index.html', (h.length / 1024).toFixed(0) + ' KB, karten', (summe / 1048576).toFixed(1) + ' MB');
