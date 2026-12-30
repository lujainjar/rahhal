// The road as numbers: where a point is on it, the guard rails and the hill side, the racing line and a driver that follows it. No drawing here.
// Metres, x east, z south. A lateral distance is positive to the left of the way up.
export const HALF = 3.75, RAIL = 4.7, ROCK = 5.6;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function makeGround(data, grid) {
  const { x0, z0, step, n } = data.grid;
  const dem = (x, z) => { // the height of the ground as measured, without the road
    const u = clamp((x - x0) / step, 0, n - 1.001), v = clamp((z - z0) / step, 0, n - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * n + i;
    return ((grid[k] * (1 - a) + grid[k + 1] * a) * (1 - b) + (grid[k + n] * (1 - a) + grid[k + n + 1] * a) * b) / 10;
  };
  return dem;
}

export function makeTrack(data, dem) {
  // a point every 4 m, on a smooth curve through the points of the file (every 8 m)
  const R = data.road, m = R.length / 3, P = [];
  const at = (i, c) => R[clamp(i, 0, m - 1) * 3 + c], cr = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  for (let i = 0; i < m - 1; i++) for (const t of [0, 0.5]) P.push({ x: cr(at(i - 1, 0), at(i, 0), at(i + 1, 0), at(i + 2, 0), t), z: cr(at(i - 1, 1), at(i, 1), at(i + 1, 1), at(i + 2, 1), t), h: cr(at(i - 1, 2), at(i, 2), at(i + 1, 2), at(i + 2, 2), t) });
  const N = P.length;
  let s = 0;
  P.forEach((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(N - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z); p.tx = (b.x - a.x) / l; p.tz = (b.z - a.z) / l; if (i) s += Math.hypot(p.x - a.x, p.z - a.z); p.s = s; });
  // bend (positive: to the left), and what is beside the road: a drop gets a rail, a slope going up is a wall
  P.forEach((p, i) => {
    const a = P[Math.max(0, i - 3)], b = P[Math.min(N - 1, i + 3)];
    p.k = wrap(Math.atan2(b.tx, b.tz) - Math.atan2(a.tx, a.tz)) / (b.s - a.s);
    p.side = [1, -1].map((d) => { const e = dem(p.x + p.tz * d * 16, p.z - p.tx * d * 16) - p.h; return e < -2 ? 'rail' : e > 2.5 ? 'rock' : null; });
  });
  for (const k of [0, 1]) { const raw = P.map((p) => p.side[k]); P.forEach((p, i) => { const l = raw.slice(Math.max(0, i - 4), i + 5), r = l.filter((v) => v === 'rail').length, c = l.filter((v) => v === 'rock').length; p.side[k] = r > l.length / 3 ? 'rail' : c > l.length / 2 ? 'rock' : null; }); }
  // tight bends always have a rail on the outside
  P.forEach((p) => { if (Math.abs(p.k) > 1 / 40) p.side[p.k > 0 ? 1 : 0] ??= 'rail'; });

  const start = data.start * 2, finish = data.finish * 2, cell = 24, hash = new Map();
  P.forEach((p, i) => { const k = `${Math.floor(p.x / cell)},${Math.floor(p.z / cell)}`; (hash.get(k) ?? hash.set(k, []).get(k)).push(i); });
  // every road point within r metres (r up to 48): f(point, index, distance)
  const around = (x, z, r, f) => { for (let i = Math.floor((x - r) / cell); i <= Math.floor((x + r) / cell); i++) for (let j = Math.floor((z - r) / cell); j <= Math.floor((z + r) / cell); j++) for (const q of hash.get(`${i},${j}`) ?? []) { const p = P[q], d = Math.hypot(p.x - x, p.z - z); if (d < r) f(p, q, d); } };
  const out = {};
  // where (x, z) is, looking near point number i: { i, s, lat, h }
  function locate(x, z, i, span = 8, to = out) {
    let best = 1e18;
    for (let j = Math.max(0, i - span), end = Math.min(N - 2, i + span); j <= end; j++) {
      const a = P[j], b = P[j + 1], dx = b.x - a.x, dz = b.z - a.z, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1), ex = x - a.x - dx * t, ez = z - a.z - dz * t, d = ex * ex + ez * ez;
      if (d < best) { best = d; to.i = t > 0.5 ? j + 1 : j; to.s = a.s + (b.s - a.s) * t; to.h = a.h + (b.h - a.h) * t; to.lat = Math.sign(ex * dz - ez * dx || 1) * Math.sqrt(d); }
    }
    return to;
  }
  const spot = (i, lat = 0) => { const p = P[clamp(Math.round(i), 0, N - 1)]; return { x: p.x + p.tz * lat, z: p.z - p.tx * lat, y: p.h, yaw: Math.atan2(p.tx, p.tz) }; };

  // the racing line: as straight as the width of the road lets it be
  const off = new Float32Array(N), px = (i) => P[i].x + P[i].tz * off[i], pz = (i) => P[i].z - P[i].tx * off[i];
  for (let n = 0; n < 250; n++) for (let i = 4; i < N - 4; i++) { const p = P[i], x = (px(i - 4) + px(i + 4)) / 2 - px(i), z = (pz(i - 4) + pz(i + 4)) / 2 - pz(i); off[i] = clamp(off[i] + (x * p.tz - z * p.tx) * 0.4, -2.2, 2.2); }
  const line = P.map((p, i) => [px(i), pz(i)]);
  const radius = line.map((_, i) => { const a = line[Math.max(0, i - 4)], b = line[i], c = line[Math.min(N - 1, i + 4)], A = Math.hypot(b[0] - a[0], b[1] - a[1]), B = Math.hypot(c[0] - b[0], c[1] - b[1]), C = Math.hypot(c[0] - a[0], c[1] - a[1]), area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])); return area < 0.01 ? 2000 : (A * B * C) / (2 * area); });
  // the speed for every point: what the bend lets through, and early enough braking before it
  function speeds(S, bold = 1) {
    const v = radius.map((r) => Math.min(S.top / 3.6, Math.sqrt(S.grip * 9.81 * 0.82 * r))), brake = S.grip * 9.81 * 0.7;
    for (let i = N - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * brake * (P[i + 1].s - P[i].s)));
    return v.map((x) => x * bold);
  }
  return { P, N, start, finish, around, locate, spot, line, speeds, length: P[finish].s - P[start].s };
}

// the driver: aims at the racing line ahead and holds the planned speed. seg: the road point the car is at
export function drive(track, o, v, seg, shift = 0) {
  const { line, P, N } = track, sp = Math.max(0, o.u), ahead = Math.min(N - 1, seg + Math.round((5 + sp * 0.35) / 4)), p = P[ahead];
  const x = line[ahead][0] + p.tz * shift, z = line[ahead][1] - p.tx * shift, a = wrap(Math.atan2(x - o.x, z - o.z) - o.yaw), want = v[Math.min(N - 1, seg + Math.round(sp * 0.2 / 4) + 1)];
  const lock = Math.min(0.62, Math.atan((o.L * o.S.grip * 9.81 * 1.15) / Math.max(1, sp * sp)) + 0.035), turn = Math.atan((o.L * 2 * Math.sin(a)) / Math.max(4, Math.hypot(x - o.x, z - o.z)));
  return { gas: clamp((want - o.u) * 0.6, -1, o.slip > 0.3 ? 0.3 : 1 - Math.max(0, Math.abs(turn) / lock - 0.35)), steer: clamp((turn * 1.25) / lock + a * 0.6, -1, 1), hand: 0 };
}
