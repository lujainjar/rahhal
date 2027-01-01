// Finds a real house wall for every shop of the places list and makes room for it: public/city/rooms.json (read by src/city/geo.js).
// node tools/shops-2-rooms.mjs work/        (work/ comes from shops-1-places.py). Do it again whenever the houses or streets in public/city change.
// node tools/shops-2-rooms.mjs repair      needs no work files: every room that still fits stays as it is, the others are fitted again near the same place, with the same kind of shop and only names that were checked before.
// node tools/shops-2-rooms.mjs check       only counts the rooms that do not fit their house any more
import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
const G = fileURLToPath(new URL('..', import.meta.url)), MODE = process.argv[2], FIX = MODE === 'repair' || MODE === 'check', IN = MODE + '/', OUT = G + 'public/city/rooms.json';
globalThis.fetch = async (u) => { if (u.endsWith('rooms.json')) return { json: async () => ({}) }; const b = fs.readFileSync(u); return { json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) }; };
const { Geo, inPoly } = await import(G + 'src/city/geo.js'), { roomOf, roomsOf, KINDS, into, out, floorAt, STEP, STEPW } = await import(G + 'src/city/rooms.js'), { ROOMS } = await import(G + 'src/city/roomlist.js'), { nameOf } = await import(G + 'src/shops/names.js');
const real = new Set(FIX ? [] : JSON.parse(fs.readFileSync(IN + 'real-names.json'))), places = FIX ? [] : JSON.parse(fs.readFileSync(IN + 'places.json'));
const geo = await new Geo(G + 'public/').open();
// remember where every house stands in its file
const raw = new Map(); for (const f of fs.readdirSync(G + 'public/city')) if (/^p_/.test(f)) for (const [k, r] of Object.entries(JSON.parse(fs.readFileSync(G + 'public/city/' + f)))) raw.set(k, r.buildings);
const where = new Map(); // house id -> [region, number]
for (const [k, list] of raw) { const [i, j] = k.split(',').map(Number), R = geo.meta.region; list.forEach((b, no) => { let x = 0, z = 0, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let q = 0; q < b[4].length; q += 2) { const X = (x += b[4][q]) / 10 + i * R, Z = (z += b[4][q + 1]) / 10 + j * R; x0 = Math.min(x0, X); x1 = Math.max(x1, X); z0 = Math.min(z0, Z); z1 = Math.max(z1, Z); } where.set((Math.round(((x0 + x1) / 2) * 10) * 7919 + Math.round(((z0 + z1) / 2) * 10) * 104729) | 0, [k, no]); }); await geo.region(i, j); }
// how deep a shop likes to be, and how many windows wide
const LIKE = { cars: [11, 4], cafe: [9.5, 3], food: [8.5, 3], grill: [7.5, 2], market: [9.5, 3], bakery: [8, 3], clothes: [8.5, 2], veg: [7, 2], barber: [7, 2], salon: [7.5, 2], laundry: [7, 2], books: [8, 2], hardware: [8, 2], pharmacy: [7, 2] };
// The ground before a door has no terrace steps (geo.doorAt), so a door must be there while its height is measured, as in the game. doorOff takes it away again
const spot = (r) => { const c = Math.cos(r.yaw), n = Math.sin(r.yaw), x = r.x + r.door * c, z = r.z - r.door * n; return [Math.floor((x + n * 3) / 16) * 100003 + Math.floor((z + c * 3) / 16), x, z]; };
const doorOff = (r) => { const [k, x, z] = spot(r), l = geo.doors.get(k), i = l?.findIndex((q) => Math.abs(q[0] - x) + Math.abs(q[1] - z) < 0.01) ?? -1; if (i >= 0) l.splice(i, 1); };
// points across a room, from wall to wall: the last one lies as close to its wall as the first
const across = (W, edge, step) => { const l = []; for (let u = edge; u < W - edge - 0.05; u += step) l.push(u); l.push(W - edge); return l; };
// what is wrong with a room in the house of today? The same rules as in fit() below
function wrong(b, r) {
  for (const q of across(r.w, 0.12, 0.4)) for (let v = 0.1; v <= r.d + 0.2; v += 0.4) if (!inPoly(b.p, ...out(r, q - r.w / 2, -v))) return 'sticks out of its house';
  for (const q of across(r.w, 0.2, 0.45)) for (let v = 0.35; v <= r.d - 0.1; v += 0.45) if (geo.inside(...out(r, q - r.w / 2, -v), b)) return 'another house in it';
  const y = floorAt(geo, r), g = (u, v) => geo.walkY(...out(r, u, v)) - y;
  if ([-1, 0, 1].some((u) => g(r.door + u * STEPW, STEP + 0.05) < -0.5) || Math.abs(g(r.door, 1.6)) > 0.45 || Math.abs(g(r.door, 2.6)) > 0.75) return 'door too high or too low';
  if (y + 3.45 > geo.floorOf(b).top - 0.05) return 'higher than its house';
  if (![0.3, 1, 1.8, 2.6].every((v) => !geo.inside(...out(r, r.door - 0.7, v)) && !geo.inside(...out(r, r.door + 0.7, v)))) return 'a house before the door';
  return geo.street(...out(r, r.door, 0.9)).d < 0.25 ? 'door on the road' : null;
}
// first the kinds there are few of, then the ones we are surest about
const FEW = ['cars', 'laundry', 'barber', 'butcher', 'juice', 'veg', 'optics', 'spices', 'shoes', 'perfume', 'bakery', 'gold', 'books', 'hardware']; places.sort((a, b) => FEW.includes(b[0]) - FEW.includes(a[0]) || b[3] - a[3]);
const made = new Map(), why = {}, no = (k) => { why[k] = (why[k] ?? 0) + 1; return null; }, near = new Map();
const over = (a, b) => { // two rooms in one house
  for (const [p, q] of [[a, b], [b, a]]) for (let u = 0; u <= 4; u++) for (let v = 0; v <= 4; v++) { const [x, z] = out(p, ((u / 4) - 0.5) * p.w, (-v / 4) * p.d), [s, t] = into(q, x, z); if (Math.abs(s) < q.w / 2 + 0.05 && t < 0.05 && t > -q.d - 0.3) return true; } return false; };
// is there a bus shelter here?
const stops = JSON.parse(fs.readFileSync(G + 'public/bus/stops.json')).filter((q) => q.kind === 'shelter');
const atStop = (x, z) => stops.some((q) => { const dx = x - q.x, dz = z - q.z; if (Math.abs(dx) + Math.abs(dz) > 6) return false; const c = Math.cos(q.t), s = Math.sin(q.t); return Math.abs(dx * c - dz * s) < 1.25 && Math.abs(dx * s + dz * c) < 2.5; });
// can somebody walk 7 m away from the door, past walls, terraces and other houses?
function reach(X, Z) {
  const c = 0.5, seen = new Set(['0,0']), q = [[0, 0]];
  while (q.length) { const [i, j] = q.pop(); if (Math.hypot(i, j) * c > 7) return true; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${i + a},${j + b}`; if (seen.has(k)) continue; seen.add(k); const x = X + (i + a) * c, z = Z + (j + b) * c, p = geo.push(x, z, 0.33); if (p && Math.hypot(p[0] - x, p[1] - z) > 0.12) continue; q.push([i + a, j + b]); } }
  return false;
}
function fit(b, a, kind, seed, px, pz) {
  const p = b.p, n = p.length, q = (a + 2) % n, L = Math.hypot(p[q] - p[a], p[q + 1] - p[a + 1]); if (L < 4.2) return no('short');
  const tx = (p[q] - p[a]) / L, tz = (p[q + 1] - p[a + 1]) / L, nx = tz, nz = -tx, mx = (p[a] + p[q]) / 2, mz = (p[a + 1] + p[q + 1]) / 2, near = geo.roadsAt(mx + nx * 2, mz + nz * 2).filter((k) => k.r.drive && !k.r.bridge);
  if (!near.some((k) => k.e < 9)) return no('no street'); if (geo.inside(mx + nx * 0.9, mz + nz * 0.9, b)) return no('shared wall');
  const c = Math.max(1, Math.floor(L / 3.3 + 0.5)), w = L / c, [D, wide] = LIKE[kind] ?? [7, 2], at = Math.max(0, Math.min(c - 1, Math.floor(((px - p[a]) * tx + (pz - p[a + 1]) * tz) / w))), F = geo.floorOf(b), had = [...roomsOf(b), ...(made.get(b) ?? [])];
  for (let m = Math.min(wide, c); m > 0; m--) {
    if (kind === 'cars' ? m * w < 6.4 || m * w > 13.5 : m * w < 4.5 || m * w > 11) continue;
    const starts = []; for (let k = 0; k + m <= c; k++) starts.push(k); starts.sort((u, v) => Math.abs(u + m / 2 - at - 0.5) - Math.abs(v + m / 2 - at - 0.5));
    for (const k0 of starts.slice(0, 5)) for (const d of (kind === 'cars' ? [11, 10, 9, 8.4] : [D, D - 1, D - 2, 5.5]).filter((d, i, l) => d >= 5.5 && l.indexOf(d) === i)) {
      const W = m * w; let ok = true;
      for (const u of across(W, 0.12, 0.4)) { if (!ok) break; for (let v = 0.1; v <= d + 0.2; v += 0.4) if (!inPoly(p, p[a] + tx * (k0 * w + u) - nx * v, p[a + 1] + tz * (k0 * w + u) - nz * v)) { ok = false; break; } }
      for (const u of across(W, 0.2, 0.45)) { if (!ok) break; for (let v = 0.35; v <= d - 0.1; v += 0.45) if (geo.inside(p[a] + tx * (k0 * w + u) - nx * v, p[a + 1] + tz * (k0 * w + u) - nz * v, b)) { ok = false; break; } } // another house stands in this one
      if (!ok) continue;
      const side = [0.5, -0.5, 0.25, -0.25, 0]; for (let j = 0; j < 5; j++) {
        const door = Math.round(side[(j + seed) % 5] * (W - 2.4) * 10) / 10, r = roomOf(b, a, k0, k0 + m, d, door, kind, seed); if (had.some((o) => over(o, r))) break;
        geo.doorAt(r); if (!good(r)) { doorOff(r); continue; } return r;
        function good(r) {
        const y = floorAt(geo, r), g = (u, v) => geo.walkY(...out(r, u, v)) - y;
        let hi = -9, lo = 9; for (let u = 0; u <= 6; u++) { const e = g(((u / 6) - 0.5) * W, 0.6); hi = Math.max(hi, e); lo = Math.min(lo, e); }
        if (hi > 0.45 || lo < -2.2) return false; // too steep for one level floor
        if ([-1, 0, 1].some((u) => g(door + u * STEPW, STEP + 0.05) < -0.5) || Math.abs(g(door, 1.6)) > 0.45 || Math.abs(g(door, 2.6)) > 0.75) return false; // one step up, no more
        if (y + 3.45 > F.top - 0.25) return false;
        const free = (v) => !geo.inside(...out(r, door - 0.7, v)) && !geo.inside(...out(r, door + 0.7, v)); if (![0.3, 1, 1.8, 2.6].every(free)) return false;
        const s = geo.street(...out(r, door, 0.9)); if (s.d < 0.25) return false; // the door would open on the road
        if (geo.lights?.near(r.x, r.z, 14).some((l) => { if (!l.pole) return false; const [s, t] = into(r, l.pole.x, l.pole.z); return t < 1.6 && t > -d && Math.abs(s - door) < 1.1; })) { why['traffic light in the door'] = (why['traffic light in the door'] ?? 0) + 1; return false; }
        if ([0.4, 1, 1.7, 2.4].some((v) => geo.pad(...out(r, door, v), 0.4))) { why['gas station wall in the door'] = (why['gas station wall in the door'] ?? 0) + 1; return false; }
        if ([0.4, 1, 1.7, 2.4].some((v) => atStop(...out(r, door, v)))) { why['behind a bus stop'] = (why['behind a bus stop'] ?? 0) + 1; return false; }
        if (!reach(...out(r, door, 0.75))) { why['closed in'] = (why['closed in'] ?? 0) + 1; return false; }
        return true;
        }
      }
    }
  }
  return no('no space');
}
let skip = 0; const SAFE = new Map(), names = (kind, seed) => { const l = SAFE.get(kind); return l?.length ? l[seed % l.length] : seed; }; // repair: only numbers whose names were checked against the real ones
if (FIX) {
  const now = JSON.parse(fs.readFileSync(OUT)), bad = {}; let kept = 0; for (const l of Object.values(now)) for (const e of l) { const k = KINDS[e[6]]; SAFE.has(k) ? SAFE.get(k).push(e[7]) : SAFE.set(k, [e[7]]); }
  const all = [];
  for (const [key, l] of Object.entries(now)) {
    const houses = (await geo.regions.get(key))?.buildings ?? [], byId = new Map(houses.map((b) => [b.id, b])), at = new Map(); for (const [id, [k, no]] of where) if (k === key && byId.has(id)) at.set(no, byId.get(id));
    for (const [no, a, k0, k1, d, door, kind, seed] of l) {
      const b = at.get(no); if (!b || b.style >= 4) { bad['the house is gone'] = (bad['the house is gone'] ?? 0) + 1; continue; }
      const r = roomOf(b, a, k0, k1, d / 10, door / 10, KINDS[kind], seed); geo.doorAt(r); all.push([b, r]);
    }
  }
  { let again = true, list = all; while (again) { again = false; const next = []; // a door that goes changes the ground for its neighbours: look again until nothing changes
    for (const [b, r] of list) { delete r.floor; const w = wrong(b, r); if (!w) next.push([b, r]); else { again = true; bad[w] = (bad[w] ?? 0) + 1; if (MODE !== 'check') doorOff(r); places.push([r.kind, r.x, r.z, 1, r.seed]); } } list = next; if (MODE === 'check') break; }
    for (const [b, r] of list) { made.has(b) ? made.get(b).push(r) : made.set(b, [r]); kept++; }
  }
  console.log('rooms that fit', kept, 'that do not', bad); if (MODE === 'check') process.exit(places.length ? 1 : 0);
}
for (const [kind, x, z, , old] of places) {
  const l = new Map(); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const b of geo.buildingsAt(x + i * 16, z + j * 16)) l.set(b, 1);
  const walls = []; for (const b of l.keys()) if (b.style !== undefined && b.style < 4) for (let a = 0, p = b.p, n = p.length; a < n; a += 2) { const q = (a + 2) % n, dx = p[q] - p[a], dz = p[q + 1] - p[a + 1], t = Math.max(0, Math.min(1, ((x - p[a]) * dx + (z - p[a + 1]) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(x - p[a] - dx * t, z - p[a + 1] - dz * t); if (d < 22) walls.push([d - (b.shop ? 5 : 0), b, a]); }
  walls.sort((u, v) => u[0] - v[0]);
  let r = null, seed = old ?? Math.abs(Math.round(x * 13) ^ Math.round(z * 29)) % 4000;
  // never the name of a real shop, and not the same name as a neighbour
  const taken = near.get(Math.round(x / 150) + ',' + Math.round(z / 150)) ?? near.set(Math.round(x / 150) + ',' + Math.round(z / 150), new Set()).get(Math.round(x / 150) + ',' + Math.round(z / 150));
  for (let k = 0; k < 40; k++, seed = FIX ? names(kind, seed + k * 37 + 1) : seed + 1) { const [ar, en] = nameOf(kind, seed); if (![ar, en].some((q) => real.has(q.toLowerCase())) && !taken.has(ar)) break; }
  for (const [, b, a] of walls.slice(0, 14)) if ((r = fit(b, a, kind, seed, x, z))) { made.has(b) ? made.get(b).push(r) : made.set(b, [r]); taken.add(nameOf(kind, seed)[0]); break; }
  if (!r) skip++;
}
// Every other shop front in a street gets a room as well, so that a shop you see is a shop you can walk into. These are not from the map: the kind and the name are made up.
const MIX = Object.entries({ market: 14, food: 12, cafe: 9, veg: 9, juice: 7, bakery: 7, sweets: 6, grill: 6, clothes: 7, phones: 4, pharmacy: 4, barber: 4, spices: 4, hardware: 4, butcher: 3, books: 3, shoes: 3, gifts: 3, laundry: 3, salon: 2, perfume: 2, optics: 2, gold: 1 }), ALL = MIX.reduce((t, [, n]) => t + n, 0);
let bays = 0, open = 0, added = 0; const nearBays = [0, 0];
for (const [key] of raw) for (const b of (await geo.regions.get(key))?.buildings ?? []) if (b.shop && b.style < 4) for (let a = 0, p = b.p, n = p.length; a < n; a += 2) {
  const q = (a + 2) % n, L = Math.hypot(p[q] - p[a], p[q + 1] - p[a + 1]); if (L < 2.6) continue; const tx = (p[q] - p[a]) / L, tz = (p[q + 1] - p[a + 1]) / L, mx = (p[a] + p[q]) / 2, mz = (p[a + 1] + p[q + 1]) / 2;
  if (!geo.roadsAt(mx + tz * 2, mz - tx * 2).some((k) => k.r.drive && k.e < 9) || geo.inside(mx + tz * 0.9, mz - tx * 0.9, b)) continue;
  const c = Math.max(1, Math.floor(L / 3.3 + 0.5)), w = L / c, busy = new Set(), mark = (r) => { if (r.a === a) for (let k = r.k0; k < r.k1; k++) busy.add(k); }; [...roomsOf(b), ...(made.get(b) ?? [])].forEach(mark);
  for (let k = 0; k < c; k++) { if (busy.has(k)) continue; const x = p[a] + tx * (k + 0.9) * w, z = p[a + 1] + tz * (k + 0.9) * w; let seed = Math.abs(Math.round(x * 13) ^ Math.round(z * 29)) % 4000, t = (seed * 7919) % ALL, kind = MIX.find(([, n]) => (t -= n) < 0)[0]; if (FIX) seed = names(kind, seed);
    if (!FIX) for (let i = 0; i < 40; i++, seed++) if (!nameOf(kind, seed).some((q) => real.has(q.toLowerCase()))) break;
    const r = fit(b, a, kind, seed, x, z) ?? (kind !== 'veg' ? fit(b, a, 'veg', FIX ? names('veg', seed) : seed, x, z) : null); if (r) { made.has(b) ? made.get(b).push(r) : made.set(b, [r]); mark(r); added++; } }
  bays += c; open += busy.size; if (Math.hypot(mx + 88, mz - 64) < 500) { nearBays[0] += c; nearBays[1] += busy.size; }
}
console.log('shop windows in the streets', bays, 'of them in a walk-in shop', open, 'round Rainbow Street', nearBays, 'rooms added', added);
const file = {}, count = {}; let N = 0;
for (const [b, l] of made) { const w = where.get(b.id); if (!w) { console.log('lost', b.id); continue; } for (const r of l) { (file[w[0]] ??= []).push([w[1], r.a, r.k0, r.k1, Math.round(r.d * 10), Math.round(r.door * 10), KINDS.indexOf(r.kind), r.seed]); count[r.kind] = (count[r.kind] ?? 0) + 1; N++; } }
fs.writeFileSync(OUT, JSON.stringify(file)); console.log(N, 'shops; no wall found for', skip, count, why, (fs.statSync(OUT).size / 1024).toFixed(0) + ' KB');
