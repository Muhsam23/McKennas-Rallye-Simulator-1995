import { rng, clamp, lerp, sat, smooth } from './util.js';
import klangUrl from './klang.mp3';
import TEILE from './klang.json';

/* Motorklang je Auto: Aufnahme, Tonlage, Biss, Klangfarbe (Frequenz, Güte, dB), Schubknallen */
const TON = {
  tarvas:    { b: 'wrx', p: 1.00, d: 1.5, eq: [[95, 1, 4], [420, 0.8, 2], [2600, 0.8, 3]], knall: 0.9 },
  lumikko:   { b: 'bda', p: 0.96, d: 2.0, eq: [[130, 1, 4], [700, 0.9, -2], [3000, 0.8, 2]], knall: 1 },
  cicala:    { b: 'bda', p: 0.90, d: 2.6, eq: [[190, 1, 1], [1300, 0.8, 4], [3600, 0.8, 4]], knall: 0.35 },
  skarv:     { b: 'esc', p: 0.88, d: 2.4, eq: [[150, 1, 2], [900, 0.8, 3], [3000, 0.8, 4]], knall: 0.35 },
  tatzel:    { b: 'i5', p: 0.92, d: 2.4, eq: [[120, 1, 4], [520, 1, 3], [2600, 0.8, 4]], knall: 1 },
  shrew:     { b: 'esc', p: 0.98, d: 1.5, eq: [[110, 1, -4], [620, 1.1, 5], [2400, 0.9, 2]], knall: 0.45 },
  belette:   { b: 'esc', p: 0.93, d: 2.8, eq: [[170, 1, 2], [1150, 1, 5], [3300, 0.8, 5]], knall: 0.6 },
  calabrone: { b: 'v6', p: 0.88, d: 2.2, eq: [[150, 1, 3], [850, 0.9, 4], [3000, 0.8, 5]], knall: 0.55 },
  stoat:     { b: 'bda', p: 0.88, d: 2.8, eq: [[160, 1, 2], [980, 0.9, 5], [3400, 0.8, 5]], knall: 0.6 },
  luchs:     { b: 'i5', p: 1.00, d: 2.2, eq: [[105, 1, 5], [470, 1, 4], [2300, 0.8, 3]], knall: 1 },
  faina:     { b: 'bda', p: 0.94, d: 2.2, eq: [[140, 1, 3], [760, 0.9, 3], [2800, 0.8, 3]], knall: 0.5, lader: 1 },
  otter:     { b: 'six', p: 0.90, d: 1.9, eq: [[125, 1, 4], [600, 1, 2], [2700, 0.8, 3]], knall: 0.55 },
  badger:    { b: 'v6', p: 0.80, d: 3.0, eq: [[175, 1, 3], [1100, 0.9, 5], [3600, 0.8, 5]], knall: 0.8 },
};
const tonOf = s => TON[s.id] || { b: { 5: 'i5', 6: 'v6' }[s.sound.cyl] || 'bda', p: 1, d: 2, eq: [], knall: 0.5 };
const nav = typeof navigator === 'undefined' ? {} : navigator, IOS = /iP(hone|ad|od)/.test(nav.userAgent || '') || nav.platform === 'MacIntel' && nav.maxTouchPoints > 1, HANDY = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;

/* Aufnahmen einmal entpacken, unabhängig vom späteren Tonkontext */
let proben = null;
function entpacken(live) {
  if (proben) return proben;
  const s = atob(klangUrl.slice(klangUrl.indexOf(',') + 1)), u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i);
  const O = window.OfflineAudioContext || window.webkitOfflineAudioContext; let c; try { c = new O(1, 8, 32000); } catch (e) { c = new O(1, 8, 44100); }
  const lesen = q => new Promise((ok, no) => { const p = q.decodeAudioData(u.slice().buffer, ok, no); if (p && p.catch) p.catch(no); });
  proben = lesen(live || c).then(b => {
    /* Startmarke suchen, damit der Vorlauf des Decoders keine Rolle spielt */
    const x = b.getChannelData(0), sr = b.sampleRate; let m = 0, mx = 0; for (let i = 0; i < sr * 0.3; i++) if (Math.abs(x[i]) > mx) { mx = Math.abs(x[i]); m = i; } const off = m - (0.12 + 24 / 32000) * sr + 0.12 * sr, R = {};
    for (const k in TEILE) { const [t, d, l] = TEILE[k], a = Math.round(off + (t - 0.12) * sr), n = Math.round(d * sr), y = new Float32Array(n); for (let i = 0; i < n; i++) y[i] = x[a + i] || 0; if (l) { const f = Math.floor(0.035 * sr); for (let i = 0; i < f; i++) { const w = i / f; y[i] = y[i] * w + (x[a + n + i] || 0) * (1 - w); } } R[k] = { y, sr, l }; }
    return R;
  }).catch(e => { proben = null; throw e; }); return proben;
}

/* Ein Motor: Schleifen bei festen Drehzahlen, unter Last und im Schub, stufenlos überblendet */
class Motor {
  constructor(S, spec, lite) {
    const c = S.ctx, T = this.T = tonOf(spec), g = v => { const q = c.createGain(); q.gain.value = v; return q; }; this.S = S; this.spec = spec; this.n = []; this.on = g(0); this.off = g(0); this.out = g(0); this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 6000; this.lp.Q.value = 0.4;
    const sh = c.createWaveShaper(); sh.curve = S.kurve(T.d); if (!lite && !HANDY) sh.oversample = '2x'; this.pre = g(2.2); this.on.connect(this.pre); this.pre.connect(sh); let x = sh; const mix = g(1); for (const [f, q, d] of lite ? T.eq.slice(1, 2) : T.eq) { const e = c.createBiquadFilter(); e.type = 'peaking'; e.frequency.value = f; e.Q.value = q; e.gain.value = d; x.connect(e); x = e; } x.connect(mix); this.off.connect(mix); mix.connect(this.lp); this.lp.connect(this.out);
    this.L = {}; for (const k of ['on', 'off']) { let l = S.bank[T.b][k]; if (lite) { const n = l.length; l = HANDY ? (k === 'on' ? [l[1], l[Math.floor(n * 0.55)], l[n - 1]] : [l[Math.floor(n / 2)]]) : l.filter((q, i) => k === 'on' ? i % 2 === 1 || i === n - 1 : i % 2 === 0); } this.L[k] = l.map(q => { const s = c.createBufferSource(); s.buffer = q.buf; s.loop = true; const v = g(0); s.connect(v); v.connect(this[k]); s.start(0, Math.random() * q.buf.duration); this.n.push(s); return { s, v, r: q.r, lr: Math.log2(q.r) }; }); }
  }
  set(rpm, load, o) {
    const S = this.S, R = Math.max(300, rpm * this.T.p), x = Math.log2(R), dead = rpm < 200;
    for (const k of ['on', 'off']) { const l = this.L[k], n = l.length; let j = 0; while (j < n - 2 && x > l[j + 1].lr) j++; const u = n > 1 ? clamp((x - l[j].lr) / (l[j + 1].lr - l[j].lr), 0, 1) : 0; for (let i = 0; i < n; i++) { const w = i === j ? Math.cos(u * 1.5708) : i === j + 1 ? Math.sin(u * 1.5708) : 0; S.set(l[i].v.gain, w, 0.02); if (w > 0.004 || i === j || i === j + 1) S.set(l[i].s.playbackRate, R / l[i].r * (o.dop || 1), 0.018); } }
    S.set(this.on.gain, dead ? 0 : 0.10 + 0.90 * load, 0.022); S.set(this.off.gain, dead ? 0 : 0.95 * (1 - load), 0.04); S.set(this.lp.frequency, o.lp, 0.05); S.set(this.out.gain, dead ? 0 : o.g, 0.05);
  }
  stop() { for (const s of this.n) try { s.stop(); } catch (e) {} this.out.disconnect(); }
}

export class Sound {
  constructor() { this.on = true; this.vol = 0.9; this.voice = true; this.ctx = null; this.eng = null; this.bank = null; this.buf = {}; this.want = null; this.wantR = null; this.duck = 1; this.t0 = 0; this.tot = false; this.stumm = false; this.lz = 0; }
  /* Bei jeder echten Berührung: Ton freischalten, nach Unterbrechung wieder wecken, hängenden Ton neu aufbauen */
  wecken() {
    this.sitzung(); if (this.ctx && (this.tot || this.ctx.state === 'closed')) this.neu(); this.init(); const c = this.ctx; if (!c) return; if (c.state !== 'running') { try { c.resume()?.catch?.(() => {}); } catch (e) {} }
    if (!this.frei) try { const s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, 22050); s.connect(c.destination); s.start(0); this.frei = c.state === 'running'; } catch (e) {}
  }
  /* iPhone: als Medienwiedergabe anmelden, damit der Stummschalter das Spiel nicht verschluckt */
  sitzung() {
    if (!this.on) return; try { if (nav.audioSession && nav.audioSession.type !== 'playback') nav.audioSession.type = 'playback'; } catch (e) {} if (!IOS) return;
    try { if (!this.leise) { const n = 8000, u = new Uint8Array(44 + n).fill(128), d = new DataView(u.buffer), w = (o, s) => { for (let i = 0; i < s.length; i++) u[o + i] = s.charCodeAt(i); }; w(0, 'RIFF'); d.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, 8000, true); d.setUint32(28, 8000, true); d.setUint16(32, 1, true); d.setUint16(34, 8, true); w(36, 'data'); d.setUint32(40, n, true); let s = ''; for (const x of u) s += String.fromCharCode(x); const a = this.leise = document.createElement('audio'); a.setAttribute('playsinline', ''); a.setAttribute('x-webkit-airplay', 'deny'); a.preload = 'auto'; a.loop = true; a.src = 'data:audio/wav;base64,' + btoa(s); } if (this.leise.paused) this.leise.play()?.catch?.(() => {}); } catch (e) {}
  }
  ruhen(weg) { if (weg) { try { this.leise?.pause(); } catch (e) {} } else if (this.ctx && this.ctx.state !== 'running' && this.ctx.state !== 'closed') try { this.ctx.resume()?.catch?.(() => {}); } catch (e) {} }
  neu() { const w = this.want, r = this.wantR, c = this.ctx; try { c.close()?.catch?.(() => {}); } catch (e) {} this.ctx = null; this.eng = this.rv = this.bank = this.L = null; this.buf = {}; this.knaelle = null; this.frei = this.tot = false; this.lz = 0; this.want = w; this.wantR = r; }
  /* je Bild: läuft die Tonuhr wirklich */
  wache(dt) { const c = this.ctx; if (!c) { this.stumm = this.on; return; } if (c.state === 'running') { if (c.currentTime === this.lt) { this.lz += dt; if (this.lz > 1.5) this.tot = true; } else { this.lz = 0; this.tot = false; } this.lt = c.currentTime; } this.stumm = this.on && (c.state !== 'running' || this.tot); }
  zustand() { const c = this.ctx; return !this.on ? 'Ton ist aus' : !c ? 'Browser gibt keinen Ton frei' : this.tot ? 'hängt, noch einmal antippen' : c.state !== 'running' ? 'noch gesperrt, noch einmal antippen' : !this.bank ? 'Aufnahmen laden noch' : 'läuft'; }
  probe() { this.wecken(); this.beep(true); this.play('donner1', { g: 0.8, d: 2.2 }); this.play('blech1', { g: 0.6, at: 0.5 }); this.play('jubel', { g: 0.5, d: 2, at: 0.9 }); }
  load() { return entpacken().catch(() => null); }
  init(given) {
    if (this.ctx) { if (this.ctx.state !== 'running' && this.ctx.state !== 'closed' && this.ctx.resume) this.ctx.resume()?.catch?.(() => {}); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A && !given) return;
    try { this.ctx = given || new A({ latencyHint: 'interactive' }); } catch (e) { return; }
    const c = this.ctx, g = (v, to) => { const q = c.createGain(); q.gain.value = v; if (to) q.connect(to); return q; };
    /* Summe: Kompressor und weiche Begrenzung */
    const cl = c.createWaveShaper(); cl.curve = this.kurve(1.0, 1); cl.connect(c.destination); const cp = c.createDynamicsCompressor(); cp.threshold.value = -15; cp.knee.value = 10; cp.ratio.value = 2.6; cp.attack.value = 0.004; cp.release.value = 0.20; const mk = g(0.72, cl); cp.connect(mk); this.master = g(this.on ? this.vol : 0, cp); this.bus = g(0, this.master); this.fx = g(1, this.master);
    /* Nachhall im Freien */
    const sr = c.sampleRate, n = Math.floor(sr * (HANDY ? 0.6 : 1.1)), ir = c.createBuffer(2, n, sr), R = rng(9); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let lp = 0; for (let i = 0; i < n; i++) { const t = i / sr, k = lerp(0.55, 0.10, sat(t / 0.8)); lp += ((R() * 2 - 1) - lp) * k; d[i] = lp * Math.exp(-t * 5.2) * smooth(0.012, 0.06, t); } for (let q = 0; q < 9; q++) { const i = Math.floor((0.018 + R() * 0.16) * sr); d[i] += (R() - 0.5) * 1.1; } }
    const cv = c.createConvolver(); cv.buffer = ir; this.rev = g(1, cv); cv.connect(g(0.55, this.master));
    const N = sr * 3, b = this.noise = c.createBuffer(1, N, sr), d = b.getChannelData(0); for (let i = 0; i < N; i++) d[i] = R() * 2 - 1;
    this.knaelle = [0, 1, 2, 3].map(i => this.knallBuf(i));
    const loop = (type, f, q) => { const s = c.createBufferSource(); s.buffer = b; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const gg = g(0, this.bus); s.connect(fl); fl.connect(gg); s.start(0, R() * 3); return { s, fl, g: gg }; };
    this.rumble = loop('lowpass', 130, 0.7); this.wind = loop('bandpass', 420, 0.4); this.zisch = loop('bandpass', 5200, 0.5); this.skid = loop('bandpass', 820, 11); this.skid2 = loop('bandpass', 1660, 13); this.scr = loop('bandpass', 2600, 1.6); this.scr2 = loop('bandpass', 900, 4);
    const da = P => { if (this.ctx === c) this.bereit(P); }; entpacken().then(da).catch(() => entpacken(c).then(da).catch(() => {}));
  }
  /* Aufnahmen in Tonpuffer übernehmen und Schleifen starten */
  bereit(P) {
    const c = this.ctx; this.bank = {}; for (const k in P) { const { y, sr } = P[k], b = c.createBuffer(1, y.length, sr); b.getChannelData(0).set(y); const m = k.split('.'); if (m.length === 3) ((this.bank[m[0]] ||= { on: [], off: [] })[m[1]]).push({ r: +m[2], buf: b }); else this.buf[k] = b; }
    const lay = (k, type, f, q = 0.5) => { const s = c.createBufferSource(); s.buffer = this.buf[k]; s.loop = true; const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q; const g = c.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(this.bus); s.start(0, Math.random() * s.buffer.duration); return { s, fl, g }; };
    const L = this.L = { kies: lay('kies', 'lowpass', 9000), kiesin: lay('kiesin', 'lowpass', 7000), spritz: lay('spritz', 'lowpass', 9000), schnee: lay('schnee', 'lowpass', 9000), eis: lay('eis', 'lowpass', 8000), gras: lay('kies', 'lowpass', 1300), regen: lay('regen', 'lowpass', 12000), regenin: lay('regenin', 'lowpass', 9000), tropfen: lay('tropfen', 'highpass', 300), sturm: lay('sturm', 'lowpass', 3000), heul: lay('sturm', 'bandpass', 620, 7), gischt: lay('regen', 'bandpass', 1500, 0.4), jubel: lay('jubel', 'lowpass', 9000), feld: lay('kies', 'lowpass', 5000) }; for (const k in L) L[k].g.gain.value = 0;
    if (this.want) this.engine(this.want); if (this.wantR) this.rivals(this.wantR);
  }
  kurve(d, end) { const n = 1025, y = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / 512 - 1; y[i] = end ? (Math.abs(x) < 0.7 ? x : Math.sign(x) * (0.7 + 0.28 * Math.tanh((Math.abs(x) - 0.7) / 0.28))) : (Math.tanh(x * d + 0.12 * d) - Math.tanh(0.12 * d)) / Math.tanh(d) * 0.72; } return y; }
  knallBuf(i) { const c = this.ctx, sr = c.sampleRate, n = Math.floor(sr * 0.34), b = c.createBuffer(1, n, sr), d = b.getChannelData(0), R = rng(31 + i), f = [82, 96, 74, 110][i], f2 = [260, 310, 225, 350][i]; let lp = 0; for (let k = 0; k < n; k++) { const t = k / sr, w = R() * 2 - 1; lp += (w - lp) * 0.42; const crack = w * Math.exp(-t * 420) * 1.0, body = lp * Math.exp(-t * (38 + i * 6)) * 1.5, th = Math.sin(6.283 * f * t * (1 - t * 0.8)) * Math.exp(-t * 20) * 0.9 + Math.sin(6.283 * f2 * t) * Math.exp(-t * 46) * 0.5; d[k] = Math.tanh((crack + body + th) * 1.9) * 0.9 * Math.min(1, k / 12) * (1 - smooth(0.24, 0.34, t)); } return b; }
  setOn(v) { this.on = v; if (this.master) this.master.gain.value = v ? this.vol : 0; if (!v) this.hush(); }
  setVol(v) { this.vol = v; if (this.master && this.on) this.master.gain.value = v; }
  set(p, x, tc = 0.03) { if (p._x !== undefined && Math.abs(p._x - x) < Math.abs(x) * 0.004 + 1e-5) return; p._x = x; p.setTargetAtTime(x, this.ctx.currentTime, tc); }
  /* Motor des eigenen Autos samt Getriebe und Lader */
  engine(spec) {
    this.want = spec; if (!this.ctx) return; this.stopEngine(); this.want = spec; if (!this.bank) return; const c = this.ctx, E = this.eng = { spec, n: [], m: new Motor(this, spec), k: [0, 0, 0, 0], kt: 0, lastT: 0, bang: 0, wt: 0 }; E.m.out.connect(this.bus); const se = c.createGain(); se.gain.value = 0.2; E.m.out.connect(se); se.connect(this.rev); E.send = se;
    const w = c.createPeriodicWave(new Float32Array([0, 0, 0, 0, 0, 0]), new Float32Array([0, 1, 0.42, 0.20, 0.05, 0.08])), osc = wave => { const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter(); if (wave) o.setPeriodicWave(w); else o.type = 'sine'; f.type = 'lowpass'; f.frequency.value = 5200; g.gain.value = 0; o.connect(f); f.connect(g); g.connect(this.bus); o.start(); E.n.push(o); return { o, g }; }; E.wh = osc(1); E.wh2 = osc(1); E.la = osc(1); E.tu = osc(0);
    const tr = c.createBufferSource(), tf = c.createBiquadFilter(), tg = c.createGain(); tr.buffer = this.noise; tr.loop = true; tf.type = 'bandpass'; tf.Q.value = 5; tg.gain.value = 0; tr.connect(tf); tf.connect(tg); tg.connect(this.bus); tr.start(); E.n.push(tr); E.tn = { f: tf, g: tg };
  }
  stopEngine() { this.want = null; if (this.rv) { const w = this.wantR; this.rivals([]); this.wantR = w; } if (this.eng) { for (const s of this.eng.n) try { s.stop(); } catch (e) {} this.eng.m.stop(); this.eng = null; } }
  hush() { if (this.bus) { this.bus.gain._x = undefined; this.set(this.bus.gain, 0, 0.06); } try { window.speechSynthesis?.cancel(); } catch (e) {} this.duck = 1; }
  /* Einzelklang aus Aufnahme */
  play(k, o = {}) { const c = this.ctx, b = typeof k === 'string' ? this.buf[k] : k; if (!c || !b || !this.on) return; const s = c.createBufferSource(), g = c.createGain(), t = c.currentTime + (o.at || 0); s.buffer = b; s.playbackRate.value = o.r || 1; s.start(t); let x = s; if (o.lp || o.hp) { const f = c.createBiquadFilter(); f.type = o.lp ? 'lowpass' : 'highpass'; f.frequency.value = o.lp || o.hp; x.connect(f); x = f; } x.connect(g); g.gain.setValueAtTime(o.g ?? 0.5, t); if (o.d) { g.gain.setTargetAtTime(0, t + o.d * 0.6, o.d * 0.15); s.stop(t + o.d * 1.6); } let y = g; if (o.pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(o.pan, -1, 1); g.connect(p); y = p; } y.connect(this.fx); if (o.rev) { const q = c.createGain(); q.gain.value = o.rev; y.connect(q); q.connect(this.rev); } }
  burst(o) { const c = this.ctx; if (!c || !this.on) return; const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + (o.at || 0); s.buffer = this.noise; s.playbackRate.value = o.r || 1; f.type = o.type || 'lowpass'; f.frequency.setValueAtTime(o.f, t); if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + o.d); f.Q.value = o.q || 0.7; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.g, t + (o.a || 0.003)); g.gain.exponentialRampToValueAtTime(0.0008, t + o.d); s.connect(f); f.connect(g); g.connect(this.fx); s.start(t, Math.random() * 2); s.stop(t + o.d + 0.05); }
  ping(f, d, g, type = 'sine', at = 0) { const c = this.ctx; if (!c || !this.on) return; const o = c.createOscillator(), a = c.createGain(), t = c.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.004); a.gain.exponentialRampToValueAtTime(0.0006, t + d); o.connect(a); a.connect(this.fx); o.start(t); o.stop(t + d + 0.02); }
  bums(f, d, g, at = 0) { const c = this.ctx; if (!c || !this.on) return; const o = c.createOscillator(), a = c.createGain(), t = c.currentTime + at; o.frequency.setValueAtTime(f * 1.7, t); o.frequency.exponentialRampToValueAtTime(f * 0.7, t + d); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.004); a.gain.exponentialRampToValueAtTime(0.0008, t + d); o.connect(a); a.connect(this.fx); o.start(t); o.stop(t + d + 0.02); }
  /* Aufprall: Blech aus Aufnahmen, dazu Masse, Splitter und Glas */
  crash(dv, hard, kind) {
    const c = this.ctx; if (!c || !this.on) return; if (c.currentTime < (this.ct || 0) && dv < (this.cd || 0) * 1.5) return; this.ct = c.currentTime + 0.10 + 0.03 * Math.min(4, dv); this.cd = dv; const k = sat(dv / 9), r = Math.random; this.bums(62, 0.16 + 0.22 * k, 0.25 + 0.75 * k); if (kind === 'heu') { this.burst({ f: 1100, f2: 220, d: 0.3, g: 0.35 + 0.3 * k }); this.play('kies', { g: 0.35, d: 0.22, lp: 2500 }); return; }
    if (hard < 0.3) { this.play('haube', { r: 0.6 + r() * 0.12, g: 0.25 + 0.7 * k, lp: 420 + 900 * k }); return; }
    this.play('blech' + (1 + Math.floor(r() * 4)), { r: 1.18 - 0.4 * k + r() * 0.14, g: 0.22 + 0.75 * k, rev: 0.2 }); if (k > 0.22) this.play('haube', { r: 0.8 + r() * 0.25, g: 0.25 + 0.7 * k, at: 0.012, rev: 0.25 }); if (k > 0.35) { this.play('blech' + (1 + Math.floor(r() * 4)), { r: 0.62 + r() * 0.2, g: 0.7 * k, at: 0.03 + r() * 0.03 }); this.burst({ type: 'bandpass', f: 2200, f2: 700, q: 0.6, d: 0.22 + 0.35 * k, g: 0.35 * k }); }
    for (let i = 0; i < 2 + 7 * k; i++) this.play('stein', { r: 0.35 + r() * 1.3, g: 0.10 + 0.25 * k * r(), at: 0.05 + r() * (0.25 + 0.5 * k) }); if (k > 0.45) for (let i = 0; i < 12; i++) this.play('stein', { r: 2.2 + r() * 2.2, g: 0.10 * k, at: 0.03 + r() * 0.45, hp: 3000 });
  }
  pop(k = 1) { if (this.knaelle) this.play(this.knaelle[Math.floor(Math.random() * 4)], { r: 0.85 + Math.random() * 0.4, g: 0.55 * k * (0.6 + Math.random() * 0.5), rev: 0.5 * k }); }
  shift() { this.play('blech3', { r: 2.5 + Math.random() * 0.4, g: 0.13, d: 0.07, lp: 3800 }); this.bums(120, 0.06, 0.16); this.play('stein', { r: 0.7, g: 0.12, at: 0.035 }); }
  grind() { for (let i = 0; i < 9; i++) this.play('stein', { r: 0.8 + (i % 2) * 0.25 + Math.random() * 0.1, g: 0.30, at: i * 0.024 }); this.burst({ type: 'bandpass', f: 1700, q: 4, d: 0.24, g: 0.35 }); }
  beep(hi) { this.ping(hi ? 1240 : 620, hi ? 0.55 : 0.16, 0.16, 'square'); }
  click() { this.ping(660, 0.035, 0.05, 'square'); this.ping(990, 0.05, 0.04, 'square', 0.03); }
  /* Donner: nah knallt er hell, fern rollt er dumpf */
  thunder(v) { const n = v > 0.62; this.play(n ? 'donner1' : 'donner2', { r: 0.86 + Math.random() * 0.22, g: 0.35 + 0.85 * v, lp: 260 + 11000 * Math.pow(sat((v - 0.3) / 0.7), 2.2), pan: Math.random() * 1.2 - 0.6, rev: 0.25 }); if (n) this.bums(38, 1.4, 0.45 * v, 0.02); }
  hupe(g, pan) { const c = this.ctx; if (!c || !this.on) return; const t = c.currentTime, d = 0.25 + Math.random() * 0.7, a = c.createGain(), f = c.createBiquadFilter(), p = 0.92 + Math.random() * 0.2; f.type = 'lowpass'; f.frequency.value = 2600; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.03); a.gain.setValueAtTime(g, t + d); a.gain.linearRampToValueAtTime(0, t + d + 0.07); for (const q of [392, 494, 588]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(q * p * 0.94, t); o.frequency.linearRampToValueAtTime(q * p, t + 0.06); o.connect(f); o.start(t); o.stop(t + d + 0.1); } f.connect(a); let y = a; if (c.createStereoPanner) { const s = c.createStereoPanner(); s.pan.value = clamp(pan, -0.9, 0.9); a.connect(s); y = s; } y.connect(this.fx); const q = c.createGain(); q.gain.value = 0.5; y.connect(q); q.connect(this.rev); }
  /* Publikum in der Nähe: Jubel und Fanfaren */
  crowd(d, pan, dt, inside) { const L = this.L; if (!L || !this.on) return; const g = 1 / (1 + Math.pow(d / 13, 2)); this.set(L.jubel.g.gain, g > 0.012 ? g * (inside ? 0.20 : 0.42) : 0, 0.15); this.set(L.jubel.fl.frequency, inside ? 1700 : clamp(9000 - d * 90, 1200, 9000), 0.2); this.hu = (this.hu ?? 3) - dt; if (this.hu < 0) { this.hu = 1.8 + Math.random() * 5; if (d < 75) this.hupe(0.10 / (1 + d * 0.05) * (inside ? 0.5 : 1), pan); } }
  /* Motoren der Gegner, laut nach Entfernung */
  rivals(specs) { if (this.rv) for (const r of this.rv) { r.m.stop(); r.p.disconnect(); } this.rv = null; this.wantR = specs.length ? specs : null; if (this.L) this.set(this.L.feld.g.gain, 0, 0.1); if (!this.ctx || !this.bank || !specs.length) return; const c = this.ctx; this.rv = specs.map(sp => { const m = new Motor(this, sp, true), p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(), q = c.createGain(); q.gain.value = 0.35; m.out.connect(p); p.connect(this.bus); p.connect(q); q.connect(this.rev); return { m, p, sp, ld: null }; }); }
  field(l, dt, inside) {
    if (!this.rv && this.bank && l.length) this.rivals(l.map(q => q.v.spec)); if (!this.rv || !this.on) return; let best = 1e9, bs = 0;
    l.forEach((q, i) => { const r = this.rv[i]; if (!r) return; const v = q.v, vr = r.ld == null ? 0 : (r.ld - q.d) / Math.max(dt, 0.005); r.ld = q.d; r.dv = lerp(r.dv || 0, clamp(vr, -60, 60), 0.2); const k = v.rpm / v.spec.red, g = q.d > 260 ? 0 : 0.95 / (1 + Math.pow(q.d / 8, 1.7)) * (0.45 + 0.55 * k) * (0.55 + 0.45 * v.thr) * (inside ? 0.62 : 1); r.m.set(v.rpm, sat(v.thr), { g, lp: clamp((inside ? 3200 : 8500) * Math.exp(-q.d / 110), 350, 9000), dop: 1 + r.dv / 340 }); if (r.p.pan) this.set(r.p.pan, clamp(q.pan, -0.85, 0.85), 0.05); if (q.d < best) { best = q.d; bs = Math.hypot(v.v[0], v.v[2]); } });
    if (this.L) this.set(this.L.feld.g.gain, 0.5 / (1 + Math.pow(best / 6, 2)) * sat(bs / 22) * (inside ? 0.4 : 1), 0.06);
  }
  update(v, cam, dt, wx, o = {}) {
    const c = this.ctx, E = this.eng, L = this.L; if (!c || !this.on) return; if (!E || !L) { if (this.bank && !E) this.engine(v.spec); return; } const S = E.spec, T = E.m.T, k = v.rpm / S.red, D = v.dmg.p, sp = Math.hypot(v.v[0], v.v[2]), set = (p, x, tc) => this.set(p, x, tc), r = Math.random, W = wx.s, in_ = cam === 'cockpit', hood = cam === 'haube', tv = cam === 'tv', d = tv ? o.d || 0 : 0, far = 1 / (1 + Math.pow(d / 11, 1.5)); set(this.bus.gain, this.duck, 0.08);
    /* Motor: Last, Begrenzer, Aussetzer bei Schaden */
    let load = v.cut > 0 || v.shiftT > 0 ? 0 : v.thr; if (D.motor > 0.3 && Math.sin(v.t * 37) + Math.sin(v.t * 23.3) > 1.75 - D.motor * 1.2) load = 0; const wob = 1 + (k < 0.2 ? Math.sin(v.t * 9.1) * 0.012 + Math.sin(v.t * 14.7) * 0.008 : 0) + (D.motor > 0.3 ? Math.sin(v.t * 53) * 0.016 * D.motor : 0); let dop = 1; if (tv) { const vr = E.ld == null ? 0 : (E.ld - d) / Math.max(dt, 0.005); E.ld = d; E.dv = lerp(E.dv || 0, clamp(vr, -60, 60), 0.25); dop = 1 + E.dv / 340; } else E.ld = null;
    const loud = 1 + 0.6 * D.auspuff; E.m.set(v.rpm * wob, sat(load), { g: (0.30 + 0.44 * k + 0.16 * load) * loud * (in_ ? 0.74 : 1) * (tv ? 1.25 * far : 1), lp: tv ? clamp(11000 * Math.exp(-d / 95), 500, 11000) : in_ ? 1500 + 2500 * k * (0.4 + 0.6 * load) + D.auspuff * 2500 : hood ? 4200 + 3500 * k : 6200 + 4500 * k, dop }); set(E.send.gain, in_ ? 0.05 : tv ? 0.45 : 0.22, 0.2);
    /* gerade verzahntes Getriebe und Differenzial */
    const om = Math.abs(v.wh[2].om + v.wh[0].om) / 2, wf = om / 6.283 * 4.4 * (11 + v.gear * 2.3), wg = S.sound.whine * (in_ ? 0.052 : hood ? 0.026 : 0.012) * sat(sp / 7) * (0.35 + 0.65 * load + 0.25 * (1 - load) * k) * far; set(E.wh.o.frequency, clamp(wf * (1 + 0.004 * Math.sin(v.t * 31)), 20, 7000), 0.02); set(E.wh.g.gain, wg, 0.05); set(E.wh2.o.frequency, clamp(wf * 0.413, 20, 7000), 0.02); set(E.wh2.g.gain, wg * 0.6, 0.05); set(E.la.o.frequency, clamp(v.rpm / 60 * 9.2, 40, 7000), 0.02); set(E.la.g.gain, T.lader ? (in_ ? 0.034 : 0.022) * (0.25 + 0.75 * load) * k * far : 0, 0.05);
    /* Turbolader: Pfeifen, Abblasen, Umluftknallen */
    const tb = S.sound.turbo; if (tb) { const b = v.boost, tf = 1500 + 6200 * b * (0.55 + 0.45 * k); set(E.tu.o.frequency, tf, 0.06); set(E.tu.g.gain, 0.011 * tb * b * b * (0.3 + 0.7 * load) * far, 0.05); set(E.tn.f.frequency, tf, 0.06); set(E.tn.g.gain, 0.05 * tb * b * b * (0.2 + 0.8 * load) * (in_ ? 1.3 : 0.8) * far, 0.05); if (E.lastT > 0.6 && v.thr < 0.35 && b > 0.45 && c.currentTime > (E.bo || 0)) { E.bo = c.currentTime + 0.5; const n = 5 + Math.floor(b * 5); for (let i = 0; i < n; i++) this.burst({ type: 'bandpass', f: (3100 - i * 190) * (0.9 + r() * 0.2), f2: 1300, q: 1.1, d: 0.045 + 0.02 * r(), a: 0.008, g: 0.30 * b * tb * (1 - i / (n + 2)) * far * (in_ ? 1.1 : 0.8), at: i * (0.036 + i * 0.0025) }); } }
    /* Knallen im Schub */
    if (E.lastT > 0.55 && v.thr < 0.3 && k > 0.55) E.bang = (0.35 + 0.65 * r()) * T.knall * (tb ? 1.1 : 0.7); if (v.thr > 0.5) E.bang = 0; if (E.bang > 0) { E.bang -= dt; E.kt -= dt; if (E.kt <= 0) { E.kt = (tb ? 0.05 : 0.08) + r() * r() * 0.22; this.pop((0.18 + 0.55 * r() * r()) * T.knall * (in_ ? 0.5 : 0.9) * far); } } E.lastT = v.thr;
    /* Räder: Rollen, Rutschen, Untergrund */
    let slip = 0, loose = 0, off = 0, on = 0, ford = 0, tar = 0; for (const w of v.wh) if (w.on) { on++; slip += Math.min(12, w.slipV || 0); loose += w.surf.loose; off += w.surf.off || 0; ford = Math.max(ford, w.surf.ford); tar += (1 - w.surf.loose) * sat((w.slip - 0.9) / 1.4) * sat(sp / 5 + (w.slipV || 0) / 8); } if (on) { slip /= on; loose /= on; off /= on; } const air = on ? 1 : 0, sn = wx.st.theme === 'schnee' ? 1 : 0, roll = sat(sp / 30), sl = sat(slip / 8), wet = wx.st.wet || 0, i1 = in_ ? 1 : 0, A = air * far, tL = tv ? clamp(9000 * Math.exp(-d / 60), 600, 9000) : in_ ? 2600 : 9000;
    const gr = loose * (1 - sn) * (1 - off * 0.75); set(L.kies.g.gain, A * gr * Math.pow(roll, 0.8) * (in_ ? 0.10 : 0.60), 0.05); set(L.kies.s.playbackRate, 0.62 + sp / 42 * 0.75, 0.08); set(L.kies.fl.frequency, tL, 0.1); set(L.kiesin.g.gain, i1 * air * gr * Math.pow(roll, 0.7) * 0.72, 0.05); set(L.kiesin.s.playbackRate, 0.70 + sp / 42 * 0.6, 0.08); set(L.spritz.g.gain, A * loose * (1 - sn) * sl * (in_ ? 0.34 : 0.50), 0.035); set(L.spritz.s.playbackRate, 0.55 + sl * 0.6, 0.06); set(L.spritz.fl.frequency, in_ ? 2400 : tL, 0.1);
    set(L.gras.g.gain, A * loose * (1 - sn) * off * (0.65 * roll + 0.35 * sl), 0.06); set(L.gras.s.playbackRate, 0.45 + sp / 60, 0.08); set(L.schnee.g.gain, A * sn * loose * (roll * 0.55 + off * roll * 0.4) * (in_ ? 0.7 : 1), 0.06); set(L.schnee.s.playbackRate, 0.6 + sp / 45, 0.08); set(L.schnee.fl.frequency, in_ ? 2600 : tL, 0.1); set(L.eis.g.gain, A * sn * loose * sl * (in_ ? 0.40 : 0.62), 0.04); set(L.eis.s.playbackRate, 0.55 + sl * 0.5, 0.06); set(L.eis.fl.frequency, in_ ? 2600 : tL, 0.1);
    set(this.rumble.g.gain, A * (0.16 + 0.34 * loose) * roll * (in_ ? 1.35 : 0.8), 0.05); const jit = 1 + 0.05 * Math.sin(v.t * 23) + 0.04 * Math.sin(v.t * 37.7), sf = (560 + 26 * slip + 6 * sp) * jit; set(this.skid.g.gain, A * tar / 4 * 1.7, 0.03); set(this.skid.fl.frequency, sf, 0.02); set(this.skid2.g.gain, A * tar / 4 * 1.0, 0.03); set(this.skid2.fl.frequency, sf * 2.03, 0.02);
    const drag = v.dmg.wheelOff.some(Boolean) || v.dmg.tyre.some(q => q >= 1) ? 0.30 * sat(sp / 10) : 0; set(this.scr.g.gain, (v.scrape * 0.55 + drag) * far, 0.03); set(this.scr2.g.gain, (v.scrape * 0.9 + drag * 1.4) * far, 0.03); set(this.scr2.fl.frequency, 700 + 300 * Math.sin(v.t * 17) + sp * 8, 0.03);
    if (loose * (1 - sn) > 0.4 && sp > 8 && air && r() < dt * (sp * 0.35 + slip * 2.2)) this.play('stein', { r: 0.55 + r() * 1.5, g: (0.03 + 0.12 * r() * r()) * (in_ ? 1.5 : 0.7) * far * loose, lp: in_ ? 3200 : 0, pan: r() * 1.4 - 0.7 });
    /* Fahrwerk schlägt durch */
    E.kt2 = (E.kt2 || 0) - dt; for (let i = 0; i < 4; i++) { const q = v.wh[i].comp, vc = (q - E.k[i]) / Math.max(dt, 0.004); E.k[i] = q; if (vc > 1.15 && E.kt2 <= 0 && sp > 2 && !tv) { E.kt2 = 0.07; const g = sat((vc - 1.0) / 3); this.bums(58 + r() * 14, 0.09 + 0.05 * g, (0.10 + 0.38 * g) * (in_ ? 1 : 0.5)); this.play('haube', { r: 0.75 + r() * 0.2, g: (0.05 + 0.25 * g) * (in_ ? 1 : 0.35), lp: 520, d: 0.2, pan: i % 2 ? 0.3 : -0.3 }); } }
    /* Wasser: Furt, nasse Fahrbahn, Gischt */
    if (ford > 0.3 && !(E.fo > 0.3) && sp > 4) this.play('platsch', { r: 0.8 + r() * 0.3, g: (0.35 + 0.5 * sat(sp / 25)) * far, lp: in_ ? 2600 : 0, rev: 0.15 }); E.fo = ford; set(L.gischt.g.gain, A * (ford * sat(sp / 6) * 0.9 + wet * (1 - sn) * Math.pow(roll, 1.3) * 0.30) * (in_ ? 0.7 : 1), 0.05); set(this.zisch.g.gain, A * wet * (1 - sn) * roll * (in_ ? 0.02 : 0.055), 0.08);
    /* Wetter */
    const gu = wx.gust, ro = Math.sqrt(sat(W.rain)); set(L.regen.g.gain, ro * (in_ ? 0.14 : 0.52), 0.3); set(L.regen.fl.frequency, in_ ? 1800 : 12000, 0.3); set(L.regenin.g.gain, i1 * ro * 0.42, 0.3); set(L.tropfen.g.gain, (in_ ? 0.62 : hood ? 0.20 : 0.05) * ro * (0.7 + 0.5 * roll), 0.2); set(L.tropfen.s.playbackRate, 0.9 + 0.35 * roll, 0.2);
    set(L.sturm.g.gain, Math.pow(sat(gu), 1.2) * (in_ ? 0.24 : 0.55) + W.storm * 0.04, 0.25); set(L.sturm.s.playbackRate, 0.8 + 0.35 * gu, 0.3); set(L.sturm.fl.frequency, (in_ ? 500 : 900) + 2600 * gu, 0.3); set(L.heul.g.gain, Math.pow(sat((gu - 0.25) / 0.9), 1.5) * (0.5 + W.snow * 0.9) * (in_ ? 0.7 : 0.55), 0.3); set(L.heul.fl.frequency, 340 + 620 * gu + 60 * Math.sin(v.t * 0.7), 0.35); const fw = tv ? 0 : sat((sp - 7) / 40); set(this.wind.g.gain, fw * fw * (in_ ? 0.24 : 0.34) + gu * 0.05, 0.12); set(this.wind.fl.frequency, 260 + sp * 16 + gu * 240, 0.15);
    /* Scheibenwischer im Takt der Wischer im Cockpit */
    if (in_ && o.wipe != null && Math.max(W.rain, W.snow * 0.8) > 0.05) { const h = Math.floor(o.wipe / 0.575 + 0.18); if (h !== E.wt) { E.wt = h; this.play('wisch', { r: 0.95 + (h % 2) * 0.12, g: 0.34, d: 0.5, pan: h % 2 ? 0.25 : -0.25 }); } }
  }
  say(t, now) {
    if (!this.voice || !this.on) return; const s = window.speechSynthesis; if (!s) return;
    try { if (now) s.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'de-DE'; u.rate = 1.32; u.pitch = 0.95; u.volume = 1; if (!this.vo) { const l = s.getVoices().filter(v => /^de/i.test(v.lang)); this.vo = l.find(v => v.localService) || l[0] || null; } if (this.vo) u.voice = this.vo; u.onstart = () => { this.duck = 0.68; clearTimeout(this.dt); this.dt = setTimeout(() => { this.duck = 1; }, 4000); }; u.onend = u.onerror = () => { if (!s.speaking && !s.pending) this.duck = 1; }; s.speak(u); } catch (e) {}
  }
}
