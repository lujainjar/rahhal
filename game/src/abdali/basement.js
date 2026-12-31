// Basement one of the mall, how it looks: a bright corridor with three shops, a travel office, a closed wall to the parking, the lifts, the escalator down,
// and the entrance of the laser tag (the hall itself: lasertag.js). Where things stand: basement-plan.js. Words: content/abdali.json.
// It has its own light: every corner is lit once by the lamps you can see, so the sun of the city does not shine in and a phone has little to do.
import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Make, canvas, night } from './make.js';
import { nearest } from './plan.js';
import { sheet } from './front.js';
import { B1, CEIL, ESC, WELL, SHAFTS, HALL, WALLS, LOBBY, TRAVEL, PARK, DESK, BENCH, COLUMNS, BIN, inHall } from './basement-plan.js';
import { hall, SIDES } from './lasertag.js';
import content from '../../content/abdali.json';

const W = content.basement, L = content.lasertag, CREAM = '#ded5c5', LOW = '#aebcb8', TEAL = '#22787a', WOOD = '#a9794d', STEEL = '#a9b0b3', BLACK = '#1b1e24', SAND = '#d6b063';
let seed = 53; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // its own chance, so nothing else in the mall changes

/* ---------- one picture for all signs and posters ---------- */
const R = { laser: [0, 0, 1024, 256], rules: [0, 256, 384, 512], p0: [384, 256, 212, 284], p1: [598, 256, 212, 284], p2: [812, 256, 212, 284], closed: [384, 544, 640, 128], exit: [384, 674, 192, 64], up: [578, 674, 220, 64], b1: [800, 674, 128, 92], travel: [0, 770, 636, 126], 's-laser': [640, 770, 384, 62], 's-lift': [640, 834, 384, 62], 's-shops': [640, 898, 384, 62], 's-park': [640, 962, 384, 62] };
const text = (g, t, x, y, size, max, c = '#fff', align = 'center') => { g.fillStyle = c; g.textAlign = align; g.textBaseline = 'middle'; g.font = `800 ${size}px Tajawal, sans-serif`; g.fillText(t, x, y, max); };
const back = (g, w, h, a, b, side = false) => { const s = side ? g.createLinearGradient(0, 0, w, 0) : g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, a); s.addColorStop(1, b); g.fillStyle = s; g.fillRect(0, 0, w, h); };
const ridge = (g, w, h, y, c, k) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 6) g.lineTo(x, y + Math.sin(x * 0.03 + k) * 12 + Math.sin(x * 0.071 + k * 2) * 6); g.lineTo(w, h); g.fill(); };
function atlas() {
  const t = canvas(1024, 1024, (g) => {
    const into = (k, f) => { const [x, y, w, h] = R[k]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); f(w, h); g.restore(); };
    into('laser', (w, h) => { back(g, w, h, '#0d1020', '#1b1840'); for (const [c, x, k] of [[SIDES[1], 0, 1], ['#e04aa8', 90, -1], [SIDES[0], 200, 1]]) { g.strokeStyle = c; g.globalAlpha = 0.5; g.lineWidth = 5; g.beginPath(); g.moveTo(x, k > 0 ? 20 : h - 20); g.lineTo(w - 180 + x, k > 0 ? h - 24 : 18); g.stroke(); } g.globalAlpha = 1; g.fillStyle = 'rgba(10,12,24,.72)'; g.fillRect(40, 44, w - 80, h - 88); text(g, L.name.ar, w * 0.74, h / 2 + 6, 100, 400, '#fff4d8'); text(g, L.name.en, w * 0.29, h / 2 + 4, 58, 440, '#8fe0ff'); });
    into('rules', (w, h) => { back(g, w, h, '#171b30', '#0f1120'); g.fillStyle = SIDES[0]; g.fillRect(0, 0, w / 2, 10); g.fillStyle = SIDES[1]; g.fillRect(w / 2, 0, w / 2, 10); text(g, L.rules.title.ar, w / 2, 52, 42, 340, '#fff4d8'); L.rules.lines.forEach((l, i) => { const y = 112 + i * 100; g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(16, y - 34, w - 32, 84); g.direction = 'rtl'; text(g, l.ar, w / 2, y - 6, 29, 336); g.direction = 'ltr'; text(g, l.en, w / 2, y + 29, 20, 336, '#9fd8f0'); }); });
    into('p0', (w, h) => { back(g, w, h, '#e8a45e', '#f7dfae'); g.fillStyle = '#fff1c4'; g.beginPath(); g.arc(w * 0.7, h * 0.24, 20, 0, 7); g.fill(); ridge(g, w, h, h * 0.5, '#c9744a', 1); ridge(g, w, h, h * 0.66, '#96503a', 3); g.fillStyle = '#5a2f26'; for (const [x, s] of [[70, 1], [104, 0.9], [136, 1.05]]) { g.beginPath(); g.ellipse(x, h * 0.72, 13 * s, 7 * s, 0, 0, 7); g.fill(); g.beginPath(); g.arc(x, h * 0.695, 6 * s, 0, 7); g.fill(); g.fillRect(x - 10 * s, h * 0.73, 2.5, 18 * s); g.fillRect(x + 8 * s, h * 0.73, 2.5, 18 * s); g.fillRect(x + 11 * s, h * 0.66, 4, 17 * s); g.fillRect(x + 11 * s, h * 0.655, 10 * s, 5); } });
    into('p1', (w, h) => { back(g, w, h, '#7cc4e0', '#eaf6f4'); g.fillStyle = '#2b8fb0'; g.fillRect(0, h * 0.5, w, h * 0.5); for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect((i * 61) % w, h * (0.54 + i * 0.035), 46, 3); } g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(104, h * 0.2); g.lineTo(104, h * 0.58); g.lineTo(52, h * 0.58); g.fill(); g.fillStyle = '#e2674a'; g.beginPath(); g.moveTo(110, h * 0.26); g.lineTo(110, h * 0.58); g.lineTo(152, h * 0.58); g.fill(); g.fillStyle = '#7a4a2c'; g.beginPath(); g.moveTo(44, h * 0.61); g.lineTo(166, h * 0.61); g.lineTo(146, h * 0.68); g.lineTo(62, h * 0.68); g.fill(); });
    into('p2', (w, h) => { back(g, w, h, '#28366a', '#e79a7a'); ridge(g, w, h, h * 0.56, '#4b4a7c', 2); for (let i = 0; i < 26; i++) { const x = (i * 37) % (w - 14), y = h * (0.56 + ((i * 13) % 10) * 0.024), q = 16 + ((i * 7) % 14); g.fillStyle = ['#d9c3a2', '#c7ab88', '#e8d8bc'][i % 3]; g.fillRect(x, y, q, h - y); g.fillStyle = '#ffdf96'; g.fillRect(x + 4, y + 8, 4, 6); } });
    ['p0', 'p1', 'p2'].forEach((k, i) => into(k, (w, h) => { g.fillStyle = '#f4ecdc'; g.fillRect(0, h - 62, w, 62); text(g, W.posters[i].ar, w / 2, h - 41, 27, 196, '#23344a'); text(g, W.posters[i].en, w / 2, h - 16, 17, 196, '#a9563c'); }));
    into('closed', (w, h) => { back(g, w, h, '#f0c23a', '#e2ac22'); g.fillStyle = '#20242a'; for (let x = -20; x < w; x += 44) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 22, 0); g.lineTo(x + 12, 14); g.lineTo(x - 10, 14); g.fill(); } text(g, W.closed.ar, w / 2, 50, 46, w - 40, '#20242a'); text(g, W.closed.en, w / 2, 98, 34, w - 40, '#20242a'); });
    into('exit', (w, h) => { back(g, w, h, '#1c7d4c', '#125a36'); text(g, W.exit.ar, w * 0.74, h / 2 + 2, 34, 80); text(g, W.exit.en, w * 0.28, h / 2 + 2, 27, 90); });
    into('up', (w, h) => { back(g, w, h, '#1c2f5c', '#16254a'); text(g, W.up.ar, w * 0.74, h / 2 + 2, 28, 100); text(g, W.up.en, w * 0.27, h / 2 + 2, 20, 104); });
    into('b1', (w, h) => { g.fillStyle = TEAL; g.fillRect(0, 0, w, h); text(g, 'B1', w / 2, h / 2 + 5, 72, 110); });
    into('travel', (w, h) => { back(g, w, h, '#f3ead8', '#e9dcc2'); text(g, W.travel.ar, w * 0.76, h / 2 + 4, 56, 260, '#22787a'); text(g, W.travel.en, w * 0.28, h / 2 + 3, 33, 320, '#b0553a'); });
    for (const k of ['laser', 'lift', 'shops', 'park']) into('s-' + k, (w, h) => { g.fillStyle = k === 'laser' ? '#2a1e50' : '#1c2f5c'; g.fillRect(0, 0, w, h); const q = W.signs[k]; text(g, q.ar, w * 0.75, h / 2 + 3, 34, 170); text(g, q.en, w * 0.27, h / 2 + 2, 24, 190, '#cfe6ff'); });
  }); t.wrapS = t.wrapT = T.ClampToEdgeWrapping; return t;
}
// small stones in a pale floor, in slabs of 1.2 m
const stones = () => canvas(512, 512, (g, S) => { g.fillStyle = '#d8d4ca'; g.fillRect(0, 0, S, S); for (let i = 0; i < 5200; i++) { const v = rnd(); g.fillStyle = v < 0.4 ? 'rgba(120,112,100,.5)' : v < 0.7 ? 'rgba(255,253,246,.6)' : v < 0.85 ? 'rgba(160,110,80,.4)' : 'rgba(70,84,88,.42)'; g.fillRect(rnd() * S, rnd() * S, 1 + rnd() * 3.4, 1 + rnd() * 2.6); } g.fillStyle = 'rgba(70,66,60,.5)'; for (const p of [0, S / 2]) { g.fillRect(p, 0, 1.6, S); g.fillRect(0, p, S, 1.6); } });

/* ---------- light ---------- */
const lin = (c) => { const q = new T.Color(c); return [q.r, q.g, q.b]; }, gain = { value: 1 };
function bake(geo, lamps, base, shade) {
  const P = geo.attributes.position.array, N = geo.attributes.normal.array, o = new Float32Array(P.length);
  for (let i = 0; i < P.length; i += 3) { const up = 0.82 + 0.18 * N[i + 1]; let r = base[0] * up, g = base[1] * up, b = base[2] * up;
    for (const l of lamps) { const x = l.p[0] - P[i], z = l.p[2] - P[i + 2]; if (x * x + z * z > 42) continue; const y = l.p[1] - P[i + 1], d2 = x * x + y * y + z * z, d = Math.sqrt(d2) || 1e-3, w = Math.max(0, ((x * N[i] + y * N[i + 1] + z * N[i + 2]) / d + 0.15) / 1.15); if (!w) continue; const k = (l.k * w * (l.down ? Math.max(0, y / d) : 1)) / (d2 + 0.4); r += l.c[0] * k; g += l.c[1] * k; b += l.c[2] * k; }
    const s = shade ? shade(P[i], P[i + 2]) : 1; o[i] = Math.min(1.8, r * s); o[i + 1] = Math.min(1.8, g * s); o[i + 2] = Math.min(1.8, b * s); }
  geo.setAttribute('lit', new T.BufferAttribute(o, 3));
}
const own = (m, gloss) => { m.onBeforeCompile = (s) => { s.uniforms.gainB = gain; s.vertexShader = 'attribute vec3 lit;varying vec3 vLit;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit=lit;'); s.fragmentShader = 'varying vec3 vLit;uniform float gainB;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `outgoingLight=diffuseColor.rgb*vLit*gainB+reflectedLight.indirectSpecular*min(vLit,vec3(1.))*${gloss.toFixed(2)};\n#include <opaque_fragment>`); }; m.customProgramCacheKey = () => 'basement' + gloss; return m; };

/* ---------- the tools, for this file and for lasertag.js. y: metres over the floor of the basement ---------- */
function tools(y) {
  const t = { y, k: new Make(), lamps: [] };
  t.lamp = (a, h, b, c, k, down = false) => t.lamps.push({ p: [a, y + h, b], c: lin(c), k, down });
  t.dim = (c, k) => '#' + new T.Color(c).multiplyScalar(k).getHexString();
  t.box = (m, w, h, d, a, yy, b, c, yaw = 0) => t.k.box(m, w, h, d, a, y + yy, b, c, yaw);
  t.soft = (w, h, d, a, yy, b, c, r = 0.02, yaw = 0) => t.k.geo('solid', new RoundedBoxGeometry(w, h, d, 1, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), c, a, y + yy + h / 2, b, yaw);
  t.geo = (m, g, c, a, yy, b, yaw = 0) => t.k.geo(m, g, c, a, y + yy, b, yaw);
  const grid = (m, P, w, l, step, c, n, uv) => { const I = Math.max(1, Math.round(w / step)), J = Math.max(1, Math.round(l / step)); for (let i = 0; i < I; i++) for (let j = 0; j < J; j++) { const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => P((a / I) * w, (b / J) * l)), u = [0, 1, 2].map((e) => q[1][e] - q[0][e]), v = [0, 1, 2].map((e) => q[3][e] - q[0][e]); if ((u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2] < 0) q.reverse(); t.k.quad(m, ...q, c, uv ? q.map((p) => [p[0] / uv, p[2] / uv]) : null, n); } };
  t.flat = (m, a0, a1, b0, b1, h, step, c, up) => grid(m, (u, v) => [a0 + u, y + h, b0 + v], a1 - a0, b1 - b0, step, c, [0, up ? 1 : -1, 0], m === 'floor' ? 2.4 : 0);
  // an upright wall from p to q ([a, b]), looking to n
  t.wall = (m, p, q, y0, y1, step, c, n) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > 0.02 && y1 > y0) grid(m, (u, v) => [p[0] + ((q[0] - p[0]) * u) / l, y + y0 + v, p[1] + ((q[1] - p[1]) * u) / l], l, y1 - y0, step, c, [n[0], 0, n[1]]); };
  // a piece of the picture: foot in the middle, width, height, the way it looks
  t.pic = (cell, [a, h, b], w, hh, n) => { const [x, yy, cw, ch] = R[cell], U = (s) => (x + 1 + s * (cw - 2)) / 1024, V = (s) => 1 - (yy + ch - 1 - s * (ch - 2)) / 1024, P = (s, v) => [a + n[1] * s * w, y + h + v * hh, b - n[0] * s * w]; t.k.quad('screen', P(-0.5, 0), P(0.5, 0), P(0.5, 1), P(-0.5, 1), '#ffffff', [[U(0), V(0)], [U(1), V(0)], [U(1), V(1)], [U(0), V(1)]], [n[0], 0, n[1]]); };
  return t;
}

/* ---------- what belongs to the ground floor: the opening with its rail, the sign, and the escalator itself (materials of the mall) ---------- */
function above(k, words, Y0, y) {
  const G = '#7fc9ad', M = '#c6ccce', edge = (l, rail) => l.forEach((p, i) => { const q = l[(i + 1) % l.length]; k.wall('white', q, p, Y0 - 0.62, Y0, '#f3f1ec'); k.wall('white', p, q, Y0 - 0.62, Y0, '#f3f1ec'); if (!rail(i)) return; k.wall('glass', p, q, Y0, Y0 + 1.1, G); k.bar('metal', [p[0], Y0 + 1.13, p[1]], [q[0], Y0 + 1.13, q[1]], 0.035, M, 6); });
  edge(WELL, (i) => i !== 1); for (const s of SHAFTS) edge(s, () => false); // open at the north end, where you step on
  { const b = ESC.b - ESC.len - 0.15; for (const s of [-1, 1]) k.box('metal', 0.08, 2.9, 0.08, ESC.a + s * (ESC.w + 0.12), Y0, b, M); k.box('dark', 2.9, 0.62, 0.1, ESC.a, Y0 + 2.4, b, '#1c2f5c'); const S = { a: ESC.a, y: Y0 + 2.44, w: 2.74, h: 0.54, words: [W.down.ar, W.down.en], back: '#1c2f5c', ink: '#fff' }; words.push({ ...S, b: b - 0.06, yaw: Math.PI }, { ...S, b: b + 0.06, yaw: 0 });
    k.box('dark', 2.2, 0.5, 0.05, ESC.a, Y0 + 0.5, ESC.b + 0.07, '#2a1e50'); words.push({ a: ESC.a, y: Y0 + 0.52, b: ESC.b + 0.1, yaw: 0, w: 2.1, h: 0.46, words: [W.down.ar, L.name.en], back: '#2a1e50', ink: '#fff' }); }
  const mid = ESC.a, y1 = Y0, P = (a, t, up = 0) => [a, y + (y1 - y) * t + up, ESC.b - ESC.len * t], len = Math.hypot(ESC.len, y1 - y);
  for (const g of [-1, 1]) { const a0 = mid + g * ESC.w * 0.5 - 0.43, a1 = a0 + 0.86; k.quad('steps', P(a0, 0, 0.02), P(a1, 0, 0.02), P(a1, 1, 0.02), P(a0, 1, 0.02), '#ffffff', [[0, 0], [1, 0], [1, len / 3.2], [0, len / 3.2]]); for (const e of [a0 - 0.1, a1 + 0.1]) { k.quad('glass', P(e, 0, 0.1), P(e, 1, 0.1), P(e, 1, 0.95), P(e, 0, 0.95), '#bfe0d6'); k.bar('dark', P(e, 0, 0.98), P(e, 1, 0.98), 0.045, '#1d1e20', 6); k.bar('metal', P(e, 0, 0.06), P(e, 1, 0.06), 0.11, '#b4babd', 6); } }
}

/* ---------- the corridor ---------- */
function* corridor(t) {
  const H = CEIL, wood = (w, h, d, a, yy, b, yaw = 0) => t.box('solid', w, h, d, a, yy, b, WOOD, yaw), lift = [[56, 101], [60.6, 101], [60.6, 113], [56, 113]];
  // floors and ceilings. Round the lifts they have holes
  const R0 = [[47, 56, 70, 113], [TRAVEL.a0, TRAVEL.a1, TRAVEL.b0, TRAVEL.b1], [5, 47, 88, 95], [LOBBY.a0, LOBBY.a1, LOBBY.b0, LOBBY.b1]]; R0.forEach((r, i) => { t.flat('floor', ...r, 0, 0.7, i === 1 ? '#c9a27a' : i === 3 ? '#8d90ab' : '#ffffff', true); t.flat('solid', ...r, H, 1.2, i === 3 ? '#2a2c44' : '#d9d6cd', false); }); yield;
  sheet(t.k, 'floor', lift, SHAFTS, t.y, true, '#ffffff'); { const o = t.k.l.floor; for (let i = o.u.length - 2 * 3 * (4 + 40 + 2); i < o.u.length; i++) if (i >= 0) o.u[i] /= 2.4; } sheet(t.k, 'solid', lift, SHAFTS, t.y + H, false, '#d9d6cd');
  // walls: pale, darker to the height of a hand, a wooden rail between
  const out = B1.outline, shops = B1.rooms; out.forEach((p, i) => { const q = out[(i + 1) % out.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]), d = [(q[0] - p[0]) / l, (q[1] - p[1]) / l], n = [-d[1], d[0]], mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; if ([p, q].every((c) => inHall(...c, 0.01)) || (mid[0] === PARK.a)) return;
    const plain = (u, v, dark) => { const P = [p[0] + d[0] * u, p[1] + d[1] * u], Q = [p[0] + d[0] * v, p[1] + d[1] * v], w = v - u, c = [(P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2], yaw = Math.atan2(n[0], n[1]); if (w < 0.03) return; t.wall('solid', P, Q, 0, 1, 1, dark ? '#2b2f4a' : LOW, n); t.wall('solid', P, Q, 1, H, 1, dark ? '#222540' : CREAM, n); t.box('solid', w, 0.12, 0.03, c[0] + n[0] * 0.015, 0, c[1] + n[1] * 0.015, BLACK, yaw); if (!dark) t.box('solid', w, 0.06, 0.035, c[0] + n[0] * 0.017, 0.98, c[1] + n[1] * 0.017, WOOD, yaw); };
    if (p[1] < 70 || q[1] < 70) { const a = p[1] < 58.95 && q[1] < 58.95; t.wall('solid', p, q, a ? B1.drop - 0.9 : 0, B1.drop, 1, CREAM, n); return; } // round the escalator
    if (p[1] === 88 && q[1] === 88) { let u = 0; for (const r of [...shops].sort((x, y) => x.a - y.a)) { const e = r.a - p[0]; plain(u, e - r.w / 2 - 0.02); u = e + r.w / 2 + 0.02; t.wall('solid', [r.a - r.w / 2 - 0.02, 88], [r.a + r.w / 2 + 0.02, 88], 3.38, H, 1, CREAM, [0, 1]); for (const s of [-1, 1]) t.box('solid', 0.12, 3.4, 0.1, r.a + s * (r.w / 2 + 0.08), 0, 88.05, STEEL); t.box('glow', r.w, 0.03, 0.04, r.a, 3.46, 88.05, '#fff1d0'); } plain(u, l); return; }
    plain(0, l, mid[0] >= LOBBY.a0 - 1.6 && mid[0] < 46.5 && mid[1] > 95.01); }); yield;
  t.wall('solid', [51.15, 70], [53.75, 70], H, B1.drop - 0.62, 1, CREAM, [0, -1]); t.wall('solid', [LOBBY.a0, 98.8], [LOBBY.a0, 101.2], 2.5, H, 1, '#222540', [1, 0]); t.wall('solid', [46.21, 95], [47, 95], 0, H, 1, CREAM, [0, -1]);
  for (const s of [-1, 1]) t.box('solid', 0.1, H, 0.12, ESC.a + s * 1.36, 0, 70.03, STEEL);
  // long lamps in the ceiling, in rows
  const lamp = (a, b, turn, k = 3.1) => { const w = turn ? 0.26 : 1.5, d = turn ? 1.5 : 0.26; t.box('solid', w + 0.1, 0.05, d + 0.1, a, H - 0.05, b, STEEL); t.box('glow', w, 0.012, d, a, H - 0.062, b, '#fffaf0'); t.lamp(a, H - 0.3, b, '#fff3e0', k); };
  for (let b = 72; b < 113; b += 3.4) for (const a of [49.2, 53.8]) lamp(a, b, true); for (let a = 7; a < 46; a += 3.4) for (const b of [89.9, 93.2]) lamp(a, b, false, 2.9); for (const b of [81.6, 84.1, 86.6]) lamp(58.4, b, false, 2.9); lamp(57.2, 101.9, false, 4); lamp(57.2, 112.1, false, 4); for (const b of [62, 66]) t.lamp(ESC.a, 4.9, b, '#fff3e0', 5);
  for (const [a, b, c] of [[39.6, 97, '#e04aa8'], [44, 97, SIDES[0]], [41.8, 101.4, '#cfc4ff'], [44.6, 100, SIDES[0]], [39.2, 101.6, SIDES[1]], [41.8, 103.4, '#cfe0ff']]) { t.geo('solid', new T.CylinderGeometry(0.11, 0.11, 0.24, 12, 1, true), BLACK, a, H - 0.12, b); t.geo('glow', new T.CircleGeometry(0.09, 12).rotateX(Math.PI / 2), c, a, H - 0.23, b); t.lamp(a, H - 0.4, b, c, 5.5); }
  // two lines on the floor lead the way: green-blue to the lifts, violet to the laser tag
  const line = (a0, a1, b0, b1, c) => t.flat('solid', a0, a1, b0, b1, 0.006, 1, c, true); line(51.9, 52.05, 71, 104.5, TEAL); line(51.9, 55.4, 104.5, 104.65, TEAL); line(52.25, 52.4, 71, 91.6, '#8a4fc0'); line(41.8, 52.4, 91.6, 91.75, '#8a4fc0'); line(41.8, 41.95, 91.75, 99.8, '#8a4fc0'); yield;
  // columns with a coloured foot and the name of the level
  for (const c of COLUMNS) { t.geo('solid', new T.CylinderGeometry(c.r, c.r, H, 20, 5, true), '#e9e5dc', c.a, H / 2, c.b); t.geo('solid', new T.CylinderGeometry(c.r + 0.012, c.r + 0.012, 1.1, 20, 1, true), TEAL, c.a, 0.55, c.b); t.geo('solid', new T.CylinderGeometry(c.r + 0.014, c.r + 0.014, 0.05, 20, 1, true), SAND, c.a, 1.12, c.b); t.pic('b1', c.a > 50 ? [c.a - c.r - 0.02, 1.75, c.b] : [c.a, 1.75, c.b - c.r - 0.02], 0.42, 0.3, c.a > 50 ? [-1, 0] : [0, -1]); }
  // hanging signs, the same on both sides
  for (const [k, a, b, n] of [['s-lift', 51.5, 97.2, [0, -1]], ['s-laser', 49.4, 89, [0, -1]], ['s-shops', 45.4, 91.5, [1, 0]], ['s-park', 24.6, 91.5, [1, 0]]]) { const w = n[0] ? 0.07 : 2.5, d = n[0] ? 2.5 : 0.07; t.box('solid', w, 0.46, d, a, 2.72, b, BLACK); for (const s of [-1, 1]) { t.pic(k, [a + n[0] * s * 0.04, 2.75, b + n[1] * s * 0.04], 2.42, 0.4, [n[0] * s, n[1] * s]); t.box('solid', 0.025, H - 3.18, 0.025, a + (n[0] ? 0 : s * 1), 3.18, b + (n[0] ? s * 1 : 0), STEEL); } }
  t.pic('up', [ESC.a, CEIL - 0.62, 70.1], 1.7, 0.5, [0, 1]);
  /* the wall to the parking: a roller door that is down, with a sign */
  { const a = PARK.a, m = (PARK.b0 + PARK.b1) / 2, w = PARK.b1 - PARK.b0; t.wall('solid', [a, PARK.b0], [a, PARK.b1], 3, H, 1, CREAM, [1, 0]); t.box('solid', 0.2, 0.34, w, a + 0.1, 2.9, m, STEEL); for (let i = 0; i < 24; i++) t.box('solid', 0.05 - (i % 2) * 0.022, 0.121, w - 0.5, a + 0.02, i * 0.121, m, i % 2 ? '#8d959a' : '#aab1b4'); for (const s of [-1, 1]) { t.box('solid', 0.16, 3, 0.25, a + 0.08, 0, m + s * (w / 2 - 0.125), '#e2b02a'); for (let i = 0; i < 5; i++) t.box('solid', 0.165, 0.28, 0.255, a + 0.08, 0.15 + i * 0.6, m + s * (w / 2 - 0.125), BLACK); } t.box('solid', 0.03, 0.96, 4.4, a + 0.07, 1.22, m, BLACK); t.pic('closed', [a + 0.09, 1.27, m], 4.3, 0.86, [1, 0]);
    for (const s of [-1, 1]) { t.soft(0.4, 0.04, 0.4, a + 0.9, 0, m + s * 1.6, BLACK, 0.01); t.geo('solid', new T.CylinderGeometry(0.03, 0.15, 0.6, 16), '#e06a2a', a + 0.9, 0.34, m + s * 1.6); t.geo('solid', new T.CylinderGeometry(0.076, 0.106, 0.12, 16, 1, true), '#f4efe4', a + 0.9, 0.37, m + s * 1.6); } }
  yield;
  /* the travel office: open to the corridor */
  { const { a0, a1, b0, b1 } = TRAVEL, m = (b0 + b1) / 2; t.box('solid', 0.24, 0.92, b1 - b0, a0 + 0.12, H - 0.92, m, '#e9dcc2'); t.pic('travel', [a0 - 0.02, H - 0.84, m], 3.75, 0.74, [-1, 0]); t.wall('solid', [a1 - 0.012, b0], [a1 - 0.012, b1], 0.14, H, 1, '#3f8f8c', [-1, 0]); ['p0', 'p1', 'p2'].forEach((c, i) => { const b = m + (i - 1) * 1.7; t.box('solid', 0.04, 1.64, 1.24, a1 - 0.03, 1.1, b, WOOD); t.pic(c, [a1 - 0.06, 1.16, b], 1.14, 1.52, [-1, 0]); t.lamp(a1 - 0.8, 3, b, '#ffe2b8', 1.2); });
    const D = [59, 84]; for (const s of [-1, 1]) t.box('solid', 0.7, 0.74, 0.05, D[0], 0, D[1] + s * 1.42, WOOD); t.box('solid', 0.04, 0.55, 2.8, D[0] - 0.3, 0.19, D[1], '#e9dcc2'); t.soft(0.8, 0.045, 3, D[0], 0.735, D[1], WOOD, 0.015); for (const s of [-0.75, 0.75]) { t.soft(0.03, 0.33, 0.54, D[0] + 0.1, 0.92, D[1] + s, BLACK, 0.01); t.box('solid', 0.05, 0.15, 0.06, D[0] + 0.12, 0.78, D[1] + s, BLACK); t.box('glow', 0.004, 0.27, 0.48, D[0] + 0.117, 0.95, D[1] + s, '#7fb6c8'); }
    t.geo('solid', new T.SphereGeometry(0.15, 18, 12), '#3a86a8', D[0] - 0.05, 1.03, D[1]); t.geo('solid', new T.TorusGeometry(0.175, 0.01, 6, 24), SAND, D[0] - 0.05, 1.03, D[1], 0.6); t.geo('solid', new T.CylinderGeometry(0.03, 0.09, 0.09, 14), SAND, D[0] - 0.05, 0.82, D[1]);
    const chair = (a, b, s) => { t.soft(0.46, 0.07, 0.46, a, 0.42, b, '#c4623f', 0.03); t.soft(0.06, 0.42, 0.44, a + s * 0.21, 0.5, b, '#c4623f', 0.025); for (const p of [-1, 1]) for (const q of [-1, 1]) t.box('solid', 0.03, 0.42, 0.03, a + p * 0.18, 0, b + q * 0.18, BLACK); }; chair(57.7, 83.2, -1); chair(57.7, 84.9, -1); chair(60, 83.25, 1); chair(60, 84.75, 1);
    t.box('solid', 0.3, 1.5, 0.9, a0 + 1.4, 0, b0 + 0.2, '#e9dcc2', Math.PI / 2); for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) t.box('solid', 0.17, 0.23, 0.02, a0 + 1.08 + i * 0.215, 0.35 + j * 0.29, b0 + 0.37, ['#3a86a8', '#c4623f', SAND, '#4f7a4a', '#7a4a78'][(i + j * 3) % 5]); }
  // on the long walls: panels of wooden slats, and framed pictures between them. n: the way they look
  { const at = (a, b, n, u, d) => [a + n[1] * u + n[0] * d, b - n[0] * u + n[1] * d], piece = (a, b, n, u, d, w, h, deep, y0, c) => { const p = at(a, b, n, u, d); t.box('solid', w, h, deep, p[0], y0, p[1], c, Math.atan2(n[0], n[1])); };
    const panel = (a, b, n, w) => { piece(a, b, n, 0, 0.015, w, 2.1, 0.03, 1.14, '#4b3a2a'); const c = Math.round(w / 0.14); for (let i = 0; i < c; i++) piece(a, b, n, ((i + 0.5) / c - 0.5) * w, 0.05, 0.07, 2.1, 0.05, 1.14, i % 3 ? WOOD : '#9b6d43'); piece(a, b, n, 0, 0.05, w + 0.08, 0.05, 0.09, 3.24, '#6b4a2e'); };
    const frame = (c, a, b, n) => { piece(a, b, n, 0, 0.02, 1.14, 1.5, 0.04, 1.42, BLACK); const p = at(a, b, n, 0, 0.045); t.pic(c, [p[0], 1.47, p[1]], 1.05, 1.4, n); };
    const E = [1, 0], N = [0, -1], V = [-1, 0]; panel(47, 74.5, E, 3); panel(47, 85, E, 3); frame('p1', 47, 78.9, E); frame('p2', 47, 81.1, E); panel(56, 77, V, 2.6); panel(56, 98.4, V, 3); frame('p0', 56, 95.3, V); panel(47, 98.6, E, 3); frame('p2', 47, 104, E); frame('p1', 47, 106, E); panel(47, 110, E, 3); panel(53, 113, N, 4); panel(12.4, 95, N, 3); frame('p0', 20.9, 95, N); frame('p1', 23.1, 95, N); panel(26.4, 95, N, 2.6); panel(33.4, 95, N, 3); }
  // benches, a bin, a fire extinguisher, a plant, a mat at the escalator, the green cross of the pharmacy
  for (const q of BENCH) { const up = q.d > q.w, n = 5; for (let i = 0; i < n; i++) { const e = ((i + 0.5) / n - 0.5) * 0.52; t.box('solid', up ? 0.085 : 2.4, 0.045, up ? 2.4 : 0.085, q.a + (up ? e : 0), 0.41, q.b + (up ? 0 : e), WOOD); } for (const s of [-0.9, 0.9]) t.box('solid', up ? 0.5 : 0.06, 0.41, up ? 0.06 : 0.5, q.a + (up ? 0 : s), 0, q.b + (up ? s : 0), BLACK); }
  t.geo('solid', new T.CylinderGeometry(BIN.r - 0.02, BIN.r - 0.05, 0.7, 20), '#5c6468', BIN.a, 0.35, BIN.b); t.geo('solid', new T.TorusGeometry(BIN.r - 0.03, 0.02, 6, 20).rotateX(Math.PI / 2), STEEL, BIN.a, 0.71, BIN.b);
  { const a = 55.86, b = 90.6; t.geo('solid', new T.CylinderGeometry(0.075, 0.075, 0.44, 14), '#b3261e', a, 0.98, b); t.geo('solid', new T.SphereGeometry(0.075, 12, 6), '#b3261e', a, 1.2, b); t.box('solid', 0.03, 0.05, 0.16, a, 1.29, b, BLACK); t.box('solid', 0.012, 0.26, 0.26, 55.99, 1.6, b, '#b3261e'); }
  t.soft(2.4, 0.014, 1.1, ESC.a, 0, 71, '#3a3d42', 0.005);
  { const a = B1.rooms[0].a - B1.rooms[0].w / 2 - 0.3, b = 88.5; t.box('solid', 0.05, 0.05, 0.5, a, 3.3, 88.25, STEEL); for (const s of [-1, 1]) { t.box('glow', 0.012, 0.6, 0.2, a + s * 0.045, 2.62, b, '#38c878'); t.box('glow', 0.012, 0.2, 0.6, a + s * 0.044, 2.82, b, '#38c878'); } t.box('solid', 0.075, 0.64, 0.24, a, 2.6, b, '#17643c'); t.box('solid', 0.074, 0.24, 0.64, a, 2.8, b, '#17643c'); }
  yield;
  /* the lifts: glass, steel posts, red rings, and a dark shaft up to the ground floor. A dark plate closes the hole while the car park below is not shown */
  for (const l of SHAFTS) { const c = [0, 1].map((e) => l.reduce((s, p) => s + p[e], 0) / l.length); l.forEach((p, i) => { const q = l[(i + 1) % l.length], m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], n = [c[0] - m[0], c[1] - m[1]], d = Math.hypot(...n), u = [n[0] / d, n[1] / d]; if (u[0] < 0.75) t.k.wall('clear', p, q, t.y, t.y + H, '#d9f0d0'); if (i % 2 === 0) t.box('solid', 0.07, H, 0.07, p[0], 0, p[1], '#d4d8cc'); for (const h of [0.05, H - 0.06]) t.k.bar('solid', [p[0], t.y + h, p[1]], [q[0], t.y + h, q[1]], 0.1, '#a8324c', 5); t.wall('solid', p, q, H, B1.drop - 0.6, 2, '#4a4f58', u); }); t.geo('solid', new T.CircleGeometry(1.75, 20).rotateX(-Math.PI / 2), '#23262c', c[0], -0.07, c[1]); }
}

/* ---------- all together. A generator like inside() in mall.js. k and words: those of the mall ---------- */
export function* basement({ mall, k, fronts, words }) {
  const Y0 = mall.Y[0], y = Y0 - B1.drop, o = { group: new T.Group(), sealed: false }, S = (q) => new T.MeshStandardMaterial({ vertexColors: true, ...q });
  above(k, words, Y0, y); for (const r of B1.rooms) fronts.add({ x: r.a, y, z: r.b, yaw: Math.atan2(...r.n), w: r.w, kind: r.kind, seed: r.seed, id: r.id }); yield;
  const M = { solid: own(S({ roughness: 0.5 }), 0.45), floor: own(S({ roughness: 0.3, map: stones() }), 0.6), glow: new T.MeshBasicMaterial({ vertexColors: true }), screen: new T.MeshBasicMaterial({ map: atlas() }), clear: new T.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.16, roughness: 0.05, depthWrite: false, side: T.DoubleSide }) }; yield;
  // a soft dark line on the floor where it meets a wall or a thing
  const things = [...WALLS, DESK, ...BENCH, { a: 59, b: 84, w: 0.4, d: 1.5 }], shade = (a, b) => { let d = nearest(B1.outline, a, b)[0]; for (const q of things) d = Math.min(d, Math.hypot(Math.max(0, Math.abs(a - q.a) - q.w), Math.max(0, Math.abs(b - q.b) - q.d))); for (const q of B1.solid) d = Math.min(d, Math.max(0, Math.hypot(a - q.a, b - q.b) - q.r)); return 0.5 + 0.5 * Math.min(1, d / 0.7); };
  const finish = function* (t, air) { const g = t.k.out(M, /^$/); for (const m of g.children) { m.receiveShadow = false; if (m.name === 'solid' || m.name === 'floor') { bake(m.geometry, t.lamps, air, m.name === 'floor' ? shade : null); yield; } } o.group.add(g); return g; };
  const c = tools(y); yield* corridor(c); o.corridor = yield* finish(c, [0.3, 0.3, 0.3]);
  const h = tools(y); yield* hall(h); o.hall = yield* finish(h, [0.1, 0.11, 0.2]);
  // the panel with the score: laser-play.js paints it
  { const e = document.createElement('canvas'); e.width = 512; e.height = 160; const map = new T.CanvasTexture(e), g = e.getContext('2d'); map.colorSpace = T.SRGBColorSpace; map.generateMipmaps = false; map.minFilter = T.LinearFilter; const m = new T.Mesh(new T.PlaneGeometry(3.2, 1), new T.MeshBasicMaterial({ map })); m.position.set(HALL.mid[0], y + 2.79, HALL.b0 + 0.115); o.hall.add(m);
    o.score = (blue, orange, left) => { g.fillStyle = '#090b14'; g.fillRect(0, 0, 512, 160); text(g, String(blue), 96, 88, 108, 170, SIDES[0]); text(g, String(orange), 416, 88, 108, 170, SIDES[1]); text(g, left === null ? L.ready.ar : String(Math.max(0, Math.ceil(left))), 256, 70, left === null ? 40 : 64, 130, '#fff4d8'); text(g, left === null ? L.ready.en : 'SEC', 256, 122, 24, 130, '#9aa3c0'); map.needsUpdate = true; }; o.score(0, 0, null); }
  // while nobody is near, a dark lid lies in the openings of the ground floor
  { const p = new Make(); sheet(p, 'lid', WELL, [], Y0 - 0.64, true, '#14161a'); for (const s of SHAFTS) sheet(p, 'lid', s, [], Y0 - 0.64, true, '#14161a'); o.lid = p.out({ lid: M.glow }, /^$/); }
  o.group.visible = false; o.group.updateMatrixWorld(true);
  // every picture: what must be drawn? level: 0 to 3, 'B1' or 'B2'. a, b: where the player is
  o.show = (level, a, b, low) => { const on = level === 'B1', peek = level === 0 && (Math.hypot(a - ESC.a, b - 64) < 22 || Math.hypot(a - 58.4, b - 106.8) < 6); o.group.visible = on || peek; o.lid.visible = !(on || peek); o.sealed = on && inHall(a, b); o.hall.visible = on && (o.sealed || (b > 84 && Math.hypot(a - HALL.door.a, b - HALL.door.b) < 19)); if (o.group.visible) gain.value = (low ? 1.2 : 1.06) + night.value * (low ? 0.2 : 0.08); };
  return o;
}
