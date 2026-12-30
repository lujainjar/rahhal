// How a gas station looks. Everything is built in the station's own metres (see pad() in src/city/geo.js): x to the right, z = 0 the street, minus is to the back.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RAMP, SLAB } from '../city/geo.js';
import { BRANDS } from './brands.js';
import { PRICE } from './tank.js';

export const HIGH = 5; // the roof over the pumps
const paint = (g, hex) => { const c = new T.Color(hex), q = g.index ? g.toNonIndexed() : g, n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); q.setAttribute('color', new T.BufferAttribute(a, 3)); q.deleteAttribute('uv'); return q; };
const box = (w, h, d, x, y, z, c) => paint(new T.BoxGeometry(w, h, d).translate(x, y, z), c), rod = (r, h, x, y, z, c, n = 10) => paint(new T.CylinderGeometry(r, r, h, n).translate(x, y, z), c);

/* ---------- words and prices: one picture for each company ---------- */
const boards = new Map();
function board(i) {
  if (boards.has(i)) return boards.get(i); const B = BRANDS[i], k = document.createElement('canvas'); k.width = k.height = 1024; const g = k.getContext('2d'), fit = (t, x, y, w, s, f, c, al = 'center') => { g.font = `800 ${s}px ${f}`; const m = g.measureText(t).width; if (m > w) g.font = `800 ${(s * w) / m}px ${f}`; g.fillStyle = c; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(t, x, y); };
  g.fillStyle = B.a; g.fillRect(0, 0, 1024, 1024);
  // top: the long name for the edge of the roof (8 to 1)
  fit(B.ar, 760, 68, 480, 84, 'Tajawal, sans-serif', B.b); fit(B.en, 265, 66, 480, 66, 'Changa, sans-serif', B.b);
  // below: the tall sign with the prices (1 to 2)
  g.fillStyle = B.b; g.fillRect(0, 128, 448, 200); fit(B.ar, 224, 200, 410, 84, 'Tajawal, sans-serif', B.a); fit(B.en, 224, 284, 410, 54, 'Changa, sans-serif', B.a);
  ['90', '95', 'diesel'].forEach((q, n) => { const y = 340 + n * 184; g.fillStyle = '#0b0d0e'; g.fillRect(18, y, 412, 168); fit(q === 'diesel' ? 'ديزل' : q, 100, y + 58, 150, q === 'diesel' ? 56 : 74, 'Tajawal, sans-serif', '#fff'); fit(q === 'diesel' ? 'Diesel' : 'Petrol', 100, y + 128, 150, 32, 'Changa, sans-serif', '#c9ced1'); fit(PRICE[q].toFixed(3), 415, y + 90, 235, 104, 'Changa, sans-serif', '#ffb52e', 'right'); });
  // right: a pump's screen, and the word on the office
  g.fillStyle = '#0d1413'; g.fillRect(512, 160, 240, 200); fit('0.00', 730, 215, 200, 74, 'Changa, sans-serif', '#b9f3c6', 'right'); fit('JD', 545, 215, 60, 34, 'Changa, sans-serif', '#b9f3c6'); fit('0.0', 730, 310, 200, 74, 'Changa, sans-serif', '#b9f3c6', 'right'); fit('L', 545, 310, 60, 34, 'Changa, sans-serif', '#b9f3c6');
  g.fillStyle = B.b; g.fillRect(512, 420, 512, 128); fit('المكتب', 890, 488, 220, 80, 'Tajawal, sans-serif', B.a); fit('Office', 645, 486, 220, 64, 'Changa, sans-serif', B.a);
  const t = new T.CanvasTexture(k); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; const m = new T.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0.25, roughness: 0.5 }); boards.set(i, m); return m;
}
const PART = { name: [0, 0, 1024, 128], price: [0, 128, 448, 896], screen: [512, 160, 240, 200], office: [512, 420, 512, 128] };
// a picture w by h standing at x, y, z and looking to `turn`
function sign(part, w, h, x, y, z, turn) { const [a, b, c, d] = PART[part], g = new T.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, (a + u.getX(i) * c) / 1024, 1 - (b + (1 - u.getY(i)) * d) / 1024); return g.rotateY(turn).translate(x, y, z).toNonIndexed(); }

/* ---------- the floor: concrete plates with joints and oil stains ---------- */
let floorM = null;
function floorMat() {
  if (floorM) return floorM; const k = document.createElement('canvas'); k.width = k.height = 512; const g = k.getContext('2d'); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#86837c'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 9000; i++) { const v = 105 + r() * 60; g.fillStyle = `rgba(${v},${v - 2},${v - 8},.35)`; g.fillRect(r() * 512, r() * 512, 1 + r() * 3, 1 + r() * 3); }
  for (let i = 0; i < 9; i++) { const x = r() * 512, y = r() * 512, R = 14 + r() * 38, q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, 'rgba(30,28,26,.42)'); q.addColorStop(1, 'rgba(30,28,26,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, R * 2, R * 2); }
  g.fillStyle = 'rgba(40,38,35,.75)'; g.fillRect(0, 0, 512, 4); g.fillRect(0, 0, 4, 512); g.fillRect(0, 255, 512, 3); g.fillRect(255, 0, 3, 512);
  const t = new T.CanvasTexture(k); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return (floorM = new T.MeshStandardMaterial({ map: t, roughness: 0.82, emissive: '#ffd9a0', emissiveMap: t, emissiveIntensity: 0 }));
}
function floor(q, geo, y0) {
  const n = Math.round(q.w / 1.5), P = [], U = [], I = []; const rows = [-RAMP, 0, 1, 2, 4, 8, 12, 16, 20, 24].filter((d) => d < q.d - 1).concat(q.d), m = rows.length + 1;
  for (let i = 0; i <= n; i++) {
    const a = (i / n - 0.5) * q.w, at = (b) => geo.padEdge(geo.roadsAt(q.x + a * q.c + b * q.s, q.z - a * q.s + b * q.c)).d; let b0 = 2; while (b0 > -2.5 && at(b0) < 0) b0 -= 0.05; // where the street really ends here
    const y = geo.padY(q, a) - y0; rows.forEach((d, k) => { const b = k === rows.length - 1 ? -q.d : b0 - d; P.push(a, y + 0.025 + (SLAB - 0.02) * Math.min(1, d / RAMP + 1), b); U.push(a / 6, b / 6); }); P.push(a, y - 0.6, -q.d); U.push(a / 6, -q.d / 6);
    if (i) for (let k = 0; k + 1 < m; k++) { const u = (i - 1) * m + k, v = i * m + k; I.push(u, v, u + 1, v, v + 1, u + 1); }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  return g;
}

const solidM = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1 }), lampM = new T.MeshStandardMaterial({ color: '#fff6e2', emissive: '#fff0d0', emissiveIntensity: 0.35 }), glassM = new T.MeshStandardMaterial({ color: '#17252b', roughness: 0.06, metalness: 0.5, emissive: '#ffcf8a', emissiveIntensity: 0 });
export const night = (on) => { lampM.emissiveIntensity = on ? 3.2 : 0.35; glassM.emissiveIntensity = on ? 0.55 : 0; if (floorM) floorM.emissiveIntensity = on ? 0.32 : 0; for (const m of boards.values()) m.emissiveIntensity = on ? 0.9 : 0.25; };

// where cars and people cannot go: [x, z, half width, half depth] in the station's metres
export function solids(q) {
  const l = q.islands.map((d) => [0, -d, q.len / 2 + 0.05, 0.62]), [ox, od, ow, oh] = q.office; l.push([ox, -od, ow / 2, oh / 2], [q.w / 2 - 0.9, -4.3, 0.22, 0.85]); return l;
}
export const pumpsOf = (q) => q.islands.flatMap((d) => q.pumps.map((x) => [x, -d]));

export function buildStation(q, geo, low) {
  const B = BRANDS[q.brand], y0 = geo.padY(q, 0), at = (x) => geo.padY(q, x) - y0 + SLAB, S = [], P = [], L = [], W = [], G = new T.Group();
  const front = q.islands[0] - 4.1, back = q.islands.at(-1) + 4, mid = -(front + back) / 2, deep = back - front, cw = Math.min(q.w - 3.4, q.len + 5), top = Math.max(at(-cw / 2), at(cw / 2)) + HIGH;
  // the roof, with a band in the company's colour, and lamps under it
  S.push(box(cw, 0.62, deep, 0, top + 0.31, mid, B.b), box(cw + 0.12, 0.5, deep + 0.12, 0, top + 0.33, mid, B.a), box(cw - 0.3, 0.02, deep - 0.3, 0, top - 0.012, mid, '#e9e7e0'), box(cw + 0.16, 0.07, deep + 0.16, 0, top + 0.05, mid, B.b));
  for (const s of [1, -1]) P.push(sign('name', 4.4, 0.55, 0, top + 0.33, mid + s * (deep / 2 + 0.075), s > 0 ? 0 : Math.PI)); for (const s of [1, -1]) P.push(sign('name', 3.6, 0.45, s * (cw / 2 + 0.075), top + 0.33, mid, (s * Math.PI) / 2));
  for (let a = -cw / 2 + 1.8; a < cw / 2 - 1; a += 3.4) for (let b = front + 1.5; b < back - 0.8; b += 3) L.push(new T.BoxGeometry(1.1, 0.06, 0.5).translate(a, top - 0.04, -b).toNonIndexed());
  for (const d of q.islands) {
    const z = -d; for (let a = -q.len / 2; a < q.len / 2 - 0.01; a += 1) S.push(box(1, 0.55, 1.2, a + 0.5, at(a + 0.5) - 0.12, z, '#b9b6ad')); // the raised strip the pumps stand on
    for (const s of [-1, 1]) { const x = s * (q.len / 2 - 0.45), y = at(x); S.push(rod(0.17, top - y, x, (top + y) / 2, z, '#eceae4', 14), rod(0.22, 0.9, x, y + 0.5, z, B.a, 14)); for (let k = 0; k < 4; k++) S.push(box(0.1, 0.17, 1.22, s * (q.len / 2 + 0.01), at(s * q.len / 2) - 0.2 + k * 0.17, z, k % 2 ? '#17181a' : '#e8b21c')); }
    for (const x of q.pumps) {
      const y = at(x) + 0.15; S.push(box(0.95, 1.55, 0.56, x, y + 0.78, z, '#eeece6'), box(0.97, 0.5, 0.58, x, y + 0.25, z, B.a), box(1.05, 0.3, 0.62, x, y + 1.72, z, B.a), box(0.04, 1.5, 0.6, x - 0.49, y + 0.8, z, '#9a9c9c'), box(0.04, 1.5, 0.6, x + 0.49, y + 0.8, z, '#9a9c9c'));
      for (const s of [-1, 1]) {
        P.push(sign('screen', 0.5, 0.42, x, y + 1.27, z + s * 0.287, s > 0 ? 0 : Math.PI)); // screen, three nozzles and their hoses
        ['#2f8f4a', '#c9302c', '#1b1c1e'].forEach((c, n) => { const hx = x + (n - 1) * 0.27; S.push(box(0.11, 0.24, 0.1, hx, y + 0.84, z + s * 0.32, '#202224'), box(0.07, 0.19, 0.14, hx, y + 0.92, z + s * 0.39, c)); if (!low) S.push(paint(new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(hx, y + 0.8, z + s * 0.38), new T.Vector3(hx + 0.05, y + 0.35, z + s * 0.5), new T.Vector3(hx + 0.12, y + 0.22, z + s * 0.42), new T.Vector3(hx + 0.13, y + 0.6, z + s * 0.31)]), 10, 0.022, 5), '#121314')); });
      }
    }
    { const x = q.pumps.length > 1 ? 1.35 : 2.05, y = at(x) + 0.15; S.push(box(0.34, 0.75, 0.34, x, y + 0.38, z, '#3b4144'), box(0.38, 0.06, 0.38, x, y + 0.77, z, '#24282a')); } // rubbish bin
  }
  // the office at the back: stone walls, a glass front, a flat roof
  { const [x, d, w, dd] = q.office, z = -d, y = Math.min(at(x - w / 2), at(x + w / 2)), h = 3.3; S.push(box(w, h + 0.6, dd, x, y + h / 2 - 0.3, z, '#d8cdb6'), box(w + 0.4, 0.24, dd + 0.4, x, y + h + 0.1, z, '#efece4'), box(w + 0.42, 0.1, dd + 0.42, x, y + h + 0.02, z, B.a));
    const n = Math.max(2, Math.round((w - 0.8) / 1.5)), gw = (w - 0.8) / n; for (let k = 0; k < n; k++) W.push(new T.BoxGeometry(gw - 0.12, 2.05, 0.06).translate(x - (w - 0.8) / 2 + (k + 0.5) * gw, y + 1.25, z + dd / 2 + 0.01).toNonIndexed());
    S.push(box(w - 0.6, 0.12, 0.12, x, y + 0.18, z + dd / 2 + 0.03, '#2a2d2f'), box(w - 0.6, 0.12, 0.12, x, y + 2.34, z + dd / 2 + 0.03, '#2a2d2f'), box(0.06, 0.5, 0.05, x + 0.2, y + 1.15, z + dd / 2 + 0.07, '#c9ccce')); P.push(sign('office', 2, 0.5, x, y + 2.75, z + dd / 2 + 0.02, 0));
    S.push(box(1.0, 0.7, 0.4, x - w / 2 + 0.9, y + h + 0.57, z - 0.4, '#dfe0dd'), rod(0.55, 1.1, x + w / 2 - 1, y + h + 0.8, z - 0.2, '#f0efe9', 16)); }
  // the tall sign with the prices, in the corner by the street; it looks along the street both ways
  { const x = q.w / 2 - 0.9, z = -4.3, y = at(x); S.push(box(0.34, 5.1, 1.7, x, y + 2.3, z, '#2b2f31'), box(0.4, 0.14, 1.78, x, y + 4.9, z, B.a)); for (const s of [1, -1]) P.push(sign('price', 1.6, 3.2, x + s * 0.176, y + 3.15, z, (s * Math.PI) / 2)); }
  // a low wall round the back and the sides
  const wall = (x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(l / 2.2); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t; S.push(box(x0 === x1 ? 0.2 : l / n + 0.01, 1.7, x0 === x1 ? l / n + 0.01 : 0.2, x, at(x) - 0.05, z, '#cdbf9f'), box(x0 === x1 ? 0.26 : l / n + 0.01, 0.07, x0 === x1 ? l / n + 0.01 : 0.26, x, at(x) + 0.82, z, '#e3dac4')); } }, e = q.w / 2 - 0.12;
  wall(-e, -q.d + 0.12, e, -q.d + 0.12); for (const s of [-1, 1]) wall(s * e, -6, s * e, -q.d + 0.12);
  const add = (l, m, sh) => { if (!l.length) return; const o = new T.Mesh(l.length ? mergeGeometries(l) : l, m); for (const g of l) g.dispose(); o.castShadow = sh; o.receiveShadow = true; G.add(o); };
  add(S, solidM, true); add(P, board(q.brand), false); add(L, lampM, false); add(W, glassM, false);
  const f = new T.Mesh(floor(q, geo, y0), floorMat()); f.receiveShadow = true; G.add(f);
  G.position.set(q.x, y0, q.z); G.rotation.y = q.yaw; G.traverse((o) => { o.updateMatrix(); o.matrixAutoUpdate = false; }); G.updateMatrixWorld(true); return G;
}
export const wallsOf = (q) => { const e = q.w / 2 - 0.12, b = q.d - 0.12, l = [[0, -b, e, 0.12]]; for (const s of [-1, 1]) l.push([s * e, -(6 + b) / 2, 0.12, (b - 6) / 2]); return l; };
