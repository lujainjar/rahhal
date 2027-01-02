// The real, solid parts of a house front: sills, stone frames, shutters, iron bars, cornices, shop signs, coolers.
// Each is one shape drawn many times. A shape stretches like a picture frame: its middle grows with the window, its mouldings keep their size.
// Every corner of a shape is: an.x * half width + an.y * half height + an.z * half width (for arches) + its own metres in `position`.
import * as T from 'three';
import { BOUNCE } from './facade.js';
import { oldLook } from './oldlook.js';
import { pick } from './openings.js';

class Shape {
  constructor() { this.p = []; this.a = []; this.n = []; this.c = []; this.u = []; }
  // corners: [x: [anchor, metres], y: [anchor, metres, anchor to the half width], z]
  tri(q, n, c, uv) {
    const at = ([x, y, z]) => new T.Vector3(x[0] + x[1], y[0] + y[1] + (y[2] ?? 0) * 0.5, z), [a, b, d] = q.map(at), N = new T.Vector3(...n);
    const flip = b.clone().sub(a).cross(d.clone().sub(a)).dot(N) < 0, o = flip ? [0, 2, 1] : [0, 1, 2];
    for (const k of o) { const [x, y, z] = q[k]; this.p.push(x[1], y[1], z); this.a.push(x[0], y[0], y[2] ?? 0); this.n.push(...(Array.isArray(n[0]) ? n[k] : n)); this.c.push(...c); this.u.push(...(uv ? uv[k] : [0, 0])); }
  }
  quad(a, b, c, d, n, col = [1, 1, 1], uv) { this.tri([a, b, c], n, col, uv && [uv[0], uv[1], uv[2]]); this.tri([a, c, d], n, col, uv && [uv[0], uv[2], uv[3]]); return this; }
  // a box; `skip` leaves out faces nobody sees, for example 'b' against the wall
  box(x0, x1, y0, y1, z0, z1, col, skip = 'b') {
    const s = (k) => !skip.includes(k);
    if (s('f')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], col, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    if (s('b')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1], col);
    if (s('l')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], col);
    if (s('r')) this.quad([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0], col);
    if (s('t')) this.quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0], col);
    if (s('d')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], col);
    return this;
  }
  // a moulding: a line of [height, depth] points pulled from x0 to x1
  mould(pts, x0, x1, ya = 0, col) {
    for (let k = 0; k + 1 < pts.length; k++) {
      const [y, z] = pts[k], [v, w] = pts[k + 1], l = Math.hypot(v - y, w - z) || 1, n = [0, -(w - z) / l, (v - y) / l];
      this.quad([x0, [ya, y], z], [x1, [ya, y], z], [x1, [ya, v], w], [x0, [ya, v], w], n, col);
    }
    for (const [x, s] of [[x0, -1], [x1, 1]]) for (let k = 1; k + 1 < pts.length; k++) this.tri([[x, [ya, pts[0][0]], pts[0][1]], [x, [ya, pts[k][0]], pts[k][1]], [x, [ya, pts[k + 1][0]], pts[k + 1][1]]], [s, 0, 0], col ?? [1, 1, 1]);
    return this;
  }
  // round things of a fixed size: a ring of radius r at (x, y, z), facing outwards
  disc(x, y, z, r, n, col) { for (let k = 0; k < n; k++) { const f = (q) => [[0, x + Math.cos((q / n) * 6.2832) * r], [0, y + Math.sin((q / n) * 6.2832) * r], z]; this.tri([[[0, x], [0, y], z], f(k), f(k + 1)], [0, 0, 1], col); } return this; }
  // a pipe along y between two heights
  pipe(x, z, r, y0, y1, n, col) { for (let k = 0; k < n; k++) { const a = (k / n) * 6.2832, b = ((k + 1) / n) * 6.2832, f = (q, y) => [[x[0], x[1] + Math.cos(q) * r], y, z + Math.sin(q) * r], m = (a + b) / 2; this.quad(f(a, y0), f(b, y0), f(b, y1), f(a, y1), [Math.cos(m), 0, Math.sin(m)], col); } return this; }
  // turned stone: radius at each height
  lathe(pts, n, col) {
    for (let j = 0; j + 1 < pts.length; j++) for (let k = 0; k < n; k++) {
      const [y, r] = pts[j], [v, s] = pts[j + 1], a = (k / n) * 6.2832, b = ((k + 1) / n) * 6.2832, m = (a + b) / 2, f = (q, y, r) => [[0, Math.cos(q) * r], [0, y], Math.sin(q) * r], l = Math.hypot(v - y, r - s) || 1;
      this.quad(f(a, y, r), f(b, y, r), f(b, v, s), f(a, v, s), [(Math.cos(m) * (v - y)) / l, (r - s) / l, (Math.sin(m) * (v - y)) / l], col);
    }
    return this;
  }
  done(r = 2.2) {
    const g = new T.BufferGeometry(), f = (k, v, s) => g.setAttribute(k, new T.Float32BufferAttribute(v, s));
    f('position', this.p, 3); f('an', this.a, 3); f('normal', this.n, 3); f('color', this.c, 3); f('uv', this.u, 2);
    g.boundingSphere = new T.Sphere(new T.Vector3(), r); g.boundingBox = new T.Box3(new T.Vector3(-r, -r, -r), new T.Vector3(r, r, r));
    return g;
  }
}
// left and right edge of the opening, m metres outside it
const L = (m) => [-1, -m], R = (m) => [1, m], top = (m) => [1, m], bot = (m) => [-1, -m];
const SILL = [[-0.13, 0], [-0.13, 0.05], [-0.1, 0.085], [-0.075, 0.13], [-0.012, 0.13], [0.0, 0.118], [0.0, 0]];

function shapes(low) {
  const o = {}, W = 0.15, D = 0.045, S = () => new Shape();
  const jambs = (s, y0, y1) => { for (const [a, b] of [[L(W), L(0)], [R(0), R(W)]]) s.box(a, b, y0, y1, 0, D, undefined, 'bd'); return s; };
  const sill = (s) => { if (low) return s.box(L(0.2), R(0.2), bot(0.12), bot(0), 0, 0.13); return s.mould(SILL, L(0.2), R(0.2), -1); };
  const lintel = (s) => { s.box(L(W), R(W), top(0), top(0.2), 0, D + 0.012); return low ? s : s.mould([[0.2, 0], [0.2, 0.07], [0.225, 0.1], [0.26, 0.1], [0.27, 0]], L(W + 0.04), R(W + 0.04), 1); };
  o.wflat = sill(lintel(jambs(S(), bot(0), top(0))));
  o.wtall = lintel(jambs(S(), bot(0.05), top(0)));
  { // round top: wedge stones in a ring, and a keystone
    const s = S(), n = low ? 6 : 11, sp = [1, 0, -1], pt = (q, r, z) => [[Math.cos(q), Math.cos(q) * r], [1, Math.sin(q) * r, Math.sin(q) - 1], z];
    jambs(s, bot(0), sp);
    for (let k = 0; k < n; k++) {
      const g = low ? 0 : 0.012, a = (k / n) * Math.PI + g, b = ((k + 1) / n) * Math.PI - g, m = (a + b) / 2, key = k === (n - 1) / 2, out = key ? W + 0.09 : W + 0.02, d = key ? D + 0.05 : D, c = [Math.cos(m), Math.sin(m), 0];
      s.quad(pt(a, 0, d), pt(b, 0, d), pt(b, out, d), pt(a, out, d), [0, 0, 1]);
      s.quad(pt(a, out, 0), pt(b, out, 0), pt(b, out, d), pt(a, out, d), c);
      s.quad(pt(a, 0, 0), pt(b, 0, 0), pt(b, 0, d), pt(a, 0, d), c.map((v) => -v));
      if (key) for (const [q, w] of [[a, 1], [b, -1]]) s.quad(pt(q, 0, 0), pt(q, 0, d), pt(q, out, d), pt(q, out, 0), [Math.sin(q) * w, -Math.cos(q) * w, 0]);
    }
    const d = S(); for (const k of 'pancu') d[k] = [...s[k]]; o.wdoor = d; o.warch = sill(s);
  }
  { // wooden shutters, open flat against the wall, with slats
    const s = S(), z = 0.03, t = 0.035, N = low ? 0 : 13, y0 = [-1, 0.03], y1 = [1, -0.03, -0.3];
    for (const g of [-1, 1]) {
      const x = (m) => [g, g * m], a = 0.17, b = 0.6, bar = (p, q, r, v, w) => s.box(...(g > 0 ? [x(p), x(q)] : [x(q), x(p)]), r, v, z, z + w);
      if (low) { bar(a, b, y0, y1, t); continue; }
      bar(a, a + 0.055, y0, y1, t); bar(b - 0.055, b, y0, y1, t); bar(a + 0.055, b - 0.055, y0, [-1, 0.1], t); bar(a + 0.055, b - 0.055, [1, -0.1, -0.3], y1, t);
      for (let k = 0; k < N; k++) { const f = (v) => { const e = v / N; return [-1 + 2 * e, 0.1 - 0.2 * e, -0.3 * e]; }, [p, q] = g > 0 ? [x(a + 0.055), x(b - 0.055)] : [x(b - 0.055), x(a + 0.055)], c = [0.92, 0.92, 0.92];
        s.quad([p, f(k), z + t * 0.95], [q, f(k), z + t * 0.95], [q, f(k + 1), z + 0.004], [p, f(k + 1), z + 0.004], [0, 0.45, 0.89], c); }
      s.box(...(g > 0 ? [x(a + 0.05), x(b - 0.05)] : [x(b - 0.05), x(a + 0.05)]), [-1, 0.09], [1, -0.09, -0.3], 0, 0.026, [0.3, 0.3, 0.3], 'bdtlr');
      for (const h of [-0.6, 0.5]) s.box(...(g > 0 ? [x(0.13), x(0.24)] : [x(0.24), x(0.13)]), [h, -0.02], [h, 0.02], 0.02, z + t + 0.008, [0.12, 0.12, 0.12]);
    }
    o.shutter = s;
  }
  { // iron bars in front of low windows
    const s = S(), z = 0.075, r = 0.009, n = low ? 5 : 9;
    for (let k = 0; k <= n; k++) { const a = -1 + (2 * k) / n; s.box([a, -r], [a, r], [-1, 0.02], [1, -0.02], z - r, z + r, undefined, low ? 'bdtlr' : 'bdt'); }
    for (const [a, m] of [[-1, 0.06], [-0.1, 0], [1, -0.06]]) s.box(L(0.03), R(0.03), [a, m - 0.013], [a, m + 0.013], z - 0.005, z + 0.013);
    if (!low) for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) s.box([x, x * 0.03 - 0.012], [x, x * 0.03 + 0.012], [y, -y * 0.06 - 0.012], [y, -y * 0.06 + 0.012], 0, z);
    o.grille = s;
  }
  { // low iron rail in front of a tall window
    const s = S(), z = 0.17, n = low ? 6 : 12, y = (m) => [-1, m];
    for (let k = 0; k <= n; k++) { const a = -1 + (2 * k) / n; s.box([a, a * 0.1 - 0.008], [a, a * 0.1 + 0.008], y(0.05), y(0.98), z - 0.008, z + 0.008, undefined, 'bdt'); }
    for (const h of [0.06, 0.86, 1.0]) s.box(L(0.12), R(0.12), y(h - 0.014), y(h + 0.014), z - 0.014, z + 0.016, undefined, '');
    for (const g of [-1, 1]) for (const h of [0.06, 1.0]) s.box([g, g * 0.11 - 0.012], [g, g * 0.11 + 0.012], y(h - 0.012), y(h + 0.012), 0, z);
    o.juliet = s;
  }
  // mouldings along a whole wall. x: half the length, y: 0 at the bottom of the moulding
  o.cornice = S().mould(low ? [[0, 0], [0.1, 0.08], [0.26, 0.24], [0.34, 0.24], [0.35, 0]] : [[0, 0], [0, 0.04], [0.05, 0.045], [0.07, 0.08], [0.12, 0.1], [0.16, 0.15], [0.205, 0.165], [0.21, 0.215], [0.24, 0.24], [0.33, 0.24], [0.345, 0.225], [0.36, 0]], [-1, 0], [1, 0]);
  o.band = S().mould(low ? [[0, 0], [0, 0.06], [0.16, 0.06], [0.17, 0]] : [[0, 0], [0, 0.035], [0.03, 0.05], [0.12, 0.05], [0.13, 0.07], [0.165, 0.07], [0.18, 0]], [-1, 0], [1, 0]);
  o.coping = S().mould([[-0.09, -0.24], [-0.09, 0.05], [-0.02, 0.065], [0.012, 0.055], [0.03, -0.1], [0.012, -0.26], [-0.09, -0.26]], [-1, 0], [1, 0]);
  o.nose = S().mould(low ? [[-0.17, 0], [-0.17, 0.06], [0.02, 0.06], [0.02, 0]] : [[-0.17, 0], [-0.16, 0.02], [-0.11, 0.035], [-0.08, 0.06], [0.005, 0.06], [0.02, 0.045], [0.02, 0]], [-1, 0], [1, 0]);
  // grey plastic rain pipe with brackets every so often; y: half the height
  { const s = S().pipe([0, 0], 0.125, 0.052, [-1, 0], [1, 0], low ? 5 : 8); for (const h of [-0.8, -0.4, 0, 0.4, 0.8]) s.box([0, -0.075], [0, 0.075], [h, -0.02], [h, 0.02], 0, 0.18, [0.75, 0.75, 0.75]); o.rainpipe = s; }
  o.baluster = S().lathe([[0, 0.075], [0.07, 0.075], [0.09, 0.045], [0.2, 0.075], [0.32, 0.068], [0.5, 0.036], [0.62, 0.05], [0.66, 0.07], [0.72, 0.07]], low ? 5 : 8);
  { // air conditioner on two brackets, fan behind a round grille
    const s = S(), d = [0.17, 0.17, 0.17], y = (v) => [0, v], x = (v) => [0, v], g = [0.62, 0.62, 0.6];
    s.box(x(-0.4), x(0.4), y(0), y(0.55), 0.06, 0.35, undefined, 'b');
    for (const k of [-0.27, 0.27]) { s.box(x(k - 0.015), x(k + 0.015), y(-0.03), y(0), 0, 0.36, g, ''); s.box(x(k - 0.015), x(k + 0.015), y(-0.25), y(0), 0, 0.02, g); }
    s.disc(-0.11, 0.275, 0.353, 0.235, low ? 10 : 20, d);
    if (!low) {
      for (const r of [0.225, 0.165, 0.105]) for (let k = 0; k < 20; k++) { const f = (q, m) => [[0, -0.11 + Math.cos(q) * m], [0, 0.275 + Math.sin(q) * m], 0.362], a = (k / 20) * 6.2832, e = ((k + 1) / 20) * 6.2832; s.quad(f(a, r - 0.007), f(e, r - 0.007), f(e, r + 0.007), f(a, r + 0.007), [0, 0, 1], [0.8, 0.8, 0.78]); }
      s.box(x(-0.335), x(0.115), y(0.268), y(0.282), 0.355, 0.366, [0.8, 0.8, 0.78]); s.box(x(-0.117), x(-0.103), y(0.05), y(0.5), 0.355, 0.366, [0.8, 0.8, 0.78]); s.disc(-0.11, 0.275, 0.368, 0.045, 10, [0.75, 0.75, 0.73]);
      for (let k = 0; k < 7; k++) s.box(x(0.19), x(0.36), y(0.1 + k * 0.055), y(0.115 + k * 0.055), 0.35, 0.356, [0.45, 0.45, 0.44]);
      s.pipe([0, 0.33], 0.03, 0.02, [0, -0.75], [0, 0.1], 5, [0.85, 0.84, 0.8]);
    }
    o.cooler = s;
  }
  { // shop: a post on each side, the box of the roller shutter, and a stone step
    const s = S(), z = 0.07;
    for (const [a, b] of [[L(0.13), L(0)], [R(0), R(0.13)]]) { s.box(a, b, [-1, 0.0], [1, 0], 0, z); s.box([a[0], a[1] - 0.012], [b[0], b[1] + 0.012], [-1, 0], [-1, 0.24], 0, z + 0.022, [0.8, 0.8, 0.8]); }
    s.box(L(0), R(0), [1, -0.16], [1, 0], 0, 0.05, [0.85, 0.85, 0.85]);
    o.shopfront = s;
  }
  { // the sign: a thin box with a metal edge. uv only on its face
    const s = S(), z = 0.16, e = 0.03; s.box([-1, 0], [1, 0], [-1, 0], [1, 0], 0, z, [0.2, 0.2, 0.2], 'bf');
    const f = (a, b, z, c, uv) => s.quad([[-1, a], [-1, a], z], [[1, -a], [-1, a], z], [[1, -a], [1, -a], z], [[-1, a], [1, -a], z], [0, 0, 1], c, uv);
    f(0, 0, z, [0.2, 0.2, 0.2]); f(e, e, z + 0.004, [1, 1, 1], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    o.sign = s;
  }
  // cut stones up a corner, 1.7 m of them, long and short in turn; x = 0 is the corner. And a flat column, x and y half its size
  for (const [k, g] of [['quoinl', 1], ['quoinr', -1]]) {
    const s = S();
    for (let i = 0; i < 4; i++) { const w = i % 2 ? 0.27 : 0.42, x = [[0, -0.05 * g], [0, w * g]].sort((a, b) => a[1] - b[1]), c = i % 2 ? 0.93 : 1; s.box(x[0], x[1], [0, i * 0.425 + 0.012], [0, i * 0.425 + 0.413], 0, 0.05, [c, c, c]); }
    { const x = [[0, -0.045 * g], [0, 0.2 * g]].sort((a, b) => a[1] - b[1]); s.box(x[0], x[1], [0, 0], [0, 1.7], 0, 0.042, [0.8, 0.8, 0.8], 'btd'); }
    o[k] = s;
    { const f = S(); for (let i = 0; i < 4; i++) { const w = i % 2 ? 0.27 : 0.42, x = [[0, -0.05 * g], [0, w * g]].sort((a, b) => a[1] - b[1]), c = i % 2 ? 0.93 : 1; f.box(x[0], x[1], [0, i * 0.425 + 0.005], [0, i * 0.425 + 0.42], 0, 0.05, [c, c, c], g > 0 ? 'btdr' : 'btdl'); } o[k + 'far'] = f; } // from further away: only the sides you see
  }
  { const s = S(); s.box([-1, 0], [1, 0], [-1, 0.3], [1, -0.26], 0, 0.085, undefined, 'btd'); s.box([-1, -0.05], [1, 0.05], [-1, 0], [-1, 0.3], 0, 0.12); s.box([-1, -0.045], [1, 0.045], [1, -0.26], [1, 0], 0, 0.13); o.pila = s; }
  { const s = S(), g = [0.3, 0.32, 0.34]; for (const q of [-1, 1]) { const x = (a, b) => [[q * a, 0], [q * b, 0]].sort((m, n) => m[0] - n[0]); s.box(...x(0.02, 0.98), [-1, 0], [1, 0], 0, 0.03); s.box(...x(0.18, 0.8), [-0.1, 0], [0.86, 0], 0.03, 0.036, g); } o.fdoor = s; }
  return Object.fromEntries(Object.entries(o).map(([k, s]) => [k, s.done()]));
}

const STRETCH = `vec2 sc=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));vec3 transformed=vec3(an.x+position.x/sc.x,an.y+(position.y+an.z*sc.x)/sc.y,position.z);`;
export function stretch(m, vert = '', frag = (s) => s, uniforms = {}, key = '') {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 an;varying vec3 kP,kN;varying vec2 kU,kS;').replace('#include <begin_vertex>', STRETCH + 'kP=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;kN=mat3(modelMatrix)*mat3(instanceMatrix)*(normal/vec3(sc*sc,1.));kU=KUV;kS=sc;'.replace('KUV', /sign|leaf|cloth/.test(key) ? 'uv' : 'vec2(0.)') + vert);
    s.fragmentShader = frag(s.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${BOUNCE}`).replace('#include <common>', '#include <common>\nvarying vec3 kP,kN;varying vec2 kU,kS;'));
  };
  m.customProgramCacheKey = () => 'kit' + key;
  // the shadow must stretch in the same way
  const d = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
  d.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 an;').replace('#include <begin_vertex>', STRETCH); };
  d.customProgramCacheKey = () => 'kitdepth';
  m.userData.depth = d;
  return m;
}
// at night the wall is lit from the street lamps below (fEm in facade.js): the same light on what sticks out of it. footY: how high the street is where you are
const LAMPLIT = oldLook ? '' : 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.6,.3)*night*.42*mix(exp(-max(kP.y-footY,0.)/3.2),.2,smoothstep(40.,130.,distance(kP,cameraPosition)));';
const lamplit = (f) => f.replace('#include <common>', '#include <common>\nuniform float night,footY;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + LAMPLIT);
export function makeKit({ tex, low, wall, simple }) { // simple: the far shapes, when parts.js has better ones for close by
  const G = shapes(low || simple), U = wall.userData.U, far = low ? 45 : 95;
  // smooth cut limestone, a little dirty, darker where rain does not wash it
  const stone = stretch(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }), '', (f) => lamplit(f).replace('#include <map_fragment>', `
{vec3 n=abs(normalize(kN));vec2 q=n.y>.6?kP.xz:n.x>n.z?kP.zy:kP.xy;vec3 t=texture2D(sT,q/1.9).rgb,g=texture2D(sG,q/2.7).rgb;float l=dot(g,vec3(.33));
t=mix(vec3(dot(t,vec3(.33))),t,${oldLook ? '.4' : '.1'});diffuseColor.rgb*=t*${oldLook ? '1.1' : '1.25'}*mix(.72,1.18,smoothstep(.02,.32,l));if(normalize(kN).y<-.3)diffuseColor.rgb*=.8;}`).replace('#include <common>', '#include <common>\nuniform sampler2D sT,sG;'), { night: U.night, footY: U.footY, sT: { value: U.bD.value }, sG: { value: tex('plaster_d', 1) } }, 'stone');
  const metal = stretch(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15 }), '', (f) => lamplit(f).replace('#include <map_fragment>', `
{vec3 g=texture2D(sG,vec2(kP.x+kP.z,kP.y)/1.7).rgb;diffuseColor.rgb*=mix(.72,1.12,smoothstep(.03,.3,dot(g,vec3(.33))));}`).replace('#include <common>', '#include <common>\nuniform sampler2D sG;'), { night: U.night, footY: U.footY, sG: { value: tex('plaster_d', 1) } }, 'metal');
  // instance colour: red = which sign, green = 1 for a light box
  const sign = stretch(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.42 }), '', (f) => f.replace('#include <common>', '#include <common>\nuniform sampler2D signT,sG;uniform float night;').replace('#include <color_fragment>', `
float face=step(.001,kU.x+kU.y);vec3 sgn=vec3(.03);{float k=floor(vColor.r*16.+.25),asp=kS.x/kS.y/8.;vec2 w=clamp(vec2((kU.x-.5)*max(asp,.62)+.5,kU.y),.004,.996),uv=vec2(w.x,1.-(k+1.-clamp(w.y,.03,.97))/32.);
vec3 g=texture2D(sG,vec2(kP.x+kP.z,kP.y)/1.3).rgb;float d=mix(.78,1.06,smoothstep(.03,.28,dot(g,vec3(.33))));d*=mix(.8,1.,smoothstep(0.,.25,1.-kU.y));sgn=mix(vec3(.045,.045,.048),textureGrad(signT,uv,dFdx(vec2(kU.x*asp,kU.y/32.)),dFdy(vec2(kU.x*asp,kU.y/32.))).rgb*d,face);}
diffuseColor.rgb=sgn;`).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=sgn*face*(vColor.g*.1+night*(.25+.55*vColor.g));'), { signT: U.signT, sG: { value: tex('plaster_d', 1) }, night: U.night }, 'sign');
  const K = {};
  for (const [k, m, f] of [['wflat', stone, 1], ['wtall', stone, 1], ['warch', stone, 1], ['wdoor', stone, 1], ['cornice', stone, 2.6], ['band', stone, 1], ['coping', stone, 2], ['nose', stone, 1], ['baluster', stone, 0.7], ...(simple ? [['quoinl', stone, 2], ['quoinr', stone, 2], ['pila', stone, 2.4], ['fdoor', metal, 1.4]] : []), ['shutter', metal, 1.1], ['grille', metal, 0.6], ['juliet', metal, 0.8], ['rainpipe', metal, 1], ['cooler', metal, 0.9], ['shopfront', metal, 0.9], ['sign', sign, 1.3]]) K[k] = { parts: [[G[k], m]], far: far * f, shadow: !low && /wflat|wtall|warch|wdoor|cornice|nose|baluster|cooler|sign|shutter/.test(k) || (low && k === 'cornice') };
  if (simple) for (const k of ['quoinl', 'quoinr']) K[k].plain = [G[k + 'far'], 62];
  K.fine = simple ? shapes(low) : null;
  return K;
}
// [kind, name of the colour list]: which colours a part can have. The seed of the house picks one.
const STONE = ['#f1ece1', '#ece5d8', '#e6decf', '#f3f0e9', '#e3d8c6'], WOOD = ['#33503f', '#4a3222', '#5d5a50', '#2f4650', '#6d6a5c'], PIPE = ['#8d8a83', '#a9a39a', '#77736d'];
// the same stone as the wall it sits on (hq in facade.js), a little paler
const QUARRY = [[0.34, '#f8f5ee'], [0.58, '#f5ead2'], [0.74, '#f5e1d2'], [0.88, '#efdcb8'], [1, '#eeeff0']];
export const kitColour = (k, a, b) => {
  const at = (l) => l[Math.floor(a * l.length) % l.length];
  if (k === 'sign') return new T.Color().setRGB(a / 16 + 0.001, b, 0).getHex();
  if (!oldLook && /^(w(flat|tall|arch|door)|cornice|band|quoin.|pila|baluster|nose)$/.test(k)) { const h = pick(a, 0, 30); return QUARRY.find((q) => h < q[0])[1]; }
  return { fdoor: at(['#1f4a3c', '#4a2a18', '#2b2d30', '#28405e', '#5a2420', '#8a8678']), shutter: at(WOOD), grille: at(['#1c1d1f', '#24211e', '#d9d8d2']), juliet: at(['#1c1d1f', '#24211e']), rainpipe: at(PIPE), cooler: at(['#e4e2da', '#d8d3c5', '#ecebe6']), shopfront: ['#26272a', '#3d2c20', '#b9b9b6', '#26343f'][a | 0] }[k] ?? at(STONE);
};
