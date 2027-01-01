// Shop fronts at the First Circle and on the first stretch of Rainbow Street: seven ways to build one, as they stand side by side on the real street.
// Only the outside. The door, its leaves and the step come from front() in build.js; the names are invented (names.js).
// Same measures as build.js: x right when you look out, z = 0 the front wall, bigger z = into the street, y = 0 the floor.
import * as T from 'three';
import { WALL, HIGH, DOOR } from '../city/rooms.js';
import { Things as F, DARK, OAK, WALNUT, BRASS, STEEL, BLACK } from './things.js';
import rakkas from './fonts/rakkas-arabic-400-normal.woff2?url';
import lalezar from './fonts/lalezar-arabic-400-normal.woff2?url';
import marhey from './fonts/marhey-arabic-700-normal.woff2?url';
import lemonada from './fonts/lemonada-arabic-700-normal.woff2?url';
import reem from './fonts/reem-kufi-arabic-700-normal.woff2?url';

const PI = Math.PI, H = PI / 2;
// the shops, in the order in which neighbours follow each other: kind, x, z
const LIST = 'market_-472_-115 clothes_-463_-98 barber_-454_-99 phones_-449_-116 clothes_-449_-125 food_-468_-127 grill_-426_-116 clothes_-418_-102 barber_-409_-97 salon_-392_-96 grill_-375_-101 market_-373_-114 salon_-364_-110 juice_-350_-107 butcher_-341_-110 juice_-329_-118 veg_-332_-97 food_-382_-63 market_-379_-85 phones_-366_-85 shoes_-360_-91 grill_-354_-49 sweets_-340_-42 grill_-331_-37 food_-320_-32 cafe_-308_-26 cafe_-293_-19 juice_-388_-51 perfume_-379_-41 sweets_-358_-31 food_-349_-26 cafe_-316_-11 gifts_-308_-12 gold_-286_-1 cafe_-450_-56 food_-449_-47 cafe_-450_-35 cafe_-406_6 books_-383_6 shoes_-423_28'.split(' ');
const FITS = {
  cafe: ['arch', 'canopy', 'wood', 'steel', 'tile'], food: ['awning', 'tile', 'canopy', 'steel'], grill: ['canopy', 'tile', 'awning', 'box'], sweets: ['tile', 'wood', 'awning'], bakery: ['wood', 'awning', 'arch'], juice: ['awning', 'tile', 'box'], veg: ['awning'], market: ['box', 'awning'], butcher: ['tile', 'box'],
  clothes: ['steel', 'arch', 'wood'], shoes: ['wood', 'steel', 'arch'], gold: ['arch', 'wood'], perfume: ['wood', 'steel'], gifts: ['arch', 'wood', 'canopy'], phones: ['steel', 'box'], books: ['wood', 'arch'], barber: ['wood', 'steel', 'tile'], salon: ['steel', 'arch', 'tile'],
};
// a café's outside follows its inside (styleOf in cafes.js)
const CAFE = { stone: 'arch', books: 'wood', tile: 'tile', balad: 'canopy', pale: 'steel', terrazzo: 'awning', loft: 'box', kiosk: 'awning' };
// [frame, board, letters, second colour, stone of the pillars]
const COLOURS = [['#17383c', '#17383c', '#f1d9a0', '#c9713a', '#e3d8c1'], ['#7a2618', '#8a2b1b', '#ffeccb', '#f0dfba', '#d9ccb2'], ['#23262a', '#1b1d20', '#f7f3ea', '#8a6832', '#cfc8ba'], ['#2f5136', '#2f5136', '#fbf0cf', '#e9dfc4', '#e6dcc6'], ['#5b3520', '#6a3f26', '#ffe7bd', '#2f6d68', '#d8cbb0'], ['#1d3f73', '#1d4a86', '#ffffff', '#f3efe2', '#e2d9c6'],
  ['#8e6a2c', '#f0e2bf', '#5a2a1a', '#a33a26', '#e8dec9'], ['#54263f', '#54263f', '#ffdfc4', '#a0763a', '#ddd0b8'], ['#7d3417', '#8c3a18', '#fff4de', '#e9d9b8', '#e0d4bc'], ['#e6dfd0', '#2f6f73', '#fdf6e6', '#2f6f73', '#d5c9b1'], ['#3a4a2a', '#e9dfc6', '#3a4a2a', '#b5542e', '#e4d9c2']];
const STYLE = new Map(); { // no two near each other the same, neither the way they are built nor the colours
  const at = (id) => id.split('_').slice(1).map(Number); let n = 0;
  for (const id of LIST) {
    const [x, z] = at(id), near = [...STYLE].map(([k, s]) => [Math.hypot(at(k)[0] - x, at(k)[1] - z), s]).filter((q) => q[0] < 46), bad = (key, v) => near.reduce((s, [d, q]) => s + (q[key] === v ? 50 / (d + 2) : 0), 0);
    const best = (l, key) => l.map((v, i) => [bad(key, v) + i * 0.02, v]).sort((a, b) => a[0] - b[0])[0][1], all = COLOURS.map((_, i) => (i + n * 3) % COLOURS.length);
    STYLE.set(id, { way: best(FITS[id.split('_')[0]], 'way'), col: best(all, 'col'), face: best([0, 1, 2, 3, 4].map((i) => (i + n) % 5), 'face'), n: n++ });
  }
}
const FACE = [['Rakkas', rakkas, 400, 1.12], ['Lalezar', lalezar, 400, 1.02], ['Marhey', marhey, 700, 0.86], ['Lemonada', lemonada, 700, 0.8], ['Reem Kufi', reem, 700, 1]], ready = new Map();
const face = (i) => { if (!ready.has(i)) { const [name, url, weight] = FACE[i], f = new FontFace('S-' + name, `url(${url})`, { weight: String(weight) }); ready.set(i, f.load().then((q) => { document.fonts.add(q); face.ok.add(i); }, () => {})); } return ready.get(i); }; face.ok = new Set();
export const special = (r) => STYLE.get(r.id);

// a printed sign. Its letters are drawn again when their font has come
function sign(k, w, h, i, draw) {
  const p = k.print(w, h, draw), S = k.c.width; if (p[2] - p[0] < 0.02) return p;
  if (!face.ok.has(i)) face(i).then(() => { const g = k.g; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.translate(p[0] * S - 1, (1 - p[3]) * S - 1); g.scale(k.k, k.k); g.beginPath(); g.rect(0, 0, w, h); g.clip(); draw(g, w, h); g.restore(); if (k.sheet) k.sheet.needsUpdate = true; });
  return p;
}
const arabic = (g, i, px) => { const [n, , w, s] = FACE[i]; g.font = `${w} ${px * s}px "S-${n}", "Aref Ruqaa", Tajawal, sans-serif`; g.textBaseline = 'middle'; g.textAlign = 'center'; g.direction = 'rtl'; };
const latin = (g, px, w = 700) => { g.font = `${w} ${px}px Changa, Tajawal, sans-serif`; g.textBaseline = 'middle'; g.textAlign = 'center'; g.direction = 'ltr'; };

// draws the whole front. core: the door and the step, from build.js. true: done
export function streetFront(k, r, name, o, core) {
  const s = special(r); if (!s || !name) return false;
  const cafe = r.kind === 'cafe', [fr, back, ink, two, pillar] = cafe ? [o.frame, o.back, o.ink, o.awning?.[0] ?? COLOURS[s.col][3], o.pillarColor ?? '#e3d8c1'] : COLOURS[s.col];
  const W = r.w, d = r.door, way = CAFE[r.cafe?.id] ?? s.way, x0 = -W / 2 + 0.34, x1 = W / 2 - 0.34, top = 2.62, low = k.low, m = /wood|arch|canopy/.test(way) ? 'wood' : 'paint', n = s.n, geo = globalThis.world?.city?.geo, outs = (r.outs = []);
  let q0 = 17 + n * 131; const rnd = () => (q0 = (q0 * 16807) % 2147483647) / 2147483647, pick = (l) => l[Math.floor(rnd() * l.length)];
  core({ frame: /steel|box/.test(way) && !cafe ? (n % 2 ? '#2a2d30' : '#6d7479') : fr, mat: m });
  // stone at both sides and above
  for (const q of [-1, 1]) k.box('frontStone', 0.34, HIGH, WALL + 0.07, q * (W / 2 - 0.17), 0, -WALL / 2 + 0.035, pillar);
  k.box('frontStone', W, 0.12, WALL + 0.12, 0, HIGH - 0.12, -WALL / 2 + 0.06, pillar, { bevel: 0.01 });

  /* ---------- the glass and its frame ---------- */
  const side = [[x0, d - DOOR - 0.1], [d + DOOR + 0.1, x1]].filter(([a, b]) => b - a > 0.3);
  const glass = (a, b, y0, y1) => k.box('glass', b - a, y1 - y0, 0.012, (a + b) / 2, y0, -0.12, '#cfe0e4');
  const bars = (a, b, y0, y1, nx, ny, w, dp = 0.06, col = fr, mt = m) => { for (let i = 0; i <= nx; i++) k.box(mt, w, y1 - y0, dp, a + ((b - a) * i) / nx + (i ? (i === nx ? -w / 2 : 0) : w / 2), y0, -0.1, col); for (let j = 0; j <= ny; j++) k.box(mt, b - a, w, dp * 0.94, (a + b) / 2, y0 + ((y1 - y0 - w) * j) / ny, -0.1, col); };
  const dado = (a, b, h, f) => { k.box(m, b - a, h, 0.15, (a + b) / 2, 0, -0.1, fr); k.box(m, b - a + 0.02, 0.05, 0.27, (a + b) / 2, h, -0.09, fr, { bevel: 0.012 }); f?.(); };
  const panels = (a, b, h, col) => { const c = Math.max(1, Math.round((b - a) / 0.75)), w = (b - a) / c; for (let i = 0; i < c; i++) { const x = a + (i + 0.5) * w; k.box(m, w - 0.16, h - 0.18, 0.022, x, 0.09, -0.018, col, { bevel: 0.01 }); k.box(m, w - 0.3, h - 0.32, 0.03, x, 0.16, -0.012, fr, { bevel: 0.012 }); } };
  const beam = (y0, y1, z = -0.1, dp = 0.16, col = fr) => k.box(m, x1 - x0, y1 - y0, dp, 0, y0, z, col);
  // boards with letters. wide: metres, high: metres
  const board = (wide, high, y, z, kind = 'print', plain = false) => { // Arabic big, English small under or beside it
    const px = 800, ph = Math.round((px * high) / wide), p = sign(k, px, ph, s.face, (g, a, b) => {
      g.fillStyle = back; g.fillRect(0, 0, a, b); const one = a / b > 7;
      if (!plain) { g.strokeStyle = ink; g.globalAlpha = 0.75; g.lineWidth = Math.max(2, b * 0.022); g.strokeRect(b * 0.07, b * 0.07, a - b * 0.14, b - b * 0.14); g.globalAlpha = 1; for (const x of [0.16 * b, a - 0.16 * b]) { g.fillStyle = two; g.beginPath(); for (let i = 0; i < 16; i++) { const t = (i * PI) / 8, u = i % 2 ? 0.045 * b : 0.095 * b; g.lineTo(x + b * 0.1 * Math.sign(a / 2 - x) + Math.sin(t) * u, b / 2 + Math.cos(t) * u); } g.fill(); } }
      g.fillStyle = ink; if (one) { arabic(g, s.face, b * 0.82); g.fillText(name[0], a * 0.655, b * 0.52, a * 0.52); latin(g, b * 0.37); g.fillText(name[1], a * 0.225, b * 0.54, a * 0.33); } else { arabic(g, s.face, b * 0.56); g.fillText(name[0], a / 2, b * 0.41, a * 0.78); latin(g, b * 0.19); g.fillText(name[1].toUpperCase(), a / 2, b * 0.8, a * 0.66); }
    }); k.card(p, wide, high, 0, y, z, 0, 0, '#ffffff', kind); return p;
  };
  const goose = (xs, y, z = 0.02) => { for (const x of xs) { k.tube('metal', [[x, y, z], [x, y + 0.14, z + 0.14], [x, y + 0.1, z + 0.34]], 0.011, BLACK, 7, 5); k.turn('metal', [[0.1, 0], [0.085, 0.05], [0.03, 0.1], [0.018, 0.13]], x, y - 0.03, z + 0.35, BLACK, 14); k.ball('glow', 0.03, x, y, z + 0.35, '#ffe2ae', 1, 8); } };
  const hang = (x, text = name[0]) => { // a round sign on an iron arm, seen from along the pavement
    const y = 2.72, z = 0.5; k.tube('metal', [[x, y + 0.36, 0], [x, y + 0.37, 0.4], [x, y + 0.36, 0.82]], 0.013, BLACK, 5, 5); k.tube('metal', [[x, y + 0.02, 0], [x, y + 0.16, 0.12], [x, y + 0.34, 0.2]], 0.009, BLACK, 6, 5); k.cyl('paint', 0.29, 0.29, 0.035, x, y - 0.0175, z, two, { n: 28, rot: [0, 0, H] });
    const p = sign(k, 180, 180, s.face, (g, a) => { g.fillStyle = two; g.fillRect(0, 0, a, a); g.fillStyle = back; g.beginPath(); g.arc(a / 2, a / 2, a * 0.43, 0, 7); g.fill(); g.strokeStyle = ink; g.lineWidth = 3; g.beginPath(); g.arc(a / 2, a / 2, a * 0.38, 0, 7); g.stroke(); g.fillStyle = ink; const w = text.split(' '), l = w.length > 2 ? [w[0], w.slice(1).join(' ')] : w; l.forEach((t, i) => { arabic(g, s.face, a * (i ? 0.2 : 0.15)); g.fillText(t, a / 2, a * (0.36 + i * 0.25), a * 0.64); }); });
    for (const q of [-1, 1]) { const g = new T.CircleGeometry(0.275, 28), V = g.attributes.uv; for (let i = 0; i < V.count; i++) V.setXY(i, p[0] + (p[2] - p[0]) * V.getX(i), p[1] + (p[3] - p[1]) * V.getY(i)); k.add('print', g, '#ffffff', x + q * 0.02, y, z, [0, q * H, 0]); }
  };
  // what stands outside goes on the pavement, not through it and never into the street or before the door. Its height, or null
  const sy = Math.sin(r.yaw), cy = Math.cos(r.yaw), spot = (x, z, R = 0.3) => {
    if (Math.abs(x - d) < DOOR + 0.28 + R || Math.abs(x) > W / 2 - R + 0.1 || !geo) return null; let lo = 9, hi = -9;
    for (const [a, b] of [[0, 0], [R, 0], [-R, 0], [0, R], [0, -R]]) { const X = r.x + (x + a) * cy + (z + b) * sy, Z = r.z - (x + a) * sy + (z + b) * cy; if (geo.street(X, Z).d < 0.7) return null; const y = geo.foot(X, Z) - r.floor; lo = Math.min(lo, y); hi = Math.max(hi, y); }
    return hi - lo > 0.2 || lo < -1.6 || hi > 0.4 ? null : lo + 0.004;
  };
  const put = (x, z, R, f, solid = R) => { const y = spot(x, z, R); if (y === null) return false; k.at(x, y, z, 0, f); if (solid) outs.push({ x, z, r: solid }); return true; };

  /* ---------- seven ways to build it ---------- */
  if (way === 'arch') { // old house: stone arches with timber in them
    const hole = (a, b, y1) => { const c = (a + b) / 2, R = (b - a) / 2, rise = Math.min(R, 0.72), sp = y1 - rise, pts = []; for (let i = 0; i <= 14; i++) { const t = (i / 14) * PI; pts.push([c + Math.cos(t) * R, sp + Math.sin(t) * rise]); } return { a, b, sp, pts }; };
    const cells = [{ door: true, a: Math.max(x0 + 0.02, d - DOOR - 0.06), b: Math.min(x1 - 0.02, d + DOOR + 0.06) }]; for (const [a, b] of side) { const n = Math.max(1, Math.round((b - a) / 1.7)), w = (b - a) / n; for (let i = 0; i < n; i++) cells.push({ a: a + i * w + 0.12, b: a + (i + 1) * w - 0.12 }); }
    const sh = new T.Shape([[x0, 0], [x1, 0], [x1, HIGH - 0.12], [x0, HIGH - 0.12]].map((p) => new T.Vector2(...p)));
    for (const c of cells) { const h = hole(c.a, c.b, 2.74), y0 = c.door ? 0.001 : 0.62; c.h = h; sh.holes.push(new T.Path([[h.b, y0], ...h.pts, [h.a, y0]].map((p) => new T.Vector2(...p)))); }
    k.add('frontStone', new T.ExtrudeGeometry(sh, { depth: 0.24, bevelEnabled: false, curveSegments: 1 }), pillar, 0, 0, -0.22);
    for (const c of cells) {
      const { a, b, sp, pts } = c.h, cx = (a + b) / 2; // voussoirs: a ring of lighter stones, a little proud, with a keystone
      for (let i = 0; i < 9; i++) { const R = (b - a) / 2, u = Math.min(R, 0.72), e = i === 4 ? 0.2 : 0.15, P = (t, q) => new T.Vector2(cx + Math.cos(t) * (R + q), sp + Math.sin(t) * (u + q)), t0 = (i / 9) * PI + 0.012, t1 = ((i + 1) / 9) * PI - 0.012; k.add('frontStone', new T.ExtrudeGeometry(new T.Shape([P(t0, 0), P(t0, e), P((t0 + t1) / 2, e), P(t1, e), P(t1, 0), P((t0 + t1) / 2, 0)]), { depth: i === 4 ? 0.07 : 0.045, bevelEnabled: false }), i % 2 ? '#d8cbb0' : '#ebe1ca', 0, 0, 0.015); }
      k.tube(m, pts.map(([x, y]) => [x + Math.sign(cx - x) * 0.025, y - 0.02, -0.12]), 0.035, fr, 20, 4); k.box(m, b - a, 0.06, 0.07, cx, sp - 0.03, -0.12, fr); for (const x of [-0.5, 0, 0.5]) k.box(m, 0.03, (x ? 0.8 : 1) * Math.min((b - a) / 2, 0.72) - 0.02, 0.05, cx + x * (b - a) * 0.5, sp, -0.12, fr);
      if (!c.door) { k.box('frontStone', b - a + 0.16, 0.08, 0.36, cx, 0.56, -0.02, '#efe5cf', { bevel: 0.015 }); bars(a, b, 0.64, sp, 2, 2, 0.05); glass(a + 0.02, b - 0.02, 0.64, 2.7); }
    }
    const w = Math.min(x1 - x0 - 0.5, 4.6); k.box('wood', w + 0.1, 0.5, 0.05, 0, 2.86, 0.045, fr, { bevel: 0.015 }); board(w, 0.42, 2.9, 0.074); if (n % 2) goose([-0.32 * w, 0.32 * w], 3.38, 0.05); else hang(d > 0 ? x0 + 0.1 : x1 - 0.1);
  } else if (way === 'wood') { // a carved wooden front, small panes
    beam(top, HIGH - 0.12); for (const [a, b] of side) { dado(a, b, 0.72, () => panels(a, b, 0.72, two)); const c = Math.max(2, Math.round((b - a) / 0.46)); bars(a, b, 0.76, 2.12, c, 3, 0.038); bars(a, b, 2.12, top, c, 1, 0.05, 0.09); glass(a, b, 0.78, top); }
    for (const x of [x0 + 0.09, d - DOOR - 0.14, d + DOOR + 0.14, x1 - 0.09]) { k.box(m, 0.17, top - 0.1, 0.1, x, 0.1, 0.02, fr, { bevel: 0.015 }); k.box(m, 0.09, top - 0.6, 0.025, x, 0.4, 0.075, two, { bevel: 0.01 }); k.box(m, 0.22, 0.1, 0.15, x, 0, 0.03, fr, { bevel: 0.015 }); k.box(m, 0.23, 0.12, 0.16, x, top - 0.08, 0.035, fr, { bevel: 0.02 }); }
    for (const [y, z, h] of [[top + 0.02, 0.02, 0.06], [HIGH - 0.22, 0.06, 0.07], [HIGH - 0.15, 0.1, 0.06]]) k.box(m, x1 - x0 + 0.08, h, 0.12 + z, 0, y, z / 2, fr, { bevel: 0.02 }); const c = Math.round((x1 - x0) / 0.16); for (let i = 0; i < c; i++) k.box(m, 0.07, 0.07, 0.05, x0 + ((i + 0.5) * (x1 - x0)) / c, HIGH - 0.29, 0.045, two);
    const w = Math.min(x1 - x0 - 0.3, 5.4); board(w, 0.42, top + 0.09, 0.012); goose([-0.36, 0, 0.36].map((x) => x * w), HIGH - 0.06, 0.12);
  } else if (way === 'steel') { // thin black steel, glass from the ground, letters with light in them
    k.box('metal', x1 - x0, HIGH - 0.12 - top, 0.1, 0, top, -0.1, '#26282b'); for (const [a, b] of side) { k.box('metal', b - a, 0.12, 0.12, (a + b) / 2, 0, -0.1, '#26282b'); const c = Math.max(1, Math.round((b - a) / 1.15)); bars(a, b, 0.12, top, c, 1, 0.035, 0.06, '#202225', 'metal'); k.box('metal', b - a, 0.035, 0.055, (a + b) / 2, 2.16, -0.1, '#202225'); glass(a, b, 0.14, top); }
    // slats of warm wood behind the letters
    const c = Math.round((x1 - x0) / (low ? 0.3 : 0.14)); for (let i = 0; i < c; i++) k.box('wood', (x1 - x0) / c - 0.03, 0.62, 0.04, x0 + ((i + 0.5) * (x1 - x0)) / c, top + 0.08, -0.03, n % 2 ? '#b98a5a' : '#6a452c'); const w = Math.min(x1 - x0 - 0.8, 3.7); k.box('metal', w + 0.06, 0.6, 0.07, 0, top + 0.09, 0.03, '#17181a', { bevel: 0.01 }); const p = board(w, 0.54, top + 0.12, 0.068, 'glowprint', true);
    if (r.id === 'food_-349_-26') k.card(p, w, 0.54, 0, 1.45, -0.1, 0, 0, '#ffffff', 'glowprint'); // a bay window hides the sign above: the name is on the glass too
    k.box('metal', x1 - x0 + 0.1, 0.06, 0.8, 0, top - 0.05, 0.3, '#26282b', { bevel: 0.01 }); k.box('glow', x1 - x0 - 0.3, 0.008, 0.03, 0, top - 0.06, 0.62, '#ffe6b8'); // a flat roof with a line of light
  } else if (way === 'tile') { // tiles below, a coloured frame, a round sign
    beam(top, HIGH - 0.12, -0.08, 0.14); for (const [a, b] of side) { const h = 0.86; k.box('glaze', b - a, h, 0.15, (a + b) / 2, 0, -0.09, two); for (let i = 0, c = Math.max(1, Math.round((b - a) / 0.2)); i < c; i++) k.box('glaze', (b - a) / c - 0.012, 0.13, 0.02, a + ((i + 0.5) * (b - a)) / c, h - 0.17, -0.008, i % 2 ? fr : '#f3ead6'); k.box('gloss', b - a + 0.04, 0.05, 0.28, (a + b) / 2, h, -0.07, '#efe6d3', { bevel: 0.015 }); const c = Math.max(1, Math.round((b - a) / 1.3)); bars(a, b, h + 0.05, top, c, 1, 0.055); bars(a, b, 2.2, 2.25, 1, 1, 0.05); glass(a, b, h + 0.05, top); }
    k.box('glaze', x1 - x0, 0.09, 0.02, 0, top + 0.02, -0.002, two); const w = Math.min(x1 - x0 - 0.2, 5.2); board(w, 0.5, top + 0.13, 0.012); k.box(m, x1 - x0, 0.06, 0.16, 0, HIGH - 0.18, 0.0, fr, { bevel: 0.015 }); hang(d > 0 ? x0 + 0.05 : x1 - 0.05);
  } else if (way === 'box') { // a corner shop: lit box sign over the whole width, the shutter rolled up above the glass
    k.box('metal', x1 - x0, 0.3, 0.3, 0, top - 0.28, 0.02, '#9aa0a4', { bevel: 0.03 }); for (let i = 0; i < 4; i++) k.box('metal', x1 - x0 - 0.1, 0.05, 0.025, 0, top - 0.34 - i * 0.058, 0.03, i % 2 ? '#b4b9bc' : '#9aa0a4'); for (const x of [x0 + 0.03, x1 - 0.03]) k.box('metal', 0.07, top, 0.09, x, 0, 0.03, '#8b9094');
    for (const [a, b] of side) { const h = 0.3; k.box('metal', b - a, h, 0.12, (a + b) / 2, 0, -0.1, '#8e9396'); const c = Math.max(1, Math.round((b - a) / 1.5)); bars(a, b, h, top - 0.24, c, 1, 0.045, 0.06, '#b9bdc0', 'metal'); glass(a, b, h, top - 0.24); }
    k.box('paint', x1 - x0 + 0.1, 0.76, 0.2, 0, top + 0.01, 0.05, '#e8eaea', { bevel: 0.02 }); board(x1 - x0 + 0.02, 0.68, top + 0.05, 0.152, 'glowprint', true);
    const p = sign(k, 420, 150, s.face, (g, a, b) => { g.fillStyle = two; g.fillRect(0, 0, a, b); g.fillStyle = back; arabic(g, s.face, b * 0.5); g.fillText({ market: 'كل اشي طازة', juice: 'ليمون ونعنع', grill: 'عالفحم', phones: 'صيانة وشحن', butcher: 'لحمة بلدية' }[r.kind] ?? 'أهلا وسهلا', a / 2, b / 2, a * 0.9); }), [a, b] = side.sort((u, v) => v[1] - v[0] - u[1] + u[0])[0]; k.card(p, Math.min(1, b - a - 0.2), 0.36, (a + b) / 2, 0.45, -0.108);
  } else { // cloth over the pavement: straight and striped, or a round red canopy with bulbs
    beam(top, HIGH - 0.12); for (const [a, b] of side) { dado(a, b, 0.5, () => panels(a, b, 0.5, way === 'canopy' ? OAK : two)); const c = Math.max(1, Math.round((b - a) / 1.05)); bars(a, b, 0.55, top, c, 1, 0.055, 0.08); k.box(m, b - a, 0.05, 0.07, (a + b) / 2, 2.1, -0.1, fr); glass(a, b, 0.55, top); }
    const L = W - 0.4, c = Math.round(L / 0.34), w = L / c, red = way === 'canopy', cols = red ? [cafe ? fr : ['#701a1d', '#1c423d', '#83341a'][n % 3], cafe ? back : ['#621518', '#173833', '#722c15'][n % 3]] : [fr, '#f3ead6'], deep = red ? 1.25 : 1.05;
    for (let i = 0; i < c; i++) {
      const x = -L / 2 + (i + 0.5) * w, col = cols[i % 2];
      if (red) { for (let j = 0; j < 4; j++) { const t = (j / 4) * H, u = ((j + 1) / 4) * H, y = [Math.cos(t), Math.cos(u)].map((v) => 2.32 + v * 0.42), z = [Math.sin(t), Math.sin(u)].map((v) => 0.02 + v * deep); k.box('cloth', w + 0.002, 0.016, Math.hypot(y[1] - y[0], z[1] - z[0]) + 0.012, x, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2, col, { rot: [Math.atan2(y[0] - y[1], z[1] - z[0]), 0, 0] }); } k.box('cloth', w, 0.17, 0.014, x, 2.16, deep + 0.02, cols[0]); } else k.box('cloth', w, 0.016, Math.hypot(deep, 0.44), x, 2.44, deep / 2 + 0.02, col, { rot: [Math.atan2(0.44, deep), 0, 0] });
      if (!red) { const g = new T.CircleGeometry(w / 2, 8, PI, PI); k.add('cloth', g, col, x, 2.13, deep + 0.03); const b = new T.CircleGeometry(w / 2, 8, PI, PI); k.add('cloth', b, col, x, 2.13, deep + 0.028, [0, PI, 0]); k.box('cloth', w, 0.09, 0.012, x, 2.13, deep + 0.025, col); }
    }
    for (const x of [-L / 2 + 0.03, L / 2 - 0.03]) k.tube('metal', [[x, 2.1, 0.02], [x, 2.12, 0.5], [x, 2.16, deep]], 0.014, '#6d6f71', 6, 5);
    const bw = Math.min(x1 - x0 - 0.1, 5.4); if (red) { k.box('wood', bw + 0.08, 0.6, 0.05, 0, top + 0.14, 0.02, fr, { bevel: 0.02 }); board(bw, 0.52, top + 0.18, 0.048); for (let i = 0, q = Math.round(L / 0.42); i < q; i++) { const x = -L / 2 + 0.2 + (i * (L - 0.4)) / (q - 1); k.cyl('metal', 0.012, 0.012, 0.05, x, 2.09, deep - 0.06, BLACK, { n: 6 }); k.ball('glow', 0.035, x, 2.05, deep - 0.06, '#ffd890', 1.15, 8); } } else { board(bw, 0.5, top + 0.15, -0.012); goose([-0.34, 0.34].map((x) => x * bw), HIGH - 0.1, 0.0); }
  }

  /* ---------- what stands and hangs outside ---------- */
  const pot = (x, z, h = 0.8, col = pick(['#b5613c', '#2f6d68', '#d9a441', '#8b3a2a', '#e6dcc6'])) => put(x, z, 0.22, () => F.plant(k, h, col, pick(['#3c6b3a', '#4a7a3c', '#2f5d3a'])));
  const drum = (x, z) => put(x, z, 0.28, () => { const c = pick(['#1f5fa8', '#c23a2a', '#2f8a5a', '#e0a02c']); k.cyl('paint', 0.27, 0.27, 0.56, 0, 0, 0, c, { n: 22 }); for (const y of [0.01, 0.19, 0.37, 0.54]) k.cyl('paint', 0.28, 0.28, 0.02, 0, y, 0, c, { n: 22 }); k.cyl('paint', 0.25, 0.25, 0.01, 0, 0.555, 0, '#4a3524', { n: 18 }); for (let i = 0; i < 13; i++) { const a = rnd() * 6.3, q = rnd() * 0.2; k.ball('cloth', 0.09 + rnd() * 0.06, Math.cos(a) * q, 0.62 + rnd() * 0.22, Math.sin(a) * q, pick(['#3f6f36', '#52803f', '#35602f']), 0.8, 7); } for (let i = 0; i < 9; i++) k.ball('cloth', 0.035, (rnd() - 0.5) * 0.42, 0.78 + rnd() * 0.14, (rnd() - 0.5) * 0.42, pick(['#d6457a', '#f0c04a', '#e8593a']), 0.8, 6); }); // a painted oil drum with flowers
  const tables = (xs, z, wood) => { for (const x of xs) put(x, z, 0.72, () => { F.table(k, { w: 0.6, d: 0.6, round: !wood, top: wood ? '#b08050' : '#ece6da', mat: wood ? 'wood' : 'gloss' }); for (const q of [-1, 1]) k.at(q * 0.56, 0, 0, -q * H, () => F.chair(k, wood ? fr : DARK, wood ? OAK : two)); F.glassTea(k, 0.12, 0.745, 0.08); F.cup(k, -0.14, 0.745, -0.06); k.cyl('gloss', 0.035, 0.03, 0.09, 0, 0.745, -0.16, two, { n: 10 }); }, 0.62); };
  const crates = (x, z, w) => put(x, z, 0.4, () => { for (const q of [0, 1]) { k.box('wood', w, 0.42 + q * 0.26, 0.05, 0, 0, 0.18 - q * 0.36, '#8a633c'); k.at(0, 0.44 + q * 0.26, 0.16 - q * 0.36, 0, () => { for (let i = 0, c = Math.floor(w / 0.42); i < c; i++) { const cx = -w / 2 + ((i + 0.5) * w) / c, col = pick(['#d9402c', '#f0a02c', '#6f9a34', '#e8c93a', '#7a3a6a', '#c96a2a']); k.box('wood', w / c - 0.03, 0.15, 0.36, cx, 0, 0, '#b98d5c', { rot: [0.22, 0, 0] }); for (let j = 0; j < (low ? 8 : 15); j++) k.ball('gloss', 0.045, cx + ((j % 5) - 2) * 0.072, 0.17 - (Math.floor(j / 5) - 1) * 0.024, (Math.floor(j / 5) - 1) * 0.1, col, 0.95, 7); } }); } });
  const stand = (x, z) => put(x, z, 0.3, () => { const p = sign(k, 200, 292, s.face, (g, a, b) => { g.scale(a / 260, a / 260); a = 260; b = 380; g.fillStyle = '#23302a'; g.fillRect(0, 0, a, b); g.fillStyle = '#f3ead6'; arabic(g, s.face, 46); g.fillText({ cafe: 'قهوة اليوم', food: 'فطور بلدي', grill: 'مشاوي عالفحم', sweets: 'كنافة سخنة', juice: 'عصير طازة', clothes: 'تنزيلات', shoes: 'تنزيلات', barber: 'حلاقة وذقن', books: 'كتب مستعملة' }[r.kind] ?? 'أهلا وسهلا', a / 2, 66, a * 0.86); latin(g, 27, 500); g.fillStyle = '#e8b45a'; g.fillText({ cafe: 'coffee · tea · sweets', food: 'breakfast all day', grill: 'from the charcoal', sweets: 'hot knafeh', juice: 'fresh every day' }[r.kind] ?? 'welcome', a / 2, 118, a * 0.86); g.strokeStyle = '#f3ead6'; g.lineWidth = 3; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(40, 180 + i * 36); g.lineTo(150 + ((i * 37) % 50), 180 + i * 36); g.moveTo(205, 180 + i * 36); g.lineTo(225, 180 + i * 36); g.stroke(); } }); for (const q of [-1, 1]) k.at(0, 0, q * 0.14, q > 0 ? 0 : PI, () => { k.box('wood', 0.54, 0.86, 0.025, 0, 0.03, 0, OAK, { rot: [-0.16, 0, 0] }); k.card(p, 0.46, 0.7, 0, 0.12, 0.016, 0, -0.16); }); }, 0.24);
  const ivy = (x, y0, y1) => { const N = low ? 110 : 330; k.tube('cloth', [[x, y0, 0.03], [x + 0.06, (y0 + y1) / 2, 0.04], [x - 0.04, y1, 0.04]], 0.016, '#5a4630', 8, 4); for (let i = 0; i < N; i++) { const t = Math.pow(rnd(), 0.8), a = 0.055 + rnd() * 0.05, g = new T.CircleGeometry(a, 5); g.scale(0.8, 1.15, 1); k.add('cloth', g, pick(['#3f6b34', '#4d7a3c', '#35592c', '#5d8a45', '#2f5228']), x + (rnd() + rnd() - 1) * (0.16 + 0.24 * t), y0 + (y1 - y0) * t, 0.05 + rnd() * 0.13, [(rnd() - 0.65) * 1.1, (rnd() - 0.5) * 1.3, rnd() * 6.3]); } };
  const cx = side.map(([a, b]) => [(a + b) / 2, b - a]).sort((a, b) => b[1] - a[1]), [mx, mw] = cx[0], K = r.kind;
  if (/cafe|food|grill|sweets/.test(K)) { tables(mw > 3.4 ? [mx - mw / 4 - 0.05, mx + mw / 4 + 0.05] : [mx], 0.72, n % 2 === 0); stand(d + (d > 0 ? -1 : 1) * 1.42, 0.75); (n % 3 ? pot : drum)(d + (d > 0 ? 1 : -1) * 1.38, 0.36); }
  else if (/market|veg|juice/.test(K)) { crates(mx - (mw > 3 ? 0.7 : 0), 0.46, Math.min(1.7, mw - 0.4)); if (mw > 3) put(mx + 0.95, 0.4, 0.42, () => { k.box('paint', 0.95, 0.72, 0.58, 0, 0.08, 0, '#f1f3f3', { bevel: 0.04 }); k.box('paint', 0.97, 0.2, 0.6, 0, 0.3, 0, two); k.box('gloss', 0.86, 0.03, 0.5, 0, 0.8, 0, '#9fc3d3', { bevel: 0.01 }); }); }
  else if (K === 'books') { put(mx, 0.45, 0.42, () => { k.box('wood', 1.3, 0.62, 0.05, 0, 0, 0, WALNUT); k.box('wood', 1.4, 0.05, 0.5, 0, 0.62, 0, OAK); for (let x = -0.62; x < 0.6; ) { const t = 0.025 + rnd() * 0.03; k.box('paint', t, 0.2 + rnd() * 0.06, 0.16, x + t / 2, 0.67, rnd() * 0.04, pick(['#7a2f26', '#24567d', '#c9a24b', '#3c6b3a', '#e6dcc6', '#54263f'])); x += t + 0.003; } }); pot(d + 1.4, 0.36); }
  else if (K === 'gifts') { put(mx, 0.42, 0.42, () => { for (let i = 0; i < 3; i++) k.box('wood', 1.2, 0.04, 0.24, 0, 0.25 + i * 0.3, 0.16 - i * 0.16, WALNUT); for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) (i + j) % 2 ? F.dallah(k, -0.45 + j * 0.3, 0.29 + i * 0.3, 0.16 - i * 0.16, 0.9) : F.jar(k, -0.45 + j * 0.3, 0.29 + i * 0.3, 0.16 - i * 0.16, pick(['#2f6d8a', '#b5322a', '#d9a441'])); }); drum(d + 1.45, 0.4); }
  else { const g = d > 0 ? -1 : 1; pot(d + g * 1.36, 0.36, 0.95); pot(d - g * 1.36, 0.36, 0.95); if (/clothes|shoes|barber/.test(K)) stand(mx, 0.7); else if (mw > 2.6) put(mx, 0.42, 0.45, () => { k.box('wood', 1.3, 0.05, 0.36, 0, 0.42, 0, OAK, { bevel: 0.01 }); for (const x of [-0.5, 0.5]) k.box('metal', 0.05, 0.42, 0.3, x, 0, 0, BLACK); }); }
  if (/arch|wood|canopy/.test(way) && n % 2 === 0) ivy((d > 0 ? -1 : 1) * (W / 2 - 0.12), 0.1, HIGH - 0.1);
  k.box('paint', 0.05, 0.1, 0.02, d + DOOR + 0.17, 1.15, 0.02, '#e8e4dc'); // the bell
  return true;
}
