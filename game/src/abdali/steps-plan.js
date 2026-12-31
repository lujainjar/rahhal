// Stone steps in the gaps between the Boulevard's houses: where every step lies and how you walk on them. The look: passage.js.
// No three.js in here: plan.js uses this file, and the city's worker uses plan.js.
// The ground of the city stays as it is. The steps lie on top of it, everywhere higher than the ground under them, and find their own heights from it.
// o: where the axis starts, dir: turn of the axis (0 = straight south), half: half of the width you walk on, out: outside of the planted walls,
// from, to: where the paving starts and ends on the axis, first, last: the first and the last step
export const PASSAGES = [{ name: 'passage', o: [-2150, -1657.35], dir: 0.1178, half: 5, out: 6.4, from: -4.5, first: -0.6, last: 26.6, to: 29.4, house: 19 }];
export const TREAD = 0.32; const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export class Stairs {
  constructor(geo, q) {
    Object.assign(this, q); this.geo = geo; this.ex = Math.cos(q.dir); this.ez = Math.sin(q.dir); const raw = (u, s) => geo.floor(...this.at(u, s)), most = (s, w = this.half) => { let m = -1e9; for (let i = -8; i <= 8; i++) m = Math.max(m, raw((w * i) / 8, s)); return m; }; this.raw = raw;
    this.top = most(this.first - 1.2) + 0.05; this.low = Math.max(most(this.last), most(this.last + 0.4)) + 0.08;
    const n = (this.n = Math.ceil((this.top - this.low) / 0.163)), h = (this.h = (this.top - this.low) / n), F = Math.max(1, Math.round(n / 12)), step = 0.1, N = Math.round((this.last - this.first) / step), g = Array.from({ length: N + 1 }, (_, i) => most(this.first + i * step));
    for (let i = N - 1; i >= 0; i--) g[i] = Math.max(g[i], g[i + 1]);
    const need = (y) => { let i = 0; while (i < N && g[i] > y - 0.05) i++; return this.first + i * step; }; // from here on a step at height y lies above the ground
    const soon = Array.from({ length: n + 1 }, (_, i) => need(this.top - i * h)); let best = null;
    // every way to share the steps between the flights: the longest shortest landing wins, then the most even flights
    const go = (sizes, left) => { if (sizes.length === F - 1) { if (left < 6 || left > 16) return; const l = [...sizes, left], a = []; let c = 0; for (const m of l) { let s = -1e9; for (let i = 1; i <= m; i++) s = Math.max(s, soon[c + i] - (i - 1) * TREAD); a.push(s); c += m; }
        const len = l.map((m) => (m - 1) * TREAD); a[F - 1] = this.last - len[F - 1]; if (a[F - 1] < soon[n] - len[F - 1] - 1e-6 && soon[n] > this.last) return; a[0] = Math.max(a[0], this.first);
        for (let q = 0; q < 40; q++) for (let i = 1; i < F - 1; i++) a[i] = Math.max(l.slice(0, i + 1) && lowest(l, i), (a[i - 1] + len[i - 1] + a[i + 1] - len[i]) / 2); // the landings share the room
        let min = 1e9; for (let i = 1; i < F; i++) min = Math.min(min, a[i] - a[i - 1] - len[i - 1]); const even = Math.max(...l) - Math.min(...l), v = Math.min(min, 2.6) * 10 - even; if (!best || v > best.v) best = { v, l, a, min }; return; } for (let m = 6; m <= 16; m++) go([...sizes, m], left - m); };
    const lowest = (l, i) => { let c = 0; for (let k = 0; k < i; k++) c += l[k]; let s = -1e9; for (let k = 1; k <= l[i]; k++) s = Math.max(s, soon[c + k] - (k - 1) * TREAD); return s; };
    go([], n); this.flights = best.l.map((m, i) => ({ n: m, a: best.a[i], b: best.a[i] + (m - 1) * TREAD })); this.landing = best.min;
    this.r = this.flights.flatMap((f) => Array.from({ length: f.n }, (_, i) => f.a + i * TREAD)); // where every step goes down
    // the line over the noses of the steps, for walls and rails: [place on the axis, height]
    let y = this.top; this.line = [[this.first - 0.3, y]]; for (const f of this.flights) { this.line.push([f.a, y]); y -= f.n * h; this.line.push([f.b + TREAD, y]); } this.line.push([this.last + TREAD + 0.35, y]); this.bed = [this.line[0][0], this.line.at(-1)[0]];
  }
  at(u, s) { return [this.o[0] + this.ex * u - this.ez * s, this.o[1] + this.ez * u + this.ex * s]; }
  uv(x, z) { const a = x - this.o[0], b = z - this.o[1]; return [this.ex * a + this.ez * b, this.ex * b - this.ez * a]; }
  has(x, z, m = 0) { const [u, s] = this.uv(x, z); return Math.abs(u) < this.out + m && s > this.from - m && s < this.to + m; }
  over(s) { const l = this.line; let i = 0; while (i < l.length - 2 && s > l[i + 1][0]) i++; const [a, p] = l[i], [b, q] = l[i + 1]; return p + (q - p) * Math.max(0, Math.min(1, (s - a) / (b - a))); }
  // the height at a place on the axis; the two ends meet the street and the Boulevard
  y(u, s) {
    if (s < this.first) { const g = this.raw(u, s) + 0.03; return Math.max(g, g + (this.top - g) * smooth(this.from, this.first - 1.4, s)); }
    if (s > this.last + 0.4) { const g = this.raw(u, s) + 0.1; return Math.max(g, this.low + (g - this.low) * smooth(this.last + 0.4, this.to, s)); }
    let k = 0; for (const f of this.flights) { if (s < f.a) break; k += Math.min(f.n, Math.floor((s - f.a) / TREAD + 1e-9) + 1); } return this.top - k * this.h;
  }
  foot(x, z) { if (Math.abs(x - this.o[0]) > 40 || Math.abs(z - this.o[1]) > 40 || !this.has(x, z)) return null; return this.y(...this.uv(x, z)); }
  // the planted walls and the rail in the middle stop you. null: nothing in the way
  push(x, z, r) {
    if (Math.abs(x - this.o[0]) > 40 || Math.abs(z - this.o[1]) > 40) return null; let [u, s] = this.uv(x, z); const g = u < 0 ? -1 : 1, v = Math.abs(u), [a, b] = this.bed; let hit = false;
    if (v > this.half - r && v < this.out + r && s > a - r && s < b + r) { const l = [[v - this.half + r, 0], [s - a + r, 1], [b + r - s, 2]]; if (s > this.house) l.push([this.out + r - v, 3]); const k = l.sort((p, q) => p[0] - q[0])[0][1]; if (k === 0) u = g * (this.half - r); else if (k === 1) s = a - r; else if (k === 2) s = b + r; else u = g * (this.out + r); hit = true; }
    else for (const f of this.flights) { const p = f.a - 0.35, q = f.b + TREAD + 0.35, R = r + 0.03; if (v < R && s > p - r && s < q + r) { const l = [[R - v, 0], [s - p + r, 1], [q + r - s, 2]].sort((c, d) => c[0] - d[0])[0][1]; if (l === 0) u = g * R; else s = l === 1 ? p - r : q + r; hit = true; break; } }
    return hit ? this.at(u, s) : null;
  }
}
