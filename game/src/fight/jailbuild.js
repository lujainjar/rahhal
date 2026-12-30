// The shape of the jail, in its own directions: x across, z towards the gate, 0 in the middle of the yard.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { stoneMaterial } from '../city/facade.js';

export const W = 46, D = 44, H = 6.2, UP = 5.3; // half the width, half the depth, height of the wall, height of a room
const CELL = 3.8, X0 = -36, N = 5, Z0 = -35; // the cell block: 5 cells on each side of a corridor
export const cell = (i, back) => ({ x: X0 + CELL * (i + 0.5), z: back ? Z0 + 2.2 : Z0 + 10.6 });
export const MINE = cell(3, false), HOLE = { x: 27, z: -D };
export const SPOTS = {
  sweep: { x: -4, z: 6, face: 0.6, label: 'Sweep the yard', does: 'sweep' }, wash: { x: 15.4, z: -31.6, face: Math.PI, label: 'Wash the dishes', does: 'hands' }, peel: { x: 24.6, z: -28.6, face: 0, label: 'Peel potatoes', does: 'hands' },
  spoon: { x: 19.2, z: -28.6, face: 0, label: 'Take a spoon. Quietly' }, desk: { x: 20, z: 22.6, face: 0, label: 'Talk to the officer' }, dig: { x: HOLE.x, z: -D + 1.1, face: Math.PI, label: 'Scratch at the loose stones' },
};
export const GUARDS = [{ way: [[-10, 14], [30, 14], [36, -18], [34, -39], [34, -18], [2, -16], [-10, 0]] }, { way: [[-13, -29.5], [-34, -28.9], [-13, -29.5], [-8, -12]] }];

export function buildJail(tex) {
  const mats = {
    stone: stoneMaterial(tex, 'wallA', 2.6), plain: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }), steel: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.65 }),
    floor: new T.MeshStandardMaterial({ map: tex('walk_d', 1), normalMap: tex('walk_n'), color: '#c9c3b6', roughness: 0.95 }), glow: new T.MeshBasicMaterial({ color: '#fff3d6' }),
  }, parts = {}, solid = [], group = new T.Group();
  const col = new T.Color();
  function put(mat, g, color = '#ffffff') { g = g.index ? g.toNonIndexed() : g; col.set(color); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([col.r, col.g, col.b], i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); (parts[mat] ??= []).push(g); }
  const box = (mat, x, y, z, w, h, d, color, ry = 0) => put(mat, new T.BoxGeometry(w, h, d).rotateY(ry).translate(x, y + h / 2, z), color), pipe = (x, y, z, r, h, color, mat = 'steel', n = 8) => put(mat, new T.CylinderGeometry(r, r, h, n).translate(x, y + h / 2, z), color);
  const block = (x, z, w, d, id) => solid.push({ id, p: [x - w / 2, z - d / 2, x + w / 2, z - d / 2, x + w / 2, z + d / 2, x - w / 2, z + d / 2] });
  const wall = (x, z, w, d, h = UP, mat = 'plain', color = '#d9cdb4') => { box(mat, x, 0, z, w, h, d, color); block(x, z, w, d); };

  /* ---------- outside wall, wire, towers, gate ---------- */
  const T1 = 0.7, hole = 1.7;
  const outer = (x, z, w, d) => { wall(x, z, w, d, H, 'stone'); box('stone', x, H, z, w + 0.16, 0.22, d + 0.16); };
  for (const s of [-1, 1]) outer(s * W, 0, T1, D * 2 + T1);
  { const a = -W, b = HOLE.x - hole / 2, c = HOLE.x + hole / 2; outer((a + b) / 2, -D, b - a, T1); outer((c + W) / 2, -D, W - c, T1); box('stone', HOLE.x, 1.75, -D, hole, H - 1.75, T1); } // the gap behind the kitchen is closed with loose stones
  for (const s of [-1, 1]) outer(s * (W + 3.2) / 2, D, W - 3.2, T1);
  { const p = []; const coil = (ax, az, bx, bz) => { const l = Math.hypot(bx - ax, bz - az), n = Math.round(l / 0.045); for (let i = 0; i <= n; i++) { const k = i / n, a = (l * k / 0.42) * Math.PI * 2, u = Math.cos(a) * 0.32, v = Math.sin(a) * 0.32, nx = (bz - az) / l, nz = -(bx - ax) / l; const q = [ax + (bx - ax) * k + nx * u, H + 0.55 + v, az + (bz - az) * k + nz * u]; if (i) p.push(...p.slice(-3)); p.push(...q); if (i === 0) p.push(...q); } if (p.length % 6) p.push(...p.slice(-3)); };
    coil(-W, -D, W, -D); coil(W, -D, W, D); coil(W, D, 3.4, D); coil(-3.4, D, -W, D); coil(-W, D, -W, -D); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); group.add(new T.LineSegments(g, new T.LineBasicMaterial({ color: '#8c9093' }))); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) { const a = x * (W - 1.6), b = z * (D - 1.6);
    put('stone', new T.CylinderGeometry(1.75, 2.05, 8.6, 20).translate(a, 4.3, b)); put('plain', new T.CylinderGeometry(2.5, 1.85, 0.7, 20).translate(a, 8.9, b), '#b9ac92'); put('plain', new T.CylinderGeometry(2.45, 2.45, 1, 20, 1, true).translate(a, 9.75, b), '#cfc3a8'); for (let i = 0; i < 6; i++) pipe(a + Math.sin(i * 1.047) * 2.35, 10.2, b + Math.cos(i * 1.047) * 2.35, 0.07, 1.5, '#4d5458'); put('plain', new T.ConeGeometry(2.95, 1.1, 20).translate(a, 12.2, b), '#7a4a38'); put('glow', new T.SphereGeometry(0.22, 10, 8).translate(a - x * 2.4, 11.4, b - z * 2.4)); block(a, b, 3.8, 3.8); }
  for (const s of [-1, 1]) { box('stone', s * 4.1, 0, D, 1.9, 7.6, 2.2); block(s * 4.1, D, 1.9, 2.2); } box('stone', 0, 5.2, D, 6.4, 2.4, 1.6); box('plain', 0, 7.6, D, 10.6, 0.3, 2.7, '#b9ac92');
  const sign = (() => { const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#23375a'; g.fillRect(0, 0, 1024, 256); g.strokeStyle = '#e9dfc8'; g.lineWidth = 8; g.strokeRect(14, 14, 996, 228); g.fillStyle = '#f7f0de'; g.textAlign = 'center'; g.font = '800 96px Tajawal, sans-serif'; g.fillText('مركز إصلاح الطلعة', 512, 122); g.font = '600 50px Changa, sans-serif'; g.fillText('AL-TAL’A CORRECTION CENTRE', 512, 200); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; })();
  for (const s of [1, -1]) { const m = new T.Mesh(new T.PlaneGeometry(5.6, 1.4), new T.MeshStandardMaterial({ map: sign, roughness: 0.6 })); m.position.set(0, 6.4, D + s * 0.82); if (s < 0) m.rotation.y = Math.PI; group.add(m); }
  const gate = new T.Group(); { const l = []; const add = (g, c) => { g = g.toNonIndexed(); col.set(c); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([col.r, col.g, col.b], i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); l.push(g); }; add(new T.BoxGeometry(6.4, 5.1, 0.12).translate(0, 2.6, 0), '#4b5b66'); for (let i = -3; i <= 3; i++) add(new T.BoxGeometry(0.12, 5.1, 0.22).translate(i, 2.6, 0), '#3a474f'); for (const y of [0.3, 2.6, 4.9]) add(new T.BoxGeometry(6.4, 0.16, 0.24).translate(0, y, 0), '#3a474f'); const m = new T.Mesh(mergeGeometries(l), mats.steel); m.castShadow = m.receiveShadow = true; gate.add(m); gate.position.set(0, 0, D); group.add(gate); } solid.push({ id: 'gate', p: [-3.2, D - 0.15, 3.2, D - 0.15, 3.2, D + 0.15, -3.2, D + 0.15] });

  /* ---------- the yard ---------- */
  { const g = new T.PlaneGeometry(W * 2, D * 2).rotateX(-Math.PI / 2), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 30, u.getY(i) * 29); const m = new T.Mesh(g, mats.floor); m.receiveShadow = true; group.add(m); }
  { const p = [], line = (x, z, w, d) => put('plain', new T.BoxGeometry(w, 0.008, d).translate(x, 0.008, z), '#efe9da'); for (const s of [-1, 1]) { line(-14 + s * 12, 6, 0.1, 15); line(-14, 6 + s * 7.5, 24, 0.1); } line(-14, 6, 0.1, 15); put('plain', new T.RingGeometry(1.9, 2, 40).rotateX(-Math.PI / 2).translate(-14, 0.012, 6), '#efe9da');
    for (const s of [-1, 1]) { const x = -14 + s * 12; for (const z of [4.4, 7.6]) pipe(x, 0, z, 0.05, 2.1, '#d8d8d2'); put('steel', new T.CylinderGeometry(0.05, 0.05, 3.3, 8).rotateX(Math.PI / 2).translate(x, 2.1, 6), '#d8d8d2'); } }
  for (const [x, z] of [[-27, 17], [-14, 17], [2, 17], [36, 4]]) { const r = x === 36; box('plain', x, 0.42, z, r ? 0.42 : 2.4, 0.08, r ? 2.4 : 0.42, '#8f8878'); for (const s of [-0.9, 0.9]) box('plain', x + (r ? 0 : s), 0, z + (r ? s : 0), r ? 0.34 : 0.12, 0.42, r ? 0.12 : 0.34, '#a59d8b'); block(x, z, r ? 0.5 : 2.4, r ? 2.4 : 0.5); }
  put('steel', new T.CylinderGeometry(1.5, 1.5, 2.2, 24).translate(39, 5.4, -14), '#9fb0b8'); for (const a of [-1, 1]) for (const b of [-1, 1]) pipe(39 + a, 0, -14 + b, 0.08, 4.4, '#5c666b'); block(39, -14, 2.2, 2.2); // water tank

  /* ---------- the cell block: open to the yard on the right ---------- */
  const x1 = X0 + CELL * N, zc = Z0 + 6.4, z1 = Z0 + 12.8, PALE = '#d8d2c0', GREEN = '#6f8d80', th = 0.24;
  wall((X0 + x1) / 2, Z0, x1 - X0, 0.4, UP, 'stone'); wall((X0 + x1) / 2, z1, x1 - X0, 0.4, UP, 'stone'); wall(X0, zc, 0.4, 12.8, UP, 'stone'); // three sides
  for (const s of [-1, 1]) wall(x1, zc + s * 4.2, 0.4, 4.6, UP, 'stone'); box('stone', x1, 3.2, zc, 0.4, UP - 3.2, 3.9);
  box('plain', (X0 + x1) / 2, UP, zc, x1 - X0 + 0.7, 0.3, 13.5, '#a89c86');
  for (let i = 0; i <= N; i++) for (const back of [0, 1]) { if (i === 0 || i === N) continue; const z = back ? Z0 + 2.2 : z1 - 2.2; wall(X0 + CELL * i, z, th, 4.4, UP, 'plain', PALE); box('plain', X0 + CELL * i, 0, z, th + 0.03, 1.25, 4.4, GREEN); }
  const bars = (x, z, w, door) => { for (let i = 0; i <= Math.round(w / 0.13); i++) { const a = x - w / 2 + i * 0.13; if (door && Math.abs(a - door) < 0.62) continue; pipe(a, 0, z, 0.013, 2.9, '#3b4247', 'steel', 6); } for (const y of [0.02, 1.1, 2.88]) for (const s of door ? [-1, 1] : [0]) { const l = door ? w / 2 - 0.62 : w; box('steel', door ? x + s * (0.62 + l / 2) : x, y, z, l, 0.05, 0.045, '#3b4247'); } if (door) box('steel', door, 2.88, z, 1.24, 0.05, 0.045, '#3b4247'); box('plain', x, 2.93, z, w, UP - 2.93, 0.2, PALE); };
  const doors = [];
  for (let i = 0; i < N; i++) for (const back of [0, 1]) {
    const c = cell(i, back), front = back ? Z0 + 4.4 : z1 - 4.4, k = back ? -1 : 1; bars(c.x, front, CELL - th, c.x); // k: which way is the wall with the window
    for (const s of [-1, 1]) block(c.x + s * 1.2, front, 1.16, 0.12);
    const d = new T.Group(), l = []; for (let j = -4; j <= 4; j++) l.push(new T.CylinderGeometry(0.013, 0.013, 2.86, 6).translate(j * 0.14, 1.45, 0)); for (const y of [0.04, 1.1, 2.84]) l.push(new T.BoxGeometry(1.2, 0.05, 0.04).translate(0, y, 0)); l.push(new T.BoxGeometry(0.16, 0.24, 0.07).translate(0.5, 1.12, 0));
    const m = new T.Mesh(mergeGeometries(l), new T.MeshStandardMaterial({ color: '#4c565c', roughness: 0.45, metalness: 0.65 })); m.castShadow = true; d.add(m); d.position.set(c.x, 0, front - k * 0.07); group.add(d); doors.push({ g: d, x: c.x, i, back }); const id = `cell${i}${back}`; solid.push({ id, p: [c.x - 0.62, front - 0.06, c.x + 0.62, front - 0.06, c.x + 0.62, front + 0.06, c.x - 0.62, front + 0.06] });
    // bunk bed, basin, window
    const bz = c.z + k * 0.55, bx = c.x - CELL / 2 + 0.62; for (const y of [0.42, 1.55]) { box('steel', bx, y, bz, 0.86, 0.05, 2.02, '#58646b'); put('plain', new T.BoxGeometry(0.78, 0.12, 1.92, 4, 1, 6).translate(bx, y + 0.11, bz), y < 1 ? '#6b7f8c' : '#8c8570'); box('plain', bx, y + 0.17, bz + k * 0.72, 0.56, 0.1, 0.34, '#e8e4d8'); } for (const a of [-0.41, 0.41]) for (const b of [-0.98, 0.98]) pipe(bx + a, 0, bz + b, 0.022, 1.9, '#58646b'); block(bx, bz, 0.9, 2.06);
    const wx = c.x + CELL / 2 - 0.45; put('plain', new T.CylinderGeometry(0.21, 0.13, 0.17, 18).translate(wx, 0.8, c.z + k * 1.65), '#eceae2'); pipe(wx, 0, c.z + k * 1.7, 0.05, 0.75, '#dcd9cf', 'plain'); put('plain', new T.CylinderGeometry(0.2, 0.14, 0.4, 18).translate(wx, 0.2, c.z + k * 0.75), '#eceae2');
    put('glow', new T.PlaneGeometry(0.9, 0.42).rotateY(k > 0 ? Math.PI : 0).translate(c.x + 0.3, 3.6, back ? Z0 + 0.22 : z1 - 0.22)); for (let j = -3; j <= 3; j++) pipe(c.x + 0.3 + j * 0.13, 3.38, back ? Z0 + 0.26 : z1 - 0.26, 0.014, 0.44, '#2f3437', 'steel', 6);
    for (let r = 0; r < 4 + ((i * 3) % 4); r++) box('plain', c.x + 0.7 + r * 0.06 - (r % 5 === 4 ? 0.12 : 0), 1.62, back ? Z0 + 0.215 : z1 - 0.215, 0.012, 0.13, 0.01, '#3c3a34'); // days counted on the wall
  }
  for (let i = 0; i < 4; i++) { const x = X0 + 2.4 + i * 4.8; box('glow', x, UP - 0.12, zc, 1.3, 0.05, 0.16); box('plain', x, UP - 0.07, zc, 1.4, 0.07, 0.26, '#e9e6da'); }

  /* ---------- the kitchen: a roof on pillars ---------- */
  const kx = 21, kz = -30.5; wall(kx, -35, 22, 0.4, 3.6, 'stone'); for (const s of [-1, 1]) wall(kx + s * 11, kz, 0.4, 9, 3.6, 'stone'); for (const x of [-5.5, 0, 5.5]) { box('stone', kx + x, 0, kz + 4.4, 0.5, 3.4, 0.5); block(kx + x, kz + 4.4, 0.5, 0.5); } box('stone', kx, 3.3, kz + 4.4, 22.4, 0.4, 0.6); box('plain', kx, 3.7, kz, 23, 0.25, 9.8, '#a89c86');
  box('plain', 16, 0, -34.2, 8, 0.86, 1.1, '#c4beb0'); box('steel', 16, 0.86, -34.2, 8.1, 0.05, 1.2, '#b9c0c3'); block(16, -34.2, 8, 1.1); for (const x of [13.6, 15.4, 17.2]) { put('steel', new T.CylinderGeometry(0.3, 0.25, 0.2, 20, 1, true).translate(x, 1.0, -34.1), '#99a3a8'); pipe(x, 0.9, -34.6, 0.02, 0.4, '#d5dadb'); }
  for (let i = 0; i < 14; i++) put('plain', new T.CylinderGeometry(0.13, 0.08, 0.02, 16).translate(18.8, 0.93 + i * 0.022, -34.1), '#efece2');
  const table = (x, z) => { box('steel', x, 0.78, z, 2.6, 0.05, 0.9, '#aeb6b9'); for (const a of [-1.2, 1.2]) for (const b of [-0.36, 0.36]) pipe(x + a, 0, z + b, 0.025, 0.78, '#838c90'); block(x, z, 2.6, 0.9); }; table(19.2, -27.6); table(24.6, -27.6);
  let sd = 5; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647; put('steel', new T.CylinderGeometry(0.34, 0.3, 0.3, 24, 1, true).translate(25.3, 0.98, -27.6), '#8e979b'); for (let i = 0; i < 26; i++) put('plain', new T.SphereGeometry(0.05 + rnd() * 0.018, 8, 6).scale(1.25, 0.9, 1).rotateY(rnd() * 6).translate(i < 16 ? 25.3 + (rnd() - 0.5) * 0.45 : 24.1 + rnd() * 0.5, i < 16 ? 1.02 + rnd() * 0.12 : 0.88, -27.6 + (rnd() - 0.5) * 0.42), i < 16 ? '#b08a55' : '#e8d796');
  for (let i = 0; i < 7; i++) { put('steel', new T.SphereGeometry(0.03, 8, 6).scale(0.75, 0.3, 1.1).translate(18.5 + i * 0.13, 0.845, -27.5), '#d3d8da'); put('steel', new T.CylinderGeometry(0.006, 0.006, 0.15, 6).rotateX(Math.PI / 2).translate(18.5 + i * 0.13, 0.845, -27.61), '#d3d8da'); }
  put('steel', new T.CylinderGeometry(0.55, 0.5, 0.8, 26).translate(29.4, 1.25, -33.6), '#7d878c'); box('plain', 29.4, 0, -33.6, 1.5, 0.85, 1.5, '#5d544a'); block(29.4, -33.6, 1.5, 1.5);

  /* ---------- the office at the gate ---------- */
  const ox = 20, oz = 31; wall(ox, oz + 5.5, 16, 0.4, 3.8, 'stone'); for (const s of [-1, 1]) wall(ox + s * 8, oz, 0.4, 11, 3.8, 'stone'); for (const s of [-1, 1]) wall(ox + s * 5.1, oz - 5.5, 5.8, 0.4, 3.8, 'stone'); box('stone', ox, 2.5, oz - 5.5, 4.4, 1.3, 0.4); box('plain', ox, 3.8, oz, 16.8, 0.3, 11.8, '#a89c86');
  box('plain', ox, 0, oz - 5.6, 4.4, 1.02, 0.6, '#7b5a3d'); box('plain', ox, 1.02, oz - 5.65, 4.5, 0.05, 0.8, '#5c4029'); block(ox, oz - 5.6, 4.4, 0.6); for (let i = -7; i <= 7; i++) if (Math.abs(i) > 1) pipe(ox + i * 0.29, 1.07, oz - 5.5, 0.012, 1.43, '#3b4247', 'steel', 6); box('glow', ox, 3.68, oz - 2, 1.4, 0.05, 0.2); box('plain', ox + 1.3, 1.07, oz - 5.6, 0.34, 0.05, 0.26, '#2f4d7d');
  { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#e9dfc8'; g.fillRect(0, 0, 512, 128); g.fillStyle = '#23375a'; g.textAlign = 'center'; g.font = '800 58px Tajawal, sans-serif'; g.fillText('الكفالة والأمانات', 256, 60); g.font = '600 32px Changa, sans-serif'; g.fillText('Bail and belongings', 256, 106); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; const m = new T.Mesh(new T.PlaneGeometry(2.6, 0.65), new T.MeshStandardMaterial({ map: t, roughness: 0.7 })); m.position.set(ox, 3.1, oz - 5.72); m.rotation.y = Math.PI; group.add(m); }

  /* ---------- the loose stones ---------- */
  const plug = new T.Group(); { let i = 0; for (let y = 0; y < 4; y++) for (let x = 0; x < 3; x++) { const sg = new T.BoxGeometry(hole / 3 - 0.03, 0.41, T1 - 0.04 - (i % 3) * 0.03); sg.setAttribute('color', new T.BufferAttribute(new Float32Array(72).fill(0.8), 3)); const m = new T.Mesh(sg, mats.stone); m.position.set(HOLE.x - hole / 3 + x * (hole / 3), 0.22 + y * 0.435, HOLE.z + (i % 2 ? 0.03 : -0.02)); m.rotation.y = ((i * 7) % 5 - 2) * 0.012; m.castShadow = m.receiveShadow = true; plug.add(m); i++; } group.add(plug); } solid.push({ id: 'plug', p: [HOLE.x - hole / 2, HOLE.z - T1 / 2, HOLE.x + hole / 2, HOLE.z - T1 / 2, HOLE.x + hole / 2, HOLE.z + T1 / 2, HOLE.x - hole / 2, HOLE.z + T1 / 2] });
  const broom = new T.Group(); { const a = new T.Mesh(new T.CylinderGeometry(0.014, 0.014, 1.3, 8).translate(0, 0.75, 0), new T.MeshStandardMaterial({ color: '#8a5a30', roughness: 0.6 })), b = new T.Mesh(new T.CylinderGeometry(0.035, 0.13, 0.3, 14).scale(1.5, 1, 0.5).translate(0, 0.15, 0), new T.MeshStandardMaterial({ color: '#c49a4a', roughness: 0.95 })); a.castShadow = b.castShadow = true; broom.add(a, b); broom.position.set(SPOTS.sweep.x + 0.5, 0, SPOTS.sweep.z + 0.4); group.add(broom); }

  for (const k in parts) { const m = new T.Mesh(mergeGeometries(parts[k].map((g) => { for (const n in g.attributes) if (!['position', 'normal', 'uv', 'color'].includes(n)) g.deleteAttribute(n); return g; })), mats[k]); m.castShadow = m.receiveShadow = k !== 'glow'; group.add(m); }
  return { group, solid, gate, doors, plug, broom };
}
