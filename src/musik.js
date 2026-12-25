import { clamp } from './util.js';

/* Musik: Titel, Ziel und neun Radiosender.
   Die Lieder liegen als Dateien im Ordner musik/ neben der HTML-Datei und werden
   unverändert abgespielt. Fehlt der Ordner, bleibt es still. */

const ORT = 'musik/';
// Datei, Anzeige, Länge in Sekunden
export const SENDER = [
  [['1_1', 'Eternity 420', 282.75], ['1_2', 'Weather ID', 147.33]],
  [['2_1', 'Out of Touch', 310.83], ['2_2', 'Rhythm Is a Dancer', 345.73]],
  [['3_1', 'Blümchen', 123.85]],
  [['4_1', 'Gangsta’s Paradise', 318.25], ['4_2', 'Vaporrider', 108.43]],
  [['5_1', 'Captain Jack', 257.83], ['5_2', 'Move Your Feet', 183.75]],
  [['6_1', 'Love Is Everywhere', 172.25]],
  [['7_1', 'Never Gonna Give You Up', 59.95]],
  [['8_1', 'Take On Me', 318.54], ['8_2', 'Désenchantée', 189.34]],
  [['9_1', 'Capitalism Keeps Me Warm', 58.15], ['9_2', 'Phil Collins', 118.05], ['9_3', 'Weather 1990', 120.35], ['9_4', 'Weather 1997', 117.73]],
];
const PEGEL = { titel: 0.8, ziel: 0.8, radio: 0.95 };
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

export class Musik {
  constructor(opt, zeig) {
    this.opt = opt;
    this.zeig = zeig;
    this.a = {};
    this.v = { titel: 0, ziel: 0, radio: 0 };
    this.fehlt = {};
    this.uhr = 0;
    this.st = SENDER.map(() => null);
    this.soll = null;
    this.lied = 0;
    const w = () => this.wecken();
    for (const e of ['pointerup', 'touchend', 'click', 'keydown']) document.addEventListener(e, w, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => document.hidden && this.halt());
  }
  el(k) {
    if (this.a[k]) return this.a[k];
    const a = (this.a[k] = new Audio());
    a.preload = 'metadata';
    a.loop = k !== 'radio';
    a.volume = 0;
    a.addEventListener('error', () => this.fehler(k));
    if (k === 'radio') a.addEventListener('ended', () => this.naechstes());
    else a.src = ORT + k + '.mp3';
    return a;
  }
  fehler(k) {
    if (k !== 'radio') {
      this.fehlt[k] = 1;
      return;
    }
    if (!this.a.radio.getAttribute('src')) return;
    // fehlendes Lied überspringen, fehlt der ganze Sender: kein Empfang
    this.aus = (this.aus || 0) + 1;
    if (this.aus >= SENDER[this.opt.sender].length) {
      this.fehlt.radio = 1;
      if (this.hand) this.zeig(this.opt.sender + 1, 'kein Empfang');
    } else this.naechstes();
  }
  naechstes() {
    this.leg((this.lied + 1) % SENDER[this.opt.sender].length, 0);
    if (this.soll === 'radio') this.start('radio');
  }
  leg(i, t) {
    const a = this.el('radio'),
      l = SENDER[this.opt.sender][i];
    this.lied = i;
    a.src = ORT + l[0] + '.mp3';
    if (t > 0) a.currentTime = t;
    this.titel = l[1];
    this.neu = 1;
  }
  // Sender laufen weiter, während man einen anderen hört
  sender(k) {
    const o = this.opt,
      alt = this.gelegt;
    if (alt === k) return;
    if (alt != null) this.st[alt] = { t: this.ort(), u: this.uhr };
    o.sender = k;
    this.gelegt = k;
    this.fehlt.radio = this.aus = 0;
    const S = SENDER[k],
      m = this.st[k];
    let t = m ? (m.t + this.uhr - m.u) % S.reduce((s, l) => s + l[2], 0) : 0,
      i = 0;
    while (i < S.length - 1 && t >= S[i][2]) t -= S[i++][2];
    this.leg(i, t);
  }
  ort() {
    let t = this.a.radio?.currentTime || 0;
    for (let i = 0; i < this.lied; i++) t += SENDER[this.gelegt][i][2];
    return t;
  }
  start(k) {
    if (this.fehlt[k]) return;
    this.el(k)
      .play()
      .then(
        () => {
          this.warte = 0;
          if (this.soll !== k && this.v[k] <= 0) this.a[k].pause();
          else if (k === 'radio' && this.neu) {
            this.neu = 0;
            this.aus = 0;
            this.zeig(this.gelegt + 1, this.titel);
          }
        },
        e => {
          if (e.name === 'NotAllowedError') this.warte = 1;
        }
      );
  }
  // Browser lassen Ton erst nach einer Eingabe zu
  wecken() {
    if (IOS && !this.frei) {
      this.frei = 1;
      this.sender(this.opt.sender);
      for (const k of ['titel', 'ziel', 'radio'])
        if (k !== this.soll) {
          const a = this.el(k);
          a.muted = a._u = true;
          a.play().then(
            () => {
              if (this.soll !== k) a.pause();
              a.muted = a._u = false;
            },
            () => (a.muted = a._u = false)
          );
        }
    }
    if (this.warte && this.soll) {
      this.warte = 0;
      this.start(this.soll);
    }
  }
  halt() {
    for (const k in this.a) {
      this.a[k].pause();
      this.v[k] = 0;
    }
    this.soll = null;
  }
  taste(n) {
    const o = this.opt;
    this.hand = 1;
    if (n === 0) {
      o.radio = o.radio ? 0 : 1;
      if (!o.radio) this.zeig(0);
      else if (this.fehlt.radio) this.zeig(o.sender + 1, 'kein Empfang');
      this.neu = 1;
      return;
    }
    o.radio = 1;
    if (n - 1 !== this.gelegt) {
      this.sender(n - 1);
      if (this.soll === 'radio') this.start('radio');
    } else this.zeig(n, this.fehlt.radio ? 'kein Empfang' : this.titel);
  }
  weiter(d) {
    this.taste(((this.opt.sender + d + SENDER.length) % SENDER.length) + 1);
  }
  // jeden Frame: was soll laufen, sanft blenden
  takt(dt, zustand, laut) {
    const o = this.opt,
      g = laut * [1, 0.6, 0.32, 0][o.mus || 0];
    let s = { menu: 'titel', finish: 'ziel', race: o.radio && 'radio', replay: o.radio && 'radio' }[zustand] || null;
    if (zustand === 'service') s = this.soll === 'ziel' ? 'ziel' : 'titel';
    if (zustand === 'race') this.vorn = { titel: 1, ziel: 1 };
    if (zustand === 'load') this.neu = 1;
    if (g <= 0 || document.hidden) s = null;
    if (s !== this.soll) {
      this.soll = s;
      if (s === 'radio' && this.gelegt == null) this.sender(o.sender);
      if (this.vorn?.[s]) {
        this.el(s).currentTime = 0;
        this.vorn[s] = 0;
      }
      if (s) this.start(s);
    }
    if (s === 'radio' && !this.a.radio.paused) this.uhr += dt;
    for (const k in this.a) {
      const z = k === s ? g * PEGEL[k] : 0,
        a = this.a[k];
      if (this.v[k] === z && (z > 0 || a.paused)) continue;
      const r = (zustand === 'pause' || zustand === 'load' ? 5 : 1.6) * dt;
      this.v[k] = clamp(z, this.v[k] - r, this.v[k] + r);
      a.volume = clamp(this.v[k], 0, 1);
      if (this.v[k] <= 0 && z <= 0 && !a.paused && !a._u) a.pause();
    }
  }
}
