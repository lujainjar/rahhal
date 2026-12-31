// One picture for all cars: 48 number plates, the logos of the made-up makers and the model names.
// Plates look like those of Jordan: 520 x 110 mm, black on white, a strip with the country on the left, a code, a dot and a number.
// Taxis have a green strip, police cars carry the words for public security. All numbers are made up.
import * as T from 'three';
import { BRANDS, MODELS } from './showroom.js';

// kind of car: first plate in the picture, and how many there are
const PLATES = { private: [0, 20], pickup: [20, 4], van: [24, 4], taxi: [28, 12], police: [40, 8] };
const CODES = { private: [10, 35], pickup: [38, 40], van: [36, 37], taxi: [50, 50], police: [99, 99] };
export const plateOf = (k) => PLATES[/^police/.test(k) ? 'police' : PLATES[k] ? k : 'private'];
export const PLATE_TURNS = 240; // every car gets a number from 0 to 239; it picks the plate
const brands = Object.keys(BRANDS), names = [...new Set(Object.values(MODELS).map((m) => m.name))];
// where a logo or a name is in the picture: [left, top, width, height], 0 to 1
export const badgeAt = (k) => [brands.indexOf(MODELS[k].brand) / 8, 12 / 16, 1 / 8, 1 / 8];
export const nameAt = (k) => { const i = names.indexOf(MODELS[k].name); return [(i % 4) / 4, 14 / 16 + Math.floor(i / 4) / 32, 1 / 4, 1 / 32]; };

// the digits as lines, in a box of 60 x 110
const DIGIT = ['M22 0H38Q60 0 60 22V88Q60 110 38 110H22Q0 110 0 88V22Q0 0 22 0Z', 'M30 -9V119', 'M1 27V22Q1 0 23 0H37Q60 0 60 22V32Q60 46 50 56L3 110H68', 'M1 24V20Q1 0 22 0H38Q59 0 59 20V33Q59 52 40 52H24M40 52Q60 52 60 72V90Q60 110 38 110H22Q0 110 0 88V84', 'M38 -9L0 76V80H72M48 42V119', 'M62 0H5V47H38Q60 47 60 69V88Q60 110 38 110H22Q0 110 0 88V84',
  'M59 24V22Q59 0 37 0H22Q0 0 0 22V88Q0 110 22 110H38Q60 110 60 88V70Q60 48 38 48H4', 'M-8 0H60L20 119', 'M22 0H38Q58 0 58 20V34Q58 52 38 52H22Q2 52 2 34V20Q2 0 22 0ZM22 52H38Q60 52 60 72V90Q60 110 38 110H22Q0 110 0 90V72Q0 52 22 52Z', 'M1 86V88Q1 110 23 110H38Q60 110 60 88V22Q60 0 38 0H22Q0 0 0 22V40Q0 62 22 62H56'];
function plate(g, what, code, number) {
  g.fillStyle = '#0b0b0b'; g.fillRect(0, 0, 936, 200); g.fillStyle = '#f3f3ee'; g.beginPath(); g.roundRect(9, 9, 918, 182, 16); g.fill();
  const taxi = what === 'taxi'; if (taxi) { g.save(); g.clip(); g.fillStyle = '#0a9a5e'; g.fillRect(0, 0, 196, 200); g.restore(); }
  g.fillStyle = taxi ? '#fff' : '#111'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const put = (t, y, size, font) => { g.font = `${size}px ${font}`; const w = g.measureText(t).width; g.save(); g.translate(104, y); g.scale(Math.min(1.25, 160 / w), 1); g.fillText(t, 0, 0); g.restore(); };
  if (what === 'police') { put('الأمن', 58, 74, 'Tajawal'); put('العام', 138, 74, 'Tajawal'); } else { put('الأردن', 66, 76, 'Tajawal'); put('JORDAN', 150, 50, '"Arial Narrow",Arial,sans-serif'); }
  const text = `${code}.${number}`, W = (c) => (c === '.' ? 44 : c === '1' ? 72 : 98), all = [...text].reduce((a, c) => a + W(c), 0), k = Math.min(1, 700 / all); let x = 204 + (712 - all * k) / 2;
  g.strokeStyle = '#111'; g.lineWidth = 23; g.lineJoin = 'round';
  for (const c of text) { g.save(); g.translate(x, 45); g.scale(k, 1); if (c === '.') { g.fillStyle = '#111'; g.fillRect(9, 44, 25, 25); } else { g.translate(c === '1' ? 6 : 19, 0); g.stroke(new Path2D(DIGIT[+c])); } g.restore(); x += W(c) * k; }
}
// The makers are invented, and so are their badges. No round badge, no ring round a disc, no star with three points, no shield, wings or diamond: those belong to real makers.
// edge: the outline, 1 is 57 mm on the car. back: the colour behind the picture. The car model gets the same outline (cars.js, melt)
const arc = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));
export const BADGE = {
  nashmi: { edge: [[-1.45, 0], [-0.8, 0.8], [0.8, 0.8], [1.45, 0], [0.8, -0.8], [-0.8, -0.8]], back: '#8e1626', // a wide board with six corners, the star with seven points
    pic(g) { g.beginPath(); for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.2832 - 1.5708, r = i % 2 ? 26 : 60; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); } },
  zaatar: { edge: [...arc(8, (t) => [Math.sin(t * 3.1416) * 0.85, 1.3 - t * 2.6]), ...arc(8, (t) => [-Math.sin(t * 3.1416) * 0.85, -1.3 + t * 2.6]).slice(1, 7)], back: '#2f6b34', // a leaf with a twig of thyme
    pic(g) { g.lineWidth = 8; g.beginPath(); g.moveTo(0, 88); g.lineTo(0, -40); g.stroke(); for (const [x, y, a, z] of [[0, -58, 0, 0.9], [24, -18, 0.95, 0.9], [-24, -18, -0.95, 0.9], [25, 26, 1.05, 1], [-25, 26, -1.05, 1]]) { g.beginPath(); g.ellipse(x, y, 12 * z, 24 * z, a, 0, 6.2832); g.fill(); } } },
  kawkab: { edge: [[-1.6, 0.62], [1.25, 0.62], [1.6, 0], [1.25, -0.62], [-1.6, -0.62], [-1.25, 0]], back: '#1d4f63', // a pennant, a star that flies and leaves three lines
    pic(g) { g.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.2832, r = i % 2 ? 17 : 44; g.lineTo(62 + Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); g.lineWidth = 10; g.lineCap = 'round'; for (const [y, l] of [[-24, 78], [0, 102], [24, 78]]) { g.beginPath(); g.moveTo(6, y); g.lineTo(6 - l, y); g.stroke(); } } },
  noora: { edge: [[0, 1.45], ...arc(11, (t) => { const a = 0.35 - t * 3.84; return [Math.cos(a) * 0.92, Math.sin(a) * 0.92 - 0.4]; })], back: '#d9651a', // a drop of light, the flame in it
    pic(g) { g.translate(0, 22); g.scale(0.8, 0.95); g.beginPath(); g.moveTo(0, -92); g.bezierCurveTo(58, -18, 52, 66, 0, 66); g.bezierCurveTo(-52, 66, -58, -18, 0, -92); g.moveTo(0, -14); g.bezierCurveTo(-26, 16, -20, 44, 0, 44); g.bezierCurveTo(20, 44, 26, 16, 0, -14); g.fill('evenodd'); } },
  badia: { edge: [[-1.35, -0.7], ...arc(9, (t) => [-Math.cos(t * 3.1416) * 1.35, 0.1 + Math.sin(t * 3.1416) * 0.95]), [1.35, -0.7]], back: '#b5762a', // half a sun over sand
    pic(g) { g.beginPath(); g.arc(0, 10, 34, 3.1416, 6.2832); g.fill(); g.lineWidth = 9; g.lineCap = 'round'; for (let i = 1; i < 6; i++) { const a = 3.1416 + (i * 3.1416) / 6; g.beginPath(); g.moveTo(Math.cos(a) * 46, 10 + Math.sin(a) * 46); g.lineTo(Math.cos(a) * 66, 10 + Math.sin(a) * 66); g.stroke(); } for (const y of [28, 50]) { g.beginPath(); g.moveTo(-100, y); g.quadraticCurveTo(-50, y - 18, 0, y); g.quadraticCurveTo(50, y + 18, 100, y); g.stroke(); } } },
  saqr: { edge: [[-1.0, 0.85], [1.6, 0.85], [1.0, -0.85], [-1.6, -0.85]], back: '#4a2a66', // a slanted board with three feathers
    pic(g) { for (let i = 0; i < 3; i++) { g.save(); g.translate(-52 + i * 48, 4); g.rotate(0.34); g.beginPath(); g.moveTo(0, -62); g.quadraticCurveTo(26, -10, 5, 58); g.lineTo(-5, 58); g.quadraticCurveTo(-26, -10, 0, -62); g.fill(); g.restore(); } } },
};
const span = (b) => { const X = BADGE[b].edge.map((p) => p[0]), Y = BADGE[b].edge.map((p) => p[1]); return [Math.min(...X), Math.max(...X), Math.min(...Y), Math.max(...Y)]; };
// the badge in its own measure: 100 is 57 mm, the middle of the car's badge is 0, 0
function badge(g, b) {
  const { edge, back, pic } = BADGE[b], [x0, x1, y0, y1] = span(b), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, way = (k) => { g.beginPath(); for (const [x, y] of edge) g.lineTo((cx + (x - cx) * k) * 100, -(cy + (y - cy) * k) * 100); g.closePath(); };
  g.fillStyle = '#cfd3d6'; way(1); g.fill(); g.fillStyle = back; way(0.88); g.fill(); g.fillStyle = g.strokeStyle = '#f2efe6'; g.save(); pic(g); g.restore();
}
// the round plate of the car model (part 10) gets the outline of its maker. to: where point (x, y) of the plate, 1 at its rim, goes
export function outline(kind, n) {
  const e = BADGE[MODELS[kind].brand].edge, A = e.map(([x, y]) => Math.atan2(y, x)), off = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  return (x, y) => {
    const r = Math.hypot(x, y); if (r < 0.2) return [x, y]; let a = Math.atan2(y, x), at = -1, least = Math.PI / n + 0.01; A.forEach((b, i) => { const d = off(a, b); if (d < least) { least = d; at = i; } });
    if (at >= 0) return [e[at][0] * r, e[at][1] * r]; const ux = Math.cos(a), uy = Math.sin(a); let far = 1;
    e.forEach(([px, py], i) => { const [qx, qy] = e[(i + 1) % e.length], dx = qx - px, dy = qy - py, D = ux * dy - uy * dx; if (Math.abs(D) < 1e-6) return; const t = (px * dy - py * dx) / D, u = (px * uy - py * ux) / D; if (t > 0 && u > -1e-6 && u < 1 + 1e-6) far = t; });
    return [ux * far * r, uy * far * r];
  };
}
function draw(c) {
  const g = c.getContext('2d'), k = c.width / 2048; let r = 71; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, cell = (x, y, sx, sy, f) => { g.save(); g.setTransform(k * sx, 0, 0, k * sy, x * k, y * k); f(); g.restore(); };
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height);
  for (const what in PLATES) { const [a, n] = PLATES[what], [lo, hi] = CODES[what]; for (let i = a; i < a + n; i++) { const code = lo + Math.floor(rnd() * (hi - lo + 1)), number = String(Math.floor(1000 + rnd() ** 0.6 * 98000)); cell((i % 4) * 512, Math.floor(i / 4) * 128, 512 / 936, 128 / 200, () => plate(g, what, code, number)); } }
  brands.forEach((b, i) => { const [x0, x1, y0, y1] = span(b), w = 256 / (x1 - x0), h = 256 / (y1 - y0); cell(i * 256 - x0 * w, 12 * 128 + y1 * h, w / 100, h / 100, () => { g.fillStyle = '#cfd3d6'; g.fillRect(x0 * 100, -y1 * 100, (x1 - x0) * 100, (y1 - y0) * 100); badge(g, b); }); });
  names.forEach((n, i) => cell((i % 4) * 512 + 256, 14 * 128 + Math.floor(i / 4) * 64 + 34, 1, 1, () => { g.fillStyle = '#e8ebed'; g.font = '800 50px Changa,Tajawal,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.letterSpacing = '12px'; g.fillText(n.toUpperCase(), 6, 0, 480); }));
}
export function plateTexture(low) {
  const c = document.createElement('canvas'); c.width = c.height = low ? 1024 : 2048; draw(c);
  const t = new T.CanvasTexture(c); t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = low ? 2 : 8;
  Promise.all([document.fonts.load('800 50px Changa', 'A'), document.fonts.load('500 74px Tajawal', 'الأردن')]).then(() => { draw(c); t.needsUpdate = true; }).catch(() => {}); // again, once the letters are here
  return t;
}
// the logo alone, for a shop sign or a menu
export function logo(brand, size = 256) { const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), [x0, x1, y0, y1] = span(brand), k = (size * 0.96) / Math.max(x1 - x0, y1 - y0) / 100; g.setTransform(k, 0, 0, k, size / 2 - ((x0 + x1) / 2) * 100 * k, size / 2 + ((y0 + y1) / 2) * 100 * k); badge(g, brand); return c; }
