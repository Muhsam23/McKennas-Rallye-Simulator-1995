import * as THREE from 'three';
import { clamp, lerp, sat, smooth, rng, fmtTime, fmtDelta } from './util.js';
import { RALLIES, TOD, TYRES } from './rallies.js';
import { traktion } from './technik.js';
import { CARS, N95, KLASSEN, klasseVon } from './cars.js';
import { Stage, lapSim } from './stage.js';
import { Vehicle, Pilot } from './physics.js';
import { spurNeu } from './reifen.js';
import { Damage, PARTS } from './damage.js';
import { World, U } from './world.js';
import { CarModel } from './carmodel.js';
import { Sound } from './audio.js';
import { UI, $, esc, mkMap, drawMap, mapEl, carGlyph, wheelSprite } from './ui.js';
import { Weather, WX, WXSEL, wxFor, wxNamen } from './weather.js';
import { Rival, stepField, gridSpot, auslauf } from './rivals.js';
import { canvas, toTex, loadFans } from './tex.js';
import { mirrorRT, mirrorRT2 } from './cockpit.js';
import QUELLEN from './quellen.json';
import { FOTO, ladeAutofotos } from './fotos.js';
import { karteVon, behalte, linie } from './nicklgut.js';
import { Musik, SENDER } from './musik.js';
import { BILD, lupe, schnittplan, standort } from './regie.js';

const RIVALS = ['E. Kallasmaa', 'T. Brusca', 'O. Hjelmeland', 'M. Sinclair', 'H. Tarn', 'L. Abarrán', 'B. Corvol', 'A. Reschke', 'P. Lumme'], kurz = i => CARS[i].short || CARS[i].name.split(' ')[0];
/* Gegner ziehen ihre Autos zufällig aus dem Jahrgang der Spieler. Jedes andere Modell kommt einmal dran, bevor sich eines wiederholt */
const misch = l => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const losen = (meine, n) => { const K = CARS.map((c, i) => i).filter(i => meine.some(m => klasseVon(CARS[m]) === klasseVon(CARS[i]))); let L = misch(K.filter(i => !meine.includes(i))); while (L.length < n) L = L.concat(misch([...K])); return misch(L.slice(0, n)); };
const autosVon = c => c.autos || (c.autos = losen([c.ci], RIVALS.length));
const LEVELS = [{ name: 'Amateur', a: 1.23, b: 1.48, k: 0.91, agg: 0.80, mut: 0 }, { name: 'Profi', a: 1.14, b: 1.32, k: 0.965, agg: 1, mut: 0 }, { name: 'Meister', a: 1.04, b: 1.17, k: 1.045, agg: 1, mut: 1 }];
const POINTS = [10, 7, 5, 4, 3, 2, 1, 0, 0, 0], CAMS = ['weit', 'haube', 'cockpit'], CAMN = { weit: 'Verfolger', haube: 'Motorhaube', cockpit: 'Cockpit' };
const touch = matchMedia('(pointer: coarse)').matches, load = (k, d) => { try { return JSON.parse(localStorage.getItem('nordkante.' + k)) ?? d; } catch (e) { return d; } }, save = (k, v) => { try { localStorage.setItem('nordkante.' + k, JSON.stringify(v)); } catch (e) {} };

const opt0 = load('opt', {}); if (opt0.camv !== 2) { opt0.cam = Math.max(0, (opt0.cam || 0) - 1); opt0.camv = 2; } if (!opt0.carv) { opt0.car = N95; opt0.carv = 1; }
const app = window.nk = {
  opt: Object.assign({ res: 1, auto: 0, assist: 1, dmg: 1, level: 0, snd: 0, voice: 0, cam: 0, autogas: 0, lead: 1, car: 0, rn: 2, rkeep: 0, rgrid: 0, wx: 0, vol: 0, mus: 0, radio: 1, sender: 0, tod: 0, rn2: 3, car2: N95 + 1, cam2: 0, auto2: 0, teil: 0 }, opt0), best: load('best4', {}), camp: load('camp4', null), state: 'menu', t: 0, cache: {}, models: {},
  setup: { tyre: 'schotter', spring: 0, ride: 0, gear: 0, brake: 0, diff: 0 },
};
const cv = $('#gl'), snd = app.snd = new Sound();
let radT = 0;
const mus = app.mus = new Musik(app.opt, (n, t) => { if (app.state !== 'race') return; $('#rad').innerHTML = n ? `Sender<b>${n}</b>${t || ''}` : 'Radio aus'; radT = 3; });
const radio = n => { if (app.state !== 'race') return; mus.taste(n); save('opt', app.opt); };
/* Alte Spielstände: Rallyes waren durchnummeriert, vorn ist Nicklgut dazugekommen */
(() => {
  let alt = ['kivimets', 'sarrasco', 'aldrach', 'hjelmfjell'],
    n = 0;
  for (const k of Object.keys(app.best)) {
    const q = k.split('.');
    if (/^[0-3]$/.test(q[0])) {
      app.best[[alt[q[0]], q[1], q[2]].join('.')] ??= app.best[k];
      delete app.best[k];
      n = 1;
    }
  }
  if (n) {
    save('best4', app.best);
  }
  if (app.camp && !app.camp.v) {
    app.camp.ri += 1;
    app.camp.v = 2;
    save('camp4', app.camp);
  }
  /* zwei neue Etappen vorn in Nicklgut: Bestzeiten und laufende Rallye mitnehmen */
  if (app.opt.etv !== 2) {
    const B = {};
    for (const k in app.best) {
      const q = k.split('.');
      if (q[0] === 'nicklgut') q[1] = +q[1] + 2;
      B[q.join('.')] = app.best[k];
    }
    app.best = B;
    save('best4', B);
    if (app.camp && app.camp.ri === 0 && app.camp.si > 0) {
      app.camp.si += 2;
      save('camp4', app.camp);
    }
    app.opt.etv = 2;
    save('opt', app.opt);
  }
  /* neue Rallyes ab 3.4: alte Bestzeiten und laufende Rallyes auf den ersetzten Strecken entfallen */
  if (app.opt.etv3 !== 1) {
    const B = {};
    for (const k in app.best) if (RALLIES.some(R => R.id === k.split('.')[0])) B[k] = app.best[k];
    app.best = B;
    save('best4', B);
    if (app.camp?.ri > 0) {
      app.camp = null;
      save('camp4', null);
    }
    app.opt.etv3 = 1;
    save('opt', app.opt);
  }
})(); snd.on = !app.opt.snd; snd.voice = !app.opt.voice; snd.vol = [0.9, 0.55, 0.3][app.opt.vol || 0]; snd.load(); const ui = app.ui = new UI(app);
const ren = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); ren.outputColorSpace = THREE.LinearSRGBColorSpace; ren.autoClear = true; ren.setClearColor(0x9aa7ad);
let cam = new THREE.PerspectiveCamera(60, 1.6, 0.06, 900); const scene = new THREE.Scene(); app.ren = ren; app.cam = cam; app.scene = scene; app.Snd = Sound;

function resize() {
  const w = Math.max(200, innerWidth), h = Math.max(200, innerHeight), tgt = [480, 640, 1080, 240][app.opt.res], dpr = Math.min(devicePixelRatio || 1, 2), sh = Math.min(w, h), s = Math.min(dpr, tgt / sh); ren.setPixelRatio(1); ren.setSize(Math.round(w * s), Math.round(h * s), false); cam.aspect = w / h; app.rh = Math.round(h * s); app.portrait = h > w; document.documentElement.style.setProperty('--hs', clamp(app.opt.teil ? Math.min(w / 2 / 760, h / 720) : h / 2 / 560, 0.4, 1)); document.body.classList.toggle('portrait', app.portrait); document.body.classList.toggle('grob', app.opt.res === 3);
}
addEventListener('resize', resize); addEventListener('orientationchange', () => setTimeout(resize, 200));

/* ---------- Eingabe ---------- */
const keys = {}, pad = { on: false }, tc = { steer: 0, gas: 0, brake: 0, hand: 0, rueck: 0, id: null, x0: 0 };
const inp = { steer: 0, throttle: 0, brake: 0, hand: 0, rueck: 0, analog: false };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey) { if (e.code !== 'ControlLeft') return; } const drive = ['race', 'replay', 'count'].includes(app.state); if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) || drive && ui.root.hidden && e.code.endsWith('Enter') || (app.zwei && drive && e.code.startsWith('Numpad'))) e.preventDefault(); snd.init();
  if (e.code === 'KeyM') { if (!e.repeat) act('KeyM'); return; }
  if (!drive || !ui.root.hidden) { if (ui.key(e.code === 'Space' ? ' ' : e.code === 'NumpadEnter' ? 'Enter' : { KeyW: 'ArrowUp', KeyS: 'ArrowDown', KeyA: 'ArrowLeft', KeyD: 'ArrowRight' }[e.code] || e.key)) e.preventDefault(); return; }
  if (!e.repeat) act(e.code); keys[e.code] = 1;
});
addEventListener('keyup', e => { keys[e.code] = 0; }); addEventListener('blur', () => { for (const k in keys) keys[k] = 0; if (app.state === 'race' && !app.test) pause(); });
for (const e of ['touchend', 'pointerup', 'click', 'keydown']) document.addEventListener(e, () => snd.wecken(), { capture: true, passive: true });
addEventListener('pageshow', () => snd.ruhen(false)); addEventListener('focus', () => snd.ruhen(false));
document.addEventListener('visibilitychange', () => { snd.ruhen(document.hidden); if (document.hidden) { if (app.state === 'race' && !app.test) pause(); snd.hush(); } });
function act(c) {
  if (app.zwei && app.state === 'race' && act2(c)) return;
  const z = /^(?:Digit|Numpad)([1-9])$/.exec(c); if (z) return radio(+z[1]); if (c === 'KeyR') return radio(0);
  if (app.state === 'replay') { if (c === 'KeyC') repKamera(); else if (['Escape', 'Enter', 'NumpadEnter', 'Space', 'KeyP'].includes(c)) endReplay(); return; }
  if (c === 'Escape' || c === 'KeyP') pause(); else if (c === 'KeyC') nextCam(); else if (c === 'Enter' || c === 'NumpadEnter') recover(); else if (c === 'KeyM') { snd.setOn(!snd.on); app.opt.snd = snd.on ? 0 : 1; save('opt', app.opt); }
  else if (app.veh && !app.veh.auto) { if (c === 'ShiftLeft' || c === 'KeyE' || c === 'ShiftRight') app.veh.shift(1); if (c === 'ControlLeft' || c === 'KeyX') app.veh.shift(-1); }
}
/* Zu zweit: Spieler 1 sitzt links an WASD, Spieler 2 rechts an Pfeilen und Nummernblock */
const TASTEN2 = { KeyC: [0, 'k'], ShiftLeft: [0, 'z'], KeyE: [0, 1], KeyX: [0, -1], Numpad5: [1, 'k'], Enter: [1, 'z'], NumpadEnter: [1, 'z'], Numpad1: [1, 'z'], Numpad6: [1, 1], Numpad4: [1, -1] };
function act2(c) {
  const t = TASTEN2[c], P = t && app.sp[t[0]];
  if (P) {
    if (t[1] === 'k') nextCam(P);
    /* hält Spieler 1 Shift, meldet Windows bei jeder Taste am Nummernblock ein weiteres Shift: kurze Sperre */
    else if (t[1] === 'z') { const n = performance.now(); if (n - (P.zt ?? -1e4) > 700) { P.zt = n; recover(P); } }
    else if (!P.C.v.auto) P.C.v.shift(t[1]);
  }
  return !!t || c.startsWith('Numpad') || c.startsWith('Shift') || c === 'ControlLeft';
}
function pads() { return (navigator.getGamepads ? [...navigator.getGamepads()] : []).filter(p => p && p.connected && p.axes.length >= 2); }
/* Gamepads zu zweit: das erste für Spieler 1, das zweite für Spieler 2 */
function pad2(P, g) {
  const Q = P.pad;
  Q.on = false;
  if (!g) return;
  const b = i => g.buttons[i]?.value || 0,
    edge = (i, f) => { const p = b(i) > 0.5; if (p && !Q['b' + i]) f(); Q['b' + i] = p; },
    v = P.C.v,
    ax = g.axes[0],
    d = Math.abs(ax) < 0.09 ? 0 : (ax - Math.sign(ax) * 0.09) / 0.91;
  edge(0, () => v.auto || v.shift(1));
  edge(2, () => v.auto || v.shift(-1));
  edge(3, () => nextCam(P));
  edge(8, () => recover(P));
  edge(9, () => act('Escape'));
  edge(12, () => radio(0));
  if (d || b(7) > 0.03 || b(6) > 0.03 || b(1) > 0.5 || b(4) > 0.5) Q.act = 90;
  if (Q.act > 0) { Q.act--; Q.on = true; Q.s = -Math.sign(d) * Math.pow(Math.abs(d), 1.5); Q.g = b(7); Q.b = b(6); Q.h = b(1) > 0.5 || b(5) > 0.5 ? 1 : 0; Q.r = b(4) > 0.5 ? 1 : 0; }
}
function readInput2() {
  const G = pads(), T = [['KeyA', 'KeyD', 'KeyW', 'KeyS', 'Space', 'KeyQ'], ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Numpad0', 'Numpad2']];
  app.sp.forEach((P, i) => {
    const I = P.inp, k = T[i].map(c => (keys[c] ? 1 : 0)), Q = P.pad;
    pad2(P, G[i]);
    if (Q.on) Object.assign(I, { steer: Q.s, throttle: Q.g, brake: Q.b, hand: Q.h, rueck: Q.r, analog: true });
    else Object.assign(I, { steer: k[0] - k[1], throttle: k[2], brake: k[3], hand: k[4], rueck: k[5], analog: false });
  });
}
function readPad() {
  const g = pads()[0]; pad.on = false; if (!g) return; const b = i => g.buttons[i]?.value || 0, ax = g.axes[0]; const edge = (i, f) => { const p = b(i) > 0.5; if (p && !(pad['b' + i])) f(); pad['b' + i] = p; };
  if (ui.root.hidden) { edge(0, () => app.veh && !app.veh.auto && app.veh.shift(1)); edge(2, () => app.veh && !app.veh.auto && app.veh.shift(-1)); edge(3, () => act('KeyC')); edge(9, () => act('Escape')); edge(8, () => recover()); edge(12, () => radio(0)); edge(14, () => { if (app.state === 'race') mus.weiter(-1), save('opt', app.opt); }); edge(15, () => { if (app.state === 'race') mus.weiter(1), save('opt', app.opt); }); } else { edge(12, () => ui.key('ArrowUp')); edge(13, () => ui.key('ArrowDown')); edge(14, () => ui.key('ArrowLeft')); edge(15, () => ui.key('ArrowRight')); edge(0, () => ui.key('Enter')); edge(1, () => ui.key('Escape')); }
  const d = Math.abs(ax) < 0.09 ? 0 : (ax - Math.sign(ax) * 0.09) / 0.91; if (Math.abs(d) > 0 || b(7) > 0.03 || b(6) > 0.03 || b(1) > 0.5 || b(4) > 0.5) pad.act = 90; if (pad.act > 0) { pad.act--; pad.on = true; pad.s = -Math.sign(d) * Math.pow(Math.abs(d), 1.5); pad.g = b(7); pad.b = b(6); pad.h = b(1) > 0.5 || b(5) > 0.5 ? 1 : 0; pad.r = b(4) > 0.5 ? 1 : 0; }
}
function readInput() {
  if (app.zwei) return readInput2(); readPad(); const L = keys.ArrowLeft || keys.KeyA ? 1 : 0, R = keys.ArrowRight || keys.KeyD ? 1 : 0;
  if (pad.on) { inp.steer = pad.s; inp.throttle = pad.g; inp.brake = pad.b; inp.hand = pad.h; inp.rueck = pad.r; inp.analog = true; } else if (touch && app.usedTouch) { inp.steer = -Math.sign(tc.steer) * Math.pow(Math.abs(tc.steer), 1.45); inp.brake = tc.brake; inp.hand = tc.hand; inp.rueck = tc.rueck; inp.throttle = app.opt.autogas ? (tc.brake || tc.hand || tc.rueck ? 0 : 1) : tc.gas; inp.analog = true; } else { inp.steer = L - R; inp.throttle = keys.ArrowUp || keys.KeyW ? 1 : 0; inp.brake = keys.ArrowDown || keys.KeyS ? 1 : 0; inp.hand = keys.Space ? 1 : 0; inp.rueck = keys.KeyQ ? 1 : 0; inp.analog = false; }
}
/* Berührung: links ziehen zum Lenken, rechts Pedale */
function initTouch() {
  const T = $('#touch'), W = $('#tsteer'), knob = $('#tknob'); const span = () => clamp(innerWidth * 0.13, 52, 96);
  T.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); T.addEventListener('contextmenu', e => e.preventDefault());
  W.addEventListener('pointerdown', e => { app.usedTouch = true; snd.init(); tc.id = e.pointerId; tc.x0 = e.clientX; tc.steer = 0; W.setPointerCapture?.(e.pointerId); const b = W.getBoundingClientRect(); knob.style.left = clamp(e.clientX - b.left, 40, b.width - 40) + 'px'; knob.style.top = clamp(e.clientY - b.top, 30, b.height - 30) + 'px'; knob.classList.add('on'); });
  W.addEventListener('pointermove', e => { if (e.pointerId !== tc.id) return; const d = e.clientX - tc.x0, s = span(); tc.steer = clamp(d / s, -1, 1); if (Math.abs(d) > s * 1.15) tc.x0 = e.clientX - Math.sign(d) * s * 1.15; knob.firstElementChild.style.transform = `rotate(${tc.steer * 95}deg)`; });
  const up = e => { if (e.pointerId === tc.id) { tc.id = null; tc.steer = 0; knob.classList.remove('on'); knob.firstElementChild.style.transform = ''; } }; W.addEventListener('pointerup', up); W.addEventListener('pointercancel', up);
  for (const [id, k] of [['#tgas', 'gas'], ['#tbrake', 'brake'], ['#thand', 'hand'], ['#trev', 'rueck']]) { const b = $(id); b.addEventListener('pointerdown', e => { app.usedTouch = true; snd.init(); tc[k] = 1; b.classList.add('on'); b.setPointerCapture?.(e.pointerId); }); for (const q of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(q, () => { tc[k] = 0; b.classList.remove('on'); }); }
  $('#tup').addEventListener('pointerdown', () => app.veh?.shift(1)); $('#tdn').addEventListener('pointerdown', () => app.veh?.shift(-1));
}
for (const [id, c] of [['#bpause', 'Escape'], ['#bcam', 'KeyC']]) $(id).onclick = () => act(c); $('#brec').onclick = () => recover(); $('#brad').onclick = () => { const o = app.opt; if (!o.radio) radio(1); else if (o.sender >= SENDER.length - 1) radio(0); else radio(o.sender + 2); };

/* ---------- Szene ---------- */
const mkShadow = (() => { const c = canvas(64, 128), g = c.getContext('2d'); g.filter = 'blur(5px)'; g.fillStyle = '#000'; g.beginPath(); g.roundRect ? g.roundRect(11, 12, 42, 104, 9) : g.rect(11, 12, 42, 104); g.fill(); const tx = toTex(c, { clampS: 1, clampT: 1 }); return () => { const NX = 5, NZ = 9, geo = new THREE.BufferGeometry(), p = new Float32Array(NX * NZ * 3), u = [], ix = []; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { u.push(i / (NX - 1), j / (NZ - 1)); if (i < NX - 1 && j < NZ - 1) { const a = j * NX + i; ix.push(a, a + NX, a + 1, a + 1, a + NX, a + NX + 1); } } geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); geo.setIndex(ix); const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tx, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5, side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = 2; m.NX = NX; m.NZ = NZ; scene.add(m); return m; }; })();
/* Spielerauto als Eintrag im Feld, weitere Autos nur im Rennen */
const pc = app.pc = { i: 0, sh: mkShadow(), get v() { return app.veh; }, get m() { return app.cm; }, get dirt() { return app.dirt || 0; }, set dirt(x) { app.dirt = x; }, get shade() { return app.shade ?? 1; }, set shade(x) { app.shade = x; } }; app.cars = [pc]; app.rm = {};
/* Spieler am Gerät: Auto, Eingabe, Kamera, Anzeigen und Lauf. Der zweite ist nur im geteilten Bild dabei. */
const neueSicht = () => ({ p: new THREE.Vector3(), l: new THREE.Vector3(), dir: 0, init: true, shake: 0 });
let camS = neueSicht(), camO = new THREE.Vector3();
const P1 = { nr: 1, C: pc, ui, inp, pad: {}, cam, camS, camO, get run() { return app.run; }, get sicht() { return app.opt.cam; }, set sicht(k) { app.opt.cam = k; } };
const P2 = { nr: 2, C: null, ui: null, inp: { steer: 0, throttle: 0, brake: 0, hand: 0, rueck: 0, analog: false }, pad: {}, cam: new THREE.PerspectiveCamera(60, 1.6, 0.06, 900), camS: neueSicht(), camO: new THREE.Vector3(), run: null, get sicht() { return app.opt.cam2; }, set sicht(k) { app.opt.cam2 = k; } };
app.sp = [P1];
const mensch = C => app.sp.find(P => P.C === C), geteilt = () => app.sp.length > 1 && (app.state === 'race' || app.state === 'pause');
/* f mit Kamera und Blick eines Spielers ausführen */
function fuer(P, f) { [cam, camS, camO] = [P.cam, P.camS, P.camO]; f(); [cam, camS, camO] = [P1.cam, P1.camS, P1.camO]; }
const naechster = v => app.sp.reduce((a, P) => (Math.abs(P.C.v.p.s - v.p.s) < Math.abs(a.p.s - v.p.s) ? P.C.v : a), app.veh);
function model2(ci, gleich) {
  const m = app.m2;
  if (m && m.ci === ci && m.gleich === gleich) return m.m;
  if (m) { m.m.map.dispose(); m.m.mask.dispose(); }
  const b = CARS[ci], P = PAL[1];
  app.m2 = { ci, gleich, m: new CarModel(!gleich ? { ...b } : { ...b, num: 2, farbton: 205, paint: FOTO[b.id]?.bild ? b.paint : { ...b.paint, base: P[0], a: P[1], b: P[2], c: P[3] } }) };
  return app.m2.m;
}
function zweiterSpieler(sp, prof) {
  const ci = app.pre.ci2, st = app.stage, m = model2(ci, ci === app.ci), v = new Vehicle(CARS[ci], st, { damage: new Damage(CARS[ci]), setup: { ...app.setup, ...NEUTRAL }, assist: assistK(), auto: !app.opt.auto2 });
  v.dmg.level = dmgK(); v.place(sp.s, sp.d); m.reset(); m.own.uHead.value.set(0, 0); m.own.uDirtC.value.set(...DIRTC[st.theme]); m.cock.visible = false; m.inner.visible = true; scene.add(m.g);
  P2.C = { i: app.cars.length, v, m, sh: mkShadow(), dirt: 0, shade: 1, name: 'Spieler 2', prof }; app.cars.push(P2.C); P2.cam.position.set(...v.pos); P2.ui = ui.zweite(); app.sp = [P1, P2]; document.body.classList.add('zwei'); document.body.classList.toggle('neben', !!app.opt.teil); resize();
}
const NEUTRAL = { spring: 0, ride: 0, gear: 0, brake: 0, diff: 0 };
function poseShadow(C) { const v = C.v, sh = C.sh, st = v.stage, p = sh.geometry.attributes.position.array, sun = U.uSun.value, L = v.spec.L * 0.62, W = v.spec.W * 0.76, h = Math.max(0, v.pos[1] - v.cgH - v.wh[0].y), cl = 1 - 0.75 * smooth(0.2, 0.9, st.wx.cloud || 0), ox = -sun.x / Math.max(0.35, sun.y) * (0.45 * cl + h * cl), oz = -sun.z / Math.max(0.35, sun.y) * (0.45 * cl + h * cl), P = {}, zc = v.spec.wb * (1 - 2 * v.spec.cgF) / 2; let k = 0; for (let j = 0; j < sh.NZ; j++) for (let i = 0; i < sh.NX; i++) { const a = (i / (sh.NX - 1) - 0.5) * 2 * W, b = (j / (sh.NZ - 1) - 0.5) * 2 * L + zc, x = v.pos[0] + v.X[0] * a + v.Z[0] * b + ox, z = v.pos[2] + v.X[2] * a + v.Z[2] * b + oz; st.project(x, z, v.p.i, P); p[k++] = x; p[k++] = st.heightP(x, z, P) + 0.03; p[k++] = z; } sh.geometry.attributes.position.needsUpdate = true; sh.material.opacity = (0.36 + 0.24 * C.shade * cl) * sat(1.3 - h * 0.5) * (st.tod.night ? 0.6 : 1); }
function model(ci) { return app.models[ci] || (app.models[ci] = new CarModel(CARS[ci])); }
const TODSEL = [['', 'Standard'], ['morgen', 'Morgen'], ['tag', 'Mittag'], ['abend', 'Abend'], ['nacht', 'Nacht'], ['polar', 'Mitternachtssonne']];
const wahlTod = s => ((app.mode === 'race' || app.mode === 'einzel') && TODSEL[app.opt.tod]?.[0]) || s.tod;
/* Etappe hinter den Menüs: die zweite, wenn es eine gibt */
const menueEt = ri => Math.min(1, RALLIES[ri].stages.length - 1);
const skey = (ri, si, race, tod) => ri + '.' + si + (race ? 'R' : '') + (tod || RALLIES[ri].stages[si].tod);
/* Kartendaten eines Gebiets: true, solange sie noch geladen werden, danach geht es mit f weiter */
let wartet = 0;
const ladend = (ri, si, f) => {
  const k = karteVon(RALLIES[ri].stages[si]), nr = ++wartet; if (k.ok) return false;
  const L = $('#load'), zu = L.hidden; if (zu) { $('#load b').textContent = RALLIES[ri].name; $('#lbar').style.setProperty('--n', 4); } L.hidden = false;
  k.laden().then(() => { if (nr !== wartet) return; if (zu) L.hidden = true; f(); }, () => { L.hidden = false; $('#load b').textContent = 'Karte fehlt'; }); return true;
};
/* Vorschau im Menü: nur Licht und Himmel, die Schatten bleiben die gebauten */
const tagBild = k => { if (app.stage.def.tod !== k) { app.stage.zeit(k); app.world.zeit(); } app.stageKey = app.stageKey.replace('~', '') + (k === app.bauTod ? '' : '~'); };
function setStage(ri, si, race = 0, tod) {
  const key = skey(ri, si, race, tod); if (app.stageKey === key + '~') tagBild(app.bauTod); clearField(); const kind = wxFor({ def: RALLIES[ri].stages[si], theme: RALLIES[ri].theme }, WXSEL[app.opt.wx]); if (app.stageKey === key) { for (const m of app.world.debris) app.world.group.remove(m.m); app.world.debris.length = 0; app.world.unhide(); app.world.weather = new Weather(app.stage, kind); return; }
  if (app.world) { scene.remove(app.world.group); app.world.dispose(); } const R = RALLIES[ri], def = { ...R.stages[si], tod: tod || R.stages[si].tod }; if (race) def.race = 1; app.stage = new Stage(R, def); app.stage.wxKind = kind; app.world = new World(app.stage, app.cache); for (const c of [cam, P2.cam]) { c.far = app.stage.nick?.pan ? 13000 : app.stage.nick?.fern ? 5200 : 900; c.updateProjectionMatrix(); } behalte(app.stage.nick); app.world.farUpdate(app.stage.x[app.stage.start], app.stage.z[app.stage.start], true); scene.add(app.world.group); app.stageKey = key; app.bauTod = def.tod; app.ri = ri; app.si = si;
}
const DIRTC = { wald: [0.42, 0.37, 0.31], sued: [0.62, 0.57, 0.49], moor: [0.29, 0.25, 0.20], schnee: [0.62, 0.65, 0.69] , bayern: [0.46, 0.42, 0.35], zone: [0.50, 0.46, 0.38], tundra: [0.40, 0.38, 0.34] }, assistK = () => [0.4, 0.74, 0.9][app.opt.assist], dmgK = () => [0.5, 1, 1.6][app.opt.dmg];
function setCar(ci, dmg, setup) {
  if (app.cm) scene.remove(app.cm.g); app.cm = model(ci); app.cm.g.visible = true; scene.add(app.cm.g); app.veh = new Vehicle(CARS[ci], app.stage, { damage: dmg, setup, assist: assistK(), auto: !app.opt.auto }); app.veh.dmg.level = dmgK(); app.cm.rebuild(app.veh.dmg.events, app.veh.dmg); app.cm.own.uHead.value.set(0, 0); app.cm.own.uDirtC.value.set(...DIRTC[app.stage.theme]); app.ci = ci; app.cm.pod.visible = !!app.stage.tod.night || klasseVon(CARS[ci]) === 1; app.dirt = app.dirt || 0;
}
/* ---------- Gegnerfeld ---------- */
const RN = [1, 3, 5, 7, 10], PAL = [['#d9dde0', '#2b5fa8', '#16243c', '#e2572f'], ['#b9302a', '#efe9dc', '#2a1a1c', '#e8b73a'], ['#2e7d5b', '#f0ead8', '#12372a', '#f08a2c'], ['#e8a01e', '#23262d', '#7a2c1c', '#f3eee0'], ['#5a4a8a', '#e6e1f0', '#241c3e', '#58c0b0'], ['#23282f', '#d8dce0', '#c23c2a', '#d8dce0'], ['#6fb3cf', '#20323e', '#e9eef0', '#d4452b'], ['#efe6cf', '#7d1f2b', '#241a1c', '#d9a441'], ['#2f3f8f', '#f2f2ee', '#141a33', '#ffd23c'], ['#c9ced1', '#1f7a6d', '#1c2b2a', '#f0592a']], NUMS = [5, 9, 14, 18, 26, 31, 37, 42, 48, 53], CREW = ['KALLASMAA', 'TARN', 'SINCLAIR', 'ABARRÁN', 'CORVOL', 'BRUSCA', 'LUMME', 'HJELMELAND', 'RESCHKE', 'OBERHOFER'], DRV = ['E. Kallasmaa', 'H. Tarn', 'M. Sinclair', 'L. Abarrán', 'B. Corvol', 'T. Brusca', 'P. Lumme', 'O. Hjelmeland', 'A. Reschke', 'F. Oberhofer'];
function clearField() { for (const C of app.cars.slice(1)) { scene.remove(C.m.g); scene.remove(C.sh); C.sh.geometry.dispose(); C.sh.material.dispose(); } app.cars = [pc]; app.race = null; snd.rivals?.([]); if (app.sp.length > 1) { app.sp = [P1]; P2.ui.hud.remove(); P2.C = P2.ui = null; if (app.world) app.world.zweit = null; document.body.classList.remove('zwei', 'neben'); } }
const RN2 = [0, 1, 3, 5, 7, 10];
async function buildField(note) {
  clearField(); const st = app.stage, zw = app.zwei ? 1 : 0, n = zw ? RN2[app.opt.rn2] : RN[app.opt.rn], c2 = app.pre.ci2, g = losen(zw ? [app.ci, c2] : [app.ci], n), R = st.rally, tf = reifenArt(st), LV = LEVELS[app.opt.level], lv = LV.k, me = [n, Math.floor(n / 2), 0][app.opt.rgrid], spots = [...Array(n + 1 + zw).keys()].filter(i => i !== me && !(zw && i === me + 1)); st.wet = WX[app.world.weather.kind].avg ?? 0; const prof = { [app.ci]: app.prof };
  if (zw) prof[c2] ||= lapSim(st, CARS[c2], tf); /* Fährt das Feld zusammen, nehmen sich Fahrer in deutlich schnelleren Autos zurück */ const zeit = p => p.T[st.finish], soll = zw ? (zeit(app.prof) + zeit(prof[c2])) / 2 : zeit(app.prof), nimm = p => (app.opt.rkeep ? 1 : clamp(Math.pow(zeit(p) / soll, LV.mut ? 0.45 : 0.85), 0.72, 1.03));
  const need = new Set(g.map((c, i) => i + '.' + c)); if (Object.keys(app.rm).length > 16) for (const k in app.rm) if (!need.has(k)) { app.rm[k].map.dispose(); app.rm[k].mask.dispose(); delete app.rm[k]; }
  for (let i = 0; i < n; i++) {
    const ci = g[i], key = i + '.' + ci, P = PAL[i], base = CARS[ci]; if (!app.rm[key]) { note?.(i, n); await new Promise(r => setTimeout(r, 0)); const styles = base.retro ? ['dach', 'band', 'flanke', 'haube', 'streifen', 'keil', 'block'] : ['schraeg', 'pfeil', 'keil', 'streifen', 'block']; app.rm[key] = new CarModel({ ...base, num: NUMS[i], crew: CREW[i], farbton: [38, 205, 118, 300, 160, 255, 75, 340, 225, 20][i],
        paint: FOTO[base.id]?.bild
          ? base.paint
          : { ...base.paint, base: P[0], a: P[1], b: P[2], c: P[3], style: styles[(i * 2 + ci) % styles.length] } }); }
    const m = app.rm[key], v = new Vehicle(base, st, { setup: { tyre: tf }, assist: 0.55 }), sp = gridSpot(st, spots[i]); v.dmg.level = dmgK(); v.place(sp.s, sp.d); m.reset(); m.own.uDirtC.value.set(...DIRTC[st.theme]); m.pod.visible = !!st.tod.night || klasseVon(base) === 1; m.cock.visible = false; m.inner.visible = true; scene.add(m.g); const pr = prof[ci] || (prof[ci] = lapSim(st, base, tf)), riv = new Rival(v, pr, { k: Math.min(LV.mut ? 1.07 : 1, lv * (/* Meister: die Schnellsten starten hinten und müssen durchs Feld */ LV.mut ? 1.012 - (n - 1 - i) * 0.004 : 1.012 - i * 0.0085) * nimm(pr)), mut: LV.mut, name: DRV[i], car: base. short || base. name.split(' ')[0], seed: st.def.seed + i * 37 + Math.floor(Math.random() * 999), lane: sp.d, agg: clamp(LV.agg + [0.12, -0.10, 0.06, 0.14, -0.04, 0.10, -0.12, 0.08, -0.06, 0.02][i], 0.35, 1) }); app.cars.push({ i: i + 1, v, m, riv, sh: mkShadow(), dirt: 0, shade: 1, name: DRV[i], car: riv.car });
  }
  const sp = gridSpot(st, me); app.veh.place(sp.s, sp.d); pc.name = 'Spieler 1'; if (zw) zweiterSpieler(gridSpot(st, me + 1), prof[c2]); app.race = { t: -1, keep: !app.opt.rkeep, done: 0, park: q => st.finish + 74 - q.rank * Math.min(8.5, 66 / Math.max(1, n + zw)) }; app.world.weather = new Weather(st, app.world.weather.kind); snd.rivals(app.cars.slice(1).map(C => C.v.spec));
}
const ordered = () => [...app.cars].sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99) || b.v.p.s - a.v.p.s);
const _q = new THREE.Quaternion(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _v = new THREE.Vector3();
function poseCar(C, dt) {
  const v = C.v, m = C.m, st = app.stage, w = st.wx; _q.set(...v.q); m.g.quaternion.copy(_q); _y.set(...v.Y); _z.set(...v.Z); m.g.position.set(...v.pos).addScaledVector(_y, -v.cgH).addScaledVector(_z, m.zc); m.pose(v, dt, app.t, st); m.g.updateMatrixWorld(); C.shade = lerp(C.shade, 1 - st.shadeAt(v.pos[0], v.pos[2]) / 0.62 * 0.8, Math.min(1, dt * 12)); m.own.uShade.value = C.shade; m.own.uBrake.value = v.brk > 0.1 || v.hold ? 1 : 0; const nt = st.tod.night, D = v.dmg; lampen(C); const lit = nt || w.rain > 0.08 || w.snow > 0.15 || w.fog > 0.3 || w.cloud > 0.88; m.own.uHead.value.set(lit ? D.lampL : 0, lit ? D.lampR : 0); m.own.uDirt.value = C.dirt; poseShadow(C); if (C === (app.state === 'replay' && app.rep.wer || pc)) scheinwerfer(C);
}
function lampen(C) { const m = C.m; m.pod.visible = (!!app.stage.tod.night || klasseVon(C.v.spec) === 1) && !m.cock.visible; }
/* Lichtkegel auf der Straße, im geteilten Bild je Hälfte der eigene */
function scheinwerfer(C) {
  const v = C.v, m = C.m, D = v.dmg, w = app.stage.wx, bm = app.stage.tod.night ? (app.stage.theme === 'schnee' ? 1 : 1.5) : w.fog > 0.4 || w.storm > 0.6 ? 0.22 : 0; U.uHI.value.set(D.lampL * bm, D.lampR * bm); if (bm) { const f = m.spec.L / 2 - 0.05; U.uHP.value.set(v.pos[0] + v.Z[0] * f + v.Y[0] * 0.2, v.pos[1] + v.Z[1] * f + v.Y[1] * 0.2, v.pos[2] + v.Z[2] * f + v.Y[2] * 0.2); U.uHD.value.set(v.Z[0] - v.Y[0] * 0.055, v.Z[1] - v.Y[1] * 0.055, v.Z[2] - v.Y[2] * 0.055).normalize(); U.uHS.value.set(...v.X); } U.uCar.value.set(...v.pos);
}
/* Gegner nur zeichnen, wenn sie im Bild sein können */
function cull(c, far, own = pc) { c.getWorldDirection(_v); for (const C of app.cars) { if (C === own) { C.m.g.visible = C.sh.visible = true; if (app.sp.length > 1) for (const e of C.m.ex) if (e.state !== 2) e.pv.visible = true; continue; } if (mensch(C)) { C.m.cock.visible = false; lampen(C); } const p = C.v.pos, x = p[0] - c.position.x, y = p[1] - c.position.y, z = p[2] - c.position.z, f = x * _v.x + y * _v.y + z * _v.z, d = Math.hypot(x, y, z), on = f > -4 && d < far; C.m.g.visible = on; C.sh.visible = on; if (on) { const near = d < 55; C.m.inner.visible = near; for (const e of C.m.ex) if (e.state !== 2) e.pv.visible = near || e.n === 'fluegel'; } } }

/* ---------- Kamera ---------- */
function fovFor(v) { const a = cam.aspect; return app.vh && a > 2.1 ? 2 * Math.atan(Math.tan(v * Math.PI / 360) * Math.sqrt(2.1 / a)) * 180 / Math.PI : a >= 1.3 ? v : clamp(2 * Math.atan(Math.tan(v * Math.PI / 360) * Math.min(1.75, 1.45 / a)) * 180 / Math.PI, v, 92); }
function setFov(f) { f = fovFor(f); if (Math.abs(cam.fov - f) > 0.02 || cam._a !== cam.aspect) { cam.fov = f; cam._a = cam.aspect; cam.updateProjectionMatrix(); } if (app.world) app.world.uScale.value = (app.vh || app.rh) / (2 * Math.tan(cam.fov * Math.PI / 360)); }
/* Gefälle der Straße unter und vor dem Wagen, 0 in der Ebene und bergauf */
function gefaelle(st, v, dir) {
  const i = clamp(Math.round(v.p.s), 0, st.n - 1), h = st.h[i], sg = Math.sin(h) * Math.sin(dir) + Math.cos(h) * Math.cos(dir) < 0 ? -1 : 1; let a = 0, b = 0;
  for (let k = 0; k < 6; k++) { a -= sg * st.g[clamp(i + sg * k * 2, 0, st.n - 1)] / 6; b -= sg * st.g[clamp(i + sg * (12 + k * 4), 0, st.n - 1)] / 6; }
  return clamp(Math.max(a, a * 0.4 + b * 0.6), 0, 0.4);
}
/* im Tor und dicht an Wänden bleibt sie unten */
const nahK = c => (1 - (c.tor || 0)) * Math.min(1, c.nah ?? 1);
function driveCam(dt, mode, C = pc) {
  const v = C.v, m = C.m, sp = Math.hypot(v.v[0], v.v[2]), s = m.spec.shape; camS.shake *= 1 - dt * 5; const rx = (Math.random() - 0.5) * camS.shake, ry = (Math.random() - 0.5) * camS.shake;
  m.cock.visible = mode === 'cockpit'; lampen(C);
  m.inner.visible = mode !== 'cockpit' || m.pn.haube.state === 2;
  if (mode === 'cockpit') {
    const ck = m.ensureCockpit(); ck.augen(); const e = ck.eye, h = camS.head || (camS.head = { x: 0, y: 0, z: 0, l: 0 }), f = 1 - Math.exp(-dt * 7); h.x += (clamp(v.telem.latG * -0.030, -0.05, 0.05) - h.x) * f; h.z += (clamp(v.telem.lonG * 0.030, -0.05, 0.04) - h.z) * f; h.y += (clamp((v.wh[0].comp + v.wh[1].comp + v.wh[2].comp + v.wh[3].comp) / 4 - 0.10, -0.08, 0.10) * -0.10 - h.y) * (1 - Math.exp(-dt * 14)); h.l += (v.steer * 0.42 - h.l) * (1 - Math.exp(-dt * 4)); cam.position.set(e[0] + h.x + rx * 0.010, e[1] + h.y + ry * 0.014, e[2] + h.z).applyMatrix4(m.g.matrixWorld); _v.set(e[0] - 0.055 + Math.sin(h.l) * 6, e[1] - 0.52, 6 * Math.cos(h.l)).applyMatrix4(m.g.matrixWorld); cam.up.set(...v.Y).lerp(_y.set(0, 1, 0), 0.12).normalize(); cam.lookAt(_v); setFov(cam.aspect >= 1.3 ? 60 : 58); camS.init = true; const st = app.stage, sk = app.world.skyInfo; ck.eyeNow = ck.eye; ck.update(v, dt, st, { t: app.run ? app.run.t : 0, dist: v.p.s - st.start, sky: sk.mid }); C.mirT = (C.mirT || 0) + 1; return;
  }
  if (mode === 'haube') { const eye = [0, s.top.find(p => p[0] <= s.cowl + 0.3)[1] + 0.19, s.cowl - 0.02], tx = v.telem.latG * -0.02, tz = v.telem.lonG * 0.025; cam.position.set(...eye); cam.position.x += tx + rx * 0.02; cam.position.y += ry * 0.03; cam.position.z += tz; cam.position.applyMatrix4(m.g.matrixWorld); _v.set(v.steer * 0.8, eye[1] - 0.34, 6).applyMatrix4(m.g.matrixWorld); cam.up.set(...v.Y).lerp(_y.set(0, 1, 0), 0.25).normalize(); cam.lookAt(_v); setFov(68); camS.init = true; return; }
  cam.up.set(0, 1, 0); const D = 6.8, H = 2.35, hd = Math.atan2(v.Z[0], v.Z[2]), vd = sp > 3 && v.speed() > 0 ? Math.atan2(v.v[0], v.v[2]) : hd; const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), tgt = hd + wrap(vd - hd) * 0.55 * smooth(3, 9, sp); if (camS.init) { camS.dir = tgt; camS.y = v.pos[1]; camS.init = false; camS.neu = true; } camS.dir += wrap(tgt - camS.dir) * Math.min(1, dt * (2.4 + sp * 0.14)); camS.y += (v.pos[1] - camS.y) * Math.min(1, dt * 11);
  let d = D * (1 + 0.10 * smooth(10, 45, sp)) - v.telem.lonG * 0.25; const st = app.stage, cs = Math.sin(camS.dir), cc = Math.cos(camS.dir); let nah = 1; if (st.waende?.length) { const X = v.pos[0] - cs * d, Z = v.pos[2] - cc * d, yy = camS.y + 1.5; nah = Math.max(0.36, Math.min(st.sicht(v.pos[0], v.pos[2], X, Z, yy), ...[0.8, -0.8].map(q => Math.max(0.5, st.sicht(v.pos[0] + cc * q, v.pos[2] - cs * q, X, Z, yy))))); } camS.nah = camS.nah === undefined ? nah : camS.nah + (nah - camS.nah) * Math.min(1, dt * (nah < camS.nah ? 14 : 2.5)); d *= Math.min(1, camS.nah); const x = v.pos[0] - Math.sin(camS.dir) * d, z = v.pos[2] - Math.cos(camS.dir) * d; /* bergab steigt die Kamera mit, sonst verdeckt der Wagen die Straße */ camS.fall = (camS.fall || 0) + (gefaelle(st, v, camS.dir) - (camS.fall || 0)) * Math.min(1, camS.neu ? 1 : dt * 2.2); camS.neu = false; const fall = camS.fall * nahK(camS); let y = camS.y + H - v.cgH + fall * (d * 1.2 + 1.2); const g = Math.max(app.stage.height(x, z, v.p.i), app.stage.water); if (st.tor) { const i = st.nearest(x, z), t = st.tor[i] || st.tor[Math.min(st.n - 1, i + 5)] || st.tor[Math.max(0, i - 3)] ? 1 : 0; camS.tor = (camS.tor || 0) + (t - (camS.tor || 0)) * Math.min(1, dt * 9); y = Math.min(y, y + (g + 2.3 - y) * camS.tor); } y = Math.max(y, g + 0.55); cam.position.set(x + rx * 0.09, y + ry * 0.09, z); _v.set(v.pos[0] + Math.sin(camS.dir) * 1.6, camS.y + 0.55 - fall * 1.6, v.pos[2] + Math.cos(camS.dir) * 1.6); cam.lookAt(_v); setFov(54 + 9 * smooth(12, 46, sp));
}
function orbitCam(a, h, d, ty = 0.62, fov = 40, shift = 0) { const C = haupt(), g = C.m.g.position; cam.up.set(0, 1, 0); const x = g.x + Math.sin(a) * d, z = g.z + Math.cos(a) * d; cam.position.set(x, Math.max(g.y + h, app.stage.height(x, z, -1) + 0.4), z); _v.set(g.x + Math.cos(a) * shift, g.y + ty, g.z - Math.sin(a) * shift); cam.lookAt(_v); setFov(fov); C.m.cock.visible = false; C.m.inner.visible = true; }
/* Auto, dem Ergebnisbild und Wiederholung folgen */
const haupt = () => (app.sieger && app.sp.length > 1 && (app.state === 'finish' || app.state === 'replay') ? app.sieger : pc);
function nextCam(P = P1) { P.sicht = (P.sicht + 1) % CAMS.length; save('opt', app.opt); P.camS.init = true; msg(CAMN[CAMS[P.sicht]], 1.1, 0, P); }

/* Rückspiegel: eigenes kleines Bild nach hinten, nicht in jedem Bild neu */
const mcam = new THREE.PerspectiveCamera(17, 320 / 120, 0.3, 420);
function renderMirror(C = pc) { const v = C.v, m = C.m, rt = C === pc ? mirrorRT : mirrorRT2; m.ck.spiegel.value = rt.texture; if (C.mirT % (app.slow ? 6 : 2)) return; const L = -v.spec.L / 2 - 0.1; mcam.position.set(...v.pos); _v.set(...v.Z); mcam.position.addScaledVector(_v, L); _y.set(...v.Y); mcam.position.addScaledVector(_y, 0.55); mcam.up.copy(_y); _z.copy(mcam.position).addScaledVector(_v, -10).addScaledVector(_y, 0.25); mcam.lookAt(_z); cull(mcam, 260, C); m.g.visible = false; C.sh.visible = false; app.world.precip.visible = false; ren.setRenderTarget(rt); ren.render(scene, mcam); ren.setRenderTarget(null); m.g.visible = true; C.sh.visible = true; }

/* ---------- Effekte ---------- */
const DUST = { lava: [0.48, 0.44, 0.40], schotter: [0.65, 0.61, 0.56], staub: [0.80, 0.76, 0.69], schlamm: [0.34, 0.29, 0.24], schnee: [0.93, 0.96, 1.0], wiese: [0.46, 0.42, 0.26], tiefschnee: [0.95, 0.97, 1], geroell: [0.74, 0.72, 0.68], asphalt: [0.80, 0.80, 0.80] };
function effects(C, dt) {
  const v = C.v, me = !!mensch(C), dq = Math.min(...app.sp.map(P => (v.pos[0] - P.cam.position.x) ** 2 + (v.pos[2] - P.cam.position.z) ** 2)); if (!me && dq > 8100) return; const am = me ? 1 : 0.62;
  const W = app.world, R = Math.random, sp = Math.hypot(v.v[0], v.v[2]), st = app.stage, wet = st.wet, r = st.rally;
  for (let i = 0; i < 4; i++) {
    const w = v.wh[i]; if (!w.on || !w.c3) { W.track(C.i * 4 + i, 0, 0, 0, 0, 0, 0); continue; } const sf = w.surf, sv = w.slipV || 0, nm = sf.mO > 0.5 ? r.off : sf.mB > 0.5 ? r.alt : r.surf, c = DUST[nm], x = w.c3[0], y = w.c3[1], z = w.c3[2];
    W.track(C.i * 4 + i, x, y, z, v.X[0], v.X[2], sf.loose > 0.5 ? clamp(0.16 + sv * 0.09, 0, 0.85) * (sp > 0.6 || sv > 1 ? 1 : 0) : sat((w.slip - 1.0) * 0.5) * sat(sv / 5) * 0.8);
    if (sf.ford > 0.4 && sp > 2) { if (R() < dt * 60) for (let q = 0; q < 2; q++) W.puffAt(x + v.X[0] * (i % 2 ? -0.2 : 0.2), y + 0.15, z, v.X[0] * (i % 2 ? -1 : 1) * (1 + R() * sp * 0.22) + v.v[0] * 0.45, 1.5 + R() * sp * 0.20, v.X[2] * (i % 2 ? -1 : 1) * (1 + R() * sp * 0.22) + v.v[2] * 0.45, { c: [0.86, 0.92, 0.95], a: 0.55, s: 0.35, gr: 1.1, g: 6, t: 0.75 }); C.dirt = Math.max(0.05, C.dirt - dt * 0.5); continue; }
    const pw = sf.dust * (1 - wet * 0.8) * (sat((sp - 5) / 24) * (i > 1 ? 0.65 : 0.35) + sat(sv / 9) * 0.95); if (R() < pw * dt * 46 * am) { const s = 0.35 + R() * 0.5; W.puffAt(x - v.Z[0] * 0.25, y + 0.12, z - v.Z[2] * 0.25, v.v[0] * 0.22 + (R() - 0.5) * 1.6 - v.Z[0] * w.kap * 1.5, 0.5 + R() * 1.0, v.v[2] * 0.22 + (R() - 0.5) * 1.6 - v.Z[2] * w.kap * 1.5, { c, a: (me ? 0.34 : 0.22) * Math.min(1, sf.dust), s, gr: 1.9 + R() * 1.4, g: -0.12, t: 1.1 + R() * 1.1 }); }
    if (sf.loose > 0.5 && sv > 2.2 && R() < dt * 70 * sat(sv / 10)) { const k = Math.sign(w.kap || 1); W.puffAt(x, y + 0.06, z, v.v[0] * 0.5 - w.F[0] * k * (1 + R() * 4) + (R() - 0.5) * 2, 1 + R() * 2.6, v.v[2] * 0.5 - w.F[2] * k * (1 + R() * 4) + (R() - 0.5) * 2, { c: c.map(q => q * (nm.includes('schnee') ? 1 : 0.6)), a: 1, s: 0.05 + R() * 0.05, g: 9, t: 0.8 }); }
    if (wet > 0.25 && sp > 8 && R() < dt * sp * 1.5 * wet * am * (sf.loose < 0.5 ? 1 : 0.6)) W.puffAt(x, y + 0.1, z, v.v[0] * 0.5, 0.8, v.v[2] * 0.5, { c: [0.82, 0.86, 0.9], a: 0.22, s: 0.4, gr: 2.2, t: 0.7 });
    if (sf.loose < 0.5 && w.slip > 1.7 && sv > 4 && R() < dt * 26) W.puffAt(x, y + 0.1, z, v.v[0] * 0.2, 0.7, v.v[2] * 0.2, { c: [0.86, 0.86, 0.86], a: 0.26, s: 0.4, gr: 2.2, t: 1.2 });
    C.dirt = Math.min(1, C.dirt + dt * sp * (1 + 1.6 * wet * (sf.loose > 0.5 ? 1 : -0.4)) * (nm === 'schlamm' || nm === 'wiese' ? 0.00026 : nm.includes('schnee') ? 0.00008 : 0.00016) * sf.loose);
    if ((v.dmg.wheelOff[i] || v.dmg.tyre[i] >= 1) && sp > 3 && R() < dt * 50) W.puffAt(x, y + 0.04, z, v.v[0] * 0.6 + (R() - 0.5) * 3, 1 + R() * 2, v.v[2] * 0.6 + (R() - 0.5) * 3, { c: [2, 1, 1], a: 1, s: 0.05, g: 7, t: 0.45 });
  }
  const D = v.dmg, f = v.spec.eng === 'm' ? -1.3 : v.spec.eng === 'h' ? -v.spec.L / 2 + 0.4 : v.spec.L / 2 - 0.55, at = (y, s, c, a, t) => W.puffAt(v.pos[0] + v.Z[0] * f + v.Y[0] * 0.45 + (R() - 0.5) * 0.5, v.pos[1] + v.Y[1] * 0.45 + v.Z[1] * f, v.pos[2] + v.Z[2] * f + v.Y[2] * 0.45 + (R() - 0.5) * 0.5, v.v[0] * 0.35, y, v.v[2] * 0.35, { c, a, s, gr: 1.5, g: -0.4, t });
  if ((D.p.kuehler > 0.3 && D.coolant > 0.02 || D.temp > 112) && R() < dt * (8 + 26 * sat((D.temp - 90) / 40))) at(1.3, 0.35, [0.92, 0.94, 0.95], 0.34, 1.5); if (D.p.motor > 0.45 && R() < dt * 34 * D.p.motor) at(1.5, 0.45, [0.16, 0.15, 0.15], 0.45 * D.p.motor, 2);
  if (D.brand > 0) feuer(C, dt, am); if (D.oel > 0.1 && !D.brand && D.krummer > 220 && R() < dt * 12 * D.oel) at(1.1, 0.3, [0.62, 0.64, 0.70], 0.26, 1.6);
  if (v.scrape > 0.18 && R() < dt * 60 * v.scrape) W.puffAt(v.pos[0] + (R() - 0.5) * 1.6, v.pos[1] - 0.1, v.pos[2] + (R() - 0.5) * 1.6, v.v[0] * 0.6 + (R() - 0.5) * 3, 1 + R() * 2, v.v[2] * 0.6 + (R() - 0.5) * 3, { c: [2, 1, 1], a: 1, s: 0.05, g: 7, t: 0.4 });
}
/* wo es brennt: über dem Motor oder unter dem Heck am Tank */
function brandort(v) { const S = v.spec, b = v.dmg.herd ? -S.L / 2 + 0.55 : S.eng === 'm' ? -0.9 : S.eng === 'h' ? -S.L / 2 + 0.45 : S.L / 2 - 0.75; return [b, v.dmg.herd ? 0.38 : S.eng === 'm' ? 0.95 : 0.78]; }
function feuer(C, dt, am) {
  const v = C.v, D = v.dmg, W = app.world, R = Math.random, k = D.brand, [b, h0] = brandort(v), h = h0 - v.cgH, w = v.spec.W, sp = Math.hypot(v.v[0], v.v[2]), g = W.weather.wx;
  /* im Fahrtwind liegen die Flammen flach nach hinten und werden kleiner */
  const wind = 1 / (1 + sp * 0.05), ort = (a, e, o) => [0, 1, 2].map(i => v.pos[i] + v.Z[i] * (b + a) + v.X[i] * e + v.Y[i] * (h + o));
  let n = dt * (14 + 62 * k) * am; while (R() < n) { n--; const [x, y, z] = ort((R() - 0.5) * (0.5 + 0.9 * k), (R() - 0.5) * w * (0.35 + 0.5 * k), R() * 0.1), s = (0.24 + 0.62 * k * (0.5 + R() * 0.7)) * (0.55 + 0.45 * wind), m = 0.82; W.puffAt(x, y + s * 0.3, z, v.v[0] * m + g[0] * 0.4, v.v[1] * 0.8 + 1.0 + 1.8 * k * R(), v.v[2] * m + g[1] * 0.4, { c: [3, R(), 0], a: 1, s, gr: -s * 0.5, g: -0.6, t: 0.26 + 0.24 * R() }); }
  n = dt * (6 + 26 * k) * am; while (R() < n) { n--; const [x, y, z] = ort((R() - 0.5) * 0.7, (R() - 0.5) * w * 0.6, 0.35 + 0.5 * k), c = 0.05 + R() * 0.06; W.puffAt(x, y, z, v.v[0] * 0.5 + g[0] * 1.5 + (R() - 0.5) * 0.6, 1.7 + 1.6 * k + R(), v.v[2] * 0.5 + g[1] * 1.5 + (R() - 0.5) * 0.6, { c: [c, c, c * 1.02], a: 0.30 + 0.35 * k, s: 0.45 + 0.5 * k, gr: 1.4 + 1.3 * k, g: -0.75, t: 1.7 + 1.5 * k * R() }); }
  if (R() < dt * 26 * k * am) { const [x, y, z] = ort((R() - 0.5) * 0.6, (R() - 0.5) * w * 0.6, 0.3); W.puffAt(x, y, z, v.v[0] * 0.7 + (R() - 0.5) * 2, 1.5 + R() * 2.5, v.v[2] * 0.7 + (R() - 0.5) * 2, { c: [2, 1, 1], a: 1, s: 0.03 + R() * 0.02, g: -0.3, t: 0.5 + R() * 0.8 }); }
  C.m.russ(D.brand, b - C.m.zc, h0);
}
/* das nächste Feuer leuchtet auf Straße, Autos und Rauch */
function feuerschein() {
  let best = null, s = 0; for (const C of app.cars) { const k = C.v.dmg.brand; if (!(k > 0)) continue; const d = Math.min(...app.sp.map(P => Math.hypot(C.v.pos[0] - P.cam.position.x, C.v.pos[2] - P.cam.position.z))), q = k / (1 + d * d / 900); if (q > s) { s = q; best = [C, d]; } }
  const u = U.uFire.value; if (!best) { u.w = 0; snd.feuer(0); return; } const v = best[0].v, k = v.dmg.brand, [b, h0] = brandort(v), h = h0 - v.cgH + 0.45 + 0.3 * k, t = app.t;
  u.set(v.pos[0] + v.Z[0] * b + v.Y[0] * h, v.pos[1] + v.Z[1] * b + v.Y[1] * h, v.pos[2] + v.Z[2] * b + v.Y[2] * h, (0.4 + 1.6 * k) * (app.stage.tod.night ? 1.9 : 1) * (0.82 + 0.12 * Math.sin(t * 17) + 0.1 * Math.sin(t * 29.3 + 1) + 0.06 * Math.sin(t * 47)));
  snd.feuer(app.state === 'race' || app.state === 'replay' || app.state === 'finish' ? k / (1 + (best[1] / 14) ** 2) : 0);
}
function detach(list, C) {
  const v = C.v, cm = C.m;
  const R = Math.random; for (const [k, o] of list) { const me = cm.piece(k, o), off = me.userData.off; _v.set(...off).applyMatrix4(cm.g.matrixWorld); me.quaternion.copy(cm.g.quaternion); me.rotation.order = 'YXZ'; me.frustumCulled = false; const s = Math.sign(off[0]) || (R() - 0.5); app.world.throw(me, [_v.x, _v.y, _v.z], [v.v[0] * 0.72 + v.X[0] * s * 2 + (R() - 0.5) * 2, 1.8 + R() * 2.4 + Math.abs(v.v[1]) * 0.3, v.v[2] * 0.72 + v.X[2] * s * 2 + (R() - 0.5) * 2], [(R() - 0.5) * 9, (R() - 0.5) * 7, (R() - 0.5) * 9]); app.world.debris[app.world.debris.length - 1].h = k === 'panel' ? 0.14 : 0.07; }
}
function dropWheel(i, C) { const v = C.v, w = C.m.wh[i]; if (w.gone) return; w.gone = true; const g = new THREE.Group(); for (const c of w.spin.children) g.add(c.clone()); w.o.getWorldPosition(_v); g.quaternion.copy(C.m.g.quaternion); w.o.visible = false; app.world.throw(g, [_v.x, _v.y + 0.1, _v.z], [v.v[0] * 0.95 + v.X[0] * (i % 2 ? -3 : 3), 3.2, v.v[2] * 0.95 + v.X[2] * (i % 2 ? -3 : 3)], [14, 1, 1]); app.world.debris[app.world.debris.length - 1].h = 0.3; }
function applyEvents(C) {
  const v = C.v, rec = C.rec, me = mensch(C), dq = Math.min(...app.sp.map(P => Math.hypot(v.pos[0] - P.cam.position.x, v.pos[2] - P.cam.position.z))), vol = me ? 1 : 1 / (1 + dq * dq * 0.0025);
  for (const e of v.events) {
    if (e.k === 'hit') { if (e.dv > 0.8) rec?.ev.push({ t: rec.t, k: 'hit', art: e.kind, dv: e.dv, hard: e.hard }); if (vol > 0.05) snd.crash(e.dv * vol, e.hard, e.kind === 'bale' ? 'heu' : ''); if (me) me.camS.shake = Math.min(4, me.camS.shake + e.dv * 0.45); if (e.out?.deform) { detach(C.m.hit(e.out.deform), C); if (C.m.crack(v.dmg.p.scheibe) && e.dv > 3) for (let q = 0; q < 14; q++) app.world.puffAt(e.w[0], e.w[1] + 0.6, e.w[2], v.v[0] * 0.5 + Math.random() * 4 - 2, 1 + Math.random() * 3, v.v[2] * 0.5 + Math.random() * 4 - 2, { c: [0.8, 0.9, 0.95], a: 0.9, s: 0.05, g: 8, t: 0.8 }); rec?.ev.push({ t: rec.t, d: e.out.deform, dv: e.dv, hard: e.hard, gl: v.dmg.p.scheibe }); } if (e.out && e.out.lost >= 0) { dropWheel(e.out.lost, C); rec?.ev.push({ t: rec.t, wheel: e.out.lost }); } if (e.dv > 1.6) for (let q = 0; q < 5; q++) app.world.puffAt(e.w[0], e.w[1], e.w[2], v.v[0] * 0.2 + Math.random() * 2 - 1, 0.6, v.v[2] * 0.2 + Math.random() * 2 - 1, { c: DUST[app.stage.rally.surf], a: 0.3, s: 0.5, gr: 1.8, t: 1 }); }
    else if (e.k === 'bottom') { if (me) { snd.crash(Math.min(5, e.v), 0.2, ''); me.camS.shake += e.v * 0.35; } if (e.v > 3.6) { v.dmg.susp(e.i, (e.v - 3.6) * 0.05); v.dmg.add('auspuff', (e.v - 3.6) * 0.03); } } else if (e.k === 'break') { app.world.breakProp(e.o, e.v); if (vol > 0.1) snd.crash(1.6 * vol, 0.3, 'heu'); rec?.ev.push({ t: rec.t, brk: e.o, v: e.v }); } else if (e.k === 'pop') { if (vol > 0.12) snd.pop(vol, v.spec); C.flame = 0.07; } else if (!me) continue; else if (e.k === 'shift') { snd.shift(); C.m.ck?.shift(); } else if (e.k === 'grind') snd.grind();
  }
  v.events.length = 0; if (C.flame > 0) { const L = -v.spec.L / 2 - 0.15; app.world.puffAt(v.pos[0] + v.Z[0] * L - v.X[0] * 0.45, v.pos[1] - v.cgH + 0.28, v.pos[2] + v.Z[2] * L - v.X[2] * 0.45, v.v[0], 0.2, v.v[2], { c: [2, 1, 1], a: 0.9, s: 0.30, gr: -1.5, t: 0.07 }); C.flame = 0; }
}

/* ---------- Rennablauf ---------- */
function msg(t, d = 2.2, hot, P = P1) { P.ui.set('#msg', t); P.ui.q('#msg').classList.toggle('hot', !!hot); P.msgT = d; }
const alle = (id, t) => { for (const P of app.sp) P.ui.set(id, t); }, hudAn = v => { for (const P of app.sp) P.ui.showHud(v); };
const lauf = () => ({ t: 0, pen: 0, si: 0, splits: [], ni: 0, called: 0, count: 4.2, last: 9, done: false, stuck: 0, resets: 0 });
function rivalTimes(P, seedK) { const st = app.stage, lv = LEVELS[app.opt.level], T = P.T[st.finish]; const A = app.camp && app.mode !== 'einzel' ? autosVon(app.camp) : losen([app.ci], RIVALS.length); return RIVALS.map((n, i) => { const c = kurz(A[i]), R = rng(st.def.seed + i * 131 + seedK * 7); const f = lerp(lv.a, lv.b, clamp(((i * 4 + 3) % 9) / 8 + R.range(-0.18, 0.18), 0, 1)), k = R.range(-0.012, 0.012), sp = st.splits.map((s, j) => P.T[s] * (f + k * (2 - j))); return { n, c, t: T * f, sp }; }); }
async function startStage(ri, si, ci, dmg) {
  ui.clear(); $('#load').hidden = false; $('#load b').textContent = RALLIES[ri].stages[si].name; snd.hush(); const race = app.mode === 'race', lb = k => { $('#lbar').style.setProperty('--n', k); }; lb(2); await new Promise(r => setTimeout(r, 60)); app.state = 'load'; wartet++; await karteVon(RALLIES[ri].stages[si]).laden(); setStage(ri, si, race, wahlTod(RALLIES[ri].stages[si])); lb(7); await new Promise(r => setTimeout(r, 0)); setCar(ci, dmg, { ...app.setup, ...(app.zwei ? NEUTRAL : {}) }); app.stage.wet = WX[app.world.weather.kind].avg ?? 0; app.prof = lapSim(app.stage, CARS[ci], reifenArt(app.stage)); if (race) { app.dirt = 0; await buildField((i, n) => lb(8 + Math.round(i / n * 8))); } app.world.weather = new Weather(app.stage, app.world.weather.kind); lb(16); app.riv = rivalTimes(app.prof, app.camp ? 1 : 0); $('#load').hidden = true; beginRun(true);
}
function beginRun(fresh) {
  const v = app.veh; app.world.unhide(); for (const d of app.world.debris) app.world.group.remove(d.m); app.world.debris.length = 0; app.world.weather = new Weather(app.stage, app.world.weather.kind); if (fresh) app.dmg0 = JSON.stringify(snapDmg(v.dmg)); if (!app.race) v.place(app.stage.start); v.hold = true; v.events.length = 0; app.run = lauf(); P2.run = lauf(); spurNeu(app.stage); app.sieger = null; for (const P of app.sp) { P.fertig = P.dnf = false; P.camS.init = true; P.camS.shake = 0; P.msgT = 0; P.C.pin = null; } for (const C of app.cars) { C.v.hold = true; C.rank = null; C.t = null; C.auto = null; C.ps = new Float32Array(Math.ceil(app.stage.n / 10) + 2); C.rec = { t: 0, f: [], ev: [], next: 0, dirt: C.dirt, d0: C.v.dmg.events.slice() }; } app.rec = pc.rec; mus.rennen(); save('opt', app.opt); for (const P of app.sp) P.ui.q('#pos').hidden = P.ui.q('#gap').hidden = !app.race; app.state = 'race'; camS.init = true; snd.engine(v.spec); ui.clear(); hudAn(true); if (app.sp.length > 1) for (const P of app.sp) msg('Spieler ' + P.nr, 4, 1, P); $('#touch').hidden = !touch; $('#tup').hidden = $('#tdn').hidden = v.auto; $('#tgas').hidden = !!app.opt.autogas; app.map = mkMap(app.stage, 96, 40); for (const P of app.sp) { const mc = P.ui.q('#hmap canvas'); mc.width = app.map.w; mc.height = app.map.h; } app.glyph = ''; if (!snd.vo) snd.say(' '); const n = app.stage.notes[0]; app.sayQ = [];
}
const snapDmg = d => ({ p: { ...d.p }, tyre: [...d.tyre], wheelOff: [...d.wheelOff], lampL: d.lampL, lampR: d.lampR, toe: [...d.toe], camber: [...d.camber], steerPull: d.steerPull, coolant: d.coolant, temp: d.temp, dead: d.dead, beule: [...d.beule], oel: d.oel, brand: 0, herd: d.herd, events: d.events }), loadDmg = (spec, o) => { const d = new Damage(spec), n = JSON.parse(JSON.stringify(o)); if (n?.p) n.p = { ...d.p, ...n.p }; /* ältere Spielstände kennen nicht jedes Teil */ return Object.assign(d, n); };
function recover(P = P1) { const v = P.C.v, r = P.run; if (app.state !== 'race' || app.run.count > 0 || r.done || v.dmg.dead) return; if (v.upside > 0.5 && Math.abs(v.p.d) > 25 && v.pos[1] - v.cgH > app.stage.spiegel(v.pos[0], v.pos[2]) - 0.5) { v.flip(); if (!app.race) r.pen += 8; r.resets++; msg(app.race ? 'Wieder auf den Rädern' : 'Wieder auf den Rädern, plus 8 s', 2.2, true, P); return; } let s = clamp(v.p.s - 2, app.stage.start, app.stage.finish - 5); if (Math.abs(v.p.d) > 30) s = r.lastS || s; if (app.race) s = freeSpot(s, P.C); v.place(s); r.offD = 0; r.lastS = s; for (let i = 0; i < 4; i++) if (v.dmg.tyre[i] < 0) v.dmg.tyre[i] = 0; if (!app.race) r.pen += 8; r.resets++; P.camS.init = true; msg(app.race ? 'Helfer schieben' : 'Helfer schieben, plus 8 s', 2.2, true, P); }
/* freie Stelle, damit niemand in ein anderes Auto gestellt wird */
function freeSpot(s, C) { for (let k = 0; k < 14; k++) { if (app.cars.every(o => o === C || Math.abs(o.v.p.s - s) > 7)) break; s -= 7; } return Math.max(4, s); }
function pause() { if (app.state !== 'race') return; app.state = 'pause'; snd.hush(); $('#touch').hidden = true; for (const k in keys) keys[k] = 0; ui.page({ cls: 'over', title: 'Pause', sub: `${esc(app.stage.rally.name)}, ${esc(app.stage.def.name)}`, back: resume, items: [{ label: 'Weiterfahren', main: 1, go: resume }, ...(app.sp.length > 1 ? [] : [{ label: 'Zurück auf die Strecke', info: app.race ? '' : 'plus 8 s', go: () => { resume(); recover(); } }]), ...app.sp.map(P => ({ label: 'Kamera' + (app.sp.length > 1 ? ' Spieler ' + P.nr : ''), opts: CAMS.map(c => CAMN[c]), get: () => P.sicht, set: v => { P.sicht = v; P.camS.init = true; save('opt', app.opt); } })), { label: 'Ton', opts: ['an', 'aus'], get: () => app.opt.snd, set: v => { app.opt.snd = v; snd.setOn(!v); save('opt', app.opt); } }, { label: 'Radio', opts: ['aus', ...SENDER.map((s, i) => 'Sender ' + (i + 1))], get: () => app.opt.radio ? app.opt.sender + 1 : 0, set: v => { if (v) app.opt.radio = 1, mus.sender(v - 1); else app.opt.radio = 0; save('opt', app.opt); } }, ...(app.mode === 'einzel' || app.race ? [{ label: 'Neu starten', go: restart }] : []), { label: 'Aufgeben', go: () => { app.veh.dmg.dead = false; app.mode === 'einzel' || app.race ? menu() : finish(true); } }], side: mapEl(app.stage, punkte(P1)) }); }
/* Autos auf der Karte: 1 man selbst, 2 der Mitspieler */
const punkte = P => app.cars.map(C => [C.v.p.s, C === P.C ? 1 : mensch(C) ? 2 : 0, Math.abs(C.v.p.d) > 15 ? C.v.pos : 0]);
function resume() { app.state = 'race'; ui.clear(); $('#touch').hidden = !touch; snd.init(); for (const P of app.sp) P.camS.init = true; }
async function restart() { if (app.race) { const { ri, si, ci } = app.pre; await startStage(ri, si, ci, new Damage(CARS[ci])); return; } const d = loadDmg(CARS[app.ci], JSON.parse(app.dmg0)); setCar(app.ci, d, { ...app.setup }); beginRun(); }

function record(C, dt) { const v = C.v, r = C.rec; r.t += dt; const fe = Math.ceil(v.dmg.brand * 25); if (fe !== (r.fe || 0)) { r.fe = fe; r.ev.push({ t: r.t, fe: v.dmg.brand, herd: v.dmg.herd }); } if (r.t < r.next || r.f.length > 12000) return; r.next += 0.05; const a = [v.pos[0], v.pos[1], v.pos[2], v.q[0], v.q[1], v.q[2], v.q[3], v.v[0], v.v[1], v.v[2], v.steer, v.rpm, v.thr, v.brk, v.gear, v.boost, v.hb, v.scrape]; for (const w of v.wh) a.push(w.comp, w.om, w.on ? 1 : 0, w.slipV || 0, w.slip); a.push(v.p.s, v.p.d); r.f.push(Float32Array.from(a)); }
const ausrollen = dt => { const e = app.veh.p.s - app.stage.finish; if (app.run?.done && e > 0) auslauf(app.veh, 80 - e, dt); };
/* alle Autos gemeinsam weiterrechnen */
function advance(dt, pin, t) {
  const w = app.world.weather.wx, nass = app.stage.tief || app.stage.water > -999; for (const P of app.sp) P.C.v.free = true; if (pin) for (const P of app.sp) P.C.pin = pin; for (const C of app.cars) { const v = C.v; v.wind = w; if (nass) { const e = app.stage.spiegel(v.pos[0], v.pos[2]) - (v.pos[1] - v.cgH); if (e > 0.12) { const k = clamp(e / 0.9, 0, 1), f = Math.exp(-dt * 1.1 * k); v.v[0] *= f; v.v[2] *= f; v.v[1] = v.v[1] * Math.exp(-dt * 2 * k) + 9.81 * dt * 0.25 * k; if (C.pin && e > 0.75) C.pin = { ...C.pin, throttle: C.pin.throttle * 0.6 }; } } } if (!app.race) { ausrollen(dt); app.veh.update(dt, pc.pin); return; } app.race.t = t; const vs = app.cars.map(C => C.v), ins = app.cars.map(C => { const q = C.riv || C.auto; return q ? q.drive(dt, vs, naechster(C.v), app.race) : C.pin; }); stepField(vs, ins, dt);
}
function fieldLogic(dt) {
  const st = app.stage, r = app.run; for (const C of app.cars) { const v = C.v, k = Math.floor(v.p.s / 10); if (k >= 0 && !C.ps[k]) C.ps[k] = r.t; C.v.dmg.news.length && !mensch(C) && (C.v.dmg.news.length = 0); if (C.rank == null && v.p.s >= st.finish && Math.abs(v.p.d) < 16) { C.rank = app.race.done++; C.t = r.t; if (C.riv) { C.riv.t = r.t; C.riv.rank = C.rank; } else { const q = C.auto = new Rival(v, C.prof || app.prof, { k: 0.7, name: '', car: '', seed: 5, lane: v.p.d }); q.t = r.t; q.rank = C.rank; q.react = 0; } } if (C.riv && C.t == null && !C.out) { if (v.dmg.dead) { C.out = 1; continue; } if (C.riv.lost(st)) { const near = v.upside < 4 && app.sp.some(P => Math.hypot(v.pos[0] - P.C.v.pos[0], v.pos[2] - P.C.v.pos[2]) < 14); if (!near) { const vor = C.riv.lange() ? 6 : -3; C.riv.vz = C.riv.zeit; C.riv.tries = 0; C.riv.rev = 0; /* repariert wird nichts, wie beim Spieler; wer immer wieder liegen bleibt, gibt auf */ if ((C.panne = (C.panne || 0) + 1) > 5) { v.dmg.dead = true; C.out = 1; } v.place(freeSpot(v.p.s + vor, C)); v.hold = false; } } } }
}
function raceStep(dt) {
  const r = app.run; app.inp = inp;
  if (!app.test) readInput(); else if (app.test === 'pilot') for (const P of app.sp) { const v = P.C.v; P.pil = P.pil?.v === v ? P.pil : new Pilot(v, P.C.prof || app.prof, 0.9); Object.assign(P.inp, P.pil.drive()); }
  for (const { C, run, inp: I } of app.sp) C.pin = r.count > 0 ? { ...I, hand: 1 } : run.done ? { steer: I.steer, throttle: 0, brake: 0.85, hand: 0, analog: I.analog } : I;
  if (r.count > 0) { const c = Math.ceil(r.count - 0.2); r.count -= dt; if (c !== r.last && c <= 3) { r.last = c; if (c > 0) { snd.beep(false); alle('#count', String(c)); } } if (r.count <= 0.2 && app.veh.hold) { for (const C of app.cars) C.v.hold = false; snd.beep(true); alle('#count', 'Los'); app.goT = 0.9; r.count = 0; app.los = pc.rec.t; } advance(dt, null, -1); }
  else { r.t += r.done && !app.race ? 0 : dt; advance(dt, null, r.t); }
  if (app.goT > 0 && (app.goT -= dt) <= 0) for (const P of app.sp) if (!P.run.done) P.ui.set('#count', '');
  for (const C of app.cars) { record(C, dt); applyEvents(C); effects(C, dt); } if (app.race) fieldLogic(dt);
  for (const P of [...app.sp]) { P.run.t = r.t; fahrerStep(P, dt); if (app.state !== 'race') return; }
}
function fahrerStep(P, dt) {
  const v = P.C.v, r = P.run, st = app.stage, inp = P.inp, ui = P.ui, allein = app.sp.length < 2;
  for (const n of v.dmg.news.splice(0)) { msg(n, 2.6, true, P); if (allein && (n === 'Motorschaden' || n.startsWith('Rad ab'))) snd.say(n, true); }
  /* Abseits darf man beliebig weit fahren, nur Abkürzungen kosten Zeit */
  const wide = Math.abs(v.p.d); if (wide < st.hw[v.p.i] + (v.p.s >= st.finish ? 9 : 0) && v.Y[1] > 0.7) { if (r.offD > 0 && r.lastS != null) { const cut = Math.min(v.p.s, st.finish) - r.lastS - r.offD; if (cut > 30 && !r.done) { const p = Math.ceil(cut / 14); r.pen += p; msg(`Abkürzung, plus ${p} s`, 3, true, P); } } r.offD = 0; r.lastS = v.p.s; } else r.offD = (r.offD || 0) + Math.hypot(v.v[0], v.v[2]) * dt;
  /* Ansagen */
  const s = v.p.s, sp = Math.max(0, v.speed()), N = st.notes, lead = sp * [2.6, 3.6, 4.8][app.opt.lead] + 26; while (r.called < N.length && N[r.called].s - s < lead) { const n = N[r.called]; if (n.e > s && wide < 30) { let t = n.say; if (n.link) t += ' ' + n.link; else if (n.dist) t += ' ' + n.dist; if (r.called === N.length - 1) t += ' ins Ziel'; if (allein) snd.say(t); } r.called++; } while (r.ni < N.length && N[r.ni].e < s) r.ni++; while (r.ni > 0 && N[r.ni - 1].e > s + 30) r.ni--; if (r.called > 0 && N[r.called - 1].s - s > lead + 140) r.called = N.findIndex(n => n.s > s);
  ui.notes(wide > 30 ? [] : N.slice(r.ni, r.ni + 3).filter(n => n.s - s < Math.max(lead * 1.5, 130)), s);
  /* Zwischenzeiten */
  if (!app.race && r.si < 3 && s >= st.splits[r.si] && !r.done) { const b = Math.min(...app.riv.map(q => q.sp[r.si])), t = r.t + r.pen, bs = app.mode === 'einzel' && app.best[bestKey()]?.sp ? Math.min(b, app.best[bestKey()].sp[r.si]) : b, d = t - bs; r.splits.push(t); r.si++; const e = $('#delta'); ui.set('#delta', fmtDelta(d)); e.className = d < 0 ? 'good' : 'bad'; app.deltaT = 4.5; snd.ping(990, 0.12, 0.10, 'triangle'); }
  if (app.deltaT > 0 && (app.deltaT -= dt) <= 0) ui.set('#delta', ''); if (P.msgT > 0 && (P.msgT -= dt) <= 0) ui.set('#msg', '');
  if (!r.done && s >= st.finish && Math.abs(v.p.d) < 14) { r.done = true; r.endT = 0; snd.beep(true); ui.set('#count', app.race ? 'Platz ' + (ordered().indexOf(P.C) + 1) : fmtTime(r.t + r.pen)); }
  if (r.done) { r.endT += dt; if (r.endT > (app.race ? 3.6 : 2.6)) ende(P, false); return; }
  const roll = Math.hypot(v.v[0], v.v[2]); /* auch rückwärts */
  if (v.dmg.dead && sp < 1.2) { r.deadT = (r.deadT || 0) + dt; if (r.deadT > 3) { ende(P, true); return; } }
  const deep = st.spiegel(v.pos[0], v.pos[2]) - (v.pos[1] - v.cgH); r.hintT = (r.hintT || 0) - dt; if (r.hintT <= 0 && (v.upside > 1.6 || deep > 0.7)) { r.hintT = 7; msg(deep > 0.7 ? `Im Wasser: ${zurueck(P)}` : `Auf dem Dach: ${zurueck(P)}`, 3, 0, P); } if (app.run.count <= 0 && roll < 0.6 && (inp.throttle > 0.5 || inp.rueck > 0.5) && !v.dmg.dead) { r.stuck += dt; if (r.stuck > 2.4) { msg(`Festgefahren: ${zurueck(P)}`, 2.4, 0, P); r.stuck = 0; } } else r.stuck = 0;
}
const zurueck = P => (touch ? 'Zurückstellen antippen' : app.sp.length < 2 ? 'Enter' : P.nr === 1 ? 'Shift links' : 'Enter');
/* zu zweit geht es weiter, bis beide im Ziel oder ausgefallen sind */
function ende(P, dnf) {
  if (app.sp.length < 2) return finish(dnf);
  if (P.fertig) return;
  P.fertig = true;
  P.dnf = dnf;
  if (dnf) P.ui.set('#count', 'Ausfall');
  if (app.sp.every(q => q.fertig)) raceResult(app.sp.every(q => q.dnf));
}
function hudStep(P) {
  if (P === P1 && snd.stumm && app.run.t > 1 && app.t > (app.tz || 0)) { app.tz = app.t + 9; msg(touch ? 'Für Ton den Bildschirm antippen' : 'Für Ton eine Taste drücken', 2.5); }
  const v = P.C.v, r = P.run, ui = P.ui, pc = P.C, sp = Math.hypot(v.v[0], v.v[2]) * 3.6; ui.set('#time', fmtTime(r.t + r.pen, 1)); ui.set('#kmh', String(Math.round(sp))); ui.tacho(v.rpm, v.spec.red, v.gear);
  ui.hud.classList.toggle('incar', CAMS[P.sicht] === 'cockpit'); P.hudN = (P.hudN || 0) + 1;
  if (app.race && P.hudN % 8 === 0 && (r.t > 2.5 || P.hudN < 9)) { const o = ordered(), i = o.indexOf(pc); ui.html('#pos', `${i + 1}<small>/${o.length}</small>`); const a = o[i - 1], b = o[i + 1], g = (f, h) => { const k = Math.max(0, Math.floor(h.v.p.s / 10)), t = f.ps[k]; return t ? Math.max(0, r.t - t) : 0; }; ui.html('#gap', (a ? `<i>${esc(a.name)}</i> ${a.rank != null ? 'im Ziel' : '−' + g(a, pc).toFixed(1).replace('.', ',')}` : '') + '<br>' + (b ? `<i>${esc(b.name)}</i> +${g(pc, b).toFixed(1).replace('.', ',')}` : '')); }
  if (P.hudN % 12 === 0) { drawMap(ui.q('#hmap canvas'), app.map, punkte(P)); const D = v.dmg, mx = Math.max(...Object.values(D.p), ...D.tyre); ui.html('#glyph', mx > 0.05 ? carGlyph(D) : ''); ui.set('#temp', D.temp > 104 ? Math.round(D.temp) + ' °C' : ''); }
}
const km = st => (st.length / 1000).toFixed(2).replace('.', ',');
const bestKey = () => `${RALLIES[app.ri].id}.${app.si}.${app.ci}`;

function table(rows, me) { const b = rows[0].t; return `<table>${rows.map((r, i) => `<tr class="${r.me ? 'me' : ''}"><td>${i + 1}</td><td>${esc(r.n)}</td><td class="c">${esc(r.c)}</td><td>${fmtTime(r.t)}</td><td>${i ? fmtDelta(r.t - b) : ''}</td></tr>`).join('')}</table>`; }
function finish(dnf) {
  if (app.race) { raceResult(dnf); return; }
  const r = app.run, st = app.stage, me = { n: 'Du', c: kurz(app.ci), me: 1 }; const slow = Math.max(...app.riv.map(q => q.t)); me.t = dnf ? slow + 120 : r.t + r.pen; const rows = [...app.riv.map(q => ({ ...q })), me].sort((a, b) => a.t - b.t), pos = rows.indexOf(me) + 1; app.state = 'finish'; snd.hush(); ui.showHud(false); $('#touch').hidden = true; r.done = true; app.orb = 0; app.dnf = dnf;
  if (dnf && app.mode !== 'einzel') { const D = app.veh.dmg; D.dead = false; D.p.motor = Math.min(D.p.motor, 0.6); D.wheelOff = [0, 0, 0, 0]; for (let i = 0; i < 4; i++) D.p['fw' + i] = Math.min(0.7, D.p['fw' + i]); }
  let note = ''; if (app.mode === 'einzel' && !dnf) { const o = app.best[bestKey()]; if (!o || me.t < o.t) { app.best[bestKey()] = { t: me.t, sp: r.splits }; save('best4', app.best); note = o ? `Neue Bestzeit, ${fmtDelta(me.t - o.t)}` : 'Erste Bestzeit gesetzt'; } else note = `Bestzeit ${fmtTime(o.t)}, Abstand ${fmtDelta(me.t - o.t)}`; }
  if (app.camp && app.mode !== 'einzel') { const c = app.camp; c.tot.me += me.t; app.riv.forEach((q, i) => { c.tot[i] = (c.tot[i] || 0) + q.t; }); c.dmg = snapDmg(app.veh.dmg); c.dirt = app.dirt; c.si++; save('camp4', c); }
  showResult(rows, pos, note, dnf);
}
function raceResult(dnf) {
  const st = app.stage, r = app.run, zw = app.sp.length > 1; app.state = 'finish'; snd.hush(); hudAn(false); $('#touch').hidden = true; r.done = true; app.orb = 0.5; app.dnf = dnf;
  const rows = app.cars.map(C => { const P = mensch(C), nm = P && !zw ? 'Du' : C.name, car = C.v.spec.short || C.v.spec.name; let t = C.t == null ? C.t : C.t + (P ? P.run.pen : 0), out = P ? (zw ? P.dnf : dnf) : C.out; if (t == null && !out) { const T = (C.riv?.prof || C.prof || app.prof).T; const s = clamp(Math.floor(C.v.p.s), 0, st.finish), j = Math.floor(s / 10) - 30, heil = 1 / (C.riv ? C.riv.k : 0.8), /* so langsam, wie es auf den letzten 300 m ging */ ist = j > 0 && C.ps[j] ? (r.t - C.ps[j]) / Math.max(1, T[s] - T[j * 10]) : 0; t = r.t + Math.max(0.5, (T[st.finish] - T[s]) * clamp(ist, heil, 6)); } return { n: nm, c: car, t: out ? 1e6 - C.v.p.s : t, me: !!P, out, C }; }).sort((a, b) => a.t - b.t);
  const pos = rows.findIndex(q => q.me) + 1; app.sieger = zw ? rows[pos - 1].C : null; app.raceRes = [rows, pos, dnf]; showRace();
}
function showRace() { const [rows, pos, dnf] = app.raceRes, st = app.stage, b = rows[0].t; ui.page({ cls: 'res', title: dnf ? 'Ausfall' : app.sieger ? `${app.sieger.name} gewinnt!` : pos === 1 ? 'Sieg!' : `Platz ${pos}`, sub: `Rennen ${esc(st.def.name)}, ${km(st)} km`, side: `<table>${rows.map((q, i) => `<tr class="${q.me ? 'me' : ''}"><td>${i + 1}</td><td>${esc(q.n)}</td><td class="c">${esc(q.c)}</td><td>${q.out ? 'Ausfall' : fmtTime(q.t)}</td><td>${i && !q.out ? fmtDelta(q.t - b) : ''}</td></tr>`).join('')}</table>`, items: [{ label: 'Revanche', main: 1, go: restart }, ...(app.rec.f.length > 30 ? [{ label: 'Wiederholung', go: startReplay }] : []), { label: 'Andere Strecke', go: () => rallyMenu(ri => { app.eri = ri; stageMenu('race'); }) }, { label: 'Hauptmenü', go: menu }] }); }
function showResult(rows, pos, note, dnf) {
  app.lastRes = [rows, pos, note, dnf]; const st = app.stage, camp = app.mode !== 'einzel', r = app.run;
  ui.page({ cls: 'res', title: dnf ? 'Ausfall' : `Platz ${pos}`, sub: `${esc(st.def.name)}, ${km(st)} km${r.pen ? `, davon ${r.pen} s Strafzeit` : ''}${note ? '<br>' + note : ''}${dnf && camp ? '<br>Zeitstrafe zwei Minuten auf den Letzten' : ''}`, side: table(rows), items: [{ label: 'Weiter', main: 1, go: () => camp ? afterStage() : stageMenu() }, ...(app.rec.f.length > 30 ? [{ label: 'Wiederholung', go: startReplay }] : []), ...(camp ? [] : [{ label: 'Nochmal', go: restartFresh }])] });
}
function restartFresh() { app.dirt = 0; setCar(app.ci, new Damage(CARS[app.ci]), { ...app.setup }); app.veh.dmg.level = [0.5, 1, 1.6][app.opt.dmg]; beginRun(true); }

/* ---------- Wiederholung ---------- */
const andere = () => { const H = haupt(); return app.cars.filter(C => C !== H); };
function startReplay() {
  if (app.rec.f.length < 10) return; ui.clear(); app.keepV = app.cars.map(C => C.v); for (const d of app.world.debris) app.world.group.remove(d.m); app.world.debris.length = 0; app.world.unhide(); app.world.weather = new Weather(app.stage, app.world.weather.kind);
  for (const P of app.sp) P.C.m.ensureCockpit().mannschaft();
  const H = haupt(), ich = [H, ...app.sp.map(P => P.C).filter(C => C !== H)].map(C => app.cars.indexOf(C)), saat = Math.floor(Math.random() * 1e6), plan = schnittplan(app.cars.map(C => C.rec), ich, app.los || 4, app.stage.finish, saat);
  app.rep = { t: 0, cam: 0, plan, i: 0, z: 1, neu: 1, R: rng(saat) }; app.cars.forEach(C => { const o = C.v, v = new Vehicle(o.spec, app.stage, { setup: o.setup }); v.hold = false; v.dmg.level = 0; if (C === pc) app.veh = v; else C.v = v; C.m.rebuild(C.rec.d0, v.dmg); C.dirt = C.rec.dirt; C.ei = 0; }); app.state = 'replay'; $('#rep').hidden = false; $('#touch').hidden = true; snd.init(); snd.engine(haupt().v.spec); if (app.race) snd.rivals(andere().map(C => C.v.spec)); camS.init = true; springe(plan[0]?.t0 ?? 3.2);
}
function endReplay() { $('#rep').hidden = true; app.world.zweit = null; app.cars.forEach((C, i) => { if (C === pc) app.veh = app.keepV[i]; else C.v = app.keepV[i]; C.m.rebuild(C.v.dmg.events, C.v.dmg); }); app.state = 'finish'; snd.hush(); app.orb = 0; app.race ? showRace() : showResult(...app.lastRes); }
/* Kamera 0 schneidet die Höhepunkte, die anderen fahren von hier an durchgehend mit */
function repKamera() { const P = app.rep; P.cam = (P.cam + 1) % (CAMS.length + 1); camS.init = true; if (P.cam) return; P.i = P.plan.findIndex(p => p.t1 > P.t + 0.8); P.neu = 1; const p = P.plan[P.i]; if (!p) endReplay(); else if (p.t0 > P.t) springe(p.t0); }
/* Schnitt: Zeit überspringen, der Schaden bis dahin ist schon am Auto */
function springe(t) {
  const P = app.rep, W = app.world, k = Math.floor(t / BILD); P.t = t; camS.init = true; W.pt.life.forEach((l, i, a) => { if (l > 0) a[i] = 1e-6; });
  app.cars.forEach(C => { const a = C.rec.f[Math.min(k, C.rec.f.length - 1)]; C.v.p.i = clamp(Math.round(a[38]), 0, app.stage.n - 1); for (let i = 0; i < 4; i++) W.track(C.i * 4 + i, 0, 0, 0, 0, 0, 0); while (C.ei < C.rec.ev.length && C.rec.ev[C.ei].t < t) ereignis(C, C.rec.ev[C.ei++], true); });
}
function ereignis(C, e, still) {
  const v = C.v, d = Math.hypot(v.pos[0] - cam.position.x, v.pos[2] - cam.position.z), laut = 1 / (1 + d * d * 0.0025), hart = !still && laut > 0.05;
  if (e.k === 'hit' && hart) { snd.crash(e.dv * laut, e.hard, e.art === 'bale' ? 'heu' : ''); if (d < 30) camS.shake += e.dv * 0.3; }
  if (e.d) { const l = C.m.hit(e.d, still); if (!still) detach(l, C); C.m.crack(e.gl); }
  if (e.brk) { if (still) app.world.hide(e.brk.p || e.brk.w); else app.world.breakProp(e.brk, e.v); if (hart) snd.crash(1.6 * laut, 0.3, 'heu'); }
  if (e.fe != null) { v.dmg.brand = e.fe; v.dmg.herd = e.herd; }
  if (e.wheel != null) { if (still) { const w = C.m.wh[e.wheel]; w.gone = true; w.o.visible = false; } else dropWheel(e.wheel, C); v.dmg.wheelOff[e.wheel] = 1; }
}
function replayStep(dt) {
  const P = app.rep; let p = P.plan[P.i]; P.z = P.cam ? 1 : lupe(p, P.t); P.t += dt * P.z;
  if (!P.cam && (!p || P.t >= p.t1)) { p = P.plan[++P.i]; if (!p) { endReplay(); return; } P.neu = 1; if (p.t0 - P.t > 0.1) springe(p.t0); }
  /* die Umgebung des nächsten Schnitts lädt schon */
  const q = P.cam ? null : P.plan[P.i + 1], f = q && app.cars[q.a].rec.f[Math.floor(q.t0 / BILD)]; app.world.zweit = f ? [f[0], f[2]] : null;
  const u = P.t / BILD, i = Math.floor(u); if (i >= app.rec.f.length - 2) { endReplay(); return; } for (const C of app.cars) replayCar(C, i, u - i, dt * P.z);
}
function replayCar(C, i, t, dt) {
  const R = C.rec, v = C.v; if (i >= R.f.length - 1) return; const a = R.f[i], b = R.f[i + 1], L = k => a[k] + (b[k] - a[k]) * t; v.pos[0] = L(0); v.pos[1] = L(1); v.pos[2] = L(2); if (Math.hypot(a[0] - b[0], a[2] - b[2]) > 6) { v.pos[0] = b[0]; v.pos[1] = b[1]; v.pos[2] = b[2]; if (C === haupt()) camS.init = true; } let d = 0; for (let k = 3; k < 7; k++) d += a[k] * b[k]; const sg = d < 0 ? -1 : 1; let l = 0; for (let k = 0; k < 4; k++) { v.q[k] = a[3 + k] + (b[3 + k] * sg - a[3 + k]) * t; l += v.q[k] ** 2; } l = Math.sqrt(l); for (let k = 0; k < 4; k++) v.q[k] /= l;
  const [x, y, z, w] = v.q; v.X = [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)]; v.Y = [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)]; v.Z = [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)]; for (let k = 0; k < 3; k++) v.v[k] = a[7 + k]; { const g = [0, 1, 2].map(k => (b[7 + k] - a[7 + k]) / BILD / 9.81), e = 1 - Math.exp(-dt * 9), T = v.telem; T.latG += (clamp(g[0] * v.X[0] + g[2] * v.X[2], -2, 2) - T.latG) * e; T.lonG += (clamp(g[0] * v.Z[0] + g[2] * v.Z[2], -2, 2) - T.lonG) * e; } v.steer = L(10); v.rpm = L(11); v.thr = a[12]; v.brk = a[13]; v.gear = a[14]; v.boost = a[15]; v.hb = a[16]; v.scrape = a[17]; v.t += dt; app.stage.project(v.pos[0], v.pos[2], v.p.i, v.p);
  for (let k = 0; k < 4; k++) { const W = v.wh[k], o = 18 + k * 5; W.comp = L(o); W.om = a[o + 1]; W.rot += W.om * dt; W.on = a[o + 2] > 0.5; W.slipV = a[o + 3]; W.slip = a[o + 4]; const wx = v.pos[0] + v.X[0] * W.x + v.Z[0] * W.z, wz = v.pos[2] + v.X[2] * W.x + v.Z[2] * W.z; app.stage.project(wx, wz, v.p.i, W.p); app.stage.surfaceAt(W.p, W.surf); W.y = app.stage.heightP(wx, wz, W.p); W.c3 = [wx, W.y, wz]; W.F = v.Z; W.steer = k < 2 ? v.steer : 0; W.kap = 0.2; }
  while (C.ei < R.ev.length && R.ev[C.ei].t <= app.rep.t) ereignis(C, R.ev[C.ei++]); effects(C, dt);
}
/* Kamera einer Einstellung festlegen: Standort am Rand suchen, mitfahrende Kameras nur, wo Platz ist */
function einstellung(p) {
  const P = app.rep, st = app.stage, C = app.cars[p.a], bild = (K, t) => K.rec.f[clamp(Math.round(t / BILD), 0, K.rec.f.length - 1)], T = []; for (let i = 0; i <= 12; i++) T.push(lerp(p.t0, p.t1, i / 12));
  const spur = K => T.map(t => bild(K, t)), X = spur(C), rest = app.cars.filter(K => K !== C).map(spur), mitte = bild(C, p.t); let k = p.kam; P.p = null; P.side = P.R() < 0.5 ? 1 : -1; P.wer = C;
  const eng = Math.min(...X.map(a => st.hw[clamp(Math.round(a[38]), 0, st.n - 1)])), abseits = X.some(a => Math.abs(a[39]) > 9), langsam = X.some(a => Math.hypot(a[7], a[9]) < 3), voraus = rest.some(Y => Y.some((b, i) => { const d = b[38] - X[i][38]; return d > 0 && d < 11; })), hinten = X.filter((a, i) => rest.some(Y => { const d = a[38] - Y[i][38]; return d > 1.5 && d < 11; })).length > 3;
  const quer = X.reduce((q, a) => q + a[39] / X.length, 0); if (Math.abs(quer) > 0.5) P.side = quer > 0 ? -1 : 1;
  const kurz = p.t1 - p.t0 > 5.6 && p.art === 'fahrt' ? Y => Y.slice(2, 11) : Y => Y, rand = () => (P.p = standort(st, [X, ...rest].map(kurz), [mitte[0], 0, mitte[2], mitte[38]], P.R)); let gesucht = false;
  if (k === 'strecke' || k === 'start') { k = rand() ? 'strecke' : 'oben'; gesucht = true; }
  if (['bord', 'mitfahrt', 'cockpit'].includes(k) && !mensch(C) || k === 'cockpit' && C !== haupt() || (k === 'vorn' || k === 'bug') && (voraus || langsam || abseits) || k === 'seite' && (eng < 3 || abseits || rest.some(Y => Y.some((b, i) => Math.hypot(b[0] - X[i][0], b[2] - X[i][2]) < 7)))) k = k === 'seite' && !abseits ? 'rad' : 'folgen';
  /* hängt ein anderer dicht am Heck, verdeckt er von hinten den Wagen: dann von vorn oder vom Rand */
  P.dicht = hinten; if (k === 'rad' && (langsam || abseits || rest.some(Y => Y.some((b, i) => Math.hypot(b[0] - X[i][0], b[2] - X[i][2]) < 8)))) k = !gesucht && rand() ? 'strecke' : 'oben';
  if (hinten && (k === 'oben' || k === 'folgen')) k = !(voraus || langsam || abseits) ? 'vorn' : !gesucht && rand() ? 'strecke' : 'oben';
  if (k === 'oben' && abseits) k = 'kreis'; P.typ = k; P.ks = null; P.ak = null;
}
const _a = new THREE.Vector3(), tempo = v => Math.hypot(v.v[0], v.v[2]);
function replayCam(dt) {
  const P = app.rep, st = app.stage, p = P.plan[P.i]; if (P.cam > 0 || !p) { P.wer = haupt(); P.typ = ''; driveCam(dt, CAMS[Math.max(0, P.cam - 1)], haupt()); return; }
  if (P.neu) { P.neu = 0; camS.init = true; camS.shake = 0; einstellung(p); }
  const C = app.cars[p.a], B = app.cars[p.b], v = C.v, k = P.typ, neu = !P.ks, f = r => (neu ? 1 : 1 - Math.exp(-dt * r)); for (const Q of app.sp) if (Q.C.m.cock.visible) { Q.C.m.cock.visible = false; Q.C.m.inner.visible = true; lampen(Q.C); }
  if (k === 'folgen' || k === 'cockpit') { P.ks = 1; driveCam(dt, k === 'cockpit' ? k : 'weit', C); return; }
  if (k === 'bord' || k === 'mitfahrt') {
    /* Kamera im Auto: der Fahrer bei der Arbeit */ const m = C.m; P.ks = 1; m.cock.visible = true; m.inner.visible = m.pn.haube.state === 2; lampen(C); const ck = m.ensureCockpit(), [o, z, w] = ck.bordkamera(k === 'mitfahrt' ? 2 : P.side > 0 ? 0 : 1); camS.shake *= 1 - dt * 5; const q = () => (Math.random() - 0.5) * (camS.shake * 0.012 + Math.min(0.0016, tempo(v) * 0.00005));
    ck.update(v, dt, st, { t: app.rep.t, dist: v.p.s - st.start, sky: app.world.skyInfo.mid }); cam.position.set(o[0] + q(), o[1] + q(), o[2]).applyMatrix4(m.g.matrixWorld); _v.set(...z).applyMatrix4(m.g.matrixWorld); cam.up.set(...v.Y); cam.lookAt(_v); setFov(w); C.mirT = (C.mirT || 0) + 1; return;
  }
  C.m.inner.visible = true; cam.up.set(0, 1, 0); const paar = B && Math.hypot(B.v.pos[0] - v.pos[0], B.v.pos[2] - v.pos[2]) < 16 ? B.v : null, m = paar ? 0.3 : 0;
  _a.set(lerp(v.pos[0], paar?.pos[0], m) || v.pos[0], (paar ? lerp(v.pos[1], paar.pos[1], m) : v.pos[1]) + 0.25, paar ? lerp(v.pos[2], paar.pos[2], m) : v.pos[2]); if (!P.ak || P.ak.distanceTo(_a) > 9) P.ak = _a.clone(); else P.ak.lerp(_a, f(k === 'strecke' ? 11 : 16));
  const strasse = (s, d, h) => { s = clamp(s, 1, st.n - 3); const i = Math.floor(s), u = s - i, hd = st.h[i], x = lerp(st.x[i], st.x[i + 1], u) + Math.cos(hd) * d, z = lerp(st.z[i], st.z[i + 1], u) - Math.sin(hd) * d; return [x, st.height(x, z, i) + h, z]; };
  const hin = (q, r) => { if (neu || Math.hypot(P.ks[0] - q[0], P.ks[2] - q[2]) > 12) P.ks = q; else for (let i = 0; i < 3; i++) P.ks[i] += (q[i] - P.ks[i]) * f(r); cam.position.set(...P.ks); };
  if (k === 'strecke') { P.ks = P.p; cam.position.set(...P.p); const d = cam.position.distanceTo(P.ak); cam.lookAt(P.ak); setFov(clamp((paar ? 430 : 340) / Math.max(5, d), 13, 60)); return; }
  if (k === 'vorn') { hin(strasse(v.p.s + v.spec.L / 2 + 5.4, v.p.d * 0.75, 1.05), 9); cam.lookAt(P.ak); setFov(46); return; }
  if (k === 'oben') { const s = paar ? clamp(paar.p.s, v.p.s - 3.5, v.p.s) : v.p.s, zu = P.dicht ? 6.2 : paar ? 9 : 7.8, hw = st.hw[v.p.i], unter = Math.max(0, ...[st.start + 4, st.finish].map(q => smooth(-20, -10, s - zu - q) * (1 - smooth(1, 9, s - zu - q)))); hin(strasse(s - zu, clamp((paar ? paar.p.d : v.p.d) * 0.5, -hw * 0.5, hw * 0.5), st.tor?.[clamp(Math.round(s - zu), 0, st.n - 1)] ? 2.4 : lerp(P.dicht ? 4.7 : paar ? 4.3 : 3.3, 2.1, unter)), 7); cam.lookAt(P.ak); setFov(paar ? 50 : 42); return; }
  if (k === 'seite') { const hd = st.h[v.p.i], a = P.side * 4.6, x = v.pos[0] + Math.cos(hd) * a + Math.sin(hd) * 1.1, z = v.pos[2] - Math.sin(hd) * a + Math.cos(hd) * 1.1, n = Math.max(0.5, st.sicht(v.pos[0], v.pos[2], x, z, v.pos[1] + 0.5)), X = lerp(v.pos[0], x, n), Z = lerp(v.pos[2], z, n); hin([X, Math.max(v.pos[1] + 0.35, st.height(X, Z, v.p.i) + 0.5), Z], 14); cam.lookAt(P.ak); setFov(54); return; }
  if (k === 'bug' || k === 'rad') {
    /* schräg vor oder hinter dem Wagen, an Mauern rückt die Kamera in seine Spur */
    const r = k === 'bug' ? 1 : -1, z = r * (v.spec.L / 2 + 2.5), M = C.m.g.matrixWorld, q = P.side * (v.spec.W / 2 + (r > 0 ? 1.15 : 1.35)); _v.set(0, 0.9, z).applyMatrix4(M); const x0 = _v.x, z0 = _v.z, y0 = _v.y; _v.set(q * 1.35, 0.9, z).applyMatrix4(M); const n = Math.min(1, st.sicht(x0, z0, _v.x, _v.z, y0));
    P.ks = 1; P.bq = neu ? n : lerp(P.bq, n, f(n < P.bq ? 12 : 2)); cam.position.set(q * P.bq, 0.86, z).applyMatrix4(M); cam.position.y = Math.max(cam.position.y, st.height(cam.position.x, cam.position.z, v.p.i) + 0.4); _v.set(q * 0.12, 0.55, r * 0.5).applyMatrix4(M); cam.up.set(...v.Y); cam.lookAt(_v); setFov(56); return;
  }
  const a = app.t * 0.25, x = v.pos[0] + Math.sin(a) * 11, z = v.pos[2] + Math.cos(a) * 11; P.ks = 1; cam.position.set(x, Math.max(v.pos[1] + 3.6, st.height(x, z, v.p.i) + 1.4), z); cam.lookAt(P.ak); setFov(46);
}

/* ---------- Meisterschaft und Service ---------- */
function standings() { const c = app.camp, A = autosVon(c); return [...RIVALS.map((n, i) => ({ n, c: kurz(A[i]), t: c.tot[i] || 0, i })), { n: 'Du', c: kurz(c.ci), t: c.tot.me, me: 1 }].sort((a, b) => a.t - b.t); }
function afterStage() {
  const c = app.camp, R = RALLIES[c.ri]; if (c.si < R.stages.length) { service(); return; } const S = standings(), pos = S.findIndex(q => q.me) + 1; if (!c.scored) { S.forEach((q, i) => { const k = q.me ? 'me' : q.i; c.pts[k] = (c.pts[k] || 0) + POINTS[i]; }); c.scored = 1; save('camp4', c); } const last = c.mode === 'rallye' || c.ri >= RALLIES.length - 1;
  ui.page({ cls: 'res', title: pos === 1 ? `Sieg ${R.im}` : `Rallye ${R.name}: Platz ${pos}`, sub: 'Gesamtwertung', side: table(S), items: [{ label: last && c.mode === 'rallye' ? 'Zum Menü' : 'Punktestand', main: 1, go: () => c.mode === 'rallye' ? endCamp() : points(last) }] });
}
function points(last) { const c = app.camp, A = autosVon(c), L = [...RIVALS.map((n, i) => ({ n, c: kurz(A[i]), p: c.pts[i] || 0 })), { n: 'Du', c: kurz(c.ci), p: c.pts.me || 0, me: 1 }].sort((a, b) => b.p - a.p), pos = L.findIndex(q => q.me) + 1; ui.page({ cls: 'res', title: last ? (pos === 1 ? 'Meister 1995' : `Meisterschaft: Platz ${pos}`) : 'Meisterschaft', sub: last ? `Endstand nach ${RALLIES.length} Rallyes` : `Nächste Rallye: ${RALLIES[c.ri + 1].name}`, side: `<table>${L.map((q, i) => `<tr class="${q.me ? 'me' : ''}"><td>${i + 1}</td><td>${esc(q.n)}</td><td class="c">${q.c}</td><td>${q.p} Punkte</td></tr>`).join('')}</table>`, items: [{ label: last ? 'Zum Menü' : 'Weiter', main: 1, go: () => { if (last) endCamp(); else { Object.assign(c, { ri: c.ri + 1, si: 0, tot: { me: 0 }, dmg: null, scored: 0, dirt: 0 }); save('camp4', c); prep(); } } }] }); }
function endCamp() { app.camp = null; save('camp4', null); menu(); }
function service() {
  app.state = 'service'; app.mode = app.camp.mode; const c = app.camp, D = loadDmg(CARS[c.ci], c.dmg); app.dirt = c.dirt * 0.4; setCar(c.ci, D, app.setup); D.level = [0.5, 1, 1.6][app.opt.dmg]; app.veh.place(app.stage.finish + 30); app.veh.hold = true; app.orb = 0.6; app.shade = 1; const pick = new Set(), TMAX = 45, tk = [...D.tyre.map((v, i) => v > 0.02 ? i : -1)].filter(i => i >= 0); const jobs = Object.keys(PARTS).filter(k => D.cost(k) > 0 && (!PARTS[k].turbo || CARS[c.ci].turbo)).map(k => ({ k, name: PARTS[k].name, v: D.p[k], m: D.cost(k) })); if (tk.length) jobs.push({ k: 'reifen', name: 'Reifen wechseln', v: Math.max(...D.tyre), m: 4 }); jobs.sort((a, b) => b.v - a.v);
  const pr = { motor: 9, reifen: 10, kuehler: 8, getriebe: 7, lenkung: 6, fw0: 6, fw1: 6, fw2: 5, fw3: 5, bremsen: 5, licht: 4, turbo: 4 }; const auto = () => { pick.clear(); let t = 0; for (const j of [...jobs].sort((a, b) => b.v * (pr[b.k] || 2) - a.v * (pr[a.k] || 2))) if (t + j.m <= TMAX) { pick.add(j.k); t += j.m; } }; auto(); const used = () => jobs.reduce((s, j) => s + (pick.has(j.k) ? j.m : 0), 0);
  const draw = f => { const u = used(), over = Math.max(0, u - TMAX), nx = RALLIES[c.ri].stages[c.si]; ui.page({ cls: 'svc', title: 'Service', sub: `<b class="${over ? 'hotx' : ''}">${u} von ${TMAX} Minuten</b>${over ? `, ${over * 10} s Strafzeit` : ''}<br>${jobs.length ? 'Schaden und Dauer, antippen zum Auswählen' : 'Nichts zu reparieren'}`, focus: f, items: [{ label: `Weiter zu ${nx.name}`, cls: 'go', main: 1, go: () => { for (const k of pick) { if (k === 'reifen') D.tyre = [0, 0, 0, 0]; else D.repair(k); } const o = Math.max(0, used() - TMAX); c.tot.me += o * 10; D.news.length = 0; D.temp = 82; c.dmg = snapDmg(D); save('camp4', c); if (RALLIES[c.ri].geo) app.setup.tyre = reifenFuer(c.ri, c.si); prep(); } }, ...jobs.map((j, i) => ({ label: `<q class="${pick.has(j.k) ? 'ck' : ''}"></q>${j.name}`, info: `${Math.round(j.v * 100)} %, ${j.m} min`, cls: 'job', go: () => { pick.has(j.k) ? pick.delete(j.k) : pick.add(j.k); draw(i + 1); } })), { label: 'Reifen', opts: Object.values(TYRES).map(t => t.name), get: () => Object.keys(TYRES).indexOf(app.setup.tyre), set: v => { app.setup.tyre = Object.keys(TYRES)[v]; } }], side: `<div class="svg">${carGlyph(D)}</div>`, foot: `Gesamt: Platz ${standings().findIndex(q => q.me) + 1}, ${fmtTime(c.tot.me)}` }); }; draw();
}

/* ---------- Menüs ---------- */
const ETAPPE = (ri, i) => `Etappe ${i + 1} von ${RALLIES[ri].stages.length}`;
function backdrop(ri = 0, si = 0, ci = app.opt.car) { setStage(ri, si); app.dirt = 0; setCar(ci, null, app.setup); app.veh.place(app.stage.start + 16); app.veh.hold = true; app.shade = 1; app.state = 'menu'; ui.showHud(false); $('#touch').hidden = true; snd.hush(); for (let i = 0; i < 30; i++) app.veh.update(1 / 60, { steer: 0, throttle: 0, brake: 0, hand: 0, analog: true }); }
function menu() {
  if (ladend(app.bg ?? 0, menueEt(app.bg ?? 0), menu)) return; app.mode = null; app.zwei = false; backdrop(app.bg ?? 0, menueEt(app.bg ?? 0)); app.orb = app.orb || 0.7; const c = app.camp; ui.page({ logo: 1, cls: 'home', items: [...(c ? [{ label: 'Weiterfahren', info: `${RALLIES[c.ri].name}, Etappe ${Math.min(c.si + 1, RALLIES[c.ri].stages.length)}`, main: 1, go: contCamp }] : []), { label: 'Rennen gegen KI', info: 'alle zugleich', main: !c, go: () => rallyMenu(ri => { app.eri = ri; stageMenu('race'); }) }, ...(touch ? [] : [{ label: 'Zu zweit', info: 'geteilter Bildschirm', go: () => { app.zwei = true; rallyMenu(ri => { app.eri = ri; stageMenu('race'); }); } }]), { label: 'Meisterschaft', info: `alle ${["", "eine", "zwei", "drei", "vier", "fünf", "sechs", "sieben", "acht", "neun", "zehn", "elf", "zwölf"][RALLIES.length]} Rallyes`, go: () => carMenu(ci => newCamp('meister', 0, ci)) }, { label: 'Rallye', info: 'mit Service', go: () => rallyMenu(ri => carMenu(ci => newCamp('rallye', ri, ci), ri)) }, { label: 'Einzelne Etappe', info: 'allein auf Zeit', go: () => rallyMenu(ri => { app.eri = ri; stageMenu('einzel'); }) }, { label: 'Optionen', go: options }, { label: 'Steuerung', go: help }], foot: legend() });
}
function legend() { const k = (a, b) => `<tr><td>${a}</td><td>${b}</td></tr>`; return `<table class="leg">${touch ? k('Links ziehen', 'Lenken') + k('Rechts', 'Gas, Bremse, Handbremse, R rückwärts') + k('Oben rechts', 'Radio, Kamera, auf die Strecke, Pause') : k('Pfeile, WASD', 'Lenken, Gas, Bremse') + k('Q', 'Rückwärts') + k('Leertaste', 'Handbremse') + k('E und X', 'Hoch und runter schalten') + k('C', 'Kamera wechseln') + k('Enter', 'Zurück auf die Strecke') + k('R', 'Radio an und aus') + k('1 bis 9', 'Radiosender') + k('M', 'Ton') + k('Esc', 'Pause') + k('Gamepad', 'Stick lenkt, RT Gas, LT Bremse, LB rückwärts')}</table>`; }
/* Tasten im geteilten Bild */
const TASTEN = [['Lenken, Gas, Bremse', 'WASD', 'Pfeile'], ['Rückwärts', 'Q', 'Num 2'], ['Handbremse', 'Leertaste', 'Num 0'], ['Hoch und runter', 'E und X', 'Num 6 und 4'], ['Kamera', 'C', 'Num 5'], ['Zurück auf die Strecke', 'Shift links', 'Enter']];
const legend2 = c => `<table class="${c}"><tr><td></td><td>Spieler 1</td><td>Spieler 2</td></tr>${TASTEN.map(([w, a, b]) => `<tr><td>${w}</td><td>${a}</td><td>${b}</td></tr>`).join('')}</table>`;
function contCamp() { const c = app.camp, N = RALLIES[c.ri].stages.length; if (ladend(c.ri, clamp(c.si - 1, 0, N - 1), contCamp)) return; app.mode = c.mode; app.dirt = c.dirt || 0; if (c.si >= N) { setStage(c.ri, N - 1); app.ci = c.ci; setCar(c.ci, null, app.setup); app.veh.place(app.stage.finish + 30); app.state = 'finish'; afterStage(); return; } if (c.si > 0 && !c.srv) { setStage(c.ri, c.si - 1); service(); } else prep(); }
const belag = (st, s) => { if (!st.geo || !st.rally.alt) return st.surfMain.name + (s.mixed ? ' und Asphalt' : ''); const a = st.alt.reduce((n, v) => n + (v > 0.5), 0) / st.n, [x, y] = [st.surfAlt?.name || 'Asphalt', st.surfMain.name]; return a > 0.97 ? x : a > 0.5 ? `${x} und ${y}` : a > 0.03 ? `${y} und ${x}` : y; };
/* Reifen der Etappe: Nicklgut wechselt zwischen Schotter und Asphalt */
function reifenFuer(ri, si) {
  return RALLIES[ri].stages[si]?.tyre || RALLIES[ri].tyre;
}
const reifenArt = st => st.def.tyre || st.rally.tyre;
function newCamp(mode, ri, ci) { app.camp = { v: 2, mode, ri, si: 0, ci, autos: losen([ci], RIVALS.length), tot: { me: 0 }, pts: {}, dmg: null, dirt: 0 }; app.mode = mode; app.setup.tyre = reifenFuer(ri, 0); save('camp4', app.camp); prep(); }
function rallyMenu(next) { if (app.state !== 'menu' && ladend(app.bg ?? 0, menueEt(app.bg ?? 0), () => rallyMenu(next))) return; const show = ri => { if (app.bg !== ri) { app.bg = ri; clearTimeout(app.bgT); app.bgT = setTimeout(() => { karteVon(RALLIES[ri].stages[menueEt(ri)]).laden().then(() => { if (app.state === 'menu' && app.bg === ri && app.stageKey !== skey(ri, menueEt(ri))) { backdrop(ri, menueEt(ri)); app.bild?.(); } }); }, 160); } }; app.bild = null; if (app.state !== 'menu') backdrop(app.bg ?? 0, menueEt(app.bg ?? 0)); ui.page({ title: 'Rallye wählen', back: menu, items: RALLIES.map((R, i) => ({ label: R.name, info: R.land, main: i === (app.bg ?? 0), hover: () => show(i), go: () => { show(i); next(i); } })) }); }
function carMenu(next, ri = 0, nr = 0) { if (ladend(app.bg ?? 0, menueEt(app.bg ?? 0), () => carMenu(next, ri, nr))) return; const ok = nr === 2 ? 'car2' : 'car'; let ci = app.opt[ok]; const B = (n, v) => `<div class="bar"><span>${n}</span><i style="--v:${Math.round(v * 16)}"></i></div>`; const draw = () => { const c = CARS[ci], tq = Math.max(...c.torque.map(t => t[1])); ui.page({ cls: 'cars', title: c.name, sub: `${nr ? `<b class="sp${nr}">Spieler ${nr}</b><br>` : ''}${c.klass}<br>${c.info}`, back: menu, items: [{ html: B('Leistung', c.power / 340000) + B('Drehmoment', tq / 540) + B('Leichtbau', clamp((1500 - c.mass) / 700, 0.06, 1)) + B('Traktion', traktion(c) / 0.75) }, { label: 'Klasse', opts: ['Retro', 'Jahrgang 1995', 'Alltag'], get: () => KLASSEN.findIndex(K => ci >= K[0] && ci < K[1]), set: v => { ci = KLASSEN[v][0]; app.cf = 0; setTimeout(show, 0); } }, { label: 'Nächstes Auto', go: () => turn(1) }, { label: 'Voriges Auto', go: () => turn(-1) }, { label: 'Mit diesem Auto fahren', main: 1, cls: 'go', go: () => { app.opt[ok] = ci; save('opt', app.opt); next(ci); } }], focus: app.cf ?? 3 }); ui.onLR = turn; }; const turn = d => { const [a, e] = KLASSEN.find(K => ci >= K[0] && ci < K[1]), n = e - a; ci = a + (ci - a + d + n) % n; app.cf = d > 0 ? 1 : 2; show(); }, show = () => { setCar(ci, null, app.setup); app.veh.place(app.stage.start + 16); app.veh.hold = true; app.orb = 0.7; draw(); }; app.cf = 3; if (app.stageKey !== skey(app.bg ?? 0, menueEt(app.bg ?? 0))) backdrop(app.bg ?? 0, menueEt(app.bg ?? 0), ci); else setCar(ci, null, app.setup), app.veh.place(app.stage.start + 16), app.veh.hold = true; draw(); }
const lage = (s, R) => `${TOD[wahlTod(s)].name}, ${WX[wxFor({ def: s, theme: R.theme }, WXSEL[app.opt.wx])].name}`;
function stageMenu(mode = app.mode || 'einzel') {
  if (ladend(app.eri, menueEt(app.eri), () => stageMenu(mode))) return; app.mode = mode; const race = mode === 'race', R = RALLIES[app.eri]; if (app.state !== 'menu') backdrop(app.eri, menueEt(app.eri)); let vi = 0; const prev = i => { vi = i; const st = linie(race ? { ...R.stages[i], race: 1 } : R.stages[i]), S = $('.side'); if (S) { const b = race ? null : app.best[`${RALLIES[app.eri].id}.${i}.${app.opt.car}`]; S.textContent = ''; S.append(mapEl(st)); const p = document.createElement('p'); p.innerHTML = `${km(st)} km, ${lage(R.stages[i], R)}${b ? `<br>Bestzeit ${fmtTime(b.t)} mit ${esc(kurz(app.opt.car))}` : ''}`; S.append(p); } };
  const bild = (app.bild = () => { const s = RALLIES[app.ri].stages[app.si]; tagBild(wahlTod(s)); app.world.weather = new Weather(app.stage, wxFor({ def: s, theme: app.stage.theme }, WXSEL[app.opt.wx])); }), wahl = (label, k, opts) => ({ label, opts, get: () => app.opt[k], set: v => { app.opt[k] = v; save('opt', app.opt); bild(); R.stages.forEach((s, i) => { ui.items[i + 2].el.querySelector('small').textContent = lage(s, R); }); prev(vi); } }); bild();
  ui.page({ title: race ? 'Rennen ' + R.im : R.name, sub: app.zwei ? 'Zu zweit' : R.land, back: () => rallyMenu(ri => { app.eri = ri; stageMenu(mode); }), side: ' ', items: [wahl('Tageszeit', 'tod', TODSEL.map(t => t[1])), wahl('Wetter', 'wx', wxNamen(R.theme)), ...R.stages.map((s, i) => ({ label: s.name, info: lage(s, R), main: i === 0, cls: i ? '' : 'ab', hover: () => prev(i), go: () => { const los = (ci, ci2) => { app.setup.tyre = reifenFuer(app.eri, i); app.dirt = 0; app.pre = { ri: app.eri, si: i, ci, ci2 }; app.mode = mode; prep(); }; if (app.zwei) carMenu(a => carMenu(b => los(a, b), 0, 2), 0, 1); else carMenu(los); } }))] }); prev(0);
}
function prep() { /* Abstimmung vor dem Start */
  { const c = app.mode === 'einzel' || app.mode === 'race' ? app.pre : app.camp; if (ladend(c.ri, c.si, prep)) return; }
  const solo = app.mode === 'einzel' || app.mode === 'race', race = app.mode === 'race', c = solo ? null : app.camp, ri = c ? c.ri : app.pre.ri, si = c ? c.si : app.pre.si, ci = c ? c.ci : app.pre.ci, R = RALLIES[ri], s = R.stages[si]; setStage(ri, si, race, wahlTod(s)); const D = c && c.dmg ? loadDmg(CARS[ci], c.dmg) : new Damage(CARS[ci]); const dirt = app.dirt; setCar(ci, D, app.setup); app.dirt = dirt; app.veh.place(app.stage.start - 6); app.veh.hold = true; app.shade = 1; app.state = 'menu'; ui.showHud(false); app.orb = 0.8; const st = app.stage, O = app.opt, row = (label, k, names) => ({ label, opts: names, get: () => app.setup[k] + (names.length - 1) / 2, set: v => { app.setup[k] = v - (names.length - 1) / 2; } }), op = (label, k, opts, f) => ({ label, opts, get: () => O[k], set: v => { O[k] = v; save('opt', O); f?.(); } }), wxName = () => { const w = wxFor(st, WXSEL[O.wx]); app.world.weather = new Weather(st, w); return WX[w].name; };
  const sub = () => `${R.name}, ${app.zwei ? 'Rennen zu zweit' : race ? 'Rennen gegen KI' : ETAPPE(ri, si)}<br>${km(st)} km, ${TOD[st.def.tod].name}, ${belag(st, s)}<br>Wetter: ${wxName()}`;
  const GETR = ['Automatik', 'Handschaltung'], ZAHL = n => (n === 0 ? 'keine' : n === 1 ? 'einer' : String(n)), neu = () => { $('.sub').innerHTML = sub(); };
  const licht = [...(c ? [] : [op('Tageszeit', 'tod', TODSEL.map(t => t[1]), () => { tagBild(wahlTod(s)); neu(); })]), op('Wetter', 'wx', wxNamen(R.theme), neu)];
  ui.page({ cls: 'prep', title: s.name, sub: sub(), back: c ? menu : () => stageMenu(app.mode), items: [{ label: race ? 'Rennen starten' : 'Etappe starten', cls: 'go', main: 1, go: () => { if (touch) goFull(); startStage(ri, si, ci, D); } }, ...(race ? [...licht, app.zwei ? op('Gegner', 'rn2', RN2.map(ZAHL)) : op('Gegner', 'rn', RN.map(ZAHL)), op('Stärke', 'level', LEVELS.map(l => l.name)), op('Startplatz', 'rgrid', ['ganz hinten', 'Mitte', 'ganz vorne']), op('Feld', 'rkeep', ['zusammen', 'frei'])] : licht), { label: 'Reifen', opts: Object.values(TYRES).map(t => t.name), get: () => Object.keys(TYRES).indexOf(app.setup.tyre), set: v => { app.setup.tyre = Object.keys(TYRES)[v]; } }, ...(app.zwei ? [op('Bildteilung', 'teil', ['oben und unten', 'nebeneinander']), op('Getriebe Spieler 1', 'auto', GETR), op('Getriebe Spieler 2', 'auto2', GETR)] : [row('Federung', 'spring', ['sehr weich', 'weich', 'mittel', 'hart', 'sehr hart']), row('Bodenfreiheit', 'ride', ['tief', 'eher tief', 'mittel', 'eher hoch', 'hoch']), row('Übersetzung', 'gear', ['sehr kurz', 'kurz', 'mittel', 'lang', 'sehr lang']), row('Bremsbalance', 'brake', ['stark hinten', 'hinten', 'mittel', 'vorne', 'stark vorne']), row('Sperrwirkung', 'diff', ['offen', 'gering', 'mittel', 'stark', 'sehr stark']), op('Getriebe', 'auto', GETR)])], side: mapEl(st), foot: app.zwei ? legend2('leg zu2') : '' });
}
const imVoll = () => document.fullscreenElement || document.webkitFullscreenElement, kannVoll = document.fullscreenEnabled || document.webkitFullscreenEnabled;
$('#vb').onclick = () => { $('#vb').blur(); if (imVoll()) (document.exitFullscreen || document.webkitExitFullscreen).call(document); else goFull(); };
for (const e of ['fullscreenchange', 'webkitfullscreenchange']) addEventListener(e, () => { $('#vb span').textContent = imVoll() ? 'Vollbild beenden' : 'Vollbild'; });
function goFull() { const d = document.documentElement; try { (d.requestFullscreen || d.webkitRequestFullscreen)?.call(d)?.then?.(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {}); } catch (e) {} }
function tonprobe() { snd.probe(); const z = () => { for (const e of document.querySelectorAll('#ui .it')) if (e.firstElementChild?.textContent === 'Tonprobe') e.querySelector('small').textContent = snd.zustand(); }; z(); setTimeout(z, 900); }
function options() { const O = app.opt, o = (label, k, opts, f) => ({ label, opts, get: () => O[k], set: v => { O[k] = v; save('opt', O); f?.(v); } }); ui.page({ title: 'Optionen', back: menu, items: [o('Gegner', 'level', LEVELS.map(l => l.name)), o('Lenkhilfe', 'assist', ['gering', 'mittel', 'stark']), o('Getriebe', 'auto', ['Automatik', 'Handschaltung']), o('Schaden', 'dmg', ['milde', 'realistisch', 'gnadenlos']), o('Bildauflösung', 'res', ['480 Zeilen', '640 Zeilen', 'voll', '240 Zeilen, grobe Pixel'], resize), o('Ansagen kommen', 'lead', ['spät', 'normal', 'früh']), o('Beifahrerstimme', 'voice', ['an', 'aus'], v => { snd.voice = !v; }), o('Ton', 'snd', ['an', 'aus'], v => snd.setOn(!v)), o('Lautstärke', 'vol', ['laut', 'mittel', 'leise'], v => snd.setVol([0.9, 0.55, 0.3][v])), o('Musik', 'mus', ['laut', 'mittel', 'leise', 'aus']), { label: 'Tonprobe', info: ' ', go: tonprobe }, ...(touch ? [o('Gas auf dem Handy', 'autogas', ['selbst dosieren', 'automatisch'])] : [])] }); }
function help() { const k = (a, b) => `<tr><td>${a}</td><td>${b}</td></tr>`; ui.page({ title: 'Steuerung', back: menu, cls: 'help', items: [{ html: `<table class="keys">${touch ? k('Links ziehen', 'Lenken') + k('Rechts', 'Gas, Bremse, Handbremse, R rückwärts') + k('Oben rechts', 'Radio, Kamera, auf die Strecke, Pause') : k('Pfeile, WASD', 'Lenken, Gas, Bremse') + k('Q', 'Rückwärts') + k('Leertaste', 'Handbremse') + k('E und X', 'Hoch und runter schalten') + k('C', 'Kamera') + k('Enter', 'Zurück auf die Strecke') + k('R', 'Radio an und aus') + k('1 bis 9', 'Radiosender') + k('M', 'Ton') + k('Esc', 'Pause') + k('Gamepad', 'Stick lenkt, RT Gas, LT Bremse, LB rückwärts, B Handbremse, Steuerkreuz Radio')}</table>${touch ? '' : `<p><b>Zu zweit</b></p>${legend2('keys zu2')}`}` }, { label: 'Quellen', go: quellen }] }); }
/* Quellenseite, Inhalt aus quellen.json */
function quellen() {
  ui.page({
    title: 'Quellen',
    back: help,
    cls: 'help',
    items: [
      {
        html: `<p>Nicht kommerziell. Fotos, Karten und Klänge bearbeitet.</p>${QUELLEN.map(([n, l]) => `<p><b>${esc(n)}</b><br>${l.map(([t, by, li]) => `${esc(t)}, ${esc(by)}, ${esc(li)}`).join('<br>')}</p>`).join('')}`,
      },
    ],
  });
}

/* ---------- Schleife ---------- */
const camV = new THREE.Vector3(); let lastT = 0;
const camTempo = dt => { camV.subVectors(cam.position, camO).multiplyScalar(1 / Math.max(dt, 0.001)); if (camV.length() > 90) camV.set(0, 0, 0); camO.copy(cam.position); };
/* geteiltes Bild: oben und unten oder nebeneinander, jede Hälfte mit eigener Kamera, Sicht und eigenem Licht */
function zweiBilder(dt) {
  const { width: W, height: H } = ren.domElement, nb = app.opt.teil, w = nb ? Math.floor(W / 2) : W, h = nb ? H : Math.floor(H / 2);
  app.vh = h;
  app.geteilt = true;
  app.world.zweit = [P2.cam.position.x, P2.cam.position.z];
  ren.setScissorTest(true);
  app.sp.forEach((P, i) => fuer(P, () => {
    const C = P.C, x = nb && i ? W - w : 0, y = nb || i ? 0 : H - h;
    cam.aspect = w / h;
    driveCam(dt, CAMS[P.sicht], C);
    camTempo(dt);
    if (!i) app.world.update(dt, cam, camV);
    else app.world.sicht2(dt, cam, camV);
    scheinwerfer(C);
    if (C.m.cock.visible) { const pv = app.world.precip.visible; renderMirror(C); app.world.precip.visible = pv; }
    cull(cam, U.uFog.value.y + 12, C);
    ren.setViewport(x, y, w, h);
    ren.setScissor(x, y, w, h);
    ren.render(scene, cam);
  }));
  app.vh = 0;
}
/* wieder ein ganzes Bild */
function einBild() {
  app.geteilt = false;
  app.vh = 0;
  app.world.zweit = null;
  ren.setScissorTest(false);
  ren.setViewport(0, 0, ren.domElement.width, ren.domElement.height);
  cam.aspect = innerWidth / innerHeight;
}
function frame(dt) {
  app.t += dt; const S = app.state; snd.wache(dt); mus.takt(dt, S, snd.on ? snd.vol / 0.9 * (snd.duck < 1 ? 0.62 : 1) : 0); snd.radio = S === 'replay' ? mus.v.ziel : mus.v.radio; const heim = ui.root.classList.contains('home') && !ui.root.hidden, mk = mus.gesperrt && heim, vb = !!kannVoll && heim; if ($('#mk').hidden === mk) $('#mk').hidden = !mk; if ($('#vb').hidden === vb) $('#vb').hidden = !vb; if (radT > 0 && (radT -= dt) <= 0) $('#rad').textContent = ''; readyPadMenu();
  if (S === 'race') { raceStep(dt); if (app.state === 'race') for (const P of app.sp) hudStep(P); } else if (S === 'replay') replayStep(dt); else if (S === 'finish' && app.veh) { if (app.race) { app.run.t += dt; advance(dt, { steer: 0, throttle: 0, brake: 1, hand: 1, analog: true }, app.run.t); for (const C of app.cars) { applyEvents(C); effects(C, dt); } fieldLogic(dt); } else { ausrollen(dt); app.veh.update(dt, { steer: 0, throttle: 0, brake: 1, hand: 1, analog: true }); app.veh.events.length = 0; } }
  if (!app.world || S === 'load') return; feuerschein(); for (const C of app.cars) poseCar(C, S === 'replay' ? dt * app.rep.z : dt); const s2 = app.state;
  const G = geteilt(), H = haupt(); if (G) zweiBilder(s2 === 'pause' ? 0 : dt); else if (app.geteilt) einBild();
  if (G); else if (s2 === 'race' || s2 === 'pause') driveCam(s2 === 'pause' ? 0 : dt, CAMS[app.opt.cam]); else if (s2 === 'replay') replayCam(dt); else { app.orb = (app.orb ?? 0.7) + dt * 0.10; const h = app.stage.h[clamp(app.veh.p.i, 0, app.stage.n - 1)], wide = !app.portrait; const res = ui.root.classList.contains('res'); if (res) orbitCam(h + app.orb, 1.9, wide ? 8.4 : 8.2, wide ? 1.75 : 0.35, 38, wide ? 0.4 : 0); else orbitCam(h + app.orb, 1.45, wide ? 6.4 : 7.6, wide ? 0.55 : -0.55, 38, wide ? -1.35 : 0); }
  if (!G) { camTempo(dt); app.world.update(s2 === 'pause' ? 0 : s2 === 'replay' ? dt * app.rep.z : dt, cam, camV); } const wx = app.world.weather; if (wx.boom) snd.thunder(wx.boom * (s2 === 'race' || s2 === 'replay' ? 1 : 0.25)); if (s2 === 'race' || s2 === 'replay') { const cs = s2 === 'replay' ? (app.rep.cam > 0 ? CAMS[app.rep.cam - 1] : ['cockpit', 'bord', 'mitfahrt'].includes(app.rep.typ) ? 'cockpit' : 'tv') : CAMS[app.opt.cam], ins = cs === 'cockpit' && (!G || CAMS[P2.sicht] === 'cockpit'), ohr = (G ? app.sp : [P1]).map(P => [P.cam.position, P.cam.getWorldDirection(new THREE.Vector3()), P]), ear = (px, pz) => { let r = null; for (const [c, w, P] of ohr) { const x = px - c.x, z = pz - c.z, d = Math.hypot(x, z); if (!r || d < r[0]) r = [d, (z * w.x - x * w.z) / Math.max(4, d), c, P]; } return r; }; snd.update(H.v, cs, dt, wx, { d: Math.max(0, ear(H.v.pos[0], H.v.pos[2])[0] - 5), wipe: H.m.ck?.wipe }); let cd = 999, cp = 0; for (const q of app.stage.crowds) { const e = ear(q[0], q[1]); e[0] = Math.max(1, e[0] - q[2] * 0.6); if (e[0] < cd) [cd, cp] = e; } snd.crowd(cd, cp, dt, ins); if (app.race) { snd.field((s2 === 'replay' ? andere() : app.cars.slice(1)).map(C => { if (G && C === P2.C) return { v: C.v, d: 1.5, k: 1.5, pan: 0.3, vr: 0 }; const p = C.v.pos, e = ear(p[0], p[2]), h = cs === 'tv' ? [0, 0, 0] : (s2 === 'replay' ? H : e[3].C).v.v; return { v: C.v, d: e[0], pan: e[1], vr: ((h[0] - C.v.v[0]) * (p[0] - e[2].x) + (h[2] - C.v.v[2]) * (p[2] - e[2].z)) / Math.max(3, e[0]) }; }), dt, ins); } }
  const K = app.state === 'replay' && app.rep.wer || H; if (!G && K.m.cock.visible) { const pv = app.world.precip.visible; renderMirror(K); app.world.precip.visible = pv; } if (!G) cull(cam, U.uFog.value.y + 12, K); app.dts = lerp(app.dts ?? 0.016, app.raw ?? 0.016, 0.03); app.slow = app.dts > 0.024; if (!G) ren.render(scene, cam);
}
function readyPadMenu() { if (!ui.root.hidden && app.t - (app.pt || 0) > 0.05) { app.pt = app.t; readPad(); } }
function loop(t) { requestAnimationFrame(loop); const dt = Math.min(0.05, (t - lastT) / 1000 || 0.016); app.raw = dt; lastT = t; if (!app.manual) frame(dt); }
app.frame = frame; app.start = startStage; app.api = { menu, service, finish, raceResult, setStage, setCar, stageMenu, prep, newCamp, startReplay, options, help, carMenu, rallyMenu, recover, inp, U, keys, P1, P2 };
World.prototype.unhide = function () { for (const [me, i, M] of this.hid || []) { me.setMatrixAt(i, M); me.instanceMatrix.needsUpdate = true; } this.hid = []; for (const l of this.st.col.values()) for (const o of l) o.gone = false; };
const hide0 = World.prototype.hide; World.prototype.hide = function (o) { const r = this.inst.get(o); if (r) { const M = new THREE.Matrix4(); r[0].getMatrixAt(r[1], M); if (M.elements[13] > -900) (this.hid = this.hid || []).push([r[0], r[1], M]); } hide0.call(this, o); };
$('#rep .rx').onclick = endReplay; $('#rep .rc').onclick = repKamera;
(async () => { try { await Promise.all([document.fonts.load('800 40px "Saira Extra Condensed"'), document.fonts.load('600 20px "Saira Extra Condensed"'), document.fonts.load('20px "Jersey 15"'), document.fonts.load('40px "Jersey 25"'), document.fonts.load('10px "Jersey 10"'), loadFans(), ladeAutofotos(), karteVon(RALLIES[0].stages[1]).laden()]); } catch (e) {} resize(); if (touch) document.body.classList.add('touch'); initTouch(); document.documentElement.style.setProperty('--wheel', `url(${wheelSprite()})`); await new Promise(r => setTimeout(r, 40)); menu(); $('#load').hidden = true; app.ready = true; requestAnimationFrame(loop); })();
