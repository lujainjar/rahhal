// Where the windows, doors and shops of a wall are. The picture on the wall (facade.js, on the graphics card) and the real
// sills, frames, shutters and signs (worker.js) must agree, so both use the same whole-number hash. Change a rule here in both.
export const FLOOR = 3.4, STEPS = 4096;
export const seedOf = (v) => Math.floor((v - Math.floor(v)) * STEPS) / STEPS; // a seed that is exact on the graphics card too
export const pick = (seed, a, b) => {
  let h = Math.imul(Math.round(seed * STEPS), 73856093) ^ Math.imul(a, 19349663) ^ Math.imul(b, 83492791);
  h = Math.imul(h, 0x5bd1e995); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return (h >>> 8) / 16777216;
};
export const PICK = /* glsl */ `
float pick(float s,float a,float b){uint h=uint(int(s*4096.+.5))*73856093u^uint(int(a))*19349663u^uint(int(b))*83492791u;h*=0x5bd1e995u;h^=h>>13u;h*=0x5bd1e995u;h^=h>>15u;return float(h>>8u)/16777216.;}`;

// what one house looks like: the same five numbers as r1 to r5 in facade.js
export const looks = (s) => ({ r1: pick(s, 0, 1), r2: pick(s, 0, 2), r3: pick(s, 0, 3), r4: pick(s, 0, 4), r5: pick(s, 0, 5), corn: pick(s, 0, 13), band: pick(s, 0, 14) });
export const shopLook = (s) => ({ hs: 0.46 + 0.2 * pick(s, 0, 9), fk: pick(s, 0, 10), kind: Math.floor(pick(s, 0, 11) * 16) });
// The opening in bay i, floor f, of a wall. w: { seed, st, plain, floors, len, top, shop, cut, g: [ground at both ends, from, to] }. null: only stone.
export function openingAt(w, L, i, f) {
  const { seed, st, plain, floors, len, top } = w, n = Math.max(1, Math.floor(len / 3.3 + 0.5)), bw = len / n;
  if (st >= 8 || st === 3 || st === 4 || len <= 1.8) return null;
  const { r2, r3, r4, r5 } = L, qc = pick(seed, i, 8);
  let hx, hy, cy, arch = 0, kind = 'window';
  if (st === 2) { hx = 0.5 + 0.12 * r2; hy = 0.98; cy = 1.72; arch = r3 >= 0.25 ? 1 : 0; }
  else if (st > 4) { hx = 0.55; hy = 1.25; cy = 1.8; arch = 1; }
  else {
    hx = 0.55 + 0.3 * r2 + (qc >= 0.7 ? 0.12 : 0); hy = 0.7; cy = 1.62;
    if (qc < 0.36 && f > 0) { hy = 1.12; cy = 1.2; kind = 'tall'; } else if (qc > 0.88) { hx = 0.38; hy = 0.42; cy = 1.95; }
    if (r3 > 0.9) arch = 1;
    if (plain) { hx = 0.42; hy = 0.5; cy = 1.8; arch = 0; kind = 'window'; }
    else if (r5 > 0.72 && qc >= 0.36 && qc <= 0.88 && f > 0) hx = Math.min(1.25, bw * 0.42);
    if (r4 > 0.5 && r4 < 0.72 && n > 2.5 && i === Math.floor(n * r2) && f > 0 && !plain) { hx = 0.3; hy = 1.45; cy = 1.72; arch = 0; kind = 'stairs'; }
  }
  hx = Math.min(hx, bw * 0.5 - 0.18);
  const [ga, gb, ua, ub] = w.g, gAt = (u) => ga + (gb - ga) * Math.max(0, Math.min(1, (u - ua) / Math.max(ub - ua, 0.01))), gHi = Math.max(gAt(i * bw + 0.05), gAt((i + 1) * bw - 0.05)), gMid = gAt((i + 0.5) * bw);
  const door = f === 0 && w.shop < 0.5 && w.shop > -0.5 && i === Math.floor(n * 0.5) && !plain && (gMid < -90 || (gMid < 0.1 && gMid > -1.75));
  if (door) { hx = 0.62; hy = 1.15; cy = 1.15; arch = st === 2 ? 1 : 0; kind = 'door'; }
  if (f * FLOOR + cy + hy > top - (floors > 1 ? 0.9 : 0.6) - 0.3 || hx < 0.2 || (f === 0 && w.shop > 0.5)) return null;
  if (!door && gHi > -90 && f * FLOOR + cy - hy < gHi + 0.14) return null;
  if (f * FLOOR + cy - hy - 0.16 < w.cut) return null;
  return { hx, hy, cy, arch, kind, bw, u: (i + 0.5) * bw, shutters: st === 2 && r2 > 0.35 && !door && hx + 0.62 < bw * 0.5, above: f * FLOOR + cy - hy - gHi };
}
