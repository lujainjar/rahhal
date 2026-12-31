// How each walk-in shop looks: its front on the street and the room behind it. One function for each.
// x to the right when you look out, z = 0 the front wall, smaller z = further inside, y = 0 the floor. See rooms.js.
import { streetFront, special } from './fronts.js';
import { Kit } from './kit.js';
import { Things as F, reseed, font, rnd, pick, DARK, OAK, WALNUT, BRASS, STEEL, BLACK } from './things.js';
import { makeRoom, tileOf } from './kinds.js';
import { WALL, HIGH, CEIL, DOOR, STEP, STEPW, LOW, out as toStreet } from '../city/rooms.js';
import { inPoly } from '../city/geo.js';
const PI = Math.PI, H = PI / 2;

/* ---------- the parts every shop has ---------- */
// sign: [arabic, english]; look: { frame, board, ink, awning: [a, b], open: no glass, sill }
function front(k, r, sign, o) {
  if (!o.only && streetFront(k, r, sign, o, (q) => front(k, r, null, { ...o, ...q, only: true, awning: null }))) return; // First Circle and Rainbow Street: fronts.js
  const W = r.w, d = r.door, fr = o.frame, m = o.mat ?? 'paint';
  if (!r.mall) k.box('frontStone', W, 2.4, WALL + 0.02, 0, -2.406, -WALL / 2 + 0.01, '#dedbd4'); // the base under the floor, on a sloping street
  if (!r.mall) k.box('frontStone', STEPW * 2, 0.9, STEP, d, -0.904, STEP / 2 + 0.005, '#d2cfc7', { bevel: 0.012 }); // the step, in the middle of the door
  if (r.low) k.box('frontStone', STEPW * 2, 0.9, LOW, d, -0.904 - r.low, STEP + LOW / 2, '#d2cfc7', { bevel: 0.012 }); // a second one on a steep street
  k.box('frontStone', DOOR * 2, 0.03, WALL + 0.05, d, -0.018, -WALL / 2 + 0.01, '#c4bfb4', { bevel: 0.006 }); // the sill: a clean edge between tiles and street
  if (!o.only) for (const s of [-1, 1]) k.box('frontStone', 0.34, HIGH, WALL + 0.07, s * (W / 2 - 0.17), 0, -WALL / 2 + 0.035, o.pillarColor ?? '#eeebe4');
  if (!o.only) k.box('frontStone', W, 0.12, WALL + 0.12, 0, HIGH - 0.12, -WALL / 2 + 0.06, '#e7e4dd', { bevel: 0.01 });
  const x0 = -W / 2 + 0.34, x1 = W / 2 - 0.34, top = 2.62, sill = o.sill ?? 0.48;
  if (!o.only) k.box(m, x1 - x0, HIGH - 0.12 - top, 0.16, 0, top, -0.1, fr); if (!o.only) k.box(m, x1 - x0, 0.05, 0.24, 0, top - 0.02, -0.04, fr, { bevel: 0.012 }); if (!o.only) k.box(m, x1 - x0, 0.05, 0.22, 0, HIGH - 0.17, -0.03, fr, { bevel: 0.012 });
  if (sign) {
    const w = Math.min(x1 - x0 - 0.1, o.board ?? 5.2), p = k.print(1000, Math.round((1000 * 0.52) / w), (g, a, b) => { g.fillStyle = o.back; g.fillRect(0, 0, a, b); g.textAlign = 'center'; g.fillStyle = o.ink; font(g, b * 0.6); g.direction = 'rtl'; const q = sign[1] ? 0.7 : 0.5; g.fillText(sign[0], a * q, b * 0.54, a * (sign[1] ? 0.46 : 0.9)); g.direction = 'ltr'; if (sign[1]) { font(g, b * 0.36, 700); g.fillText(sign[1], a * 0.235, b * 0.54, a * 0.4); g.fillRect(a * 0.465, b * 0.24, 2.5, b * 0.52); } });
    k.box(m, w + 0.08, 0.6, 0.05, 0, top + 0.06, 0.0, o.frame2 ?? fr, { bevel: 0.01 }); k.card(p, w, 0.52, 0, top + 0.1, 0.028, 0, 0, '#ffffff', o.glow ? 'glowprint' : 'print');
    if (!o.awning) for (const x of [-0.36, 0, 0.36]) { k.tube('metal', [[x * w, top + 0.72, 0], [x * w, top + 0.82, 0.16], [x * w, top + 0.76, 0.3]], 0.011, BLACK, 8, 5); k.cyl('metal', 0.055, 0.02, 0.1, x * w, top + 0.68, 0.3, BLACK); }
  }
  // windows left and right of the door
  const panes = (a, b) => {
    const L = b - a; if (L < 0.25) return;
    if (o.open) return;
    k.box(m, L, sill, 0.14, (a + b) / 2, 0, -0.1, fr); k.box(m, L, 0.05, 0.26, (a + b) / 2, sill, -0.1, fr, { bevel: 0.012 });
    const n = Math.max(1, Math.round(L / 1.35)), c = L / n;
    for (let i = 0; i < n; i++) { const x = a + (i + 0.5) * c; k.box(m, c - 0.2, sill - 0.2, 0.02, x, 0.1, -0.025, o.panel ?? fr, { bevel: 0.008 }); k.box('glass', c - 0.05, top - sill - 0.05, 0.012, x, sill + 0.05, -0.1, '#cfe0e4'); }
    for (let i = 0; i <= n; i++) k.box(m, 0.055, top - sill, 0.1, a + i * c + (i ? (i === n ? -0.0275 : 0) : 0.0275), sill, -0.1, fr);
    if (o.bars) k.box(m, L, 0.05, 0.08, (a + b) / 2, 2.12, -0.1, fr);
  };
  if (!o.only) { panes(x0, d - DOOR - 0.06); panes(d + DOOR + 0.06, x1); }
  // the open door: two leaves folded inwards
  for (const s of [-1, 1]) {
    k.box(m, 0.1, top, WALL, d + s * (DOOR + 0.05), 0, -WALL / 2, fr);
    if (!o.noleaf) k.at(d + s * (DOOR + 0.02), 0, -WALL, s * (H - 0.1), () => { // each leaf 0.74 wide
      const c = s * 0.38; for (const [x, w] of [[c - 0.33, 0.09], [c + 0.33, 0.09]]) k.box(m, w, 2.28, 0.045, x, 0.02, 0, fr, { bevel: 0.006 });
      for (const [y, h] of [[0.02, 0.5], [2.2, 0.1], [1.32, 0.05]]) k.box(m, 0.6, h, 0.04, c, y, 0, fr); if (!o.solid) k.box('glass', 0.6, 1.7, 0.01, c, 0.52, 0, '#cfe0e4'); else k.box(m, 0.6, 1.72, 0.03, c, 0.5, 0, fr);
      for (const z of [-0.05, 0.05]) k.box('metal', 0.022, 0.3, 0.022, s * 0.66, 0.95, z, BRASS, { bevel: 0.008 });
    });
  }
  k.box(m, DOOR * 2, 0.06, 0.14, d, 2.3, -0.1, fr); if (!o.solid) k.box('glass', DOOR * 2, 0.26, 0.012, d, 2.36, -0.1, '#cfe0e4');
  if (o.awning) { // striped cloth on an iron frame
    const n = Math.round((W - 0.5) / 0.32), c = (W - 0.5) / n;
    for (let i = 0; i < n; i++) { const x = -W / 2 + 0.25 + (i + 0.5) * c; k.box('cloth', c, 0.018, 1.14, x, 2.5, 0.52, o.awning[i % 2], { rot: [0.42, 0, 0] }); k.box('cloth', c, 0.16, 0.012, x, 2.12, 1.045, o.awning[i % 2]); }
    for (const x of [-W / 2 + 0.28, W / 2 - 0.28]) k.tube('metal', [[x, 2.2, 0.02], [x, 2.16, 0.5], [x, 2.26, 1.03]], 0.014, '#8b8d8f', 6, 5);
  }
}
// floor, walls, ceiling. wall: colour; low: [height, material, colour] for the lower part
function shell(k, r, { wall = '#eadfca', low = null, ceil = '#f1ebdf', beams = null, wallMat = 'plaster', skirt = DARK, backMat, backColor } = {}) {
  const W = r.w - 0.24, D = r.d, t = 0.1, zc = -(D + WALL) / 2, L = D - WALL;
  k.box('floor', W, 0.1, L + 0.2, 0, -0.1, zc + 0.1, '#ffffff');
  for (const s of [-1, 1]) k.box(wallMat, t, CEIL, L, s * (W / 2 + t / 2), 0, zc, wall);
  k.box(backMat ?? wallMat, W + 0.2, CEIL, t, 0, 0, -D - t / 2, backColor ?? wall);
  k.box('plaster', W + 0.2, 0.1, L + 0.12, 0, CEIL, zc, ceil);
  k.box('plaster', r.w - 0.05, 0.5, 0.06, 0, 2.6, -WALL + 0.02, ceil); // above the window, inside
  const line = (y, h, d, m, c) => { for (const s of [-1, 1]) k.box(m, d, h, L, s * (W / 2 - d / 2), y, zc, c); k.box(m, W, h, d, 0, y, -D + d / 2, c); };
  if (low) { const [h, m, c] = low; line(0, h, 0.02, m, c); line(h, 0.05, 0.045, 'wood', skirt); }
  line(0, 0.1, 0.03, low ? 'wood' : 'paint', skirt); line(CEIL - 0.07, 0.07, 0.05, 'plaster', ceil);
  if (beams) for (let z = -1.1; z > -D + 0.3; z -= 1.25) k.box('wood', W, 0.14, 0.11, 0, CEIL - 0.14, z, beams, { bevel: 0.01 });
}
// a counter: wooden front, stone top. x: middle, w: length
function counter(k, x, z, w, { h = 1.02, d = 0.62, color = WALNUT, top = '#e8e2d6', panel = 'wood' } = {}) {
  k.at(x, 0, z, 0, () => {
    k.box('wood', w, h - 0.05, d - 0.08, 0, 0, -0.02, color); k.box('paint', w - 0.02, 0.1, d - 0.06, 0, 0, 0, BLACK);
    const n = Math.max(1, Math.round(w / 0.5)), c = w / n; for (let i = 0; i < n; i++) k.box(panel, c - 0.05, h - 0.26, 0.025, -w / 2 + (i + 0.5) * c, 0.15, d / 2 - 0.055, color, { bevel: 0.008, up: true });
    k.box('gloss', w + 0.06, 0.05, d + 0.04, 0, h - 0.05, 0, top, { bevel: 0.014 }); k.block(0, 0, w + 0.06, d + 0.06);
  });
}
// a list on the wall: [[arabic, english, price], ...]
function board(k, title, rows, { back = '#20231f', ink = '#f3ecdb', gold = '#e2b765' } = {}, w = 560, h = 640) {
  return k.print(w, h, (g, W, Hh) => {
    g.fillStyle = back; g.fillRect(0, 0, W, Hh); g.fillStyle = 'rgba(255,255,255,.03)'; for (let i = 0; i < 60; i++) g.fillRect(rnd() * W, rnd() * Hh, 90, 1.5);
    g.textAlign = 'center'; g.fillStyle = gold; font(g, 50); g.direction = 'rtl'; g.fillText(title, W / 2, 46); g.fillRect(W / 2 - 70, 82, 140, 2.5);
    const s = (Hh - 110) / rows.length; rows.forEach(([a, e, p], i) => { const y = 104 + (i + 0.45) * s; g.textAlign = 'right'; g.direction = 'rtl'; g.fillStyle = ink; font(g, Math.min(34, s * 0.52)); g.fillText(a, W - 28, y - s * 0.13, W * 0.6); g.textAlign = 'right'; g.direction = 'ltr'; g.fillStyle = 'rgba(243,236,219,.62)'; font(g, Math.min(20, s * 0.32), 500); g.fillText(e, W - 28, y + s * 0.27, W * 0.62); g.textAlign = 'left'; g.fillStyle = gold; font(g, Math.min(32, s * 0.5), 700); g.fillText(p >= 1000 ? p.toLocaleString('en-US') : p.toFixed(2), 28, y); });
  });
}
// simple framed pictures: hills with houses, an olive branch, stitched pattern
const art = {
  hills: (k) => k.print(300, 220, (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#f2c58a'); s.addColorStop(1, '#f7e6c8'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.fillStyle = '#e88b4a'; g.beginPath(); g.arc(w * 0.72, 62, 24, 0, 7); g.fill(); for (let j = 0; j < 3; j++) for (let i = 0; i < 26; i++) { const x = i * 13 - 8, y = 105 + j * 34 + 22 * Math.sin(i * 0.35 + j * 2), v = 205 - j * 28 + rnd() * 24; g.fillStyle = `rgb(${v},${v * 0.86},${v * 0.66})`; g.fillRect(x, y, 14, h); g.fillStyle = `rgba(70,45,30,.6)`; for (let q = 0; q < 3; q++) g.fillRect(x + 4, y + 8 + q * 15, 4, 6); } }),
  stitch: (k, a = '#a51c26') => k.print(160, 220, (g, w, h) => { g.fillStyle = '#17130f'; g.fillRect(0, 0, w, h); const c = 5; for (let y = 0; y < h / c; y++) for (let x = 0; x < w / c; x++) { const u = Math.abs(((x + 0.5) % 16) - 8), v = Math.abs((y % 16) - 8), q = Math.round(u + v); if (q === 7 || q === 3 || (u < 1.2 && v < 5) || (v < 1 && u < 5) || x < 1 || x > w / c - 2) { g.fillStyle = q === 3 ? '#d99a35' : a; g.fillRect(x * c + 0.6, y * c + 0.6, c - 1.2, c - 1.2); } } }),
  olive: (k) => k.print(200, 260, (g, w, h) => { g.fillStyle = '#f0e8d6'; g.fillRect(0, 0, w, h); g.strokeStyle = '#6d5b3a'; g.lineWidth = 3; g.beginPath(); g.moveTo(w * 0.3, h - 20); g.quadraticCurveTo(w * 0.35, h * 0.5, w * 0.68, 26); g.stroke(); for (let i = 0; i < 17; i++) { const t = i / 17, x = w * (0.3 + 0.38 * t * t + 0.02), y = h - 24 - t * (h - 50), s = i % 2 ? 1 : -1; g.save(); g.translate(x, y); g.rotate(s * 0.9 - 0.3); g.fillStyle = i % 3 ? '#6f7f4a' : '#8a9a63'; g.beginPath(); g.ellipse(0, -19, 6, 20, 0, 0, 7); g.fill(); g.restore(); if (i % 5 === 2) { g.fillStyle = '#4a3b4a'; g.beginPath(); g.ellipse(x + s * 9, y + 6, 6, 8, 0, 0, 7); g.fill(); } } }),
};
for (const n in art) { const f = art[n]; art[n] = (k, c = '') => ((k.memo ??= {})[n + c] ??= c ? f(k, c) : f(k)); } // each picture is drawn once in a shop
// printed packs for shelves; invented names only
const PACKS = [['قهوة', '#5b2f1c'], ['شاي', '#b8371f'], ['سكر', '#2f63a8'], ['أرز', '#e6dfcd'], ['بسكويت', '#e3a02c'], ['حليب', '#f3f5f7'], ['زعتر', '#5c7a34'], ['طحينة', '#d8b775'], ['معكرونة', '#24558c'], ['صابون', '#7fb28b'], ['شيبس', '#d8322a'], ['عدس', '#d9772b']];
const packs = (k, l = PACKS) => l.map(([t, color], i) => ({ color, p: k.print(92, 120, (g, w, h) => { g.fillStyle = color; g.fillRect(0, 0, w, h); const light = /^#[ef]/.test(color); g.fillStyle = light ? '#b03328' : '#fff6e2'; g.beginPath(); i % 3 === 0 ? g.arc(w / 2, h * 0.42, 34, 0, 7) : i % 3 === 1 ? g.rect(0, h * 0.22, w, h * 0.38) : g.ellipse(w / 2, h * 0.42, 42, 25, -0.2, 0, 7); g.fill(); g.fillStyle = light ? '#fff6e2' : color; g.textAlign = 'center'; font(g, 25); g.fillText(t, w / 2, h * 0.43, 66); g.fillStyle = light ? '#33527d' : 'rgba(255,246,226,.75)'; g.fillRect(12, h * 0.8, w - 24, 5); g.fillRect(26, h * 0.88, w - 52, 4); }) }));
// a glass case on a counter
function vitrine(k, x, y, z, w, h = 0.42, d = 0.46, rows = 2) { k.at(x, y, z, 0, () => { k.box('metal', w, 0.03, d, 0, 0, 0, BRASS); k.box('metal', w, 0.02, d, 0, h, 0, BRASS); for (const a of [-1, 1]) for (const b of [-1, 1]) k.box('metal', 0.015, h, 0.015, a * (w / 2 - 0.008), 0, b * (d / 2 - 0.008), BRASS); k.box('case', w - 0.02, h - 0.03, 0.008, 0, 0.03, d / 2 - 0.006, '#e4f0f0'); for (const a of [-1, 1]) k.box('case', 0.008, h - 0.03, d - 0.02, a * (w / 2 - 0.006), 0.03, 0, '#e4f0f0'); if (rows > 1) k.box('case', w - 0.03, 0.008, d - 0.05, 0, h * 0.52, 0, '#e4f0f0'); k.box('glow', w - 0.06, 0.012, 0.02, 0, h - 0.014, d / 2 - 0.03, '#ffe6b8'); }); }
const tray = (k, x, y, z, w, d, color = '#b9bcbe') => { k.box('metal', w, 0.012, d, x, y, z, color, { bevel: 0.005 }); };
function pastry(k, kind, x, y, z) {
  if (kind === 'maamoul') { k.turn('cloth', [[0, 0], [0.032, 0], [0.034, 0.014], [0.024, 0.028], [0, 0.034]], x, y, z, '#dcb277', 10); k.cyl('cloth', 0.006, 0.014, 0.004, x, y + 0.032, z, '#f6e6c6', { n: 8 }); }
  if (kind === 'baklawa') { k.box('gloss', 0.05, 0.026, 0.036, x, y, z, '#c9822f', { rot: [0, 0.5, 0] }); k.box('cloth', 0.02, 0.008, 0.014, x, y + 0.026, z, '#7c9a3c', { rot: [0, 0.5, 0] }); }
  if (kind === 'kaak') k.add('cloth', new T.TorusGeometry(0.055, 0.019, 7, 16), '#c07f3c', x, y + 0.018, z, [H, 0, 0]);
  if (kind === 'bread') k.turn('cloth', [[0, 0], [0.12, 0.002], [0.128, 0.012], [0.09, 0.026], [0, 0.031]], x, y, z, pick(['#e2c08a', '#d9b276', '#e8cb9b']), 16);
  if (kind === 'manakish') { k.cyl('cloth', 0.13, 0.125, 0.016, x, y, z, '#d9ae6c', { n: 20 }); k.cyl('cloth', 0.108, 0.108, 0.004, x, y + 0.015, z, pick(['#56612a', '#566128', '#f0dfb0']), { n: 18 }); }
  if (kind === 'falafel') k.ball('cloth', 0.027, x, y + 0.022, z, pick(['#8a5420', '#7a4517', '#96602a']), 0.85, 7);
}
import * as T from 'three';
import { mound } from './meals.js';
const bowl = (k, x, y, z, r, out, inside, fill = 0.7) => { k.turn('gloss', [[0, 0], [r * 0.55, 0], [r, r * 0.55], [r * 0.95, r * 0.55], [r * 0.5, 0.012]], x, y, z, out, 20); k.cyl('gloss', r * 0.6, r * (0.55 + 0.4 * fill), r * 0.55 * fill * 0.6, x, y + 0.012, z, inside, { n: 20 }); };

/* ---------- the shops ---------- */
export const SHOPS = {
  *coffee(k, r, menu) {
    const W = r.w - 0.24, D = r.d, R = W / 2;
    front(k, r, ['ڤي إل كيه للقهوة', 'VLK Coffee'], { frame: '#14171a', panel: '#1c2024', back: '#14171a', ink: '#e6c58a', frame2: BRASS, pillarColor: '#d8d3c9', bars: true }); k.cut(); yield 'front';
    shell(k, r, { wall: '#d9c7a8', low: [1.05, 'wood', '#4b2f1f'], beams: '#3b2517', ceil: '#ece2d0', backMat: 'glaze', backColor: '#2f4a43' });
    // the counter
    const cz = -D + 2.15, cx = 0.75, cw = 5.0; counter(k, cx, cz, cw, { color: '#3d271a', top: '#1f2123' });
    k.at(cx + 1.35, 1.02, cz - 0.02, PI, () => F.espresso(k)); k.at(cx + 0.62, 1.02, cz - 0.05, PI, () => F.grinder(k));
    vitrine(k, cx - 1.6, 1.02, cz, 1.5);
    for (let i = 0; i < 9; i++) for (const z of [-0.09, 0.09]) pastry(k, i < 5 ? 'maamoul' : 'baklawa', cx - 2.2 + i * 0.13, 1.055, cz + z);
    for (let i = 0; i < 6; i++) pastry(k, 'kaak', cx - 2.15 + i * 0.2, 1.25, cz);
    k.box('metal', 0.26, 0.2, 0.2, cx - 0.35, 1.02, cz - 0.05, '#22252a', { bevel: 0.02 }); k.box('glow', 0.22, 0.13, 0.006, cx - 0.35, 1.06, cz - 0.156, '#7fb7c9');
    for (let i = 0; i < 3; i++) F.jar(k, cx + 2.05 + i * 0.17, 1.02, cz + 0.12, ['#2b160c', '#6b3a1c', '#a8713c'][i], 0.07, 0.22);
    // shelves behind it
    k.at(cx, 0, -D + 0.2, 0, () => {
      k.box('wood', 4.6, 0.86, 0.42, 0, 0, 0.03, '#3d271a'); k.box('gloss', 4.66, 0.045, 0.48, 0, 0.86, 0.03, '#d9d2c5', { bevel: 0.012 }); k.block(0, 0.03, 4.66, 0.5);
      for (const y of [1.45, 1.95]) { k.box('wood', 2.1, 0.045, 0.26, -1.2, y, -0.05, '#5b3a25', { bevel: 0.008 }); for (const x of [-2.1, -0.3]) k.box('metal', 0.02, 0.16, 0.2, x, y - 0.16, -0.08, BRASS); }
      for (let i = 0; i < 11; i++) F.jar(k, -2.12 + i * 0.185, 1.495, -0.05, pick(['#2b160c', '#4a2713', '#7a4a24', '#5f7a3a', '#a5571e']), 0.066, 0.24);
      for (let i = 0; i < 8; i++) k.box('cloth', 0.13, 0.25, 0.085, -2.1 + i * 0.17, 1.995, -0.05, i % 3 ? '#b98a57' : '#1c2024', { bevel: 0.02 }); for (let i = 0; i < 4; i++) F.stack(k, -0.62 + i * 0.13, 1.995, -0.05, 5);
      for (let i = 0; i < 6; i++) F.stack(k, -2 + i * 0.12, 0.905, 0.05, 4 + (i % 3)); F.dallah(k, -0.95, 0.905, 0.05, 1.05); F.dallah(k, -0.6, 0.905, 0.02, 0.8); for (let i = 0; i < 5; i++) F.glassTea(k, -0.25 + i * 0.1, 0.905, 0.08);
    });
    const p = board(k, 'قائمة القهوة', menu.map((m) => [m.ar, m.en, m.price]), {}, 600, 520); F.picture(k, p, 2.05, 1.62, cx + 1.25, 1.2, -D + 0.02, 0, BRASS);
    const logo = k.print(230, 230, (g, w) => { g.fillStyle = '#14171a'; g.beginPath(); g.arc(w / 2, w / 2, w / 2, 0, 7); g.fill(); g.strokeStyle = '#e6c58a'; g.lineWidth = 6; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 14, 0, 7); g.stroke(); g.fillStyle = '#e6c58a'; g.textAlign = 'center'; font(g, 82); g.fillText('VLK', w / 2, w * 0.47); font(g, 34); g.fillText('قهوة', w / 2, w * 0.72); });
    k.add('wood', new T.CylinderGeometry(0.44, 0.44, 0.04, 40), BRASS, -R + 0.03, 1.95, -2.9, [0, 0, H]); { const g = new T.CircleGeometry(0.41, 40), V = g.attributes.uv; for (let i = 0; i < V.count; i++) V.setXY(i, logo[0] + (logo[2] - logo[0]) * V.getX(i), logo[1] + (logo[3] - logo[1]) * V.getY(i)); k.add('print', g, '#ffffff', -R + 0.056, 1.95, -2.9, [0, H, 0]); }
    // a long bench on the right with small round tables, tables for two on the left, high stools at the window
    const seats = [], tb = (x, z) => { k.at(x, 0, z, 0, () => F.table(k, { w: 0.66, round: true })); k.post(x, z, 0.24); return { x, z, h: 0.74 }; }, ch = (x, z, yaw, t) => { k.at(x, 0, z, yaw, () => F.chair(k)); const s = { x, z, yaw, h: 0.47, table: t }; s.solid = k.solid[k.solid.push({ x, z, r: 0.18 }) - 1]; seats.push(s); };
    k.at(R - 0.27, 0, -4.7, -H, () => { F.bench(k, 5.0); k.block(0, 0, 5.0, 0.5); });
    for (const z of [-2.9, -4.7, -6.5]) { const t = tb(R - 0.98, z); seats.push({ x: R - 0.33, z, yaw: -H, h: 0.45, table: t, sofa: true }); ch(R - 1.62, z, H, t); }
    for (const z of [-3.9, -5.9]) { const t = tb(-R + 1.0, z); ch(-R + 1.0, z + 0.62, PI, t); ch(-R + 1.0, z - 0.62, 0, t); }
    k.box('wood', 3.5, 0.05, 0.36, 2.15, 0.98, -0.52, WALNUT, { bevel: 0.012 }); for (const x of [0.6, 3.7]) k.box('metal', 0.03, 0.98, 0.03, x, 0, -0.5, BLACK); k.block(2.15, -0.5, 3.5, 0.34);
    for (const x of [1.0, 2.0, 3.0]) { k.at(x, 0, -1.02, PI, () => F.stool(k)); seats.push({ x, z: -1.02, yaw: 0, h: 0.72, table: { x, z: -0.55, h: 1.03 }, solid: k.solid[k.solid.push({ x, z: -1.02, r: 0.16 }) - 1] }); }
    F.picture(k, art.hills(k), 1.0, 0.72, -R + 0.01, 1.45, -4.9, H); F.picture(k, art.olive(k), 0.5, 0.65, -R + 0.01, 1.45, -6.15, H); F.picture(k, art.hills(k), 0.9, 0.62, R - 0.01, 1.5, -3.6, -H); F.picture(k, art.stitch(k), 0.42, 0.58, R - 0.01, 1.5, -4.75, -H); F.picture(k, art.olive(k), 0.46, 0.6, R - 0.01, 1.5, -5.75, -H);
    k.at(-R + 0.42, 0, -0.75, 0, () => F.plant(k, 1.45)); k.at(R - 0.4, 0, -7.75, 0, () => F.plant(k, 1.25, '#3a3d40'));
    for (const [x, z] of [[R - 0.98, -2.9], [R - 0.98, -6.5], [-R + 1.0, -4.9]]) k.at(x, 0, z, 0, () => F.pendant(k, 2.05, CEIL - 0.13, BLACK, 0.19, 2.1)); for (const x of [cx - 1.5, cx, cx + 1.5]) k.at(x, 0, cz + 0.05, 0, () => F.pendant(k, 2.15, CEIL, BRASS, 0.13, 1.5));
    return { seats, owner: [cx - 0.35, cz - 0.72, 0], serve: [[-R + 0.62, cz - 0.72], [-R + 0.62, cz + 0.9], [0.55, cz + 0.95]], aisle: 0.55, order: [cx - 0.35, cz + 0.85], guests: [[2, 'sip'], [6, null]] };
  },

  *falafel(k, r, menu) {
    const W = r.w - 0.24, D = r.d, R = W / 2;
    front(k, r, ['مطعم أبو فادي', 'Falafel and hummus'], { frame: '#1f5a4a', panel: '#2a6a58', back: '#1f5a4a', ink: '#fff2d2', awning: ['#1f6a54', '#f1e8d2'], pillarColor: '#e3d8c1' }); k.cut(); yield 'front';
    shell(k, r, { wall: '#f0e6d0', low: [1.35, 'glaze', '#5d9c8c'], ceil: '#f3eee3', skirt: '#e8e2d2' });
    const cz = -D + 1.85, cx = -0.55, cw = 4.4; counter(k, cx, cz, cw, { color: '#2a6a58', top: '#e6e4de', panel: 'glaze' });
    // the food on it
    vitrine(k, cx - 0.9, 1.02, cz, 2.3, 0.34, 0.5, 1);
    [['#e7d3a4', '#d9c08c'], ['#c9402c', '#c0382a'], ['#7fa04a', '#6f9440'], ['#d6589a', '#cf4d92'], ['#e9e1cf', '#efe9da'], ['#a5763f', '#8f6534']].forEach(([a, b], i) => { const x = cx - 1.86 + i * 0.38; k.box('metal', 0.34, 0.1, 0.4, x, 1.05, cz, STEEL); k.box('cloth', 0.31, 0.03, 0.37, x, 1.14, cz, a, { bevel: 0.012 }); for (let q = 0; q < 16; q++) k.box('cloth', 0.03 + rnd() * 0.02, 0.02, 0.03 + rnd() * 0.02, x + (rnd() - 0.5) * 0.25, 1.162, cz + (rnd() - 0.5) * 0.3, b, { rot: [rnd(), rnd() * 3, rnd()] }); });
    k.cyl('metal', 0.25, 0.29, 0.13, cx + 0.72, 1.02, cz, '#aab0b3', { n: 28 }); for (let i = 0; i < 46; i++) { const a = i * 2.4, q = 0.036 * Math.sqrt(i); pastry(k, 'falafel', cx + 0.72 + Math.sin(a) * q, 1.13 + 0.05 * (1 - q / 0.26), cz + Math.cos(a) * q); }
    for (let i = 0; i < 7; i++) pastry(k, 'bread', cx + 1.35 + (i % 2) * 0.03, 1.02 + i * 0.026, cz + 0.03); for (let i = 0; i < 6; i++) pastry(k, 'bread', cx + 1.72, 1.02 + i * 0.026, cz - 0.06);
    // the kitchen wall: fryer, pots, shelf
    k.at(cx, 0, -D + 0.34, 0, () => { k.box('metal', 4.2, 0.9, 0.6, 0, 0, 0, '#b9bdbf', { bevel: 0.01 }); k.block(0, 0, 4.2, 0.66); k.box('metal', 0.7, 0.12, 0.48, -1.3, 0.9, 0, '#8b9093', { bevel: 0.01 }); k.box('gloss', 0.62, 0.012, 0.4, -1.3, 1.01, 0, '#8a5a1c'); for (let i = 0; i < 14; i++) pastry(k, 'falafel', -1.5 + rnd() * 0.42, 1.005, -0.14 + rnd() * 0.28);
      for (const [x, s] of [[-0.35, 0.2], [0.2, 0.17]]) { k.cyl('metal', s, s, s * 1.35, x, 0.9, 0, STEEL, { n: 26 }); k.cyl('metal', s * 1.03, s * 1.03, 0.018, x, 0.9 + s * 1.35, 0, '#a4a9ac', { n: 26 }); k.ball('paint', 0.022, x, 0.94 + s * 1.35, 0, BLACK); }
      k.box('metal', 4.1, 0.55, 0.6, 0, 2.2, 0, '#c3c7c9', { bevel: 0.02 }); k.box('metal', 1.9, 0.03, 0.26, 1.0, 1.55, -0.15, STEEL); for (let i = 0; i < 8; i++) bowl(k, 0.2 + i * 0.23, 1.58, -0.14, 0.1, '#e8e2d2', '#e8e2d2', 0.1); for (let i = 0; i < 6; i++) F.jar(k, 0.75 + i * 0.2, 0.9, -0.12, pick(['#d6589a', '#7fa04a', '#c9402c']), 0.08, 0.24, '#d8322a'); });
    const p = board(k, 'المنيو', menu.map((m) => [m.ar, m.en, m.price]), { back: '#f6eeda', ink: '#24372f', gold: '#b23a24' }, 560, 520); F.picture(k, p, 1.3, 1.2, R - 0.01, 1.5, cz + 1.4, -H, '#1f5a4a');
    const seats = [], ch = (x, z, yaw, t) => { k.at(x, 0, z, yaw, () => F.chair(k, '#7a4a2a', '#b07a48')); const s = { x, z, yaw, h: 0.47, table: t }; s.solid = k.solid[k.solid.push({ x, z, r: 0.18 }) - 1]; seats.push(s); };
    for (const [x, z] of [[-R + 0.62, -1.55], [-R + 0.62, -3.35], [R - 0.62, -3.0]]) {
      const t = { x, z, h: 0.74 }; k.at(x, 0, z, 0, () => { F.table(k, { w: 0.72, d: 0.72, top: '#f2ece0' }); k.cyl('gloss', 0.03, 0.035, 0.09, 0, 0.74, -0.27, '#e8e2d2'); k.box('paint', 0.1, 0.07, 0.06, 0.14, 0.74, -0.27, '#f7f5ee', { bevel: 0.01 }); F.bottle(k, -0.13, 0.74, -0.28, '#b98a1c', 0.2); }); k.block(x, z, 0.6, 0.6); ch(x, z + 0.66, PI, t); ch(x, z - 0.66, 0, t);
    }
    F.picture(k, art.hills(k), 0.9, 0.64, -R + 0.01, 1.65, -2.4, H, OAK); F.picture(k, art.olive(k), 0.42, 0.56, R - 0.01, 1.65, -1.7, -H, OAK);
    k.at(R - 0.42, 0, -D + 0.42, 0, () => F.fridge(k, 0.74, ['#d98a1f', '#c9302c', '#f1efe8', '#2f7d4f'], k.print(200, 50, (g, w, h) => { g.fillStyle = '#1f5a4a'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff2d2'; g.textAlign = 'center'; font(g, 34); g.fillText('مشروبات باردة', w / 2, h / 2 + 2, 180); })));
    for (const [x, z] of [[-1.3, -1.6], [1.3, -2.4], [cx - 0.9, cz + 0.1], [cx + 1.0, cz + 0.1]]) k.at(x, 0, z, 0, () => F.pendant(k, 2.2, CEIL, '#1f5a4a', 0.18, 2.3));
    return { seats, owner: [cx + 0.1, cz - 0.62, 0], serve: [[R - 0.95, cz - 0.62], [R - 0.95, cz + 0.8], [0.15, cz + 0.8]], aisle: 0.15, order: [cx + 0.1, cz + 0.85], guests: [[1, 'eat']] };
  },

  *bakery(k, r) {
    const W = r.w - 0.24, D = r.d, R = W / 2;
    front(k, r, ['مخبز ريما', "Rima's Bakery"], { frame: '#7b3a22', mat: 'wood', panel: '#8c4629', back: '#6d2f1c', ink: '#ffe9c4', awning: ['#a8402a', '#f4e6cb'], pillarColor: '#e8dcc2' }); k.cut(); yield 'front';
    shell(k, r, { wall: '#f1ddb8', low: [1.0, 'glaze', '#e8c998'], beams: '#6b4325', ceil: '#f5ecd9', skirt: '#7b4a2b' });
    // stone oven in the back wall
    k.at(R - 1.65, 0, -D + 0.62, 0, () => { k.box('stone', 2.7, 2.3, 1.1, 0, 0, 0, '#c9a27c', { bevel: 0.03 }); k.block(0, 0, 2.7, 1.16, 2.4); k.box('stone', 1.5, 0.12, 0.32, 0, 0.94, 0.62, '#8f7a66', { bevel: 0.01 });
      k.box('paint', 1.06, 0.4, 0.02, 0, 1.08, 0.552, '#120a06'); k.cyl('paint', 0.53, 0.53, 0.02, 0, 1.47, 0.552, '#120a06', { n: 30, rot: [H, 0, 0] }); for (let i = 0; i <= 10; i++) { const a = -H + (i / 10) * PI; k.box('stone', 0.17, 0.2, 0.09, Math.sin(a) * 0.63, 1.38 + Math.cos(a) * 0.63, 0.57, i % 2 ? '#a5563a' : '#b8694a', { rot: [0, 0, -a], bevel: 0.01 }); }
      for (let i = 0; i < 16; i++) k.ball('glow', 0.05 + rnd() * 0.05, (rnd() - 0.5) * 0.85, 1.1 + rnd() * 0.06, 0.56, pick(['#ff7a1c', '#ff5a10', '#ffb347']), 0.6, 6); k.box('stone', 1.0, 0.8, 0.8, 0, 2.3, -0.1, '#c9a27c'); k.lamp(0, 1.35, 0.95, 1.1);
      k.at(1.0, 0, 0.85, 0.1, () => { k.cyl('wood', 0.016, 0.016, 1.7, 0, 0, 0, OAK, { rot: [-0.16, 0, 0] }); k.box('wood', 0.3, 0.4, 0.015, 0, 1.6, -0.28, OAK, { bevel: 0.006, rot: [-0.16, 0, 0] }); }); });
    // counter with sweets
    const cz = -D + 3.05, cx = 1.05, cw = 5.0; counter(k, cx, cz, cw, { color: '#8a4f2c', top: '#efe6d4' }); vitrine(k, cx + 0.95, 1.02, cz, 2.8, 0.44, 0.5);
    for (let i = 0; i < 17; i++) for (const z of [-0.13, 0, 0.13]) pastry(k, i < 9 ? 'maamoul' : 'baklawa', cx - 0.33 + i * 0.16, 1.055, cz + z); for (let i = 0; i < 11; i++) for (const z of [-0.08, 0.08]) pastry(k, i % 4 === 3 ? 'maamoul' : 'kaak', cx - 0.3 + i * 0.245, 1.26, cz + z);
    k.box('metal', 0.24, 0.16, 0.2, cx - 1.4, 1.02, cz - 0.05, '#2a2c2f', { bevel: 0.02 }); k.box('metal', 0.3, 0.025, 0.24, cx - 1.95, 1.09, cz, STEEL); k.box('paint', 0.22, 0.07, 0.2, cx - 1.95, 1.02, cz, '#d8d8d4');
    // racks of bread on the left, a table of manakish in the middle
    k.at(-R + 0.3, 0, -4.05, H, () => { F.shelves(k, 3.6, 2.15, 0.52, [0.35, 0.78, 1.21, 1.64].map((y, j) => [y, (y) => { for (let x = -1.62; x < 1.66; x += j % 2 ? 0.25 : 0.29) for (const z of [-0.1, 0.12]) { const n = 2 + Math.floor(rnd() * 3); if (j % 2) for (let q = 0; q < 3; q++) pastry(k, 'kaak', x, y + q * 0.034, z); else for (let q = 0; q < n; q++) pastry(k, 'bread', x, y + q * 0.028, z); } }]), '#9a6a3e'); k.block(0, 0, 3.7, 0.56, 2.2); });
    k.at(0.2, 0, -2.35, 0, () => { F.table(k, { w: 1.7, d: 0.85, h: 0.84, top: '#b98a57', mat: 'wood' }); k.block(0, 0, 1.75, 0.9); for (const x of [-0.42, 0.42]) { tray(k, x, 0.84, 0, 0.72, 0.62); for (const a of [-0.17, 0.17]) for (const b of [-0.15, 0.15]) pastry(k, 'manakish', x + a, 0.852, b); } });
    for (const [x, z] of [[R - 0.75, -1.05], [R - 1.45, -1.05]]) k.at(x, 0, z, 0, () => { F.crate(k, 0.6, 0.42, 0.5, '#a97a48'); for (let i = 0; i < 9; i++) k.box('cloth', 0.055, 0.52, 0.055, -0.2 + (i % 5) * 0.1, 0.18 + rnd() * 0.05, -0.08 + (i > 4 ? 0.15 : 0), '#c98d48', { bevel: 0.024, rot: [0.12 * (rnd() - 0.5), 0, 0.3 * (rnd() - 0.5)] }); k.block(0, 0, 0.62, 0.44); });
    const p = board(k, 'من الفرن', [['معمول بتمر', "Ma'amoul, dates", 0.35], ['كعك بسمسم', 'Sesame kaak', 0.25], ['منقوشة زعتر', "Za'atar manousheh", 0.5], ['بقلاوة', 'Baklawa, 1 piece', 0.4], ['خبز، كيلو', 'Bread, 1 kg', 0.32]], { back: '#4a2415', ink: '#ffeed2', gold: '#f0b75c' }, 520, 460); F.picture(k, p, 1.35, 1.2, -1.6, 1.55, -D + 0.02, 0, OAK); F.picture(k, art.olive(k), 0.5, 0.66, R - 0.01, 1.6, -3.3, -H, OAK);
    for (const [x, z] of [[0.2, -2.35], [-2.6, -4.0], [cx - 0.6, cz + 0.05], [cx + 1.5, cz + 0.05]]) k.at(x, 0, z, 0, () => F.pendant(k, 2.12, CEIL - 0.14, '#7b3a22', 0.19, 2.4));
    return { owner: [cx - 0.75, cz - 0.68, 0], order: [cx - 0.75, cz + 0.85], guests: [[-1.6, -3.4, 2.6]] };
  },

  *veg(k, r) {
    const W = r.w - 0.24, D = r.d, R = W / 2;
    front(k, r, ['خضار أبو محمود', 'Fruit and vegetables'], { frame: '#3f5f2c', back: '#38562a', ink: '#fff3d0', awning: ['#3f7a34', '#f3ecd6'], open: true, noleaf: true, solid: true, pillarColor: '#e6dcc6' }); k.cut(); yield 'front';
    shell(k, r, { wall: '#e9e4cd', low: [1.2, 'glaze', '#a9c58d'], ceil: '#f2eee2', skirt: '#dcd6c0' });
    const items = [];
    // sloping stands: crates in two steps. Real fruit models are put in by index.js
    const stand = (x, z, yaw, n, kinds) => k.at(x, 0, z, yaw, () => {
      const w = n * 0.6; k.box('wood', w + 0.06, 0.5, 0.42, 0, 0, 0.2, '#8d6a42'); k.box('wood', w + 0.06, 0.74, 0.42, 0, 0, -0.22, '#8d6a42'); k.block(0, 0, w + 0.08, 0.9);
      for (let i = 0; i < n; i++) for (const [j, y, zz] of [[0, 0.52, 0.2], [1, 0.76, -0.22]]) { const cx = -w / 2 + (i + 0.5) * 0.6; k.at(cx, y, zz, 0, () => { k.add('wood', new T.BoxGeometry(0.01, 0.01, 0.01), '#8d6a42'); F.crate(k, 0.56, 0.4, 0.14); }); const v = new T.Vector3(cx, y + 0.02, zz).applyMatrix4(k.M); items.push({ kind: kinds[(i * 2 + j) % kinds.length], x: v.x, y: v.y, z: v.z, yaw: yaw + 0 }); }
    });
    stand(-1.98, -0.72, 0, 3, ['tomato', 'cucumber', 'food_lime_01', 'food_avocado_01', 'tomato', 'lemon']); stand(1.98, -0.72, 0, 3, ['food_apple_01', 'orange', 'bananas', 'food_pomegranate_01', 'orange', 'food_apple_01']);
    stand(-R + 0.46, -3.7, H, 5, ['sweet_potato', 'yellow_onion', 'tomato', 'eggplant', 'cucumber', 'yellow_onion', 'lemon', 'sweet_potato']); stand(R - 0.46, -3.9, -H, 4, ['orange', 'food_apple_01', 'food_pomegranate_01', 'bananas', 'food_avocado_01', 'food_lime_01']);
    const cz = -D + 1.65; counter(k, 0.2, cz, 2.6, { color: '#6d5232', top: '#d9cfb8', h: 0.96 });
    k.at(0.75, 0.96, cz, 0, () => { k.box('metal', 0.34, 0.1, 0.34, 0, 0, 0, '#dfe2e3', { bevel: 0.02 }); k.box('metal', 0.38, 0.02, 0.3, 0, 0.12, -0.02, STEEL, { bevel: 0.008 }); k.box('glow', 0.14, 0.045, 0.004, 0, 0.025, 0.172, '#9fe08a'); });
    k.box('cloth', 0.2, 0.03, 0.27, -0.35, 0.96, cz, '#234f8f', { bevel: 0.01, rot: [0, 0.3, 0] }); k.tube('metal', [[-0.42, 1.0, cz + 0.1], [-0.3, 1.0, cz - 0.02]], 0.005, BRASS, 3, 5);
    k.at(0, 0, -D + 0.24, 0, () => { F.shelves(k, 4.6, 2.1, 0.36, [[0.4], [0.9], [1.4], [1.85]].map(([y], j) => [y, (y, w) => { for (let x = -w / 2 + 0.12; x < w / 2; x += 0.21) F.jar(k, x, y, 0, pick(j % 2 ? ['#d6589a', '#7fa04a', '#c9402c', '#e0a030'] : ['#5c6b2c', '#8a3b22', '#d9b25a', '#3a2a22']), 0.085, 0.26, pick(['#d8322a', BRASS, '#e8e4da'])); }]), '#7d5a36'); k.block(0, 0, 4.7, 0.4, 2.2); });
    for (let i = 0; i < 3; i++) k.at(R - 0.5, 0, -D + 1.0 + i * 0.02, 0.1, () => { k.box('cloth', 0.5, 0.2, 0.36, 0, i * 0.19, 0, ['#cdb48a', '#c4a97c', '#d6bf97'][i], { bevel: 0.08 }); }); k.block(R - 0.5, -D + 1.0, 0.55, 0.4);
    k.at(-R + 0.35, 0, -6.3, 0, () => k.cyl('paint', 0.13, 0.18, 0.4, 0, 0, 0, '#9b2f2a', { n: 14 }));
    for (const [x, z] of [[-1.5, -1.4], [1.5, -1.4], [0, -3.4], [0.2, cz]]) k.at(x, 0, z, 0, () => F.pendant(k, 2.25, CEIL, '#e9e4d6', 0.2, 2.8));
    F.picture(k, art.hills(k), 0.8, 0.56, -R + 0.01, 1.75, -3.6, H, OAK);
    return { owner: [0, cz - 0.6, 0], order: [0, cz + 0.8], guests: [[1.25, -2.65, 2.4]], items };
  },

  *market(k, r) {
    const W = r.w - 0.24, D = r.d, R = W / 2, P = packs(k);
    front(k, r, ['ميني ماركت فارس', 'Faris Mini Market'], { frame: '#24466b', back: '#1d4f91', ink: '#ffffff', frame2: '#e6e8ea', glow: true, bars: true, pillarColor: '#e0d6c2' }); k.cut(); yield 'front';
    shell(k, r, { wall: '#eef0ec', ceil: '#f6f6f2', skirt: '#9aa3a8' });
    const goods = (rows, h) => rows.map((y, j) => [y, (y, w) => F.packs(k, y, w, 0.34, P, { h: h ?? [0.16, 0.27] })]);
    k.at(-R + 0.24, 0, -5.55, H, () => { F.shelves(k, 5.6, 2.05, 0.4, goods([0.14, 0.52, 0.9, 1.28, 1.66]), '#d9dcdc'); k.block(0, 0, 5.7, 0.44, 2.1); });
    k.at(0.15, 0, -5.6, H, () => { for (const s of [0, PI]) k.at(0, 0, 0, s, () => k.at(0, 0, 0.21, 0, () => F.shelves(k, 3.2, 1.38, 0.38, goods([0.14, 0.52, 0.94]), '#d9dcdc'))); k.block(0, 0, 3.3, 0.86, 1.3); });
    const head = k.print(230, 52, (g, w, h) => { g.fillStyle = '#1d4f91'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textAlign = 'center'; font(g, 34); g.fillText('بارد', w / 2, h / 2 + 2); });
    for (const x of [-1.9, -1.0, -0.1, 0.8, 1.7]) k.at(x, 0, -D + 0.34, 0, () => F.fridge(k, 0.86, undefined, head));
    k.at(R - 0.24, 0, -6.4, -H, () => { F.shelves(k, 3.6, 2.05, 0.4, goods([0.14, 0.52, 0.9, 1.28, 1.66]), '#d9dcdc'); k.block(0, 0, 3.7, 0.44, 2.1); });
    // the till by the door
    const cz = -2.75, cx = R - 1.4; counter(k, cx + 0.42, cz, 1.9, { color: '#2e5f94', top: '#e9ebea', panel: 'paint' });
    k.at(cx + 0.55, 1.02, cz - 0.05, PI, () => { k.box('paint', 0.34, 0.1, 0.36, 0, 0, 0, '#2a2d31', { bevel: 0.015 }); k.box('paint', 0.32, 0.22, 0.03, 0, 0.12, -0.08, '#2a2d31', { rot: [-0.2, 0, 0], bevel: 0.01 }); k.box('glow', 0.28, 0.17, 0.004, 0, 0.145, -0.06, '#86b7d6', { rot: [-0.2, 0, 0] }); });
    k.at(cx - 0.18, 1.02, cz + 0.05, 0, () => { for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { k.box('paint', 0.1, 0.05, 0.12, -0.18 + i * 0.12, j * 0.055, 0.1 - j * 0.07, ['#e24a8a', '#3aa35a', '#e3a02c', '#3f7fd0'][i], { bevel: 0.01 }); } });
    k.at(R - 0.16, 0, cz - 0.95, -H, () => { F.shelves(k, 1.5, 2.1, 0.24, [[1.05], [1.4], [1.75]].map(([y]) => [y, (y, w) => F.packs(k, y, w, 0.2, P, { h: [0.12, 0.2] })]), '#d9dcdc'); });
    k.at(-R + 0.5, 0, -1.35, H, () => { k.box('paint', 1.1, 0.75, 0.62, 0, 0, 0, '#eceeee', { bevel: 0.03 }); k.box('paint', 1.1, 0.22, 0.02, 0, 0.3, 0.315, '#1d4f91'); k.box('case', 1.0, 0.02, 0.54, 0, 0.75, 0, '#cfe3ea'); k.block(0, 0, 1.12, 0.66); });
    for (const z of [-1.6, -4.0, -6.4, -8.6]) for (const x of z < -3 ? [-1.55, 1.7] : [0]) { k.box('paint', 1.25, 0.05, 0.16, x, CEIL - 0.05, z, '#ffffff'); k.box('glow', 1.2, 0.012, 0.12, x, CEIL - 0.062, z, '#f4f8ff'); }
    for (const [x, z] of [[0, -1.6], [-1.55, -4.0], [1.7, -4.0], [-1.55, -6.8], [1.7, -6.8], [0, -8.4]]) k.lamp(x, CEIL - 0.35, z, 2.8);
    return { owner: [cx + 0.35, cz - 0.62, 0], order: [cx + 0.35, cz + 0.8], guests: [[-1.35, -4.3, -H]], cool: true };
  },

  *jackets(k, r) {
    const W = r.w - 0.24, D = r.d, R = W / 2, red = art.stitch(k), blue = art.stitch(k, '#3f7fb5'), JC = ['#33476b', '#2b2b30', '#5a4632', '#6b7a4a', '#7a2f38', '#4a5a78', '#c7b08a'];
    front(k, r, ['دانا', "Dana's jackets"], { frame: '#5b2036', back: '#5b2036', ink: '#ffe3c8', frame2: BRASS, pillarColor: '#e9ddc6' }); k.cut(); yield 'front';
    shell(k, r, { wall: '#ead2c4', ceil: '#f4ebe0', skirt: '#5b2036', beams: '#5a3a28' });
    const rail = (x, z, yaw, w) => k.at(x, 0, z, yaw, () => { for (const s of [-1, 1]) { k.cyl('metal', 0.014, 0.014, 1.66, s * w / 2, 0, 0, BLACK, { n: 8 }); k.box('metal', 0.03, 0.025, 0.46, s * w / 2, 0, 0, BLACK); } k.cyl('metal', 0.014, 0.014, w, 0, 1.66 - w / 2, 0, BLACK, { rot: [0, 0, H], n: 8 }); for (let u = -w / 2 + 0.16; u < w / 2 - 0.1; u += 0.135) F.coat(k, pick(JC), rnd() < 0.7 ? pick([red, blue]) : null, u, 1.54, 0, H + (rnd() - 0.5) * 0.14); k.block(0, 0, w + 0.1, 0.5, 1.5); });
    rail(-R + 0.42, -2.4, H, 2.6); rail(-R + 0.42, -5.4, H, 2.3); rail(R - 0.42, -4.3, -H, 3.0);
    // the best ones on the back wall
    k.box('wood', W - 0.4, 0.5, 0.02, 0, 1.0, -D + 0.02, '#7a4a30'); for (let i = 0; i < 4; i++) { const x = -1.95 + i * 1.3; k.box('wood', 0.9, 1.05, 0.03, x, 1.3, -D + 0.02, '#e2c9a6', { bevel: 0.01 }); F.coat(k, ['#33476b', '#2b2b30', '#7a2f38', '#5a4632'][i], i % 2 ? blue : red, x, 2.14, -D + 0.11, 0); }
    counter(k, 0.5, -D + 1.5, 2.6, { color: '#6b3a2a', top: '#d8b98e', h: 0.94 });
    k.at(1.15, 0.94, -D + 1.5, PI, () => { k.box('paint', 0.42, 0.05, 0.18, 0, 0, 0, '#17181a', { bevel: 0.015 }); k.box('paint', 0.3, 0.07, 0.1, 0.02, 0.24, 0, '#17181a', { bevel: 0.03 }); k.box('paint', 0.09, 0.22, 0.1, 0.16, 0.04, 0, '#17181a', { bevel: 0.03 }); k.box('paint', 0.07, 0.14, 0.08, -0.12, 0.12, 0, '#17181a', { bevel: 0.02 }); k.cyl('metal', 0.045, 0.045, 0.02, 0.215, 0.24, 0, STEEL, { rot: [0, 0, H] }); k.cyl('metal', 0.004, 0.004, 0.08, -0.12, 0.05, 0, STEEL, { n: 6 }); k.box('metal', 0.36, 0.005, 0.02, 0, 0.17, 0.052, BRASS); });
    ['#b5322a', '#e0a030', '#2f7d6f', '#33476b', '#f1efe8', '#7a2f58'].forEach((c, i) => k.cyl('cloth', 0.022, 0.022, 0.07, -0.55 + i * 0.075, 0.94, -D + 1.45, c, { n: 12 })); k.box('cloth', 0.5, 0.03, 0.34, 0.2, 0.94, -D + 1.52, '#33476b', { bevel: 0.012, rot: [0, 0.2, 0] });
    // a dressed form in the window, a mirror, a rug
    for (const [x, c] of [[-1.9, '#33476b'], [-0.85, '#7a2f38'], [2.75, '#2b2b30']]) k.at(x, 0, -0.72, 0, () => { k.turn('metal', [[0, 0], [0.17, 0], [0.17, 0.02], [0.02, 0.05]], 0, 0, 0, BLACK, 20); k.cyl('metal', 0.015, 0.015, 0.9, 0, 0, 0, BLACK, { n: 8 }); k.ball('wood', 0.055, 0, 1.62, 0, OAK, 1.2, 12); F.coat(k, c, red, 0, 1.52, 0, 0); k.post(0, 0, 0.26); });
    k.at(R - 0.03, 0, -1.75, -H, () => { k.box('wood', 0.86, 1.9, 0.04, 0, 0.1, 0.02, '#7a4a30', { bevel: 0.015 }); k.box('gloss', 0.72, 1.76, 0.006, 0, 0.17, 0.042, '#aebcc0'); }); const rug = k.print(300, 200, (g, w, h) => { g.fillStyle = '#7a1f26'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e0a848'; g.lineWidth = 5; g.strokeRect(12, 12, w - 24, h - 24); g.strokeStyle = '#1d2a44'; g.lineWidth = 9; g.strokeRect(24, 24, w - 48, h - 48); for (let i = 0; i < 5; i++) for (const [q, c] of [[34, '#e0a848'], [24, '#1d2a44'], [13, '#d8c8a4']]) { g.fillStyle = c; const x = 62 + i * 44, y = h / 2; g.beginPath(); g.moveTo(x, y - q); g.lineTo(x + q * 0.62, y); g.lineTo(x, y + q); g.lineTo(x - q * 0.62, y); g.fill(); } });
    k.card(rug, 2.4, 1.6, 0.1, -0.794, -3.2, 0, -H); F.picture(k, red, 0.5, 0.68, R - 0.01, 1.85, -6.4, -H, BRASS); F.picture(k, blue, 0.5, 0.68, -R + 0.01, 1.95, -3.95, H, BRASS);
    for (const [x, z] of [[-1.2, -1.6], [1.0, -3.0], [-1.0, -4.8], [0.5, -D + 1.5], [1.4, -5.4]]) k.at(x, 0, z, 0, () => F.spot(k, CEIL, 2.7));
    return { owner: [0.3, -D + 0.85, 0], order: [0.3, -D + 2.3], guests: [[-1.35, -3.9, -1.9]] };
  },

  *home(k, r) {
    const W = r.w - 0.24, D = r.d, R = W / 2;
    // an old stone house: two windows with green shutters and a wooden door
    const S = '#e3d5b8', hole = [[-3.1, 1.2], [3.1, 1.2]]; let x = -r.w / 2; k.box('stone', r.w, 1.3, WALL + 0.04, 0, -1.3, -WALL / 2, '#cbbd9f'); const wall = (a, b, y, h) => b - a > 0.01 && k.box('stone', b - a, h, WALL, (a + b) / 2, y, -WALL / 2, S);
    for (const [c, w] of [hole[0], [r.door, 1.7], hole[1]]) { wall(x, c - w / 2, 0, HIGH); x = c + w / 2; } wall(x, r.w / 2, 0, HIGH); wall(r.door - 0.85, r.door + 0.85, 2.36, HIGH - 2.36);
    for (const [c, w] of hole) { wall(c - w / 2, c + w / 2, 0, 0.9); wall(c - w / 2, c + w / 2, 2.35, HIGH - 2.35); k.box('stone', w + 0.3, 0.09, 0.36, c, 0.86, -0.08, '#f0e6d0', { bevel: 0.01 }); k.box('stone', w + 0.4, 0.2, 0.32, c, 2.35, -0.1, '#f0e6d0', { bevel: 0.01 });
      k.box('glass', w, 1.4, 0.01, c, 0.95, -0.14, '#cfe0e4'); for (const q of [-0.5, 0, 0.5]) k.box('wood', 0.05, 1.45, 0.06, c + q * (w - 0.05), 0.92, -0.14, '#f1ece0'); for (const y of [0.92, 1.85, 2.3]) k.box('wood', w, 0.05, 0.06, c, y, -0.14, '#f1ece0');
      for (const s of [-1, 1]) { k.box('wood', 0.56, 1.44, 0.04, c + s * (w / 2 + 0.3), 0.91, 0.03, '#2f5d4d', { bevel: 0.006 }); for (let i = 0; i < 13; i++) k.box('wood', 0.46, 0.05, 0.02, c + s * (w / 2 + 0.3), 0.99 + i * 0.1, 0.052, '#376b59', { rot: [0.5, 0, 0] }); }
      for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.box('cloth', 0.09, 1.75, 0.05, c + s * (w / 2 - 0.02 - i * 0.075), 0.72, -WALL - 0.05 - (i % 2) * 0.03, '#efe2cc', { bevel: 0.022 }); k.tube('metal', [[c - 0.85, 2.5, -WALL - 0.07], [c + 0.85, 2.5, -WALL - 0.07]], 0.013, BRASS, 2, 6); }
    k.box('stone', 2.1, 0.22, 0.34, r.door, 2.36, -0.1, '#f0e6d0', { bevel: 0.01 }); k.box('stone', 2.0, 0.6, 0.6, r.door, -0.602, 0.2, '#d5c9b0', { bevel: 0.01 }); k.box('stone', r.w, 0.12, WALL + 0.14, 0, HIGH - 0.12, -WALL / 2 + 0.06, '#e9dfc9', { bevel: 0.01 });
    for (const s of [-1, 1]) { k.box('wood', 0.07, 2.36, 0.2, r.door + s * (DOOR + 0.02), 0, -0.13, '#5a3420'); k.at(r.door + s * (DOOR + 0.02), 0, -WALL, s * (H - 0.06), () => { k.box('wood', 0.74, 2.26, 0.05, s * 0.39, 0.02, 0, '#6b3f26', { bevel: 0.008 }); for (const y of [0.2, 1.0, 1.65]) for (const z of [-0.03, 0.03]) k.box('wood', 0.52, y === 1.0 ? 0.52 : y < 1 ? 0.68 : 0.46, 0.02, s * 0.39, y, z, '#7b4a2d', { bevel: 0.008 }); k.ball('metal', 0.03, s * 0.7, 1.05, 0.05, BRASS); }); }
    for (const x of [-1.25, 1.25]) k.at(x, 0, 0.42, 0, () => { k.turn('paint', [[0, 0], [0.13, 0], [0.17, 0.26], [0.18, 0.3], [0.15, 0.3]], 0, 0.0, 0, '#b5613c', 18); for (let i = 0; i < 12; i++) { const a = i * 2.4; k.ball('cloth', 0.07, Math.sin(a) * 0.1, 0.36 + (i % 4) * 0.05, Math.cos(a) * 0.1, i % 3 ? '#4d7a3e' : '#c8372f', 0.9, 6); } });
    k.cut(); yield 'front';
    shell(k, r, { wall: '#eddcc0', low: [0.95, 'paint', '#b9c4a4'], ceil: '#f5eede', skirt: '#8a6a48' });
    const rug = k.print(420, 280, (g, w, h) => { g.fillStyle = '#6d1a20'; g.fillRect(0, 0, w, h); for (const [i, c] of [[10, '#d9a441'], [22, '#1c2a45'], [38, '#d8c8a4']]) { g.strokeStyle = c; g.lineWidth = i === 22 ? 12 : 4; g.strokeRect(i, i, w - i * 2, h - i * 2); } for (let i = 0; i < 7; i++) for (let j = 0; j < 4; j++) for (const [q, c] of [[25, '#1c2a45'], [18, '#d9a441'], [9, '#a02a2a']]) { g.fillStyle = c; const x = 72 + i * 46, y = 68 + j * 48; g.beginPath(); g.moveTo(x, y - q); g.lineTo(x + q * 0.8, y); g.lineTo(x, y + q); g.lineTo(x - q * 0.8, y); g.fill(); } });
    // the guest corner: sofas round a low table with the coffee pot
    k.card(rug, 3.4, 2.3, -2.6, -1.144, -3.9, 0, -H);
    k.at(-R + 0.44, 0, -3.9, H, () => { F.sofa(k, 2.9); k.block(0, 0, 2.9, 0.84); }); k.at(-2.6, 0, -5.75, 0, () => { F.sofa(k, 2.4); k.block(0, 0, 2.4, 0.84); }); k.at(-2.5, 0, -3.9, H, () => { F.table(k, { w: 1.2, d: 0.62, h: 0.42, top: '#7b4a2d', mat: 'wood' }); k.block(0, 0, 1.1, 0.58); k.cyl('metal', 0.2, 0.21, 0.014, 0, 0.42, 0, BRASS, { n: 28 }); F.dallah(k, -0.03, 0.434, 0, 0.95); for (let i = 0; i < 4; i++) k.turn('gloss', [[0.012, 0], [0.026, 0.02], [0.03, 0.045], [0.027, 0.045]], 0.09 + 0.05 * (i % 2), 0.434, -0.09 + i * 0.06, '#f6f1e6', 12); bowl(k, 0.38, 0.42, 0.02, 0.1, '#2f5f7d', '#6b3a1c'); });
    // lunch
    const T0 = { x: 2.45, z: -4.4, h: 0.76 }; k.at(T0.x, 0, T0.z, 0, () => {
      F.table(k, { w: 2.0, d: 1.05, h: 0.76, top: '#7b4a2d', mat: 'wood' }); k.block(0, 0, 1.9, 0.95); k.box('cloth', 1.3, 0.006, 1.07, 0, 0.76, 0, '#f3ead8'); k.cyl('metal', 0.3, 0.33, 0.03, 0, 0.766, 0, STEEL, { n: 34 }); mound(k, 0.285, 0.115, '#e3bd68', 0, 0.782, 0); // maqluba
      for (let i = 0; i < 46; i++) { const a = i * 2.4 + 0.7, q = 0.037 * Math.sqrt(i); k.box('cloth', 0.005, 0.004, 0.014, Math.sin(a) * q, 0.9 - 1.15 * q * q - 0.002, Math.cos(a) * q, i % 4 ? '#c98f4e' : '#4f7a32', { rot: [0, i * 2, 0] }); }
      for (let i = 0; i < 4; i++) { const x = i < 2 ? -0.3 : 0.28, z = i % 2 ? 0.3 : -0.36; F.glassTea(k, x, 0.766, z, i % 2 ? '#e9e4d2' : '#8a3512'); } k.cyl('case', 0.05, 0.062, 0.2, 0.36, 0.766, -0.3, '#ffffff', { n: 20 }); k.cyl('gloss', 0.046, 0.055, 0.14, 0.36, 0.77, -0.3, '#dfe8d8', { n: 18 }); for (let i = 0; i < 5; i++) k.ball('cloth', 0.013, 0.36 + Math.sin(i * 2) * 0.03, 0.9, -0.3 + Math.cos(i * 2) * 0.03, i % 2 ? '#e6d24a' : '#4f8a3a', 0.6, 8);
      for (const z of [-0.52, 0.52]) for (let i = 0; i < 26; i++) k.box('cloth', 0.024, 0.024, 0.0015, -0.6 + i * 0.048, 0.735, z * 1.03, i % 2 ? '#a8202c' : '#1d2a44', { rot: [0, 0, 0.785] });
      for (let i = 0; i < 22; i++) { const a = i * 2.4, q = 0.05 * Math.sqrt(i); k.box('cloth', 0.06, 0.026, 0.045, Math.sin(a) * q, 0.885 - q * 0.3, Math.cos(a) * q, ['#6a3a1c', '#e8c069', '#4f2a3a'][i % 3], { bevel: 0.01, rot: [Math.cos(a) * q * 2, a, -Math.sin(a) * q * 2] }); }
      bowl(k, 0.52, 0.766, 0.15, 0.12, '#f1ece0', '#7fa04a'); bowl(k, 0.5, 0.766, -0.2, 0.1, '#f1ece0', '#f7f5ee'); bowl(k, -0.52, 0.766, 0.05, 0.12, '#2f5f7d', '#c9402c'); for (const [x, z] of [[-0.62, 0.36], [0.62, 0.36], [0, 0.4], [0, -0.4]]) { k.turn('gloss', [[0, 0], [0.08, 0], [0.12, 0.016], [0.115, 0.018], [0.075, 0.006], [0, 0.005]], x, 0.766, z, '#fbf8f0', 24); k.box('metal', 0.018, 0.004, 0.17, x + 0.15, 0.766, z, STEEL); } for (let i = 0; i < 4; i++) pastry(k, 'bread', -0.62, 0.766 + i * 0.024, -0.26); });
    const seats = [], ch = (x, z, yaw) => { k.at(x, 0, z, yaw, () => F.chair(k, DARK, '#8a3a34')); const s = { x, z, yaw, h: 0.47, table: T0 }; s.solid = k.solid[k.solid.push({ x, z, r: 0.18 }) - 1]; seats.push(s); };
    ch(T0.x, T0.z + 0.88, PI); ch(T0.x - 0.62, T0.z - 0.88, 0); ch(T0.x + 0.62, T0.z - 0.88, 0); seats.push({ x: -R + 0.52, z: -3.3, yaw: H, h: 0.45, sofa: true, table: { x: -2.5, z: -3.6, h: 0.42 } }, { x: -2.2, z: -5.67, yaw: 0, h: 0.45, sofa: true, table: { x: -2.5, z: -4.3, h: 0.42 } });
    k.at(2.6, 0, -D + 0.27, 0, () => { F.shelves(k, 2.6, 2.1, 0.42, [[0.9, (y, w) => { for (let i = 0; i < 9; i++) k.turn('gloss', [[0, 0], [0.07, 0], [0.11, 0.02]], -w / 2 + 0.15 + i * 0.27, y + 0.1, -0.1, pick(['#f1ece0', '#2f5f7d', '#d8c8a4']), 18); }], [1.35, (y, w) => { for (let i = 0; i < 12; i++) i % 4 === 1 ? F.dallah(k, -w / 2 + 0.12 + i * 0.21, y, 0, 0.8) : F.glassTea(k, -w / 2 + 0.12 + i * 0.21, y, 0, '#c8b9a0'); }], [1.75, (y, w) => { for (let i = 0; i < 10; i++) F.stack(k, -w / 2 + 0.15 + i * 0.24, y, 0, 3); }]], '#6b3f26'); k.box('wood', 2.56, 0.84, 0.44, 0, 0, 0, '#6b3f26', { bevel: 0.01 }); for (let i = 0; i < 4; i++) k.box('wood', 0.58, 0.68, 0.02, -0.95 + i * 0.635, 0.08, 0.225, '#7b4a2d', { bevel: 0.008 }); k.block(0, 0, 2.7, 0.5, 2.2); });
    F.picture(k, art.hills(k), 1.2, 0.86, -R + 0.01, 1.5, -3.9, H, BRASS); F.picture(k, art.stitch(k), 0.6, 0.8, -3.2, 1.45, -D + 0.02, 0, BRASS); F.picture(k, art.olive(k), 0.5, 0.66, -2.2, 1.5, -D + 0.02, 0, OAK); F.picture(k, art.hills(k), 0.9, 0.64, R - 0.01, 1.55, -4.4, -H, OAK); k.at(R - 0.45, 0, -0.85, 0, () => F.plant(k, 1.3)); k.at(-R + 0.45, 0, -1.6, 0, () => F.plant(k, 1.1, '#2f5f7d'));
    for (const [x, z] of [[-2.6, -3.9], [T0.x, T0.z], [0, -1.6], [0, -6.6]]) k.at(x, 0, z, 0, () => F.pendant(k, z === T0.z ? 1.95 : 2.3, CEIL, z === T0.z ? BRASS : '#efe3cc', 0.21, 3));
    return { seats, owner: [0.75, -4.6, 0.25], order: [0.4, -3.6], guests: [] };
  },

  *hideout(k, r) {
    const W = r.w - 0.24, D = r.d, R = W / 2;
    front(k, r, ['شاي'], { frame: '#4a4f4c', panel: '#565c58', back: '#7d2a1e', ink: '#f3e3bf', board: 1.1, solid: true, bars: true, pillarColor: '#a89c86' }); k.cut(); yield 'front';
    shell(k, r, { wall: '#a8a58f', low: [1.25, 'paint', '#4f6660'], ceil: '#b9b3a2', skirt: '#33403c' });
    k.at(-0.9, 0, -4.0, 0, () => { F.table(k, { w: 1.25, d: 0.7, h: 0.45, top: '#5b4029', mat: 'wood' }); k.block(0, 0, 1.2, 0.66); k.cyl('metal', 0.2, 0.2, 0.012, 0.1, 0.45, 0, STEEL, { n: 26 }); for (const [x, z] of [[0.02, 0.06], [0.17, 0.05], [0.12, -0.08], [-0.42, 0.18], [0.5, -0.16]]) F.glassTea(k, x, 0.462, z); F.dallah(k, 0.04, 0.462, -0.06, 0.62, '#9aa0a3'); k.cyl('gloss', 0.055, 0.07, 0.03, -0.35, 0.45, -0.1, '#6b7a80'); k.box('paint', 0.09, 0.02, 0.06, -0.15, 0.45, -0.22, '#e6e2d6'); for (let i = 0; i < 5; i++) k.box('paint', 0.06, 0.004, 0.09, 0.42 + i * 0.012, 0.45 + i * 0.004, 0.17, i % 2 ? '#c8372f' : '#f5f2ea', { rot: [0, i * 0.35, 0] }); });
    k.at(-0.9, 0, -5.35, 0, () => { F.sofa(k, 2.3, '#4a3a2c', '#7a2330'); k.block(0, 0, 2.3, 0.84); });
    F.picture(k, art.hills(k), 1.1, 0.75, -0.9, 1.5, -D + 0.01, 0, DARK);
    k.at(R - 0.3, 0, -3.6, -H, () => { k.box('wood', 1.1, 0.55, 0.42, 0, 0, 0, '#4a3222', { bevel: 0.01 }); k.block(0, 0, 1.12, 0.46); k.box('paint', 0.86, 0.52, 0.05, 0, 0.6, -0.02, '#111315', { bevel: 0.012 }); k.box('paint', 0.3, 0.05, 0.16, 0, 0.55, -0.02, '#111315'); const tv = k.print(260, 150, (g, w, h) => { g.fillStyle = '#2f7d3c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#358a43' : '#2c7538'; g.fillRect((i * w) / 6, 0, w / 6, h); } g.strokeStyle = '#eaf4e6'; g.lineWidth = 2; g.strokeRect(12, 12, w - 24, h - 24); g.beginPath(); g.moveTo(w / 2, 12); g.lineTo(w / 2, h - 12); g.arc(w / 2, h / 2, 22, 0, 7); g.stroke(); for (let i = 0; i < 14; i++) { g.fillStyle = i % 2 ? '#e8e8f0' : '#c8302c'; g.fillRect(24 + rnd() * (w - 50), 22 + rnd() * (h - 48), 4, 8); } g.fillStyle = '#10151c'; g.fillRect(14, 14, 74, 17); g.fillStyle = '#fff'; font(g, 13); g.fillText('2 - 1   78:14', 20, 23); }); k.card(tv, 0.8, 0.46, 0, 0.63, 0.007, 0, 0, '#ffffff', 'glowprint'); });
    k.at(R - 0.65, 0, -D + 0.45, 0, () => { counterless(k); }); function counterless(k) { k.box('metal', 1.1, 0.86, 0.6, 0, 0, 0, '#7f8583', { bevel: 0.01 }); k.block(0, 0, 1.14, 0.64); k.cyl('metal', 0.15, 0.13, 0.2, -0.25, 0.88, 0, STEEL, { n: 22 }); k.tube('metal', [[-0.12, 0.98, 0], [-0.02, 1.03, 0], [0.02, 1.08, 0]], 0.014, STEEL, 6, 6); for (let i = 0; i < 6; i++) F.glassTea(k, 0.12 + (i % 3) * 0.09, 0.86, -0.06 + Math.floor(i / 3) * 0.1, '#d8d2c4'); }
    for (let i = 0; i < 4; i++) { k.add('cloth', new T.TorusGeometry(0.24, 0.095, 10, 24), '#1c1d1e', R - 0.42, 0.1 + i * 0.19, -1.15, [H, 0, 0]); } k.block(R - 0.42, -1.15, 0.66, 0.66);
    k.at(-R + 0.24, 0, -1.9, H, () => { F.shelves(k, 1.7, 1.9, 0.4, [[0.5, (y, w) => { for (let i = 0; i < 6; i++) k.cyl('metal', 0.055, 0.055, 0.2, -w / 2 + 0.12 + i * 0.27, y, 0, pick(['#7d2a1e', '#2a4a6d', '#c79a2b', '#3a3d40']), { n: 14 }); }], [1.0, (y, w) => { for (let i = 0; i < 4; i++) k.box('paint', 0.3, 0.2, 0.28, -w / 2 + 0.2 + i * 0.4, y, 0, pick(['#8d6a42', '#5a5f5c', '#9a7a50']), { bevel: 0.01 }); }], [1.5, (y, w) => { for (let i = 0; i < 5; i++) F.bottle(k, -w / 2 + 0.15 + i * 0.3, y, 0, pick(['#c79a2b', '#2a4a6d', '#26282b']), 0.24); }]], '#5a5f5c', false); k.block(0, 0, 1.8, 0.44, 2); });
    F.picture(k, art.hills(k), 0.8, 0.56, -R + 0.01, 1.6, -4.2, H, DARK); const cal = k.print(150, 200, (g, w, h) => { g.fillStyle = '#f2ecdc'; g.fillRect(0, 0, w, h); g.fillStyle = '#7d2a1e'; g.fillRect(0, 0, w, 48); g.fillStyle = '#fff'; g.textAlign = 'center'; font(g, 28); g.fillText('كانون الأول', w / 2, 25, 130); g.fillStyle = '#333'; font(g, 14, 500); for (let i = 0; i < 31; i++) g.fillText(String(i + 1), 18 + (i % 7) * 19, 72 + Math.floor(i / 7) * 26); }); F.picture(k, cal, 0.36, 0.48, R - 0.01, 1.7, -5.0, -H, DARK);
    for (const [x, z, p] of [[-0.9, -4.0, 3.4], [0.8, -1.6, 1.7], [1.6, -6.6, 1.9]]) k.at(x, 0, z, 0, () => F.pendant(k, x === -0.9 ? 1.95 : 2.35, CEIL, '#4a4f4c', 0.2, p));
    return { seats: [{ x: -1.5, z: -5.27, yaw: 0, h: 0.45, sofa: true, table: { x: -0.9, z: -4.1, h: 0.45 } }], owner: [-0.55, -5.27, 0], order: [-0.9, -3.1], guests: [], plastic: [[-2.05, -3.6, 1.9], [0.45, -3.5, -2.2], [-0.4, -2.95, PI]], stand: [[1.4, -4.6, -1.7], [0.9, -5.6, -0.9], [-2.2, -5.9, 0.7]] };
  },
};

// Houses are seldom square, but every room is a box. Where a side wall would come out of the house, the last metre of the room is pressed in along it.
// p: the walls of the house. null: the room fits as it is
export function squeezeTo(r, p) {
  if (!p || r.mall || r.level !== undefined) return null;
  const V = 0.25, n = Math.ceil((r.d + 0.1) / V), W = r.w / 2, over = [-1, 1].map((s) => Array.from({ length: n + 1 }, (_, i) => { const v = Math.max(0.3, i * V); let a = 0; while (a < 0.9 && !inPoly(p, ...toStreet(r, s * (W + 0.02 - a), -v))) a += 0.02; return a >= 0.9 ? 0 : a; }));
  if (!over.some((l) => l.some((a) => a > 0))) return null;
  return (P) => {
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), z = P.getZ(i), e = (Math.abs(x) - (W - 1)) / 0.9; if (e <= 0 || z > -0.28) continue;
      const l = over[x < 0 ? 0 : 1], t = Math.min(n, -z / V), j = Math.min(n - 1, Math.floor(t)); P.setX(i, x - Math.sign(x) * Math.min(1, e) * (l[j] + (l[j + 1] - l[j]) * (t - j)));
    }
  };
}

// Builds a shop in small steps, so that the game does not stop: call .next() until it is done. After the first step out.front is there, at the end the rest.
export function* buildShop(r, U, stone, menu = [], low = false, out = {}) {
  const TILE = { coffee: '#d9cfbb #2c4a44 #b98a4e #7a2f26', falafel: '#e9e2d0 #1f5a4a #c9a24b #b23a24', bakery: '#ecdcbc #a8402a #d9a441 #5a4632', veg: '#cfc8b4 0 0 0', market: '#dfe1de 0 0 0', jackets: '#e6d6c4 #5b2036 #c79a4b #33476b', home: '#e4d8c0 #6d1a20 #c9a24b #2f4a5d', hideout: '#9a917f #5d6660 #83796a #6b3a2c' }[r.id];
  const k = new Kit({ U, stone, tile: TILE ?? tileOf(r), size: ((low ? 1024 : 2048) / (SHOPS[r.id] ? 1 : 2)) * (special(r) ? 1.5 : 1) }); if (special(r)) k.k /= 1.5; k.low = low; k.name = r.id; out.mats = k;
  reseed(r.seed ?? 5); k.squeeze = out.squeeze ?? null;
  const g = SHOPS[r.id] ? SHOPS[r.id](k, r, menu) : makeRoom(k, r, menu, { front, shell, counter, board, art, packs, vitrine, tray, pastry, bowl });
  let q = g.next(); while (!q.done) { if (q.value === 'front') { out.front = k.outside; yield 'front'; } else yield; q = g.next(); }
  const inside = k.group ?? new T.Group(); yield; for (const _ of k.steps(inside)) yield;
  if (k.sheet) k.sheet.needsUpdate = true; // more was drawn since the front was shown
  return Object.assign(out, { inside, solid: k.solid, tall: k.tall, lamps: k.lamps }, q.value);
}
