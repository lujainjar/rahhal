// Finds a level yard beside a real street for every gas station of the places list: public/city/fuel.json (read by src/city/geo.js).
// node tools/fuel-2-pads.mjs work/        (work/fuel-places.json comes from fuel-1-places.py). Do it again whenever the streets, houses or heights in public/city change,
// after tools/lights.mjs (yards keep clear of its poles), and then tools/shops-2-rooms.mjs, because houses that stand in a yard are left out.
import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
const G = fileURLToPath(new URL('..', import.meta.url)), IN = process.argv[2] + '/', OUT = G + 'public/city/fuel.json';
globalThis.fetch = async (u) => { if (u.endsWith('fuel.json')) return { json: async () => [] }; const b = fs.readFileSync(u); return { json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
const { Geo, padHits } = await import(G + 'src/city/geo.js'), { SIZES } = await import(G + 'src/fuel/brands.js'), { siteAt } = await import(G + 'src/city/sites.js');
const geo = await new Geo(G + 'public/').open(), stops = [...JSON.parse(fs.readFileSync(G + 'public/bus/stops.json')), ...(geo.lights?.arms ?? []).filter((a) => a.pole).map((a) => a.pole)], places = JSON.parse(fs.readFileSync(IN + 'fuel-places.json')), made = [], lost = [];
const big = (r) => r.drive && !r.bridge && !/service|unknown|pedestrian|living_street/.test(r.c), area = (p) => { let a = 0; for (let i = 0, n = p.length; i < n; i += 2) { const j = (i + 2) % n; a += p[i] * p[j + 1] - p[j] * p[i + 1]; } return Math.abs(a / 2); };
for (const [X, Z, , who] of places) {
  await geo.need(X - 300, Z - 300, X + 300, Z + 300);
  const segs = new Set(); for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) for (const q of geo.roadsAt(X + i * 25, Z + j * 25)) if (big(q.r)) segs.add(q.s);
  const near = new Set(); for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) for (const b of geo.buildingsAt(X + i * 30, Z + j * 30)) near.add(b); const houses = [...near].map((b) => [b, area(b.p)]);
  let best = null;
  for (const s of segs) {
    const L = Math.hypot(s.bx - s.ax, s.bz - s.az); if (L < 0.5) continue; const tx = (s.bx - s.ax) / L, tz = (s.bz - s.az) / L;
    for (let k = 0; k <= L; k += 3) for (const e of [1, -1]) {
      const nx = -tz * e, nz = tx * e, x = s.ax + tx * k + (nx * s.r.w) / 2, z = s.az + tz * k + (nz * s.r.w) / 2, yaw = Math.atan2(-nx, -nz), si = Math.sin(yaw), co = Math.cos(yaw), P = (a, b) => [x + a * co + b * si, z - a * si + b * co];
      SIZES.forEach((S, size) => {
        const W = S.w / 2, a0 = (X - x) * co - (Z - z) * si, b0 = (X - x) * si + (Z - z) * co, far = Math.hypot(Math.max(0, Math.abs(a0) - W), Math.max(0, b0, -S.d - b0));
        let cost = far + size * 7; if (far > 130 || (best && cost >= best.cost)) return; // not better than what we have
        // the street in front has to be straight, and no other street may cross the yard
        const Y = []; for (let i = 0; i <= 8; i++) { const [u, v] = P((i / 8 - 0.5) * S.w, 0); let d = null; for (const q of geo.roadsAt(u, v)) if (big(q.r) && (!d || q.e < d.e)) d = q; if (!d || Math.abs(d.e) > 1.3) return; Y.push(geo.hill(d.x, d.z)); }
        for (let a = -W; a <= W + 0.1; a += W / 8) for (let b = -1.8; b >= -S.d - 0.5; b -= 2.2) { const [u, v] = P(a, b); if (siteAt(u, v, 14)) return; for (const q of geo.roadsAt(u, v)) { if (q.r.bridge ? q.e < 1.5 : big(q.r) ? q.e < 0.3 : q.r.c === 'steps' && q.e < 0) return; if (!big(q.r) && q.e < 0) cost += 0.04; } }
        const m = Math.max(...Y.slice(1).map((y, i) => Math.abs(y - Y[i]))) / (S.w / 8); if (m > 0.13) return; cost += m * 60;
        for (const a of [-W, 0, W]) { const [u, v] = P(a, -S.d), y = Y[Math.round((a / S.w + 0.5) * 8)]; cost += Math.max(0, Math.abs(geo.hill(u, v) - y) - 1) * 5; }
        for (const q of stops) { const dx = q.x - x, dz = q.z - z; if (Math.abs(dx) + Math.abs(dz) < 70 && Math.abs(dx * co - dz * si) < W + 2.5 && dx * si + dz * co < 3 && dx * si + dz * co > -S.d - 2) return; }
        for (const o of made) if (Math.hypot(o[0] - x, o[1] - z) < 55) return;
        if (best && cost >= best.cost) return;
        const q = { x, z, s: si, c: co, w: S.w, d: S.d }, R = Math.hypot(W, S.d) + 1; let gone = 0;
        for (const [b, A] of houses) if (b.x1 > x - R && b.x0 < x + R && b.z1 > z - R && b.z0 < z + R && padHits(q, b.p)) { if (b.floors > 4 || A > 1100 || b.rank > 0 && b.style === 5) return; cost += 1.5 + A / 60 + Math.max(0, b.floors - 1) * 5; gone++; if (cost >= (best?.cost ?? 1e9)) return; }
        best = { cost, far, size, gone, at: [+x.toFixed(2), +z.toFixed(2), +yaw.toFixed(4), size, who === 9 ? 4 + (Math.abs(Math.round(X + Z)) % 2) : who, Math.round(X), Math.round(Z)] };
      });
    }
  }
  if (best) { made.push(best.at); (lost.ok ??= []).push(best); } else lost.push([X, Z]);
}
fs.writeFileSync(OUT, JSON.stringify(made)); const f = lost.ok.map((b) => b.far).sort((a, b) => a - b), at = (q) => f[Math.floor(q * (f.length - 1))].toFixed(0);
console.log(made.length, 'of', places.length, 'stations. Yard to the real point, metres: half', at(0.5), ', 90%', at(0.9), ', most', at(1), '. Sizes', [0, 1, 2].map((s) => lost.ok.filter((b) => b.size === s).length), 'houses taken out', lost.ok.reduce((a, b) => a + b.gone, 0), '. No place for', JSON.stringify([...lost]));
