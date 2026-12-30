// Furniture and goods, made with kit.js. Sizes in metres; every thing stands at 0, 0, 0 and looks to +z.
const PI = Math.PI;
let s0 = 3; const rnd = () => (s0 = (s0 * 16807) % 2147483647) / 2147483647, pick = (l) => l[Math.floor(rnd() * l.length)];
export const reseed = (n) => { s0 = 1 + (Math.abs(n | 0) % 2147483000); };
export const font = (g, px, w = 800) => { g.font = `${w} ${px}px Tajawal, sans-serif`; g.textBaseline = 'middle'; };
const DARK = '#2a1a11', OAK = '#a5794f', WALNUT = '#6a4229', BRASS = '#c79a4b', STEEL = '#c9ccce', BLACK = '#17181a';

export const Things = {
  // bentwood chair
  chair(k, color = DARK, seat = '#8a5a36') {
    k.cyl('wood', 0.2, 0.21, 0.035, 0, 0.44, 0, seat, { n: 22 });
    k.add('wood', ring(0.205, 0.016), color, 0, 0.445, 0, [PI / 2, 0, 0]); k.add('wood', ring(0.15, 0.011), color, 0, 0.2, 0, [PI / 2, 0, 0]);
    for (const [x, z] of [[-1, 1], [1, 1]]) k.tube('wood', [[x * 0.15, 0.45, z * 0.14], [x * 0.16, 0.2, z * 0.155], [x * 0.18, 0, z * 0.18]], 0.0155, color, 6);
    k.tube('wood', [[-0.18, 0, -0.2], [-0.165, 0.25, -0.17], [-0.175, 0.5, -0.17], [-0.185, 0.74, -0.215], [-0.11, 0.9, -0.25], [0, 0.93, -0.258], [0.11, 0.9, -0.25], [0.185, 0.74, -0.215], [0.175, 0.5, -0.17], [0.165, 0.25, -0.17], [0.18, 0, -0.2]], 0.0155, color, 40);
    k.tube('wood', [[-0.1, 0.46, -0.17], [-0.105, 0.66, -0.2], [-0.05, 0.79, -0.232], [0.05, 0.79, -0.232], [0.105, 0.66, -0.2], [0.1, 0.46, -0.17]], 0.011, color, 24);
  },
  stool(k, h = 0.72, color = BLACK, seat = '#8a5a36') {
    k.cyl('wood', 0.17, 0.18, 0.045, 0, h - 0.045, 0, seat, { n: 22 });
    for (let i = 0; i < 4; i++) { const a = PI / 4 + (i * PI) / 2; k.tube('metal', [[Math.sin(a) * 0.12, h - 0.04, Math.cos(a) * 0.12], [Math.sin(a) * 0.21, 0, Math.cos(a) * 0.21]], 0.011, color, 2); }
    k.add('metal', ring(0.175, 0.009), color, 0, h * 0.36, 0, [PI / 2, 0, 0]);
  },
  // iron foot, stone or wooden top
  table(k, { w = 0.7, d = 0.7, h = 0.74, round = false, top = '#e9e4da', mat = 'gloss', edge = BRASS } = {}) {
    if (round) { k.cyl(mat, w / 2, w / 2, 0.028, 0, h - 0.028, 0, top, { n: 36 }); k.add('metal', ring(w / 2, 0.012, 40), edge, 0, h - 0.014, 0, [PI / 2, 0, 0]); } else { k.box(mat, w, 0.035, d, 0, h - 0.035, 0, top, { bevel: 0.01 }); }
    if (w > 1.05 || d > 1.05) for (const x of [-1, 1]) for (const z of [-1, 1]) k.box('wood', 0.06, h - 0.035, 0.06, x * (w / 2 - 0.07), 0, z * (d / 2 - 0.07), WALNUT, { bevel: 0.008 });
    else { k.cyl('metal', 0.028, 0.028, h - 0.06, 0, 0.03, 0, BLACK); k.turn('metal', [[0, 0], [0.21, 0], [0.21, 0.012], [0.07, 0.04], [0.03, 0.09]], 0, 0, 0, BLACK, 24); k.cyl('metal', 0.1, 0.1, 0.012, 0, h - 0.045, 0, BLACK); }
  },
  // bench with a leather back along a wall
  bench(k, w, color = '#5d2f22') {
    k.box('wood', w, 0.32, 0.46, 0, 0, 0.02, WALNUT); k.box('wood', w, 0.06, 0.4, 0, 0, 0.05, BLACK);
    const n = Math.max(1, Math.round(w / 0.7)), c = w / n;
    for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * c; k.box('cloth', c - 0.012, 0.13, 0.5, x, 0.32, 0.03, color, { bevel: 0.045 }); k.box('cloth', c - 0.012, 0.44, 0.1, x, 0.47, -0.19, color, { bevel: 0.045, rot: [-0.1, 0, 0] }); k.ball('metal', 0.012, x, 0.7, -0.13, BRASS, 1, 6); }
    k.box('wood', w, 0.04, 0.14, 0, 0.92, -0.23, WALNUT, { bevel: 0.01 });
  },
  sofa(k, w, color = '#7a2330', trim = '#d9b36a') {
    k.box('wood', w, 0.16, 0.8, 0, 0.04, 0, DARK, { bevel: 0.02 }); k.box('cloth', w - 0.02, 0.18, 0.76, 0, 0.18, 0.01, color, { bevel: 0.05 });
    const n = Math.round(w / 0.72), c = (w - 0.36) / n;
    for (let i = 0; i < n; i++) { const x = -w / 2 + 0.18 + (i + 0.5) * c; k.box('cloth', c - 0.015, 0.14, 0.6, x, 0.32, 0.08, color, { bevel: 0.06 }); k.box('cloth', c - 0.03, 0.42, 0.16, x, 0.44, -0.25, color, { bevel: 0.07, rot: [-0.16, 0, 0] }); if (i % 2 === 0) k.box('cloth', 0.36, 0.34, 0.12, x + 0.05, 0.46, -0.1, trim, { bevel: 0.055, rot: [-0.35, 0.2, 0.1] }); }
    for (const s of [-1, 1]) k.box('cloth', 0.17, 0.42, 0.78, s * (w / 2 - 0.085), 0.18, 0.01, color, { bevel: 0.07 });
  },
  // hanging lamp; y: height of the bulb, top: ceiling
  pendant(k, y, top, color = BLACK, r = 0.17, power = 2.4) {
    k.cyl('metal', 0.006, 0.006, top - y - 0.12, 0, y + 0.12, 0, BLACK, { n: 5 }); k.cyl('metal', 0.05, 0.05, 0.025, 0, top - 0.025, 0, BLACK);
    k.turn('metal', [[r, 0], [r * 0.93, 0.055], [r * 0.6, 0.12], [0.035, 0.16], [0.02, 0.2]], 0, y - 0.03, 0, color, 26); k.turn('gloss', [[0.03, 0.13], [r * 0.58, 0.105], [r * 0.9, 0.05], [r * 0.97, 0]], 0, y - 0.03, 0, '#fff3dc', 26);
    k.ball('glow', 0.045, 0, y + 0.02, 0, '#fff0cf', 1.1, 10); k.lamp(0, y - 0.05, 0, power);
  },
  spot(k, top, power = 2) { k.cyl('metal', 0.055, 0.055, 0.1, 0, top - 0.1, 0, '#e8e4dc'); k.cyl('glow', 0.04, 0.04, 0.004, 0, top - 0.104, 0, '#fff4dd'); k.lamp(0, top - 0.25, 0, power); },
  // glass-front fridge full of bottles
  fridge(k, w = 0.8, colors = ['#b5322a', '#d98a1f', '#2f7d4f', '#e8e6dd', '#3a66a8'], head = null) {
    k.box('paint', w, 0.22, 0.62, 0, 0, 0, '#202326'); k.box('paint', 0.04, 1.6, 0.62, -w / 2 + 0.02, 0.22, 0, '#e8eaea'); k.box('paint', 0.04, 1.6, 0.62, w / 2 - 0.02, 0.22, 0, '#e8eaea'); k.box('paint', w, 1.6, 0.03, 0, 0.22, -0.295, '#f4f6f6'); k.box('paint', w, 0.24, 0.62, 0, 1.82, 0, '#e8eaea', { bevel: 0.02 });
    if (head) k.card(head, w - 0.08, 0.18, 0, 1.85, 0.315, 0, 0, '#ffffff', 'glowprint');
    k.box('glow', 0.02, 1.5, 0.02, -w / 2 + 0.06, 0.27, 0.24, '#dfeeff');
    for (let r = 0; r < 4; r++) { const y = 0.3 + r * 0.38; k.box('metal', w - 0.09, 0.012, 0.5, 0, y - 0.012, 0, STEEL); const c = pick(colors); for (let i = 0; i < Math.floor((w - 0.12) / 0.082); i++) for (const z of [0.16, 0.06]) Things.bottle(k, -w / 2 + 0.1 + i * 0.082, y, z, r % 2 ? c : pick(colors), 0.24 + 0.05 * (r % 2)); }
    k.box('case', w - 0.08, 1.58, 0.012, 0, 0.23, 0.3, '#dfeef2'); k.box('metal', 0.02, 0.5, 0.03, w / 2 - 0.09, 0.8, 0.32, STEEL);
    k.block(0, 0, w, 0.66, 2.1);
  },
  bottle(k, x, y, z, color, h = 0.26) { k.turn('gloss', [[0, 0], [0.032, 0], [0.033, h * 0.62], [0.013, h * 0.8], [0.013, h * 0.93]], x, y, z, color, 9); k.cyl('paint', 0.015, 0.015, h * 0.07, x, y + h * 0.93, z, '#f1efe8', { n: 8 }); k.cyl('paint', 0.0345, 0.0345, h * 0.24, x, y + h * 0.24, z, '#f4f0e4', { n: 9, open: true }); },
  jar(k, x, y, z, color, r = 0.07, h = 0.2, lid = BRASS) { k.cyl('paint', r * 0.94, r * 0.94, h * 0.74, x, y + 0.006, z, color, { n: 14 }); k.cyl('case', r, r, h * 0.86, x, y, z, '#e8f2f2', { n: 14 }); k.cyl('metal', r * 0.92, r * 0.92, h * 0.1, x, y + h * 0.86, z, lid, { n: 14 }); },
  cup(k, x, y, z, color = '#f4f0e8') { k.turn('gloss', [[0, 0], [0.062, 0.004], [0.066, 0.012]], x, y, z, color, 18); k.turn('gloss', [[0.018, 0.008], [0.03, 0.022], [0.037, 0.06], [0.034, 0.06], [0.026, 0.02]], x, y, z, color, 16); k.cyl('gloss', 0.033, 0.033, 0.002, x, y + 0.052, z, '#24120a', { n: 14 }); },
  stack(k, x, y, z, n = 4, color = '#f4f0e8') { for (let i = 0; i < n; i++) k.turn('gloss', [[0.02, 0], [0.034, 0.02], [0.04, 0.062], [0.036, 0.062]], x + (rnd() - 0.5) * 0.004, y + i * 0.034, z, color, 14); },
  plant(k, h = 1.2, pot = '#b5613c', leaf = '#3c6b3a') {
    k.turn('paint', [[0, 0], [0.13, 0], [0.18, 0.3], [0.19, 0.3], [0.19, 0.34], [0.165, 0.34], [0.16, 0.3]], 0, 0, 0, pot, 20); k.cyl('cloth', 0.16, 0.16, 0.01, 0, 0.29, 0, '#2b1d13');
    for (let i = 0; i < 15; i++) { const a = i * 2.4 + rnd() * 0.5, r = 0.14 + rnd() * 0.24, t = h * (0.62 + rnd() * 0.38), q = 0.055 + rnd() * 0.03; k.at(0, 0, 0, a, () => { k.tube('paint', [[0.02, 0.3, 0], [r * 0.35, t * 0.7, 0], [r, t, 0]], 0.006, '#4b5e33', 6, 4); k.add('cloth', leafShape(q, q * 5.2), i % 3 ? leaf : '#557f42', r, t - 0.03, 0, [0, 0, -0.9 - rnd() * 0.7]); }); }
    k.post(0, 0, 0.2);
  },
  picture(k, p, w, h, x, y, z, yaw, frame = DARK) { k.at(x, y, z, yaw, () => { k.box('wood', w + 0.07, h + 0.07, 0.025, 0, -0.035, 0.012, frame, { bevel: 0.006 }); k.box('paint', w + 0.015, h + 0.015, 0.004, 0, -0.0075, 0.026, '#efe8da'); k.card(p, w - 0.05, h - 0.05, 0, 0.025, 0.031); }); },
  // wooden shelves against a wall: rows of [height, function(width)] that put goods on them
  shelves(k, w, h, d, rows, color = WALNUT, back = true) {
    for (const x of [-w / 2, w / 2]) k.box('wood', 0.035, h, d, x, 0, 0, color); if (back) k.box('wood', w, h, 0.015, 0, 0, -d / 2 + 0.008, color, { up: true }); k.box('wood', w + 0.06, 0.05, d + 0.03, 0, h, 0.01, color, { bevel: 0.008 });
    for (const [y, f] of rows) { k.box('wood', w, 0.03, d - 0.02, 0, y - 0.03, 0, color); f?.(y, w - 0.08); }
  },
  // boxes and tins in neat rows, two deep
  packs(k, y, w, d, faces, { h = [0.16, 0.3], gap = 0.012 } = {}) {
    for (let x = -w / 2; x < w / 2 - 0.05; ) {
      const f = pick(faces), bw = 0.09 + rnd() * 0.08, bh = h[0] + rnd() * (h[1] - h[0]), many = 1 + Math.floor(rnd() * 3);
      if (x + bw >= w / 2) break;
      for (let i = 0; i < many && x + bw < w / 2; i++) { k.box('paint', bw, bh, d * 0.7, x + bw / 2, y, -d * 0.05, f.color, { bevel: 0 }); k.card(f.p, bw * 0.96, bh * 0.97, x + bw / 2, y + bh * 0.015, d * 0.3 + 0.002); x += bw + gap; }
    }
  },
  espresso(k) {
    k.box('metal', 0.86, 0.1, 0.52, 0, 0.05, 0, '#2a2c2f', { bevel: 0.02 }); k.box('metal', 0.86, 0.3, 0.3, 0, 0.14, -0.1, STEEL, { bevel: 0.03 }); k.box('metal', 0.9, 0.14, 0.54, 0, 0.42, 0, STEEL, { bevel: 0.035 }); k.box('metal', 0.9, 0.03, 0.54, 0, 0.56, 0, BRASS, { bevel: 0.01 });
    for (const x of [-0.24, 0.24]) { k.cyl('metal', 0.045, 0.05, 0.07, x, 0.36, 0.14, STEEL); k.box('wood', 0.026, 0.026, 0.17, x, 0.365, 0.26, DARK, { bevel: 0.01 }); k.cyl('gloss', 0.03, 0.036, 0.06, x, 0.155, 0.14, '#f4f0e8'); }
    k.box('metal', 0.8, 0.012, 0.2, 0, 0.15, 0.15, '#8d9194'); for (const x of [-0.41, 0.41]) k.tube('metal', [[x, 0.42, 0.2], [x, 0.34, 0.25], [x, 0.2, 0.24]], 0.006, STEEL, 8, 5); k.cyl('gloss', 0.035, 0.035, 0.01, 0, 0.47, 0.268, '#f4f0e8', { rot: [PI / 2, 0, 0] });
    for (let i = 0; i < 5; i++) Things.stack(k, -0.32 + i * 0.16, 0.59, -0.06, 2 + (i % 2)); for (const x of [-0.36, 0.36]) for (const z of [-0.2, 0.2]) k.cyl('metal', 0.02, 0.02, 0.05, x, 0, z, BLACK);
  },
  grinder(k) { k.box('metal', 0.17, 0.32, 0.24, 0, 0, 0, '#26282b', { bevel: 0.03 }); k.cyl('metal', 0.06, 0.07, 0.05, 0, 0.32, 0, STEEL); k.cyl('case', 0.05, 0.1, 0.18, 0, 0.37, 0, '#c9a98a'); k.cyl('paint', 0.048, 0.08, 0.11, 0, 0.375, 0, '#2b160c'); k.cyl('metal', 0.1, 0.1, 0.02, 0, 0.55, 0, BLACK); k.box('metal', 0.05, 0.04, 0.09, 0, 0.2, 0.15, STEEL); },
  dallah(k, x, y, z, s = 1, color = BRASS) { k.at(x, y, z, 0.6, () => { k.turn('metal', [[0, 0], [0.06, 0], [0.075, 0.04], [0.06, 0.11], [0.032, 0.155], [0.045, 0.2], [0.03, 0.22], [0.008, 0.27], [0.012, 0.285], [0, 0.295]].map(([a, b]) => [a * s, b * s]), 0, 0, 0, color, 18); k.tube('metal', [[0.04 * s, 0.17 * s, 0], [0.09 * s, 0.18 * s, 0], [0.135 * s, 0.155 * s, 0]], 0.012 * s, color, 8, 6); k.tube('metal', [[-0.04 * s, 0.19 * s, 0], [-0.1 * s, 0.18 * s, 0], [-0.1 * s, 0.08 * s, 0], [-0.065 * s, 0.05 * s, 0]], 0.007 * s, color, 10, 5); }); },
  glassTea(k, x, y, z, color = '#8a3512') { k.cyl('gloss', 0.024, 0.029, 0.062, x, y + 0.004, z, color, { n: 12 }); k.cyl('case', 0.026, 0.033, 0.085, x, y, z, '#ffffff', { n: 12 }); },
  crate(k, w = 0.56, d = 0.38, h = 0.2, color = '#b98d5c') { for (let i = 0; i < 3; i++) { for (const s of [-1, 1]) { k.box('wood', w, h / 3 - 0.012, 0.012, 0, (i * h) / 3, s * d / 2, color); k.box('wood', 0.012, h / 3 - 0.012, d, s * w / 2, (i * h) / 3, 0, color); } } k.box('wood', w, 0.012, d, 0, 0, 0, color); for (const x of [-1, 1]) for (const z of [-1, 1]) k.box('wood', 0.03, h, 0.03, x * (w / 2 - 0.02), 0, z * (d / 2 - 0.02), color); },
  coat(k, color, stitch, x, y, z, yaw) { k.at(x, y, z, yaw, () => {
    k.tube('metal', [[0, 0.1, 0], [0.02, 0.13, 0], [0.03, 0.1, 0], [0, 0.06, 0]], 0.0035, STEEL, 10, 4); k.tube('wood', [[-0.2, 0, 0], [0, 0.055, 0], [0.2, 0, 0]], 0.009, OAK, 10, 5);
    k.box('cloth', 0.4, 0.58, 0.1, 0, -0.56, 0, color, { bevel: 0.05 }); for (const s of [-1, 1]) k.box('cloth', 0.105, 0.55, 0.09, s * 0.235, -0.57, 0.0, color, { bevel: 0.042, rot: [0, 0, s * 0.13] });
    k.box('cloth', 0.17, 0.06, 0.1, 0, -0.02, 0, color, { bevel: 0.028 }); k.box('metal', 0.007, 0.5, 0.004, 0, -0.54, 0.052, BRASS); if (stitch) for (const s of [-1, 1]) k.card(stitch, 0.11, 0.3, s * 0.115, -0.36, 0.0525); });
  },
};
const ring = (r, t, n = 26) => new T.TorusGeometry(r, t, 6, n);
const leafShape = (w, l) => { const g = new T.SphereGeometry(1, 8, 6); return g.scale(w, l / 2, 0.006).translate(0, l / 2, 0); };
import * as T from 'three';
export { rnd, pick, DARK, OAK, WALNUT, BRASS, STEEL, BLACK };
