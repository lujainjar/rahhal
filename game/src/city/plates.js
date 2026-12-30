// One picture for all cars: 48 number plates, the logos of the made-up makers and the model names.
// Plates look like those of Jordan: 520 x 110 mm, black on white, a strip with the country on the left, a code, a dot and a number.
// Taxis have a green strip, police cars carry the words for public security. All numbers are made up.
import * as T from 'three';
import { BRANDS, MODELS } from './showroom.js';

// kind of car: first plate in the picture, and how many there are
const PLATES = { private: [0, 20], pickup: [20, 4], van: [24, 4], taxi: [28, 12], police: [40, 8] };
const CODES = { private: [10, 35], pickup: [38, 40], van: [36, 37], taxi: [50, 55], police: [99, 99] };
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
const LOGO = { // drawn in a square from -100 to 100
  nashmi(g) { g.beginPath(); for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.2832 - 1.5708, r = i % 2 ? 31 : 72; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); }, // the star with seven points
  zaatar(g) { g.lineWidth = 9; g.beginPath(); g.moveTo(0, 74); g.lineTo(0, -40); g.stroke(); for (const [x, y, a, s] of [[0, -58, 0, 1], [26, -14, 0.95, 1.05], [-26, -14, -0.95, 1.05], [28, 32, 1.05, 1.15], [-28, 32, -1.05, 1.15]]) { g.beginPath(); g.ellipse(x, y, 13 * s, 26 * s, a, 0, 6.2832); g.fill(); } }, // a twig of thyme
  kawkab(g) { g.beginPath(); g.arc(-26, 26, 30, 0, 6.2832); g.fill(); g.lineCap = 'round'; for (const [w, l, o] of [[13, 88, 0], [9, 64, 25], [9, 64, -25]]) { g.lineWidth = w; g.beginPath(); const x = -26 + o * 0.7 + 32, y = 26 + o * 0.7 - 32; g.moveTo(x, y); g.lineTo(x + l * 0.62, y - l * 0.62); g.stroke(); } }, // a star with a tail
  noora(g) { g.beginPath(); g.moveTo(0, -74); g.bezierCurveTo(58, -18, 52, 66, 0, 66); g.bezierCurveTo(-52, 66, -58, -18, 0, -74); g.moveTo(0, -14); g.bezierCurveTo(-26, 16, -20, 44, 0, 44); g.bezierCurveTo(20, 44, 26, 16, 0, -14); g.fill('evenodd'); }, // a flame
  badia(g) { g.beginPath(); g.arc(22, -30, 23, 0, 6.2832); g.fill(); g.lineWidth = 14; g.lineCap = 'round'; for (const y of [18, 48]) { g.beginPath(); g.moveTo(-64 + y * 0.35, y + 6); g.bezierCurveTo(-28, y - 34, -8, y - 10, 8, y); g.bezierCurveTo(26, y + 12, 46, y + 4, 64 - y * 0.35, y - 12); g.stroke(); } }, // sun over sand
  saqr(g) { for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-66 + i * 12, -46 + i * 32); g.quadraticCurveTo(6, -40 + i * 30, 66 - i * 17, -58 + i * 34); g.quadraticCurveTo(34 - i * 10, -8 + i * 27, -44 + i * 14, -22 + i * 32); g.closePath(); g.fill(); } }, // three feathers
};
function draw(c) {
  const g = c.getContext('2d'), k = c.width / 2048; let r = 71; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, cell = (x, y, sx, sy, f) => { g.save(); g.setTransform(k * sx, 0, 0, k * sy, x * k, y * k); f(); g.restore(); };
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height);
  for (const what in PLATES) { const [a, n] = PLATES[what], [lo, hi] = CODES[what]; for (let i = a; i < a + n; i++) { const code = lo + Math.floor(rnd() * (hi - lo + 1)), number = String(Math.floor(1000 + rnd() ** 0.6 * 98000)); cell((i % 4) * 512, Math.floor(i / 4) * 128, 512 / 936, 128 / 200, () => plate(g, what, code, number)); } }
  brands.forEach((b, i) => cell(i * 256 + 128, 12 * 128 + 128, 1.28, 1.28, () => {
    g.fillStyle = '#cfd3d6'; g.fillRect(-100, -100, 200, 200); g.fillStyle = '#14181c'; g.beginPath(); g.arc(0, 0, 86, 0, 6.2832); g.fill(); g.fillStyle = g.strokeStyle = '#eef1f3'; LOGO[b](g);
  }));
  names.forEach((n, i) => cell((i % 4) * 512 + 256, 14 * 128 + Math.floor(i / 4) * 64 + 34, 1, 1, () => { g.fillStyle = '#e8ebed'; g.font = '800 50px Changa,Tajawal,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.letterSpacing = '12px'; g.fillText(n.toUpperCase(), 6, 0, 480); }));
}
export function plateTexture(low) {
  const c = document.createElement('canvas'); c.width = c.height = low ? 1024 : 2048; draw(c);
  const t = new T.CanvasTexture(c); t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = low ? 2 : 8;
  Promise.all([document.fonts.load('800 50px Changa', 'A'), document.fonts.load('500 74px Tajawal', 'الأردن')]).then(() => { draw(c); t.needsUpdate = true; }).catch(() => {}); // again, once the letters are here
  return t;
}
// the logo alone, for a shop sign or a menu
export function logo(brand, size = 256) { const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), k = size / 200; g.setTransform(k, 0, 0, k, size / 2, size / 2); g.fillStyle = '#cfd3d6'; g.beginPath(); g.arc(0, 0, 99, 0, 6.2832); g.fill(); g.fillStyle = '#14181c'; g.beginPath(); g.arc(0, 0, 86, 0, 6.2832); g.fill(); g.fillStyle = g.strokeStyle = '#eef1f3'; LOGO[brand](g); return c; }
