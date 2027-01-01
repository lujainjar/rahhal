// The gorge as a picture: two walls and the floor, in pieces, so only what is near and in front of you is drawn. The shape: gorge.js
import * as T from 'three';
import { BACK, TREASURY as F } from './gorge.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// where you are on the front of the Treasury: a along it, b out of it
const onFront = (x, z) => { const u = x - F.x, v = z - F.z; return [u * F.nz - v * F.nx, u * F.nx + v * F.nz]; };

export function makeSiq({ gorge, wall, floor, glow = () => 0, low }) {
  const g = new T.Group(), parts = [], ROWS = low ? 26 : 46, LONG = low ? 34 : 52, V = []; for (let i = 0; i <= ROWS; i++) V.push(Math.pow(i / ROWS, 1.55)); // closer together near the ground
  const grid = (P, N, C, w, h, flip, s) => {
    const b = new T.BufferGeometry(), I = []; for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) { const a = j * w + i; flip ? I.push(a, a + w, a + 1, a + 1, a + w, a + w + 1) : I.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
    b.setAttribute('position', new T.Float32BufferAttribute(P, 3)); b.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); b.setAttribute('color', new T.Float32BufferAttribute(C, 3)); b.setIndex(I); b.computeBoundingSphere(); return b;
  };
  gorge.walls.forEach((W, side) => {
    const w = W.length, R = ROWS + 4, P = new Float32Array(w * R * 3), C = new Float32Array(w * R * 3), N = new Float32Array(w * R * 3);
    for (let i = 0; i < w; i++) {
      const p = W[i], y = gorge.y(p.s), H = gorge.top(p) - y, [a, b] = onFront(p.x, p.z), at = side === 0 && Math.abs(b) < 2.5 ? Math.abs(a) : 99, wideness = smooth(0, 60, p.s - gorge.exit);
      for (let j = 0; j < R; j++) {
        const k = (i + j * w) * 3; let h, o;
        if (j <= ROWS) { h = V[j] * H; o = gorge.lean(p, side, h, H); if (at < 26) { const q = smooth(26, 16, at), calm = smooth(60, 40, h); o += (Math.max(o * 0.25, -0.3) - o) * q * calm; if (at < F.half && h < F.high) o = at < 8.4 && h < 15.4 ? 12.5 : F.deep + 0.25; } } else { const q = (j - ROWS) / 3; h = H; o = gorge.lean(p, side, H, H) * (1 - q) + BACK * q; h += (gorge.land.height(p.x - p.nx * o, p.z - p.nz * o, 2) - y - H) * q + 0.06 * (1 - q); }
        P[k] = p.x - p.nx * o; P[k + 1] = y + h - (j === 0 ? 0.35 : 0); P[k + 2] = p.z - p.nz * o;
        const f = clamp(h / H, 0, 1), open = clamp(0.3 + 0.7 * Math.pow(f, 1.25) + 0.34 * smooth(-14, 30, p.s - gorge.exit) * (1 - f) + 0.1 * wideness * (1 - f), 0, 1) * (1 - 0.3 * smooth(0.7, 0, h)); C[k] = open; C[k + 1] = (1 - 0.12 * smooth(1.6, 0, h)); C[k + 2] = 1;
      }
    }
    const flip = side === 1; // so that both look into the gorge
    for (let j = 0; j < R; j++) for (let i = 0; i < w; i++) { const k = i + j * w, a = (j * w + Math.max(0, i - 1)) * 3, b = (j * w + Math.min(w - 1, i + 1)) * 3, c = (Math.max(0, j - 1) * w + i) * 3, d = (Math.min(R - 1, j + 1) * w + i) * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[d] - P[c], vy = P[d + 1] - P[c + 1], vz = P[d + 2] - P[c + 2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; if (!flip) { /* same turn as the faces */ } else { x = -x; y = -y; z = -z; } const l = Math.hypot(x, y, z) || 1; N[k * 3] = x / l; N[k * 3 + 1] = y / l; N[k * 3 + 2] = z / l; const w_ = W[i]; C[k * 3 + 2] = P[k * 3 + 1] - gorge.y(w_.s) < 10 ? Math.sqrt(glow(P[k * 3], P[k * 3 + 1], P[k * 3 + 2], w_.nx * 0.95, -0.3, w_.nz * 0.95)) : 0; }
    for (let i0 = 0; i0 < w - 1; i0 += LONG) { const e = Math.min(w - 1, i0 + LONG), m = e - i0 + 1, p = [], q = [], c = []; for (let j = 0; j < R; j++) for (let i = i0; i <= e; i++) { const k = (j * w + i) * 3; for (let a = 0; a < 3; a++) { p.push(P[k + a]); q.push(N[k + a]); c.push(C[k + a]); } } const o = new T.Mesh(grid(p, q, c, m, R, flip), wall); o.castShadow = o.receiveShadow = true; g.add(o); parts.push({ o, s0: W[i0].s, s1: W[e].s }); }
  });
  // the floor: small squares between the walls
  { const B = gorge.box, q = low ? 1.6 : 1, tiles = new Map(), id = (i, j) => i * 10000 + j; const nx = Math.ceil((B[2] - B[0]) / q), nz = Math.ceil((B[3] - B[1]) / q);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = B[0] + (i + 0.5) * q, z = B[1] + (j + 0.5) * q, o = gorge.near(x, z); if (!o || o.d < -1.6 - (Math.abs(onFront(x, z)[0]) < 15 && o.side === 0 && Math.abs(o.p.s - gorge.exit - 40) < 40 ? 12 : 0)) continue; const k = `${Math.floor(i / 48)},${Math.floor(j / 48)}`; if (!tiles.has(k)) tiles.set(k, { at: new Map(), P: [], N: [], C: [], I: [], s0: 1e9, s1: -1e9 }); const t = tiles.get(k); t.s0 = Math.min(t.s0, o.p.s); t.s1 = Math.max(t.s1, o.p.s);
      const v = (a, b) => { const e = id(a, b); let n = t.at.get(e); if (n === undefined) { const X = B[0] + a * q, Z = B[1] + b * q, f = gorge.near(X, Z), y = f ? gorge.ground(X, Z, { ...f, d: Math.max(0, f.d) }) - (gorge.own ? 0.25 * smooth(7, 2, f.p.s) : 0) : 0, open = f ? clamp(0.32 + 0.35 * smooth(-14, 24, f.p.s - gorge.exit) + 0.25 * smooth(1, 12, f.d) + 0.5 * smooth(40, 0, f.p.s), 0, 1) * (0.72 + 0.28 * smooth(0, 1.4, f.d)) : 1; n = t.P.length / 3; t.at.set(e, n); t.P.push(X, y, Z); t.N.push(0, 1, 0); t.C.push(open, 1, Math.min(0.6, Math.sqrt(glow(X, y, Z, 0, 1, 0)))); } return n; };
      const a = v(i, j), b = v(i + 1, j), c = v(i, j + 1), d = v(i + 1, j + 1); t.I.push(a, c, b, b, c, d); }
    for (const t of tiles.values()) { const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(t.P, 3)); b.setAttribute('normal', new T.Float32BufferAttribute(t.N, 3)); b.setAttribute('color', new T.Float32BufferAttribute(t.C, 3)); b.setIndex(t.I); b.computeVertexNormals(); const o = new T.Mesh(b, floor); o.receiveShadow = true; g.add(o); parts.push({ o, s0: t.s0, s1: t.s1 }); } }
  return { group: g, update(x, z) { const o = gorge.near(x, z), s = o && o.d > -2 ? o.p.s : null, r = low ? 170 : 260; for (const p of parts) p.o.visible = s === null ? true : p.s1 > s - r && p.s0 < s + r; }, free() { for (const p of parts) p.o.geometry.dispose(); } };
}
