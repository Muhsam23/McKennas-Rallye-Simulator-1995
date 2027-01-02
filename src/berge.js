/* Hochgebirge: Berge bis zum Horizont, Lifte, Gipfelkreuz, Fangnetze.
   Höhen: Bayerische Vermessungsverwaltung (CC BY 4.0), jenseits der Grenze Terrain Tiles; Lifte: OpenStreetMap (ODbL). */
import * as THREE from 'three';
import { HANDY, clamp, lerp, smooth, sat } from './util.js';
import { canvas, toTex } from './tex.js';
import { U, mat, GL_FOG, Geo, boden } from './world.js';

/* bis hierher zeichnet das feine Gelände rund um die Kamera */
const NAH = 890;

const netz = (w, m, nx, nz, C, ort, malen, weg) => {
  const B = 24;
  for (let bz = 0; bz < nz - 1; bz += B)
    for (let bx = 0; bx < nx - 1; bx += B) {
      const a = Math.min(B, nx - 1 - bx),
        b = Math.min(B, nz - 1 - bz),
        W = a + 1,
        nv = W * (b + 1),
        p = new Float32Array(nv * 3),
        n = new Float32Array(nv * 3),
        ix = [],
        P = [];
      for (let j = 0; j <= b; j++)
        for (let i = 0; i <= a; i++) {
          const k = j * W + i,
            q = ort(bx + i, bz + j),
            g = (ort(bx + i + 1, bz + j)[1] - ort(bx + i - 1, bz + j)[1]) / (2 * C),
            h = (ort(bx + i, bz + j + 1)[1] - ort(bx + i, bz + j - 1)[1]) / (2 * C),
            l = 1 / Math.hypot(g, 1, h);
          p.set(q, k * 3);
          n.set([-g * l, l, -h * l], k * 3);
          P.push([q, l]);
          if (i && j && !weg?.(bx + i - 1, bz + j - 1)) ix.push(k - W - 1, k - 1, k - W, k - W, k - 1, k);
        }
      if (!ix.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(p, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
      malen?.(g, P);
      g.setIndex(ix);
      const me = new THREE.Mesh(g, m);
      w.addMesh(me);
      g.boundingSphere.radius += 70;
      me.userData.berg = 1;
      me.renderOrder = 2;
    }
};

export const bergwelt = w => {
  const st = w.st,
    N = st.nick,
    { nx, nz, c, gx0, gz0, fern } = N.J,
    H = N.H,
    s = HANDY ? 12 : 6;
  // Umgebung im Luftbild, unter dem feinen Gelände abgesenkt
  {
    const a = Math.floor((nx - 1) / s) + 1,
      b = Math.floor((nz - 1) / s) + 1,
      m = mat(['TERRAIN', 'ORTHO', ...boden(st), 'FERN'], { map: w.tx.g, mapB: w.tx.f, mapC: w.tx.r, ...w.ortho() }),
      ort = (i, j) => {
        const u = clamp(i, 0, a - 1) * s,
          v = clamp(j, 0, b - 1) * s;
        return [gx0 + u * c, H[v * nx + u], gz0 + v * c];
      };
    netz(w, m, a, b, c * s, ort, (g, P) => {
      const uv = new Float32Array(P.length * 2),
        f = new Float32Array(P.length * 3),
        x = new Float32Array(P.length * 3);
      P.forEach(([q], k) => {
        uv.set([q[0] / 7, q[2] / 7], k * 2);
        f.set([...N.uv(q[0], q[2]), N.fluss && N.klasse(q[0], q[2]) === 9 ? 2 : 1], k * 3);
      });
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.setAttribute('color', new THREE.BufferAttribute(f, 3));
      g.setAttribute('mixw', new THREE.BufferAttribute(x, 3));
    });
  }
  // Wetterstein, Mieminger und Lechtaler ringsum
  {
    const [n, d, o] = fern,
      F = N.fernH,
      x1 = gx0 + (nx - 1) * c,
      z1 = gz0 + (nz - 1) * c,
      drin = (x, z) => x >= gx0 && x <= x1 && z >= gz0 && z <= z1,
      schnapp = (v, a, b) => (Math.abs(v - a) <= d / 2 ? a : Math.abs(v - b) <= d / 2 ? b : v),
      lin = (A, nx, nz, x0, z0, c, x, z) => {
        const u = clamp((x - x0) / c, 0, nx - 1.001),
          v = clamp((z - z0) / c, 0, nz - 1.001),
          i = Math.floor(u),
          j = Math.floor(v),
          k = j * nx + i;
        return lerp(lerp(A[k], A[k + 1], u - i), lerp(A[k + nx], A[k + nx + 1], u - i), v - j);
      },
      // an der Kartenkante genau das feine Gelände, nach außen läuft der Unterschied aus
      hoehe = (x, z) => {
        const ex = clamp(x, gx0, x1),
          ez = clamp(z, gz0, z1),
          h = lin(H, nx, nz, gx0, gz0, c, ex, ez);
        return drin(x, z) ? h : lin(F, n, n, o, o, d, x, z) + (h - lin(F, n, n, o, o, d, ex, ez)) * Math.exp(-Math.hypot(x - ex, z - ez) / 450);
      },
      m = new THREE.ShaderMaterial({
        defines: st.schnee ? {} : N.J.fernbild ? { SOMMER: 1, TAUERN: 1 } : { SOMMER: 1 },
        uniforms: { ...U, map: { value: w.tx.r }, uY0: { value: N.J.y0 }, foto: { value: N.J.fernbild && !st.schnee ? N.fernTextur() : null }, uF: { value: new THREE.Vector3(...(N.J.fernbild || [0, 0, 1])) } },
        vertexShader: 'varying vec3 vW,vN; void main(){ vW=position; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); }',
        fragmentShader: `varying vec3 vW,vN; uniform sampler2D map; uniform float uY0; uniform vec3 uAmb,uGnd; uniform sampler2D foto; uniform vec3 uF; ${GL_FOG}
void main(){ vec3 n=normalize(vN); float a=vW.y+uY0;
float r1=texture2D(map,vW.xz*0.00041+vW.y*0.0003).g-0.58, r2=texture2D(map,vW.zx*0.0023+vW.y*0.0011).g-0.58, r3=texture2D(map,vW.xz*0.0087).g-0.58;
#ifdef TAUERN
/* Luftbild der Tauern und Nockberge, an Steilwänden mehr Fels */
vec3 c=texture2D(foto,vec2(uF.x-vW.x,uF.y+vW.z)/uF.z).rgb; float was=step(0.9992,n.y)*smoothstep(1.30,1.60,c.b/max(c.r,0.02)); c*=1.0+(r2*0.35+r3*0.45)*(1.0-was); vec3 see=mix(vec3(0.13,0.17,0.15),c,0.35);
float steil=smoothstep(0.0,0.16,0.70-n.y+r1*0.5+r2*0.5)*smoothstep(1750.0,2050.0,a+r1*400.0); c=mix(c,vec3(0.36,0.35,0.33)*(1.0+r2*1.1+r3*0.8),steil*0.75);
#elif defined(SOMMER)
/* Kalkwände und Schutt, Matten bis 2200 m, Bergwald bis 1750 m, Wiesen im Talgrund */
float steil=smoothstep(-0.05,0.13,0.80-n.y+r1*0.9+r2*0.7+r3*0.35);
vec3 c=mix(vec3(0.58,0.57,0.54)*(1.0+r2*0.6+r3*0.5),vec3(0.52,0.515,0.50)*(1.0+r2*1.2+r3*0.8),steil);
c=mix(c,vec3(0.86,0.89,0.93),smoothstep(2350.0,2900.0,a+r1*1500.0+r2*700.0)*(1.0-steil)*0.8);
float matte=smoothstep(2250.0,1850.0,a+r1*900.0+r2*500.0)*(1.0-steil); c=mix(c,vec3(0.33,0.35,0.20)*(1.0+r3*0.9+r2*0.6),matte*0.8);
float wald=smoothstep(1800.0,1600.0,a+r1*700.0+r2*300.0)*(1.0-steil*0.6); c=mix(c,vec3(0.105,0.150,0.085)*(1.0+r3*1.6+r2*0.9),wald*0.96);
float wiese=smoothstep(1050.0,850.0,a+r1*300.0)*smoothstep(0.985,0.997,n.y)*smoothstep(-0.02,0.05,r1+r2*0.5); c=mix(c,vec3(0.30,0.38,0.16)*(1.0+r3*0.5),wiese*0.9);
#else
float fels=smoothstep(-0.05,0.13,0.80-n.y+r1*0.9+r2*0.7+r3*0.35);
vec3 c=mix(vec3(0.86,0.89,0.94)*(1.0+r2*0.25),vec3(0.47,0.48,0.50)*(1.0+r2*1.2+r3*0.8),fels);
float wald=smoothstep(1850.0,1500.0,a+r1*900.0+r2*300.0)*smoothstep(0.992,0.965,n.y+r2*0.06); c=mix(c,vec3(0.27,0.32,0.31)*(1.0+r3*1.4+r2*0.8),wald*0.85);
#endif
c*=mix(uGnd,uAmb,n.y*0.5+0.5)*1.25+uSunC*max(dot(n,uSun),0.0); c=mix(c,vec3(0.70)+0.28*(1.0-exp(-(c-0.70)/0.42)),step(vec3(0.70),c));

#ifdef TAUERN
/* ferne Seen spiegeln den Himmel wie das Wasser in der Nähe */
vec3 v=normalize(vW-cameraPosition); c=mix(c,mix(see*(uAmb*1.3+uSunC*0.25),himmel(normalize(vec3(v.x,abs(v.y)+0.02,v.z))),0.16+0.62*pow(1.0-abs(v.y),3.0)),was);
#endif
gl_FragColor=vec4(fogIt(c,vW,cameraPosition),1.0); }`,
      }),
      ort = (i, j) => {
        i = clamp(i, 0, n - 1);
        j = clamp(j, 0, n - 1);
        const x = schnapp(o + i * d, gx0, x1),
          z = schnapp(o + j * d, gz0, z1);
        return [x, hoehe(x, z), z];
      };
    netz(w, m, n, n, d, ort, null, (i, j) => {
      const a = ort(i, j),
        b = ort(i + 1, j + 1);
      return drin(a[0], a[2]) && drin(b[0], b[2]);
    });
    // Schürze unter der Naht
    for (const [x, z] of [[gx0, null], [x1, null], [null, gz0], [null, z1]]) {
      const p = [],
        N = [],
        ix = [];
      for (let i = 0; i < n; i++) {
        const v = schnapp(o + i * d, x === null ? gx0 : gz0, x === null ? x1 : z1),
          a = x ?? v,
          b = z ?? v;
        if (!drin(a, b)) continue;
        const y = hoehe(a, b),
          k = p.length / 3;
        p.push(a, y, b, a, y - 70, b);
        N.push(0, 1, 0, 0, 1, 0);
        if (k) ix.push(k - 2, k - 1, k, k, k - 1, k + 1, k - 2, k, k - 1, k, k + 1, k - 1);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      g.setIndex(ix);
      const me = new THREE.Mesh(g, m);
      w.addMesh(me);
      me.userData.berg = 1;
      me.renderOrder = 2;
    }
  }
  if (N.berg) kreuz(w);
  liftbau(w);
};

/* Lifte: Masten an ihren echten Plätzen, wo die Strecke querliegt, spannt das Seil durch */
const MASS = { chair_lift: [10.5, 2.6, 4.2], 't-bar': [7.6, 1.3, 3.2], platter: [7.6, 1.3, 3.2], drag_lift: [7.6, 1.3, 3.2], cable_car: [24, 4.4, 9], gondola: [14, 3, 5] };
export const lifte = (st, clear, mark) => {
  st.lifte = [];
  for (const { t, p, m } of st.nick.J.lift || []) {
    const [h, a, h0] = MASS[t],
      l = p.map((q, i) => (i ? Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0)).map((s => v => (s += v))(0)),
      e = p.at(-1),
      ry = Math.atan2(e[0] - p[0][0], e[1] - p[0][1]),
      lage = q => {
        let b = 1e9,
          s = 0;
        p.forEach((u, i) => {
          const d = Math.hypot(u[0] - q[0], u[1] - q[1]);
          if (d < b) {
            b = d;
            s = l[i];
          }
        });
        return s;
      },
      S = [],
      hoch = (x, z) => {
        // Bergstation jenseits der Karte: Höhe aus dem Umland
        const { gx0, gz0, nx, nz, c, fern } = st.nick.J;
        if (!fern || (x > gx0 && x < gx0 + (nx - 1) * c && z > gz0 && z < gz0 + (nz - 1) * c)) return st.height(x, z, -1);
        const [n, d, o] = fern;
        return st.nick.fernH[clamp(Math.round((z - o) / d), 0, n - 1) * n + clamp(Math.round((x - o) / d), 0, n - 1)];
      };
    for (const q of m) {
      if (!clear(q[0], q[1], 1.4)) continue;
      S.push({ x: q[0], z: q[1], y: hoch(q[0], q[1]), h: q[2] || h, s: lage(q), ry, mast: q[2] ? 2 : 1 });
      if (st.distAt(q[0], q[1]) < 60) {
        st.pfosten.push({ t: 'c', x: q[0], z: q[1], y: S.at(-1).y, r: 0.45, h, hard: 1, m: Infinity });
        mark(q[0], q[1], 1.5);
      }
    }
    for (const [q, s] of [[p[0], 0], [e, l.at(-1)]]) S.push({ x: q[0], z: q[1], y: hoch(q[0], q[1]), h: h0, s, ry });
    S.sort((a, b) => a.s - b.s);
    st.lifte.push({ t, a, ry, S });
  }
};

/* Stahlfachwerkstütze der Eibsee-Seilbahn: vier Stiele, nach oben verjüngt, dazu Riegel und Streben */
const turm = (H, a) => {
  const g = new Geo(),
    r = g.uv('metall'),
    // kleiner Fleck aus der Mitte, sonst färben in der Ferne die Nachbarfelder ab
    grau = [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2, (r[0] + r[2]) / 2 + 0.002, (r[1] + r[3]) / 2 + 0.002],
    b = y => lerp(9.5, 2.6, Math.max(0, y / H) ** 0.8),
    stab = (p, q, r) => {
      const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]],
        l = Math.hypot(...d) || 1,
        u = Math.abs(d[1] / l) > 0.9 ? [1, 0, 0] : [0, 1, 0],
        s = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]],
        m = Math.hypot(...s),
        A = s.map(v => (v / m) * r),
        B = [d[1] * A[2] - d[2] * A[1], d[2] * A[0] - d[0] * A[2], d[0] * A[1] - d[1] * A[0]].map(v => v / l),
        e = (o, i) => o.map((v, k) => v + [A, B][0][k] * [1, -1, -1, 1][i] + B[k] * [1, 1, -1, -1][i]);
      for (let i = 0; i < 4; i++) g.quad(e(p, i), e(p, (i + 1) % 4), e(q, (i + 1) % 4), e(q, i), 'metall', 1, grau);
    },
    E = [[1, 1], [1, -1], [-1, -1], [-1, 1]],
    n = Math.round(H / 11),
    P = (i, y) => [E[i % 4][0] * b(y), y, E[i % 4][1] * b(y)];
  for (let k = 0; k < n; k++) {
    const y = (k / n) * H - (k ? 0 : 3),
      z = ((k + 1) / n) * H;
    for (let i = 0; i < 4; i++) {
      stab(P(i, y), P(i, z), 0.55 - 0.25 * (k / n));
      stab(P(i, z), P(i + 1, z), 0.2);
      stab(P(i, y), P(i + 1, z), 0.17);
    }
  }
  g.box(-a - 1.6, H - 0.9, -1.4, a + 1.6, H - 0.1, 1.4, 'metall');
  for (const s of [1, -1]) g.box(s * a - 0.5, H - 0.4, -4.5, s * a + 0.5, H - 0.05, 4.5, 'dunkel');
  for (const s of E) g.box(s[0] * 9.5 - 1.6, -3, s[1] * 9.5 - 1.6, s[0] * 9.5 + 1.6, 0.6, s[1] * 9.5 + 1.6, 'mauer');
  return g.build();
};

const liftbau = w => {
  const st = w.st,
    L = [],
    M = {},
    SE = [],
    BU = [],
    KA = [],
    up = new THREE.Vector3(0, 1, 0),
    q = new THREE.Quaternion(),
    pos = new THREE.Vector3(),
    eins = new THREE.Vector3(1, 1, 1),
    stelle = (o, m, c) => {
      m.compose(pos.set(o.x, o.y, o.z), q.setFromAxisAngle(up, o.ry), eins);
      c.setRGB(1, 1, 1);
    };
  for (const { t, a, ry, S } of st.lifte || []) {
    const cx = Math.cos(ry) * a,
      cz = -Math.sin(ry) * a,
      schlepp = t !== 'chair_lift' && t !== 'cable_car' && t !== 'gondola',
      dist = schlepp ? 15 : 23;
    for (const o of S) if (o.mast === 1) (M[t] ||= []).push(o);
    for (const o of S) if (o.mast === 2) w.instance([o], turm(o.h, a), w.atMat, stelle, 1024, null, 6000);
    for (const sd of [1, -1]) {
      let rest = sd > 0 ? 9 : 17;
      for (let i = 1; i < S.length; i++) {
        const A = S[i - 1],
          B = S[i],
          l = Math.hypot(B.x - A.x, B.z - A.z),
          hang = Math.min(l * 0.045, l * l * (t === 'cable_car' ? 0.00006 : 0.00022)),
          P = u => [lerp(A.x, B.x, u) + cx * sd, lerp(A.y + A.h, B.y + B.h, u) - 4 * u * (1 - u) * hang, lerp(A.z, B.z, u) + cz * sd],
          n = Math.max(1, Math.round(l / 40));
        for (let k = 0; k < n; k++) L.push(...P(k / n), ...P((k + 1) / n));
        if (t === 'cable_car') continue;
        for (; rest < l; rest += dist) {
          const [x, y, z] = P(rest / l),
            tief = schlepp ? 2.6 : 3.7,
            weg = st.distAt(x, z);
          if (y - tief < st.height(x, z, -1) + 0.6 || (weg < 9 && y - tief < st.y[st.nearest(x, z)] + 4.2)) continue;
          (schlepp ? BU : SE).push({ x, y, z, ry: sd > 0 ? ry : ry + Math.PI });
        }
        rest -= l;
      }
    }
    // Kabine auf halber Fahrt
    if (t === 'cable_car' && S.length > 1) {
      const [A, B] = S,
        u = S.length > 2 ? 0.55 : 0.3;
      KA.push({ x: lerp(A.x, B.x, u) + cx, y: lerp(A.y + A.h, B.y + B.h, u) - 4 * u * (1 - u) * Math.min(Math.hypot(B.x - A.x, B.z - A.z) * 0.045, Math.hypot(B.x - A.x, B.z - A.z) ** 2 * 0.00006), z: lerp(A.z, B.z, u) + cz, ry });
    }
  }
  for (const t in M) {
    const [h, a] = MASS[t],
      g = new Geo(),
      r = t === 'chair_lift' ? 0.36 : 0.24;
    g.box(-r, -1.5, -r, r, h - 0.3, r, 'metall');
    g.box(-r * 1.9, -1.5, -r * 1.9, r * 1.9, 0.35, r * 1.9, 'mauer');
    g.box(-a - 0.2, h - 0.42, -0.16, a + 0.2, h - 0.1, 0.16, 'metall');
    for (const s of [1, -1]) {
      g.box(s * a - 0.1, h - 0.22, -1.1, s * a + 0.1, h - 0.02, 1.1, 'dunkel');
      if (t === 'chair_lift') g.box(s * a - 0.05, h - 0.1, -0.05, s * a + 0.05, h + 0.75, 0.05, 'metall');
    }
    if (t === 'chair_lift') g.box(-a, h + 0.62, -0.05, a, h + 0.72, 0.05, 'metall');
    w.instance(M[t], g.build(), w.atMat, stelle, 512, null, 1700);
  }
  if (SE.length) {
    const g = new Geo();
    g.box(-0.04, -2.3, -0.04, 0.04, 0.05, 0.04, 'metall');
    g.box(-1.35, -2.36, -0.3, 1.35, -2.26, -0.22, 'metall');
    for (const x of [-1.35, 1.27]) g.box(x, -3.4, -0.3, x + 0.08, -2.3, -0.22, 'metall');
    g.box(-1.35, -3.45, -0.3, 1.35, -3.3, 0.28, 'dunkel');
    g.box(-1.35, -3.35, -0.36, 1.35, -2.75, -0.26, 'dunkel');
    w.instance(SE, g.build(), w.atMat, stelle, 256, null, 650);
  }
  if (BU.length) {
    const g = new Geo();
    g.box(-0.1, -0.62, -0.1, 0.1, -0.02, 0.1, 'dunkel');
    g.box(-0.018, -2.4, -0.018, 0.018, -0.6, 0.018, 'metall');
    g.box(-0.55, -2.46, -0.03, 0.55, -2.38, 0.03, 'dunkel');
    w.instance(BU, g.build(), w.atMat, stelle, 256, null, 420);
  }
  if (KA.length) {
    const g = new Geo();
    g.box(-0.08, -4.2, -0.08, 0.08, 0.1, 0.08, 'dunkel');
    g.box(-1.5, -7, -2.4, 1.5, -4.2, 2.4, 'metall');
    g.box(-1.53, -5.7, -2.2, 1.53, -4.7, 2.2, 'dunkel');
    g.box(-1.3, -5.7, -2.43, 1.3, -4.7, 2.43, 'dunkel');
    w.instance(KA, g.build(), w.atMat, stelle, 1024, null, 2600);
  }
  if (L.length) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(L, 3));
    const me = new THREE.LineSegments(
      g,
      new THREE.ShaderMaterial({
        uniforms: { ...U },
        transparent: true,
        depthWrite: false,
        vertexShader: 'varying vec3 vW; void main(){ vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); }',
        fragmentShader: `varying vec3 vW; ${GL_FOG} void main(){ float d=distance(vW,cameraPosition); gl_FragColor=vec4(fogIt(vec3(0.13,0.14,0.16),vW,cameraPosition),0.8*(1.0-smoothstep(200.0,1500.0,d))); }`,
      }),
    );
    me.frustumCulled = false;
    me.renderOrder = 4;
    w.group.add(me);
  }
};

/* Das goldene Kreuz steht auf dem höchsten Punkt */
const kreuz = w => {
  const st = w.st,
    N = st.nick,
    g = new Geo();
  let b = null;
  for (let x = 270; x <= 430; x += 5) for (let z = 1230; z <= 1370; z += 5) if (!b || N.hoehe(x, z) > b[1]) b = [x, N.hoehe(x, z), z];
  g.box(-0.14, -0.5, -0.14, 0.14, 4.9, 0.14, 'weiss');
  g.box(-1.1, 3.2, -0.12, 1.1, 3.48, 0.12, 'weiss');
  w.instance([{ x: b[0], y: b[1], z: b[2] }], g.build(), w.atMat, (o, M, c) => {
    M.makeTranslation(o.x, o.y, o.z);
    c.setRGB(1.25, 0.86, 0.28);
  }, 1024, null, 4000);
};

/* Rotes Fangnetz am Pistenrand, Pfosten alle zwei Meter */
let nt = null;
export const netzGeo = () => {
  const g = new THREE.PlaneGeometry(1, 1.9, 1, 1);
  g.translate(0.5, 0.8, 0);
  return g;
};
export const netzMat = () => {
  if (!nt) {
    const S = 128,
      c = canvas(S, S),
      x = c.getContext('2d');
    x.strokeStyle = '#fff';
    x.lineWidth = 2.6;
    for (let i = -S; i <= S * 2; i += S / 8) {
      x.beginPath();
      x.moveTo(i, 0);
      x.lineTo(i + S, S);
      x.moveTo(i, 0);
      x.lineTo(i - S, S);
      x.stroke();
    }
    nt = toTex(c, {});
  }
  return new THREE.ShaderMaterial({
    uniforms: { ...U, map: { value: nt } },
    transparent: true,
    side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vW; varying vec2 vUv; varying float vL; void main(){ vec4 w=modelMatrix*instanceMatrix*vec4(position,1.0); vL=length(instanceMatrix[0].xyz); vW=w.xyz; vUv=vec2(position.x,position.y); gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 vW; varying vec2 vUv; varying float vL; uniform sampler2D map; uniform vec3 uAmb; ${GL_FOG}
void main(){ float m=vUv.x*vL, a=texture2D(map,vec2(m,vUv.y)*1.15).a, p=step(abs(fract(vUv.x*2.0+0.03)-0.03),0.014)+step(1.68,vUv.y)*0.0, s=max(step(abs(vUv.y-1.66),0.022),step(abs(vUv.y-0.12),0.018));
if(vUv.y>1.69&&p<0.5) discard; vec3 c=mix(vec3(0.82,0.10,0.07),vec3(0.93,0.72,0.10),p); float o=max(max(a*0.95,p),s); if(o<0.03) discard;
gl_FragColor=vec4(fogIt(c*(uAmb*1.05+uSunC*0.45),vW,cameraPosition),o); }`,
  });
};
/* Fels tritt an steilen Stellen aus dem Boden */
export const felsAn = (rausch, ny) => smooth(0.80, 0.66, ny + (rausch - 0.5) * 0.14);
