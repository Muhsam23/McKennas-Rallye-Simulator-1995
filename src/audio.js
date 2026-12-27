import { rng, clamp, lerp, sat, smooth, HANDY } from './util.js';
import klangUrl from './klang.mp3';
import KLANG_LAGE from './klang.json';
import MOTOREN from './motoren.json';
import { ALLTAG_TON } from './alltag.js';

/* Motorklang je Auto: Aufnahme, Klanglage (unter 1 heller, über 1 dunkler), Klangfarbe (Frequenz, Güte, dB), Schubknallen */
const TON = {
  ...ALLTAG_TON,
  tarvas:    { b: 'boxer', v: 1, eq: [[210, 0.8, 2]], knall: 0.6 },
  lumikko:   { b: 'turbo', v: 1.08, eq: [[330, 0.8, 2]], knall: 0.7 },
  cicala:    { b: 'rallye', v: 0.96, eq: [[950, 0.7, 2.5]], knall: 0.2 },
  skarv:     { b: 'bmc', v: 0.88, eq: [[420, 0.8, 2]], knall: 0.2 },
  tatzel:    { b: 'turbo', v: 0.92, eq: [[620, 0.8, 2.5]], knall: 0.7 },
  shrew:     { b: 'bmc', v: 1, eq: [[520, 0.9, 2.5]], knall: 0.25 },
  belette:   { b: 'renault', v: 1, eq: [[700, 0.8, 2]], knall: 0.35 },
  calabrone: { b: 'v6', v: 1, eq: [[480, 0.8, 1.5]], knall: 0.35 },
  stoat:     { b: 'rallye', v: 1.06, eq: [[560, 0.8, 2]], knall: 0.35 },
  luchs:     { b: 'fuenf', v: 1, eq: [[380, 0.8, 3]], knall: 0.7 },
  faina:     { b: 'renault', v: 1.12, eq: [[360, 0.8, 2.5]], knall: 0.3, lader: 1 },
  otter:     { b: 'sechs', v: 1, eq: [[600, 0.8, 2]], knall: 0.35 },
  badger:    { b: 'v6', v: 0.9, eq: [[900, 0.8, 2]], knall: 0.45 },
};
const tonOf = s => TON[s.id] || { b: { 5: 'fuenf', 6: 'v6' }[s.sound.cyl] || 'turbo', v: 1, eq: [], knall: 0.3 };
const nav = typeof navigator === 'undefined' ? {} : navigator, IOS = /iP(hone|ad|od)/.test(nav.userAgent || '') || nav.platform === 'MacIntel' && nav.maxTouchPoints > 1;

/* Aufnahmen einmal entpacken, unabhängig vom späteren Tonkontext */
let proben = null;
function entpacken(live) {
  if (proben) return proben;
  const s = atob(klangUrl.slice(klangUrl.indexOf(',') + 1)),
    u = new Uint8Array(s.length);
  for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i);
  let O = window.OfflineAudioContext || window.webkitOfflineAudioContext,
    c;
  try {
    c = new O(1, 8, 32e3);
  } catch {
    c = new O(1, 8, 44100);
  }
  proben = (q =>
    new Promise((ok, no) => {
      const p = q.decodeAudioData(u.slice().buffer, ok, no);
      if (p && p.catch) {
        p.catch(no);
      }
    }))(live || c)
    .then(b => {
      let x = b.getChannelData(0),
        sr = b.sampleRate,
        q = sr / 32e3,
        m = 0,
        mx = 0;
      for (let i = 0; i < sr * 0.24; i++)
        if (Math.abs(x[i]) > mx) {
          mx = Math.abs(x[i]);
          m = i;
        }
      const off = m - 0.12 * sr,
        R = {};
      for (const k in KLANG_LAGE) {
        const [t, d, l] = KLANG_LAGE[k],
          a = Math.round(off + t * q),
          n = Math.round(d * q),
          y = new Float32Array(n);
        for (let i = 0; i < n; i++) y[i] = x[a + i] || 0;
        if (l) {
          const f = Math.floor(0.03 * sr);
          for (let i = 0; i < f; i++) {
            const w = i / f;
            y[i] = y[i] * w + (x[a + n + i] || 0) * (1 - w);
          }
        }
        R[k] = { y, sr, l };
      }
      return R;
    })
    .catch(e => {
      throw ((proben = null), e);
    });
  return proben;
}

/* Alle Drehzahlstufen eines Motors liegen als Kanäle in einem Puffer: gleich viele Arbeitsspiele, gleiche Phase.
   So laufen sie immer im Gleichschritt und schweben beim Überblenden nicht gegeneinander. */
const SPIELE = 64, LANG = HANDY ? 64000 : 96000;
function motorPuffer(c, P, b) {
  const st = ['on', 'off'].flatMap(a => MOTOREN[b][a].map(([r, cyc, g], i) => ({ a, r, lr: Math.log2(r), g, cyc, y: P[`${b}.${a}${i}`].y }))),
    buf = c.createBuffer(st.length, LANG, c.sampleRate);
  st.forEach((q, k) => {
    const d = buf.getChannelData(k), y = q.y, n = y.length, h = (n * SPIELE) / q.cyc / LANG, m = Math.ceil(h);
    for (let i = 0; i < LANG; i++) {
      let s = 0;
      for (let j = 0; j < m; j++) { const p = (i * h + (j * h) / m) % n, e = p | 0; s += y[e] + (y[e + 1 < n ? e + 1 : 0] - y[e]) * (p - e); }
      d[i] = s / m;
    }
    delete q.y;
  });
  return { buf, st };
}
/* Ein Motor: Aufnahmen unter Last und im Schub, nach Drehzahl und Last stufenlos überblendet */
class Motor {
  constructor(S2, spec, fern) {
    const c = S2.ctx, T = (this.T = tonOf(spec)), g = v => { const q = c.createGain(); q.gain.value = v; return q; }, B = S2.motor(T.b);
    this.S = S2; this.spec = spec; this.fern = fern; this.out = g(0); this.ls = 0; this.R = spec.idle || 1000;
    this.f = LANG / (120 * SPIELE * c.sampleRate);
    const s = (this.s = c.createBufferSource()), sp = c.createChannelSplitter(B.st.length), sum = g(1);
    s.buffer = B.buf; s.loop = true; s.playbackRate.value = this.R * this.f; s.connect(sp);
    this.L = B.st.map((q, i) => { const v = g(0); sp.connect(v, i); v.connect(sum); return { a: q.a, lr: q.lr, g: q.g, v }; });
    this.on = this.L.filter(q => q.a === 'on'); this.off = this.L.filter(q => q.a === 'off');
    let x = sum;
    for (const [f, q, d] of T.eq) { const e = c.createBiquadFilter(); e.type = 'peaking'; e.frequency.value = f; e.Q.value = q; e.gain.value = d; x.connect(e); x = e; }
    this.lp = c.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 1500; this.lp.Q.value = 0.5; x.connect(this.lp); this.lp.connect(this.out);
    s.start(c.currentTime + 0.01, Math.random() * B.buf.duration);
  }
  stufen(l, x, a, tc) { let j = 0; const n = l.length; while (j < n - 2 && x > l[j + 1].lr) j++; const u = smooth(0, 1, clamp((x - l[j].lr) / (l[j + 1].lr - l[j].lr), 0, 1)); for (let i = 0; i < n; i++) this.S.set(l[i].v.gain, i === j ? a * (1 - u) * l[i].g : i === j + 1 ? a * u * l[i].g : 0, tc); }
  /* o: g Lautstärke, lp Tiefpass bei Volllast, dop Doppler, dt Bildzeit */
  set(rpm, last, o) {
    /* Schwungmasse: auch bei blockierten Rädern fällt die Drehzahl nicht schlagartig */
    const S2 = this.S, t = S2.ctx.currentTime, tot = rpm < 200, h = o.dt || 0.016, z = clamp(rpm, 550, 9800), R = (this.n = this.n == null ? z : clamp(z, this.n - 9000 * h, this.n + 16000 * h)), P = R * (o.dop || 1), tc = this.fern ? 0.06 : 0.028;
    if (Math.abs(P - this.R) > P * 3e-4) { this.R = P; this.s.playbackRate.setTargetAtTime(P * this.f, t, tc); }
    this.ls += (sat(last) - this.ls) * (1 - Math.exp(-h / (last > this.ls ? 0.06 : 0.1)));
    const L = this.ls, k = sat(R / this.spec.red), x = Math.log2(R * this.T.v);
    this.stufen(this.on, x, L, tc); this.stufen(this.off, x, 1 - L, tc);
    S2.set(this.lp.frequency, o.lp * (0.5 + 0.5 * L), 0.05);
    S2.set(this.out.gain, tot ? 0 : o.g * (0.4 + 0.6 * L) * (0.38 + 0.62 * k), 0.035);
  }
  stop(sanft) { const t = this.S.ctx.currentTime; try { this.s.stop(t + (sanft ? 0.5 : 0)); } catch (e) {} if (sanft) { this.out.gain._x = undefined; this.S.set(this.out.gain, 0, 0.09); this.s.onended = () => { this.out.disconnect(); sanft(); }; } else this.out.disconnect(); }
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
  neu() { const w = this.want, r = this.wantR, c = this.ctx; try { c.close()?.catch?.(() => {}); } catch (e) {} this.ctx = null; this.eng = this.rv = this.bank = this.L = null; this.buf = {}; this.frei = this.tot = false; this.lz = 0; this.want = w; this.wantR = r; }
  /* je Bild: läuft die Tonuhr wirklich */
  wache(dt) { const c = this.ctx; if (!c) { this.stumm = this.on; return; } if (c.state === 'running') { if (c.currentTime === this.lt) { this.lz += dt; if (this.lz > 1.5) this.tot = true; } else { this.lz = 0; this.tot = false; } this.lt = c.currentTime; } this.stumm = this.on && (c.state !== 'running' || this.tot); }
  zustand() { const c = this.ctx; return !this.on ? 'Ton ist aus' : !c ? 'Browser gibt keinen Ton frei' : this.tot ? 'hängt, noch einmal antippen' : c.state !== 'running' ? 'noch gesperrt, noch einmal antippen' : !this.bank ? 'Aufnahmen laden noch' : 'läuft'; }
  probe() { this.wecken(); this.beep(true); this.play('donner1', { g: 0.8, d: 2.2 }); this.play('blech1', { g: 0.6, at: 0.5 }); this.play('jubel', { g: 0.5, d: 2, at: 0.9 }); }
  load() { return entpacken().catch(() => null); }
  init(given) {
    if (this.ctx) {
      if (this.ctx.state !== 'running' && this.ctx.state !== 'closed' && this.ctx.resume) {
        this.ctx.resume()?.catch?.(() => {});
      }
      return;
    }
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A && !given) return;
    try {
      this.ctx = given || new A({ latencyHint: 'interactive' });
    } catch {
      return;
    }
    const c = this.ctx,
      g = (v, to) => {
        const q = c.createGain();
        q.gain.value = v;
        if (to) {
          q.connect(to);
        }
        return q;
      },
      cl = c.createWaveShaper();
    cl.curve = this.kurve(1, 1);
    cl.connect(c.destination);
    const cp = c.createDynamicsCompressor();
    cp.threshold.value = -12;
    cp.knee.value = 10;
    cp.ratio.value = 2.2;
    cp.attack.value = 0.012;
    cp.release.value = 0.28;
    const mk2 = g(0.72, cl);
    cp.connect(mk2);
    this.master = g(this.on ? this.vol : 0, cp);
    this.bus = g(0, this.master);
    this.fx = g(1, this.master);
    const sr = c.sampleRate,
      n = Math.floor(sr * (HANDY ? 0.6 : 1.1)),
      ir = c.createBuffer(2, n, sr),
      R = rng(9);
    for (let ch = 0; ch < 2; ch++) {
      let d2 = ir.getChannelData(ch),
        lp = 0;
      for (let i = 0; i < n; i++) {
        const t = i / sr,
          k = lerp(0.55, 0.1, sat(t / 0.8));
        lp += (R() * 2 - 1 - lp) * k;
        d2[i] = lp * Math.exp(-t * 5.2) * smooth(0.012, 0.06, t);
      }
      for (let q = 0; q < 9; q++) {
        const i = Math.floor((0.018 + R() * 0.16) * sr);
        d2[i] += (R() - 0.5) * 1.1;
      }
    }
    const cv2 = c.createConvolver();
    cv2.buffer = ir;
    this.rev = g(1, cv2);
    cv2.connect(g(0.55, this.master));
    const N = sr * 3,
      b = (this.noise = c.createBuffer(1, N, sr)),
      d = b.getChannelData(0);
    for (let i = 0; i < N; i++) d[i] = R() * 2 - 1;
    const loop2 = (type, f, q) => {
      const s = c.createBufferSource();
      s.buffer = b;
      s.loop = true;
      const fl = c.createBiquadFilter();
      fl.type = type;
      fl.frequency.value = f;
      fl.Q.value = q;
      const gg = g(0, this.bus);
      s.connect(fl);
      fl.connect(gg);
      s.start(0, R() * 3);
      return { s, fl, g: gg };
    };
    this.rumble = loop2('lowpass', 130, 0.7);
    this.wind = loop2('bandpass', 420, 0.4);
    this.zisch = loop2('bandpass', 5200, 0.5);
    const da = P => {
      if (this.ctx === c) {
        this.bereit(P);
      }
    };
    entpacken()
      .then(da)
      .catch(() =>
        entpacken(c)
          .then(da)
          .catch(() => {}),
      );
  }
  /* Aufnahmen in Tonpuffer übernehmen und Schleifen starten */
  bereit(P) {
    const c = this.ctx;
    const ab = k => {
      const { y, sr } = P[k],
        b = c.createBuffer(1, y.length, sr);
      b.getChannelData(0).set(y);
      return b;
    };
    this.bank = {};
    this.motor = b => (this.bank[b] = this.bank[b] || motorPuffer(c, P, b));
    for (const k in P) k.includes('.') || (this.buf[k] = ab(k));
    const lay = (k, type, f, q = 0.5) => {
        const s = c.createBufferSource();
        s.buffer = this.buf[k];
        s.loop = true;
        const fl = c.createBiquadFilter();
        fl.type = type;
        fl.frequency.value = f;
        fl.Q.value = q;
        const g = c.createGain();
        g.gain.value = 0;
        s.connect(fl);
        fl.connect(g);
        g.connect(this.bus);
        s.start(0, Math.random() * s.buffer.duration);
        return { s, fl, g };
      },
      L = (this.L = {
        kies: lay('kies', 'lowpass', 9e3),
        kiesin: lay('kiesin', 'lowpass', 3500),
        spritz: lay('spritz', 'lowpass', 9e3),
        schnee: lay('schnee', 'lowpass', 9e3),
        eis: lay('eis', 'lowpass', 8e3),
        gras: lay('gras', 'lowpass', 5200),
        regen: lay('regen', 'lowpass', 12e3),
        regenin: lay('regenin', 'lowpass', 9e3),
        tropfen: lay('tropfen', 'highpass', 300),
        sturm: lay('sturm', 'lowpass', 3e3),
        heul: lay('sturm', 'bandpass', 620, 7),
        gischt: lay('gischt', 'lowpass', 7e3),
        quietsch: lay('quietsch', 'lowpass', 7e3),
        schleif: lay('schleif', 'lowpass', 8e3),
        kreisch: lay('kreisch', 'lowpass', 7e3),
        turbo: lay('turbo', 'lowpass', 3200),
        jubel: lay('jubel', 'lowpass', 9e3),
        feld: lay('kies', 'lowpass', 3500),
      });
    for (const k in L) L[k].g.gain.value = 0;
    if (this.want) {
      this.engine(this.want);
    }
    if (this.wantR) {
      this.rivals(this.wantR);
    }
  }
  kurve(d, end) { const n = 1025, y = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i / 512 - 1; y[i] = end ? (Math.abs(x) < 0.7 ? x : Math.sign(x) * (0.7 + 0.28 * Math.tanh((Math.abs(x) - 0.7) / 0.28))) : (Math.tanh(x * d + 0.12 * d) - Math.tanh(0.12 * d)) / Math.tanh(d) * 0.72; } return y; }
  setOn(v) { this.on = v; if (this.master) this.master.gain.value = v ? this.vol : 0; if (!v) this.hush(); }
  setVol(v) { this.vol = v; if (this.master && this.on) this.master.gain.value = v; }
  set(p, x, tc = 0.03) { if (p._x !== undefined && Math.abs(p._x - x) < Math.abs(x) * 0.004 + 1e-5) return; p._x = x; p.setTargetAtTime(x, this.ctx.currentTime, tc); }
  /* Motor des eigenen Autos samt Getriebe und Lader */
  engine(spec) {
    if (((this.want = spec), !this.ctx || (this.stopEngine(), (this.want = spec), !this.bank))) return;
    const c = this.ctx,
      E = (this.eng = { spec, n: [], m: new Motor(this, spec), k: [0, 0, 0, 0], kt: 0, lastT: 0, wt: 0 });
    E.m.out.connect(this.bus);
    const se = c.createGain();
    se.gain.value = 0.2;
    E.m.out.connect(se);
    se.connect(this.rev);
    E.send = se;
    const w = c.createPeriodicWave(new Float32Array([0, 0, 0, 0, 0, 0]), new Float32Array([0, 1, 0.42, 0.2, 0.05, 0.08])),
      osc = () => {
        const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
        o.setPeriodicWave(w); f.type = 'lowpass'; f.frequency.value = 1500; g.gain.value = 0;
        o.connect(f); f.connect(g); g.connect(this.bus); o.start(); E.n.push(o);
        return { o, g };
      };
    E.wh = osc();
    E.la = osc();
  }
  stopEngine() { this.want = null; if (this.rv) { const w = this.wantR; this.rivals([]); this.wantR = w; } if (this.eng) { for (const s of this.eng.n) try { s.stop(); } catch (e) {} this.eng.m.stop(); this.eng = null; } }
  hush() { if (this.bus) { this.bus.gain._x = undefined; this.set(this.bus.gain, 0, 0.06); } try { window.speechSynthesis?.cancel(); } catch (e) {} this.duck = 1; }
  /* Einzelklang aus Aufnahme */
  play(k, o = {}) { const c = this.ctx, b = typeof k === 'string' ? this.buf[k] : k; if (!c || !b || !this.on) return; const s = c.createBufferSource(), g = c.createGain(), t = c.currentTime + (o.at || 0); s.buffer = b; s.playbackRate.value = o.r || 1; s.start(t); let x = s; if (o.lp || o.hp) { const f = c.createBiquadFilter(); f.type = o.lp ? 'lowpass' : 'highpass'; f.frequency.value = o.lp || o.hp; x.connect(f); x = f; } x.connect(g); g.gain.setValueAtTime(o.g ?? 0.5, t); if (o.d) { g.gain.setTargetAtTime(0, t + o.d * 0.6, o.d * 0.15); s.stop(t + o.d * 1.6); } let y = g; if (o.pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = clamp(o.pan, -1, 1); g.connect(p); y = p; } y.connect(this.fx); if (o.rev) { const q = c.createGain(); q.gain.value = o.rev; y.connect(q); q.connect(this.rev); } }
  burst(o) { const c = this.ctx; if (!c || !this.on) return; const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + (o.at || 0); s.buffer = this.noise; s.playbackRate.value = o.r || 1; f.type = o.type || 'lowpass'; f.frequency.setValueAtTime(o.f, t); if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + o.d); f.Q.value = o.q || 0.7; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.g, t + (o.a || 0.003)); g.gain.exponentialRampToValueAtTime(0.0008, t + o.d); s.connect(f); f.connect(g); g.connect(this.fx); s.start(t, Math.random() * 2); s.stop(t + o.d + 0.05); }
  ping(f, d, g, type = 'sine', at = 0) { const c = this.ctx; if (!c || !this.on) return; const o = c.createOscillator(), a = c.createGain(), t = c.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.004); a.gain.exponentialRampToValueAtTime(0.0006, t + d); o.connect(a); a.connect(this.fx); o.start(t); o.stop(t + d + 0.02); }
  bums(f, d, g, at = 0) { const c = this.ctx; if (!c || !this.on) return; const o = c.createOscillator(), a = c.createGain(), t = c.currentTime + at; o.frequency.setValueAtTime(f * 1.7, t); o.frequency.exponentialRampToValueAtTime(f * 0.7, t + d); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.004); a.gain.exponentialRampToValueAtTime(0.0008, t + d); o.connect(a); a.connect(this.fx); o.start(t); o.stop(t + d + 0.02); }
  /* Feuer: tiefes Fauchen aus Rauschen, dazu Knistern */
  feuer(k) {
    const c = this.ctx; if (!c || !this.fx || !this.noise) return; let F = this.fe;
    if (!F) { if (k <= 0) return; const s = c.createBufferSource(), a = c.createBiquadFilter(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; s.playbackRate.value = 0.55; a.type = 'lowpass'; a.frequency.value = 420; b.type = 'highpass'; b.frequency.value = 45; g.gain.value = 0; s.connect(a); a.connect(b); b.connect(g); g.connect(this.fx); s.start(); F = this.fe = { a, g, t: 0 }; }
    const on = this.on ? k : 0, t = c.currentTime; this.set(F.g.gain, on * (0.55 + 0.12 * Math.sin(t * 5.1) + 0.1 * Math.sin(t * 11.7)), 0.09); this.set(F.a.frequency, 260 + 420 * k + 90 * Math.sin(t * 3.3), 0.12);
    if (on > 0.02 && t > F.t) { F.t = t + 0.03 + Math.random() * 0.22 / (0.4 + k); this.burst({ type: 'bandpass', f: 900 + Math.random() * 2600, q: 1.6, g: on * (0.05 + 0.22 * Math.random() ** 3), d: 0.012 + Math.random() * 0.035 }); }
  }
  /* Aufprall: Blech aus Aufnahmen, dazu Masse, Splitter und Glas */
  crash(dv, hard, kind) {
    const c = this.ctx;
    if (!c || !this.on || (c.currentTime < (this.ct || 0) && dv < (this.cd || 0) * 1.5)) return;
    this.ct = c.currentTime + 0.1 + 0.03 * Math.min(4, dv);
    this.cd = dv;
    const k = sat(dv / 9),
      r = Math.random;
    if (kind === 'heu') {
      this.play('schlag', { r: 0.7 + r() * 0.2, g: 0.25 + 0.35 * k, lp: 700 });
      this.play('erde', { r: 0.8 + r() * 0.3, g: 0.3 + 0.3 * k, lp: 3500 });
      return;
    }
    if (hard < 0.3) {
      this.play('dumpf', { r: 0.7 + r() * 0.2, g: 0.25 + 0.55 * k, lp: 700 + 1500 * k });
      this.play('erde', { r: 0.75 + r() * 0.4, g: 0.12 + 0.4 * k, at: 0.01, lp: 5e3 });
      return;
    }
    if (k < 0.16) this.play('dumpf', { r: 1 + r() * 0.25, g: 0.2 + 1.6 * k });
    else this.play('blech' + (1 + Math.floor(r() * 4)), { r: 1.12 - 0.25 * k + r() * 0.12, g: 0.25 + 0.55 * k, rev: 0.12 });
    if (k > 0.3) {
      this.play('wumms' + (r() < 0.5 ? 1 : 2), { r: 0.86 + r() * 0.2, g: 0.2 + 0.6 * k, at: 0.01, rev: 0.2 });
    }
    if (k > 0.3) {
      this.play('haube', { r: 0.85 + r() * 0.25, g: 0.5 * k, at: 0.05 + 0.05 * r() });
    }
    if (k > 0.5) {
      this.play('schleif', { r: 0.9 + r() * 0.2, g: 0.4 * k, d: 0.5 + 0.5 * k, at: 0.08 });
    }
    for (let i = 0; i < 2 + 5 * k; i++) this.play('stein', { r: 0.4 + r() * 1.1, g: 0.03 + 0.09 * k * r(), at: 0.08 + r() * (0.25 + 0.5 * k) });
  }
  /* Schubknall aus Aufnahmen, höchstens hin und wieder einer */
  pop(k, spec) { const c = this.ctx; if (!c || c.currentTime < (this.kn || 0)) return; this.kn = c.currentTime + 0.16; if (Math.random() > tonOf(spec).knall) return; this.kn += 0.15 + Math.random() * 0.5; const i = Math.floor(Math.random() * 5); this.play('knall' + i, { r: 0.8 + Math.random() * 0.25, g: 0.3 * k * (0.5 + 0.5 * Math.random()), lp: 3200, rev: 0.2 * k }); }
  shift() {
    this.play(Math.random() < 0.6 ? 'gang1' : 'gang2', { r: 0.92 + Math.random() * 0.16, g: 0.16, lp: 5200 });
  }
  grind() { (this.play("kreisch", { r: 1.25 + Math.random() * 0.2, g: 0.30, d: 0.2 }),
        this.play("gang2", { r: 0.7, g: 0.3 }),
        this.play("gang1", { r: 0.8, g: 0.25, at: 0.09 })); }
  beep(hi) { this.ping(hi ? 1240 : 620, hi ? 0.55 : 0.16, 0.16, 'square'); }
  click() { this.ping(660, 0.035, 0.05, 'square'); this.ping(990, 0.05, 0.04, 'square', 0.03); }
  /* Donner: nah knallt er hell, fern rollt er dumpf */
  thunder(v) { const n = v > 0.62; this.play(n ? 'donner1' : 'donner2', { r: 0.86 + Math.random() * 0.22, g: 0.35 + 0.85 * v, lp: 260 + 11000 * Math.pow(sat((v - 0.3) / 0.7), 2.2), pan: Math.random() * 1.2 - 0.6, rev: 0.25 }); if (n) this.bums(38, 1.4, 0.45 * v, 0.02); }
  hupe(g, pan) { const c = this.ctx; if (!c || !this.on) return; const t = c.currentTime, d = 0.25 + Math.random() * 0.7, a = c.createGain(), f = c.createBiquadFilter(), p = 0.92 + Math.random() * 0.2; f.type = 'lowpass'; f.frequency.value = 2600; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + 0.03); a.gain.setValueAtTime(g, t + d); a.gain.linearRampToValueAtTime(0, t + d + 0.07); for (const q of [392, 494, 588]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(q * p * 0.94, t); o.frequency.linearRampToValueAtTime(q * p, t + 0.06); o.connect(f); o.start(t); o.stop(t + d + 0.1); } f.connect(a); let y = a; if (c.createStereoPanner) { const s = c.createStereoPanner(); s.pan.value = clamp(pan, -0.9, 0.9); a.connect(s); y = s; } y.connect(this.fx); const q = c.createGain(); q.gain.value = 0.5; y.connect(q); q.connect(this.rev); }
  /* Publikum in der Nähe: Jubel und Fanfaren */
  crowd(d, pan, dt, inside) { const L = this.L; if (!L || !this.on) return; const g = 1 / (1 + Math.pow(d / 13, 2)); this.set(L.jubel.g.gain, g > 0.012 ? g * (inside ? 0.20 : 0.42) : 0, 0.15); this.set(L.jubel.fl.frequency, inside ? 1700 : clamp(9000 - d * 90, 1200, 9000), 0.2); this.hu = (this.hu ?? 3) - dt; if (this.hu < 0) { this.hu = 1.8 + Math.random() * 5; if (d < 75) this.hupe(0.10 / (1 + d * 0.05) * (inside ? 0.5 : 1), pan); } }
  /* Motoren der Gegner: nur die nächsten sind zu hören, zusammen immer leiser als der eigene */
  rivals(specs) { for (const r of this.rv || []) if (r.m) this.stumme(r); this.rv = null; this.wantR = specs.length ? specs : null; if (this.L) this.set(this.L.feld.g.gain, 0, 0.1); if (!this.ctx || !this.bank || !specs.length) return; this.rv = specs.map((sp, i) => ({ sp, m: null, v: 1 + (((i * 0.382 + 0.2) % 1) - 0.5) * 0.06 })); }
  stimme(r) { const c = this.ctx, m = (r.m = new Motor(this, r.sp, true)), p = (r.p = c.createStereoPanner ? c.createStereoPanner() : c.createGain()), q = c.createGain(); q.gain.value = 0.18; m.out.connect(p); p.connect(this.bus); p.connect(q); q.connect(this.rev); }
  stumme(r) { const p = r.p; r.m.stop(() => p.disconnect()); r.m = r.p = null; }
  field(l, dt, inside) {
    if (!this.rv && this.bank && l.length) this.rivals(l.map(q => q.v.spec)); if (!this.rv || !this.on) return;
    const a = (x, z, tc) => (x == null ? z : x + (z - x) * (1 - Math.exp(-dt / tc))), F = [];
    l.forEach((q, i) => { const r = this.rv[i]; if (!r) return; const v = q.v; r.n = a(r.n, v.rpm, 0.09); r.t = a(r.t, sat(v.cut > 0 || v.shiftT > 0 ? 0 : v.thr), 0.18); r.w = a(r.w, clamp(q.vr || 0, -50, 50), 0.15); r.d = q.d; r.q = q.pan; r.k = q.k ?? 1; r.g = q.d > 200 ? 0 : (1 / (1 + Math.pow(q.d / 9, 1.6))) * smooth(200, 150, q.d); F.push(r); });
    F.sort((x, y) => x.d * (x.m ? 0.8 : 1) - y.d * (y.m ? 0.8 : 1));
    const N = HANDY ? 2 : 3, H = F.filter((r, i) => i < N && r.g > 0.004), e = Math.sqrt(H.reduce((x, r) => x + r.g * r.g, 0)), z = (inside ? 0.42 : 0.92) * Math.min(1, 0.8 / Math.max(e, 1e-3));
    for (const r of F) {
      if (!H.includes(r)) { if (r.m) this.stumme(r); continue; }
      if (!r.m) this.stimme(r);
      r.m.set(r.n, r.t, { g: r.g * z * r.k, lp: clamp((inside ? 1500 : 4800) * Math.exp(-r.d / 90), 320, 4800), dop: r.v * (1 + r.w / 340), dt }); if (r.p.pan) this.set(r.p.pan, clamp(r.q, -0.8, 0.8), 0.08);
    }
    const b = F.reduce((x, r) => (r.d < x.d ? r : x), F[0]), i = this.rv.indexOf(b), w = l[i]?.v.v; if (this.L && w) this.set(this.L.feld.g.gain, (0.4 / (1 + Math.pow(b.d / 6, 2))) * sat(Math.hypot(w[0], w[2]) / 22) * (inside ? 0.35 : 1), 0.08);
  }
  update(v, cam2, dt, wx, o = {}) {
    const c = this.ctx,
      E = this.eng,
      L = this.L;
    if (!c || !this.on) return;
    if (!E || !L) {
      if (this.bank && !E) {
        this.engine(v.spec);
      }
      return;
    }
    const S2 = E.spec,
      T = E.m.T,
      k = v.rpm / S2.red,
      D = v.dmg.p,
      sp = Math.hypot(v.v[0], v.v[2]),
      set = (p, x, tc2) => this.set(p, x, tc2),
      r = Math.random,
      W = wx.s,
      in_ = cam2 === 'cockpit',
      hood = cam2 === 'haube',
      tv = cam2 === 'tv',
      d = (tv && o.d) || 0,
      far = 1 / (1 + Math.pow(d / 11, 1.5));
    set(this.bus.gain, this.duck * (1 - 0.28 * (this.radio || 0)), 0.08);
    let load2 = v.cut > 0 || v.shiftT > 0 ? 0 : v.thr;
    if (D.motor > 0.3 && Math.sin(v.t * 37) + Math.sin(v.t * 23.3) > 1.75 - D.motor * 1.2) {
      load2 = 0;
    }
    let wob = 1 + (k < 0.2 ? Math.sin(v.t * 9.1) * 0.012 + Math.sin(v.t * 14.7) * 0.008 : 0) + (D.motor > 0.3 ? Math.sin(v.t * 53) * 0.016 * D.motor : 0),
      dop = 1;
    if (tv) {
      const vr = E.ld == null ? 0 : (E.ld - d) / Math.max(dt, 0.005);
      E.ld = d;
      E.dv = lerp(E.dv || 0, Math.abs(vr) > 90 ? 0 : clamp(vr, -60, 60), 1 - Math.exp(-dt / 0.09));
      dop = 1 + E.dv / 340;
    } else E.ld = null;
    const loud = 1 + 0.6 * D.auspuff;
    E.m.set(v.rpm * wob, load2, {
      g: loud * (in_ ? 0.8 : 1) * (tv ? 1.15 * far : 1),
      lp: tv ? clamp(7e3 * Math.exp(-d / 90), 450, 7e3) : in_ ? 1100 + 1300 * k + D.auspuff * 2000 : hood ? 3200 + 2200 * k : 4600 + 2600 * k,
      dop,
      dt,
    });
    set(E.send.gain, in_ ? 0.05 : tv ? 0.45 : 0.22, 0.2);
    /* Getriebe und Lader nur als Beiklang */
    const om = Math.abs(v.wh[2].om + v.wh[0].om) / 2;
    set(E.wh.o.frequency, clamp((om / 6.283) * 4.4 * (11 + v.gear * 2.3), 20, 3e3), 0.04);
    set(E.wh.g.gain, S2.sound.whine * (in_ ? 0.01 : 0) * sat(sp / 9) * (0.4 + 0.6 * load2), 0.08);
    set(E.la.o.frequency, clamp((v.rpm / 60) * 6, 40, 3e3), 0.04);
    set(E.la.g.gain, T.lader ? (in_ ? 0.014 : 0.008) * (0.2 + 0.8 * load2) * k * far : 0, 0.08);
    const tb = S2.sound.turbo, b = tb ? v.boost : 0;
    set(L.turbo.s.playbackRate, 0.4 + 0.55 * b * (0.6 + 0.4 * k), 0.1);
    set(L.turbo.g.gain, 0.09 * Math.min(1, tb) * b * b * (0.2 + 0.8 * load2) * (in_ ? 1 : 0.7) * far, 0.08);
    if (tb && E.lastT > 0.6 && v.thr < 0.35 && b > 0.5 && c.currentTime > (E.bo || 0)) {
      E.bo = c.currentTime + 1.2;
      this.burst({ type: 'bandpass', f: 1500, f2: 520, q: 0.8, d: 0.26, a: 0.02, g: 0.11 * b * far });
    }
    E.lastT = v.thr;
    let slip = 0,
      loose = 0,
      off = 0,
      on = 0,
      ford = 0,
      tar = 0;
    for (const w of v.wh)
      if (w.on) {
        on++;
        slip += Math.min(12, w.slipV || 0);
        loose += w.surf.loose;
        off += w.surf.off || 0;
        ford = Math.max(ford, w.surf.ford);
        tar += (1 - w.surf.loose) * sat((w.slip - 0.9) / 1.4) * sat(sp / 5 + (w.slipV || 0) / 8);
      }
    if (on) {
      slip /= on;
      loose /= on;
      off /= on;
    }
    const air = on ? 1 : 0,
      sn = wx.st.theme === 'schnee' ? 1 : 0,
      roll = sat(sp / 30),
      sl = sat(slip / 8),
      wet = wx.st.wet || 0,
      i1 = in_ ? 1 : 0,
      A = air * far,
      tL = tv ? clamp(5e3 * Math.exp(-d / 60), 600, 5e3) : in_ ? 2000 : 5e3,
      gr = loose * (1 - sn) * (1 - off * 0.75);
    set(L.kies.g.gain, A * gr * Math.pow(roll, 0.8) * (in_ ? 0.14 : 0.85), 0.05);
    set(L.kies.s.playbackRate, 0.62 + (sp / 42) * 0.75, 0.08);
    set(L.kies.fl.frequency, tL, 0.1);
    set(L.kiesin.g.gain, i1 * air * gr * Math.pow(roll, 0.7) * 0.85, 0.05);
    set(L.kiesin.s.playbackRate, 0.7 + (sp / 42) * 0.6, 0.08);
    set(L.spritz.g.gain, A * loose * (1 - sn) * sl * (in_ ? 0.4 : 0.65), 0.035);
    set(L.spritz.s.playbackRate, 0.55 + sl * 0.6, 0.06);
    set(L.spritz.fl.frequency, in_ ? 2400 : tL, 0.1);
    set(L.gras.g.gain, A * loose * (1 - sn) * off * (0.65 * roll + 0.35 * sl), 0.06);
    set(L.gras.s.playbackRate, 0.45 + sp / 60, 0.08);
    set(L.schnee.g.gain, A * sn * loose * (roll * 0.55 + off * roll * 0.4) * (in_ ? 0.7 : 1), 0.06);
    set(L.schnee.s.playbackRate, 0.6 + sp / 45, 0.08);
    set(L.schnee.fl.frequency, in_ ? 2600 : tL, 0.1);
    set(L.eis.g.gain, A * sn * loose * sl * (in_ ? 0.4 : 0.62), 0.04);
    set(L.eis.s.playbackRate, 0.55 + sl * 0.5, 0.06);
    set(L.eis.fl.frequency, in_ ? 2600 : tL, 0.1);
    set(this.rumble.g.gain, A * (0.16 + 0.34 * loose) * roll * (in_ ? 1.35 : 0.8), 0.05);
    set(L.quietsch.g.gain, ((A * tar) / 4) * (in_ ? 0.45 : 0.8), 0.05);
    set(L.quietsch.s.playbackRate, clamp(0.72 + 0.02 * slip + 0.006 * sp, 0.7, 1.25), 0.06);
    set(L.quietsch.fl.frequency, in_ ? 2600 : tL, 0.1);
    const drag = v.dmg.wheelOff.some(Boolean) || v.dmg.tyre.some(q => q >= 1) ? 0.3 * sat(sp / 10) : 0;
    set(L.schleif.g.gain, (v.scrape * 0.9 + drag * 1.2) * far, 0.03);
    set(L.schleif.s.playbackRate, 0.75 + sat(sp / 35) * 0.5, 0.05);
    set(L.kreisch.g.gain, (v.scrape * 0.4 + drag * 0.3) * sat(sp / 9) * far, 0.03);
    if (loose * (1 - sn) > 0.4 && sp > 8 && air && r() < dt * (sp * 0.35 + slip * 2.2)) {
      this.play('stein', {
        r: 0.55 + r() * 1.5,
        g: (0.03 + 0.12 * r() * r()) * (in_ ? 1.5 : 0.7) * far * loose,
        lp: in_ ? 3200 : 0,
        pan: r() * 1.4 - 0.7,
      });
    }
    E.kt2 = (E.kt2 || 0) - dt;
    for (let i = 0; i < 4; i++) {
      const q = v.wh[i].comp,
        vc = (q - E.k[i]) / Math.max(dt, 0.004);
      if (((E.k[i] = q), vc > 1.15 && E.kt2 <= 0 && sp > 2 && !tv)) {
        E.kt2 = 0.07;
        const g = sat((vc - 1) / 3);
        this.play(i > 1 ? 'feder2' : 'feder1', { r: 0.85 + r() * 0.3, g: (0.07 + 0.4 * g) * (in_ ? 1 : 0.55), pan: i % 2 ? 0.25 : -0.25 });
        if (g > 0.55) {
          this.play('dumpf', { r: 0.75 + r() * 0.2, g: 0.35 * g * (in_ ? 1 : 0.5), lp: 900 });
        }
      }
    }
    if (ford > 0.3 && !(E.fo > 0.3) && sp > 4) {
      this.play(sp > 12 ? 'platsch' : 'platsch2', { r: 0.85 + r() * 0.25, g: (0.35 + 0.5 * sat(sp / 25)) * far, lp: in_ ? 2600 : 0, rev: 0.12 });
    }
    E.fo = ford;
    set(L.gischt.g.gain, A * (ford * sat(sp / 6) * 0.9 + wet * (1 - sn) * Math.pow(roll, 1.3) * 0.3) * (in_ ? 0.7 : 1), 0.05);
    set(this.zisch.g.gain, A * wet * (1 - sn) * roll * (in_ ? 0.02 : 0.055), 0.08);
    const gu = wx.gust,
      ro = Math.sqrt(sat(W.rain));
    set(L.regen.g.gain, ro * (in_ ? 0.14 : 0.52), 0.3);
    set(L.regen.fl.frequency, in_ ? 1800 : 12e3, 0.3);
    set(L.regenin.g.gain, i1 * ro * 0.42, 0.3);
    set(L.tropfen.g.gain, (in_ ? 0.62 : hood ? 0.2 : 0.05) * ro * (0.7 + 0.5 * roll), 0.2);
    set(L.tropfen.s.playbackRate, 0.9 + 0.35 * roll, 0.2);
    set(L.sturm.g.gain, Math.pow(sat(gu), 1.2) * (in_ ? 0.24 : 0.55) + W.storm * 0.04, 0.25);
    set(L.sturm.s.playbackRate, 0.8 + 0.35 * gu, 0.3);
    set(L.sturm.fl.frequency, (in_ ? 500 : 900) + 2600 * gu, 0.3);
    set(L.heul.g.gain, Math.pow(sat((gu - 0.25) / 0.9), 1.5) * (0.5 + W.snow * 0.9) * (in_ ? 0.7 : 0.55), 0.3);
    set(L.heul.fl.frequency, 340 + 620 * gu + 60 * Math.sin(v.t * 0.7), 0.35);
    const fw = tv ? 0 : sat((sp - 7) / 40);
    if (
      (set(this.wind.g.gain, fw * fw * (in_ ? 0.24 : 0.34) + gu * 0.05, 0.12),
      set(this.wind.fl.frequency, 260 + sp * 16 + gu * 240, 0.15),
      in_ && o.wipe != null && Math.max(W.rain, W.snow * 0.8) > 0.05)
    ) {
      const h = Math.floor(o.wipe / 0.575 + 0.18);
      if (h !== E.wt) {
        E.wt = h;
        this.play('wisch', { r: 0.95 + (h % 2) * 0.12, g: 0.34, d: 0.5, pan: h % 2 ? 0.25 : -0.25 });
      }
    }
  }
  say(t, now) {
    if (!this.voice || !this.on) return; const s = window.speechSynthesis; if (!s) return;
    try { if (now) s.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'de-DE'; u.rate = 1.32; u.pitch = 0.95; u.volume = 1; if (!this.vo) { const l = s.getVoices().filter(v => /^de/i.test(v.lang)); this.vo = l.find(v => v.localService) || l[0] || null; } if (this.vo) u.voice = this.vo; u.onstart = () => { this.duck = 0.68; clearTimeout(this.dt); this.dt = setTimeout(() => { this.duck = 1; }, 4000); }; u.onend = u.onerror = () => { if (!s.speaking && !s.pending) this.duck = 1; }; s.speak(u); } catch (e) {}
  }
}
