// How the Civil Status office looks: pale stone outside, a big hall with a long counter inside. Everything is made here, no model files and no pictures.
import * as T from 'three';
import { canvas, lampy } from '../abdali/make.js';
import { CART, TABLE, HALF, DEEP, HALL, GATE, COUNTER, WINDOWS, MACHINE, DESK, GUARD, COPY, PHOTO, POLE, COLUMNS, ROWS, SEAT, POTS, toWorld } from './plan.js';

const STONE = '#e9dcc3', PALE = '#f4ead6', DARK = '#b9a888', STEEL = '#59636a', GREEN = '#1f6b4f', GLASS = '#8fb0b8';
let sd = 41; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
export function materials() {
  const S = (o) => new T.MeshStandardMaterial({ vertexColors: true, ...o }), flat = (t, m) => { t.repeat.set(m, m); return t; };
  const ashlar = canvas(512, 512, (g, W) => { const h = W / 8; for (let j = 0; j < 8; j++) { let x = -((j * 47) % 90); while (x < W) { const w = 70 + rnd() * 60, v = 224 + rnd() * 28; g.fillStyle = `rgb(${v},${v * 0.985},${v * 0.95})`; g.fillRect(x, j * h, w, h); g.fillStyle = 'rgba(70,54,38,.45)'; g.fillRect(x, j * h, 1.5, h); x += w; } g.fillStyle = 'rgba(70,54,38,.45)'; g.fillRect(0, j * h, W, 1.5); } for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${rnd() < 0.6 ? '110,80,50' : '255,250,240'},.08)`; g.fillRect(rnd() * W, rnd() * W, 2 + rnd() * 3, 1.5); } });
  // the speckled floor tiles of every office in Jordan
  const tiles = canvas(512, 512, (g, W) => { g.fillStyle = '#d9d2c4'; g.fillRect(0, 0, W, W); for (let i = 0; i < 9000; i++) { g.fillStyle = ['#8d8474', '#f3eee2', '#b8a98c', '#6f6a62', '#c9b592'][i % 5]; g.globalAlpha = 0.55; const r = 0.8 + rnd() * 2.6; g.beginPath(); g.ellipse(rnd() * W, rnd() * W, r, r * 0.7, rnd() * 3, 0, 7); g.fill(); } g.globalAlpha = 1; g.fillStyle = 'rgba(90,82,70,.7)'; for (let i = 0; i < 4; i++) { g.fillRect((i * W) / 4, 0, 2, W); g.fillRect(0, (i * W) / 4, W, 2); } });
  const panel = canvas(256, 256, (g, W) => { g.fillStyle = '#e9e7e0'; g.fillRect(0, 0, W, W); for (let i = 0; i < 900; i++) { g.fillStyle = 'rgba(120,115,105,.25)'; g.fillRect(rnd() * W, rnd() * W, 2, 2); } g.fillStyle = 'rgba(120,118,112,.8)'; g.fillRect(0, 0, W, 3); g.fillRect(0, 0, 3, W); });
  const pane = canvas(256, 256, (g, W) => { const s = g.createLinearGradient(0, 0, 0, W); s.addColorStop(0, '#86a9b4'); s.addColorStop(1, '#4f6f7b'); g.fillStyle = s; g.fillRect(0, 0, W, W); g.fillStyle = 'rgba(236,232,220,.55)'; for (let y = 6; y < 110; y += 9) g.fillRect(8, y, W - 16, 6); g.fillStyle = '#59636a'; g.fillRect(0, 0, W, 8); g.fillRect(0, W - 8, W, 8); g.fillRect(0, 0, 8, W); g.fillRect(W - 8, 0, 8, W); g.fillRect(W / 2 - 4, 0, 8, W); });
  return {
    stone: S({ map: flat(ashlar, 1 / 2.6), roughness: 0.85 }), floor: lampy(S({ map: flat(tiles, 1 / 2.4), roughness: 0.32 }), 0.85, 'cv'), ceil: lampy(S({ map: flat(panel, 1 / 1.2), roughness: 0.95 }), 1.5, 'cv'), white: lampy(S({ roughness: 0.8 }), 1, 'cv'), wood: lampy(S({ roughness: 0.5 }), 0.8, 'cv'), metal: lampy(S({ roughness: 0.35, metalness: 0.6 }), 0.6, 'cv'), dark: lampy(S({ roughness: 0.5 }), 0.7, 'cv'),
    pane: S({ map: pane, roughness: 0.15, metalness: 0.35 }), clear: new T.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.2, roughness: 0.05, depthWrite: false, side: T.DoubleSide }), glow: new T.MeshBasicMaterial({ vertexColors: true }), leaf: S({ roughness: 0.9 }),
  };
}
// signs: Arabic above, English below. One picture for all. list: { a, y, b, yaw, w, h, ar, en, back, ink, big }
export function signs(list) {
  const CW = 512, CH = 128, c = document.createElement('canvas'), P = [], U = [], I = []; c.width = CW * 2; c.height = CH * Math.ceil(list.length / 2); const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
  list.forEach((q, i) => {
    const x = (i % 2) * CW, y = Math.floor(i / 2) * CH, k = (q.w / q.h) / (CW / CH); g.fillStyle = q.back ?? GREEN; g.fillRect(x, y, CW, CH); g.fillStyle = q.ink ?? '#fff';
    const line = (t, size, yy, font) => { g.save(); g.translate(x + CW / 2, y + yy); g.scale(1 / k, 1); g.font = `${font} ${size}px Tajawal, sans-serif`; g.fillText(t, 0, 0, CW * k * 0.94); g.restore(); };
    if (q.num) { g.save(); g.translate(x + 62, y + 66); g.scale(1 / k, 1); g.font = '800 92px Tajawal, sans-serif'; g.fillText(q.num, 0, 0); g.restore(); g.save(); g.translate(x + 300, y + 46); g.scale(1 / k, 1); g.font = '800 54px Tajawal, sans-serif'; g.fillText(q.ar, 0, 0, 350 * k); g.font = '700 30px Tajawal, sans-serif'; g.fillText(q.en, 0, 52, 350 * k); g.restore(); }
    else if (q.en) { line(q.ar, 66, 48, '800'); line(q.en, 32, 101, '700'); } else line(q.ar, 74, 70, '800');
    const s = Math.sin(q.yaw), o = Math.cos(q.yaw), n = P.length / 3; for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { P.push(q.a + (o * u * q.w) / 2, q.y + v * q.h, q.b - (s * u * q.w) / 2); U.push((x + 1 + ((u + 1) / 2) * (CW - 2)) / c.width, 1 - (y + 1 + (1 - v) * (CH - 2)) / c.height); } I.push(n, n + 1, n + 2, n, n + 2, n + 3);
  });
  const t = new T.CanvasTexture(c), e = new T.BufferGeometry(); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; e.setAttribute('position', new T.Float32BufferAttribute(P, 3)); e.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); e.setIndex(I); return new T.Mesh(e, new T.MeshBasicMaterial({ map: t }));
}
// the flag of Jordan
const flag = () => canvas(512, 256, (g, W, H) => { ['#111', '#fff', '#0b7a3c'].forEach((q, i) => { g.fillStyle = q; g.fillRect(0, (i * H) / 3, W, H / 3 + 1); }); g.fillStyle = '#c8102e'; g.beginPath(); g.moveTo(0, 0); g.lineTo(W / 2, H / 2); g.lineTo(0, H); g.fill(); g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 14; i++) { const r = i % 2 ? 9 : 20, t = (i / 14) * Math.PI * 2 - Math.PI / 2; g.lineTo(W / 6 + Math.cos(t) * r, H / 2 + Math.sin(t) * r); } g.fill(); });

export function outside(k, civil) {
  const { geo, Y, top } = civil, low = Y - 5, list = [], gy = (a, b) => geo.ground(...toWorld(a, b)), C = [[-HALF, 0], [HALF, 0], [HALF, -DEEP], [-HALF, -DEEP]], FL = [5.5, 9, 12.5];
  C.forEach((p, i) => {
    const q = C[(i + 1) % 4], L = Math.hypot(q[0] - p[0], q[1] - p[1]), ta = (q[0] - p[0]) / L, tb = (q[1] - p[1]) / L, at = (u, d = 0) => [p[0] + ta * u - tb * d, p[1] + tb * u + ta * d], yaw = Math.atan2(-tb, ta), W = (m, u, v, y0, y1, col, d = 0, uv) => k.wall(m, at(v, d), at(u, d), y0, y1, col, uv), B = (m, u, w, y, h, d, dep, col) => { const [a, b] = at(u, d); k.box(m, w, h, dep, a, y, b, col, yaw); };
    const front = i === 0, mid = L / 2;
    if (front) { W('stone', 0, mid - 7, low, top, STONE); W('stone', mid + 7, L, low, top, STONE); W('stone', mid - 7, mid + 7, Y + 4.4, top + 2.6, PALE); W('stone', mid - 7, mid + 7, low, Y, DARK); } else W('stone', 0, L, low, top, STONE);
    B('stone', mid, L + 0.5, top - 0.25, 0.45, 0.05, 0.6, PALE); for (const f of FL) B('stone', mid, L, Y + f - 0.7, 0.2, 0.02, 0.2, PALE); B('stone', front ? mid - 13.4 : mid, front ? 12.8 : L, Y - 0.2, 0.35, 0.02, 0.16, DARK); if (front) B('stone', mid + 13.4, 12.8, Y - 0.2, 0.35, 0.02, 0.16, DARK);
    const n = Math.round(L / 3.3), s = L / n;
    for (let j = 0; j < n; j++) { const u = (j + 0.5) * s, hw = s / 2 - 0.62; for (const [f, h] of [[1.3, 2.3], ...FL.map((f) => [f, 2.1])]) { if (front && f < 2 && Math.abs(u - mid) < 7 + s / 2) continue; if (Math.max(gy(...at(u - hw, 0.5)), gy(...at(u + hw, 0.5))) > Y + f - 0.3) continue;
      W('pane', u - hw, u + hw, Y + f, Y + f + h, '#fff', 0.03, [[0, 0], [1, 0], [1, 1], [0, 1]]); B('stone', u, hw * 2 + 0.34, Y + f - 0.16, 0.16, 0.08, 0.26, PALE); B('stone', u, hw * 2 + 0.34, Y + f + h, 0.2, 0.06, 0.2, PALE); for (const e of [-1, 1]) B('stone', u + e * (hw + 0.1), 0.16, Y + f, h, 0.05, 0.16, PALE); } }
    if (!front) return;
    // the raised middle with the name, the glass front, the roof over the cars
    for (const e of [-1, 1]) { B('stone', mid + e * 7.2, 0.9, low, top + 2.6 - low, 0.22, 0.6, PALE); k.wall('stone', e > 0 ? at(mid + 7, -3) : at(mid - 7, 0), e > 0 ? at(mid + 7, 0) : at(mid - 7, -3), top, top + 2.6, STONE); } W('stone', mid + 7, mid - 7, top, top + 2.6, STONE, -3); B('stone', mid, 15.6, top + 2.6, 0.35, -1.3, 3.8, PALE);
    for (const [u, v] of [[mid - 6.8, mid - GATE], [mid + GATE, mid + 6.8]]) W('clear', u, v, Y, Y + 2.9, '#bfe0e6', -0.2); W('clear', mid - 6.8, mid + 6.8, Y + 3, Y + 4.4, '#bfe0e6', -0.2);
    B('metal', mid, 13.6, Y + 2.9, 0.12, -0.2, 0.14, STEEL); for (const u of [-6.8, -4.3, -GATE - 0.05, GATE + 0.05, 4.3, 6.8]) B('metal', mid + u, 0.1, Y, 4.4, -0.2, 0.14, STEEL); for (const e of [-1, 1]) { B('clear', mid + e * (GATE + 0.85), 1.5, Y + 0.05, 2.7, -0.36, 0.04, '#d7f0f4'); B('metal', mid + e * (GATE + 0.2), 0.05, Y + 0.9, 0.5, -0.42, 0.05, STEEL); } // the sliding doors stand open
    B('stone', mid, GATE * 2 + 1, Y - 0.9, 0.9, 0.4, 0.9, '#d8ccb4'); B('white', mid, 15.4, Y + 4.5, 0.45, 2.9, 6, '#efeae0'); B('metal', mid, 15.5, Y + 4.42, 0.1, 2.9, 6.1, GREEN); for (let j = -3; j <= 3; j++) { const [a, b] = at(mid + j * 2, 2.6); k.box('glow', 0.9, 0.03, 0.3, a, Y + 4.39, b, '#fff4d8', yaw); }
  });
  // the roof, with tanks and machines
  k.quad('stone', [-HALF, top - 0.5, 0], [HALF, top - 0.5, 0], [HALF, top - 0.5, -DEEP], [-HALF, top - 0.5, -DEEP], '#cfc6b4', null, [0, 1, 0]); k.box('stone', 7, 3, 6, -6, top - 0.5, -30, STONE); for (let i = 0; i < 9; i++) { const a = -14 + (i % 5) * 6.5, b = i < 5 ? -42 : -18; if (i % 2) k.box('metal', 2.2, 1.3, 1.5, a, top - 0.5, b, '#c5cacb'); else k.geo('white', new T.CylinderGeometry(0.75, 0.75, 1.6, 14), '#eef0ee', a, top + 0.5, b); }
  for (const [a, b] of POTS) { const y = gy(a, b); k.box('stone', 1.9, 0.75, 0.8, a, y - 0.15, b, DARK); for (let j = -2; j < 3; j++) k.geo('leaf', new T.IcosahedronGeometry(0.34, 1), j % 2 ? '#4f7a3a' : '#5f8a44', a + j * 0.38, y + 0.78 + (j % 2) * 0.05, b); }
  { // the tea and kaak cart, and the table of the man who fills in forms
    const { a, b } = CART, y = gy(a, b); k.box('wood', 1.9, 0.75, 0.66, a, y + 0.28, b, '#8a3b22'); k.box('metal', 2, 0.05, 0.76, a, y + 1.03, b, '#c9ced0'); for (const e of [-0.7, 0.7]) k.geo('dark', new T.CylinderGeometry(0.28, 0.28, 0.07, 16).rotateX(Math.PI / 2), '#26282a', a + e, y + 0.28, b + 0.36); for (const e of [-0.92, 0.92]) k.box('metal', 0.04, 1.25, 0.04, a + e, y + 1.05, b - 0.28, STEEL); k.box('white', 2.2, 0.05, 1.15, a, y + 2.3, b, '#f2e6c8', 0, 0.12); for (let i = 0; i < 5; i++) k.box('white', 0.22, 0.045, 1.16, a - 0.88 + i * 0.44, y + 2.315, b, '#b8332a', 0, 0.12);
    k.geo('metal', new T.CylinderGeometry(0.13, 0.17, 0.42, 14), '#c9a24a', a - 0.6, y + 1.28, b); k.geo('metal', new T.ConeGeometry(0.13, 0.14, 14), '#c9a24a', a - 0.6, y + 1.56, b); for (let i = 0; i < 4; i++) k.geo('glow', new T.CylinderGeometry(0.03, 0.026, 0.08, 10), '#8a3d16', a - 0.25 + i * 0.09, y + 1.1, b + 0.2); for (let i = 0; i < 9; i++) k.geo('wood', new T.TorusGeometry(0.085, 0.03, 8, 16).rotateX(Math.PI / 2 - 0.3), i % 2 ? '#c98a3c' : '#b87a30', a + 0.25 + (i % 3) * 0.2, y + 1.1 + Math.floor(i / 3) * 0.05, b - 0.12 + Math.floor(i / 3) * 0.1);
    list.push({ a, y: y + 1.9, b: b + 0.34, yaw: 0, w: 1.7, h: 0.36, ar: 'شاي وكعك', en: 'Tea and kaak', back: '#8a3b22', ink: '#fff3d6' });
    const t = TABLE, z = gy(t.a, t.b); k.box('wood', 1.3, 0.05, 0.6, t.a, z + 0.72, t.b, '#9c7a50'); for (const [e, f] of [[-0.58, -0.24], [0.58, -0.24], [-0.58, 0.24], [0.58, 0.24]]) k.box('metal', 0.04, 0.72, 0.04, t.a + e, z, t.b + f, STEEL); for (let i = 0; i < 4; i++) k.box('white', 0.22, 0.02 + i * 0.02, 0.3, t.a - 0.45 + i * 0.28, z + 0.77, t.b, '#fbfaf5', i * 0.2 - 0.3); k.box('dark', 0.02, 0.02, 0.16, t.a + 0.5, z + 0.78, t.b + 0.15, '#1f3a8a', 0.5);
    list.push({ a: t.a, y: z + 0.3, b: t.b + 0.31, yaw: 0, w: 1.25, h: 0.36, ar: 'تعبئة طلبات · دينار', en: 'Forms filled in, 1 JD', back: '#1f4f7a' });
  }
  const y0 = gy(POLE.a, POLE.b); k.box('stone', 2.2, 0.5, 2.2, POLE.a, y0 - 0.1, POLE.b, PALE); k.geo('metal', new T.CylinderGeometry(0.07, 0.12, 13, 12), '#d5d9da', POLE.a, y0 + 6.8, POLE.b); k.geo('metal', new T.SphereGeometry(0.14, 12, 8), '#d8b04a', POLE.a, y0 + 13.35, POLE.b);
  const F = new T.PlaneGeometry(4.4, 2.2, 18, 1), at0 = F.attributes.position.array.slice(), cloth = new T.Mesh(F, new T.MeshStandardMaterial({ map: flag(), side: T.DoubleSide, roughness: 0.9 })); cloth.position.set(POLE.a + 2.28, y0 + 12, POLE.b); cloth.castShadow = true;
  const wave = (t) => { const p = F.attributes.position; for (let i = 0; i < p.count; i++) { const u = (at0[i * 3] + 2.2) / 4.4; p.setZ(i, Math.sin(u * 7 - t * 4.2) * 0.26 * u); p.setY(i, at0[i * 3 + 1] - u * u * 0.22); } p.needsUpdate = true; };
  list.push({ a: 0, y: top + 0.05, b: 0.1, yaw: 0, w: 13.2, h: 2.3, ar: 'دائرة الأحوال المدنية والجوازات', en: 'Civil Status and Passports Department', back: '#f4ead6', ink: '#1f4a3a' }, { a: 0, y: Y + 4.52, b: 5.96, yaw: 0, w: 6, h: 0.42, ar: 'أحوال طبربور', back: '#efeae0', ink: '#1f4a3a' });
  list.push({ a: 4.3, y: Y + 1.5, b: 0.27, yaw: 0, w: 1.7, h: 0.5, ar: 'الدوام ٨:٣٠ - ٣:٣٠', en: 'Open 8:30 to 3:30', back: '#f4ead6', ink: '#1f4a3a' });
  return { list, cloth, wave };
}

const SERVICE = { passport: ['جوازات السفر', 'Passports'], id: ['البطاقة الذكية', 'Smart ID card'], birth: ['ولادة وزواج', 'Birth and marriage'], family: ['دفتر العائلة', 'Family book'], pay: ['الصندوق', 'Cashier'] };
export { SERVICE };
export function inside(k, civil) {
  const { Y } = civil, W = HALL.w, H = HALL.h, BACK = -30.4, l = [], cream = '#efe7d6', band = '#2f7a5e', box = (m, w, h, d, a, y, b, c, yaw = 0) => k.box(m, w, h, d, a, Y + y, b, c, yaw);
  k.quad('floor', [-W, Y, -0.2], [W, Y, -0.2], [W, Y, BACK], [-W, Y, BACK], '#fff', [[-W, 0], [W, 0], [W, BACK], [-W, BACK]], [0, 1, 0]); k.quad('floor', [-GATE - 0.1, Y, 0.1], [GATE + 0.1, Y, 0.1], [GATE + 0.1, Y, -0.2], [-GATE - 0.1, Y, -0.2], '#cfc4ae', null, [0, 1, 0]);
  k.quad('ceil', [-W, Y + H, BACK], [W, Y + H, BACK], [W, Y + H, 0], [-W, Y + H, 0], '#fff', [[-W, BACK], [W, BACK], [W, 0], [-W, 0]], [0, -1, 0]);
  const wall = (p, q) => { k.wall('white', q, p, Y, Y + 1.15, '#d8cdb6'); k.wall('white', q, p, Y + 1.15, Y + 1.3, band); k.wall('white', q, p, Y + 1.3, Y + H, cream); };
  wall([-W, BACK], [W, BACK]); wall([-W, 0], [-W, BACK]); wall([W, BACK], [W, 0]); wall([-7, -0.4], [-W, -0.4]); wall([W, -0.4], [7, -0.4]);
  for (const a of [-15, -9, -3, 3, 9, 15]) for (let b = -4; b > -29; b -= 4.2) box('glow', 1.15, 0.03, 0.3, a, H - 0.04, b, '#fffdf4');
  for (const [a, b] of COLUMNS) { box('stone', 0.66, H, 0.66, a, 0, b, '#f0e6d2'); box('white', 0.7, 1.2, 0.7, a, 0, b, '#d8cdb6'); }
  // the long counter: wood, a stone top, glass with a hole to speak through
  box('wood', W * 2, 1, 0.62, 0, 0, COUNTER, '#b78f5e'); box('white', W * 2, 0.06, 0.82, 0, 1, COUNTER, '#ece6da'); box('white', W * 2, 0.7, 0.3, 0, 2.55, COUNTER, '#f4efe4'); box('metal', W * 2, 0.05, 0.34, 0, 2.5, COUNTER, STEEL);
  for (const w of WINDOWS) {
    for (const e of [-1, 1]) { box('metal', 0.07, 1.5, 0.07, w.a + e * 1.45, 1.05, COUNTER, STEEL); k.wall('clear', [w.a + (e > 0 ? 0.28 : -1.45), COUNTER], [w.a + (e > 0 ? 1.45 : -0.28), COUNTER], Y + 1.06, Y + 2.5, '#cfe8ee'); } k.wall('clear', [w.a - 0.28, COUNTER], [w.a + 0.28, COUNTER], Y + 1.45, Y + 2.5, '#cfe8ee');
    box('dark', 0.5, 0.34, 0.04, w.a + 0.55, 1.16, COUNTER - 0.2, '#22262a', 0.35); box('white', 0.3, 0.05, 0.21, w.a - 0.75, 1.06, COUNTER - 0.12, '#f7f5ee', 0.2); box('wood', 0.09, 0.08, 0.09, w.a - 0.35, 1.06, COUNTER - 0.16, '#3a2a1c'); // screen, papers, the stamp
    l.push({ a: w.a, y: Y + 2.58, b: COUNTER + 0.17, yaw: 0, w: 2.7, h: 0.66, num: String(w.n), ar: SERVICE[w.what][0], en: SERVICE[w.what][1], back: w.what === 'pay' ? '#8a5a1f' : GREEN });
  }
  for (const a of [-13.2, -8.8, -4.4, 0, 4.4, 8.8, 13.2]) box('white', 1.5, 1.5, 0.08, a, 1.05, COUNTER, '#e7dfcd'); // a white piece between two windows
  for (let i = 0; i < 9; i++) { const a = -16.5 + i * 4.1; box('metal', 1.7, 2.1, 0.5, a, 0, BACK + 0.35, '#9aa4a6'); for (let j = 0; j < 4; j++) box('dark', 1.5, 0.02, 0.02, a, 0.45 + j * 0.5, BACK + 0.61, '#4b5356'); for (let j = 0; j < 3; j++) box('wood', 0.4, 0.3, 0.34, a - 0.5 + j * 0.5, 2.1, BACK + 0.35, ['#c9a86a', '#b98f58', '#d8c49a'][(i + j) % 3]); }
  // benches
  for (const r of ROWS) { box('metal', SEAT * 4, 0.06, 0.08, r.a, 0.3, r.b, STEEL); for (const e of [-1, 1]) { box('metal', 0.06, 0.32, 0.06, r.a + e * SEAT * 1.5, 0, r.b, STEEL); box('metal', 0.07, 0.04, 0.56, r.a + e * SEAT * 1.5, 0, r.b, STEEL); } for (const i of [-1.5, -0.5, 0.5, 1.5]) { const a = r.a + i * SEAT; box('metal', 0.54, 0.05, 0.48, a, 0.39, r.b, '#aeb8ba'); k.box('metal', 0.54, 0.5, 0.05, a, Y + 0.44, r.b + 0.25, '#b9c2c4', 0, 0.16); } }
  // the ticket machine
  box('metal', 0.5, 1.25, 0.42, MACHINE.a, 0, MACHINE.b, GREEN); k.box('glow', 0.4, 0.3, 0.03, MACHINE.a, Y + 1.27, MACHINE.b + 0.02, '#cfeee0', 0, -0.35); box('dark', 0.24, 0.05, 0.03, MACHINE.a, 0.95, MACHINE.b + 0.215, '#111'); box('white', 0.12, 0.09, 0.01, MACHINE.a, 0.87, MACHINE.b + 0.235, '#fff'); l.push({ a: MACHINE.a, y: Y + 1.75, b: MACHINE.b, yaw: 0, w: 1.5, h: 0.4, ar: 'اسحب دورك', en: 'Take a number' }, { a: MACHINE.a, y: Y + 1.75, b: MACHINE.b - 0.02, yaw: Math.PI, w: 1.5, h: 0.4, ar: 'اسحب دورك', en: 'Take a number' }); box('metal', 0.05, 0.55, 0.05, MACHINE.a, 1.2, MACHINE.b - 0.03, STEEL);
  // information, the guard with his arch, copies and stamps, photos
  box('wood', 3.3, 1.05, 0.7, DESK.a, 0, DESK.b, '#b78f5e'); box('white', 3.5, 0.06, 0.85, DESK.a, 1.05, DESK.b, '#ece6da'); box('dark', 0.5, 0.34, 0.04, DESK.a + 0.9, 1.12, DESK.b - 0.1, '#22262a', 2.9); l.push({ a: DESK.a, y: Y + 0.3, b: DESK.b + 0.36, yaw: 0, w: 2.2, h: 0.55, ar: 'الاستعلامات', en: 'Information' });
  for (const e of [-1, 1]) box('white', 0.16, 2.2, 0.55, e * 1.05, 0, -2.3, '#d9dcdb'); box('white', 2.26, 0.2, 0.55, 0, 2.2, -2.3, '#d9dcdb'); box('glow', 0.5, 0.06, 0.02, 0, 2.27, -2.02, '#58e08a'); box('wood', 0.95, 0.9, 0.6, GUARD.a + 0.9, 0, GUARD.b, '#9c7a50');
  box('wood', 0.75, 1, 4.1, COPY.a, 0, COPY.b, '#b78f5e'); box('white', 0.9, 0.05, 4.3, COPY.a, 1, COPY.b, '#ece6da'); for (const b of [-1.3, 0.9]) { box('white', 0.8, 1.05, 0.9, COPY.a + 2.2, 0, COPY.b + b, '#d7dbda'); box('dark', 0.82, 0.1, 0.92, COPY.a + 2.2, 1.05, COPY.b + b, '#3b4246'); box('glow', 0.03, 0.05, 0.6, COPY.a + 1.79, 0.98, COPY.b + b, '#b8ffcf'); } for (let i = 0; i < 4; i++) box('white', 0.32, 0.06 + i * 0.05, 0.24, COPY.a, 1.05, COPY.b - 1.6 + i * 0.45, '#fbfaf5'); l.push({ a: W - 0.06, y: Y + 2.5, b: COPY.b, yaw: -Math.PI / 2, w: 4, h: 0.95, ar: 'تصوير وثائق وطوابع', en: 'Copies and stamps', back: '#1f4f7a' });
  for (const [a, b, w, d] of [[0, -0.92, 2.2, 0.06], [-1.07, 0, 0.06, 1.9], [0, 0.92, 2.2, 0.06]]) box('white', w, 2.15, d, PHOTO.a + a, 0, PHOTO.b + b, '#dfe5ea'); box('white', 2.2, 0.08, 1.9, PHOTO.a, 2.15, PHOTO.b, '#dfe5ea'); box('dark', 0.05, 1.5, 1.7, PHOTO.a + 1.05, 0.65, PHOTO.b, '#7a2430'); l.push({ a: PHOTO.a + 1.12, y: Y + 2.25, b: PHOTO.b, yaw: Math.PI / 2, w: 2, h: 0.5, ar: 'صور شخصية', en: 'ID photos', back: '#1f4f7a' });
  // doors of the offices, and the notes on the wall
  for (const [e, b, ar, en] of [[-1, -16.5, 'مدير المكتب', 'Office manager'], [-1, -21.5, 'الأرشيف', 'Archive'], [1, -15.5, 'المحاسبة', 'Accounts'], [1, -23, 'دورات المياه', 'Toilets']]) { const a = e * (W - 0.03); box('wood', 0.06, 2.15, 1, a, 0, b, '#8a6238'); box('metal', 0.1, 0.05, 0.14, a - e * 0.05, 1.05, b + 0.36, '#c9ced0'); l.push({ a: a - e * 0.05, y: Y + 2.28, b, yaw: (-e * Math.PI) / 2, w: 1.5, h: 0.38, ar, en, back: '#4a5358' }); }
  const note = (a, b, yaw, ar, en, back = '#fbf7ea', ink = '#7a1f1f') => l.push({ a, y: Y + 1.65, b, yaw, w: 1.7, h: 0.55, ar, en, back, ink }); note(-W + 0.03, -12.6, Math.PI / 2, 'ممنوع التدخين', 'No smoking'); note(W - 0.03, -12.8, -Math.PI / 2, 'صوّر أوراقك قبل الدور', 'Copy your papers first'); note(-10.6, -8.02, 0, 'الرجاء الالتزام بالدور', 'Please keep your turn'); note(10.6, -14.82, 0, 'الأصل وصورة عنه', 'The original and a copy'); note(-10.6, -21.62, 0, 'النظام بطيء، مش إحنا', 'The system is slow, not us');
  for (const [a, b] of [[-18.9, -14], [18.9, -20]]) { box('white', 0.42, 1, 0.42, a, 0, b, '#eef1f1'); k.geo('clear', new T.CylinderGeometry(0.17, 0.17, 0.42, 14), '#7fc4e8', a, Y + 1.22, b); }
  for (const a of [-18.6, 18.6]) { box('stone', 0.6, 0.5, 0.6, a, 0, -1.2, '#b06a44'); for (let i = 0; i < 7; i++) k.geo('leaf', new T.IcosahedronGeometry(0.26, 1), i % 2 ? '#3f6f35' : '#55863f', a + Math.cos(i * 2.4) * 0.22, Y + 0.7 + i * 0.13, -1.2 + Math.sin(i * 2.4) * 0.22); }
  return { list: l };
}
// the screen over the counter that calls the numbers
export function caller(civil) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d'), t = new T.CanvasTexture(c), m = new T.Mesh(new T.PlaneGeometry(4.2, 1.05), new T.MeshBasicMaterial({ map: t })); t.colorSpace = T.SRGBColorSpace; m.position.set(0, civil.Y + 3.94, COUNTER + 0.45);
  return { mesh: m, show(num, win, hot) { g.fillStyle = hot ? '#3a0d0d' : '#0b120e'; g.fillRect(0, 0, 1024, 256); g.textAlign = 'center'; g.textBaseline = 'middle'; for (const [x, a, b, v] of [[740, 'الدور', 'NUMBER', num], [250, 'شباك', 'WINDOW', win]]) { g.fillStyle = '#8fb8a4'; g.font = '700 46px Tajawal, sans-serif'; g.fillText(`${a}   ${b}`, x, 46); g.fillStyle = hot ? '#ffd34d' : '#ff5a3c'; g.font = '800 168px Tajawal, sans-serif'; g.fillText(String(v), x, 166); } t.needsUpdate = true; } };
}
