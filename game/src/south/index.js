// Petra, Wadi Rum and the Dead Sea. world.south.travel.go('petra' | 'rum' | 'sea' | 'amman', { at }) takes you there, with the loading screen. What is where: plan.js and docs/SOUTH.md
// Nothing of this is loaded before somebody goes there, and only one of the three places is kept in memory.
import * as T from 'three';
import { Land, PLACES, unpack } from './plan.js';
import { Gorge } from './gorge.js';
import { earthen } from './look.js';
import { makeGround, slopes } from './ground.js';
import { makeSiq } from './siq.js';
import { makeTreasury } from './treasury.js';
import { makeCandles } from './candles.js';
import { makeFolk } from './folk.js';
import * as petra from './petra.js';
import * as rum from './rum.js';
import * as deadsea from './sea.js';
import * as aqaba from './aqaba.js';
import * as jerash from './jerash.js';
import { makeFloat, makeBathers } from './float.js';
import { makeSwim } from './swim.js';
import { hud } from '../ui/hud.js';
import { makeAnimals, herd } from './animals.js';
import { makeQuests, listQuests } from './quests.js';
import { spotsOf } from './spots.js';
import { makeTravel } from './travel.js';

const bytes = async (r) => new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
const rest = () => new Promise((r) => setTimeout(r, 0));

// the water channel of the Nabataeans along one wall of the Siq: a trough cut in the rock, at the height of a child, with a little water in it
function channel(G, stone) {
  const q = G.walls[1].filter((p) => p.s > 84 && p.s < 300), g = new T.Group(), strip = (prof) => { const P = [], C = [], I = [], n = prof.length; q.forEach((p, i) => { const y = G.y(p.s), e = 0.03 * Math.sin(p.s * 1.7) + 0.02 * Math.sin(p.s * 4.3); for (const [o, h] of prof) { P.push(p.x + p.nx * (o + (o > 0.2 ? e : 0)), y + h + (h > 0.1 && o > 0.2 ? e * 0.6 : 0), p.z + p.nz * (o + (o > 0.2 ? e : 0))); C.push(0.5, 0.48, 0.47); } if (i) for (let k = 0; k + 1 < n; k++) { const a = (i - 1) * n + k, b = a + n; I.push(a, b, a + 1, a + 1, b, b + 1); } }); const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(P, 3)); b.setAttribute('color', new T.Float32BufferAttribute(C, 3)); b.setIndex(I); b.computeVertexNormals(); return b; };
  const both = (m) => { const c = m; c.side = T.DoubleSide; return c; }, rock = new T.Mesh(strip([[-0.6, 0.66], [0.06, 0.66], [0.27, 0.66], [0.3, 0.78], [0.4, 0.8], [0.45, 0.72], [0.47, 0.3], [0.54, -0.2]]), both(stone)), water = new T.Mesh(strip([[-0.3, 0.73], [0.3, 0.73]]), new T.MeshStandardMaterial({ color: '#16302f', roughness: 0.42, metalness: 0, side: T.DoubleSide })); rock.castShadow = rock.receiveShadow = water.receiveShadow = true; g.add(rock, water); return g;
}
export function makeSouth(w) {
  const { scene, geo, low } = w, base = `${w.base}south/`; let now = null, busy = false;
  const file = async (f) => { const r = await fetch(base + f); if (!r.ok) throw new Error(`${f} ${r.status}`); return r; };
  const pic = (f, srgb, tile) => new Promise((ok, no) => new T.TextureLoader().load(base + f, (t) => { if (srgb) t.colorSpace = T.SRGBColorSpace; if (tile) { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = low ? 4 : 12; } t.flipY = false; t.needsUpdate = true; ok(t); }, undefined, () => no(new Error(f))));

  /* ---------- building one place ---------- */
  async function build(name, tell) {
    tell(0.05); const D = await (await file(`${name}.json`)).json(); tell(0.1);
    const [H, rock, sand, col, mask] = await Promise.all([file(`${name}.bin`).then(bytes), pic(`rock-${name}.webp`, false, true), pic(`sand-${name}.webp`, false, true), pic(`${name}.webp`, true), pic(`${name}-m.webp`, false)]); tell(0.45);
    const land = new Land(name, D, unpack(H, D)), M = { petra, rum, sea: deadsea, aqaba, jerash }[name]; { const [x, z, , r] = PLACES[name].stop; land.flat.push({ x, z, r, soft: 18, y: land.bare(x, z) }); } await rest(); let gorge = name === 'petra' ? new Gorge(D.siq, land) : null; const shaped = M.prepare(land, gorge, D); gorge ??= shaped.khazali ?? null; await rest(); tell(0.55);
    const W = (D.px ?? D.nx) * 10, L = (D.pz ?? D.nz) * 10, tex = { sea: D.sea, rock, sand, col, mask, nor: slopes(land), box: new T.Vector4(D.x0, D.z0, 1 / W, 1 / L) }, g = new T.Group(), at = PLACES[name], mats = []; g.position.set(at.x, 0, at.z); g.updateMatrixWorld(true);
    const mat = (what) => { const m = earthen(name, what, tex, low); mats.push(m); return m; };
    const ground = makeGround({ land, gorge, mat: mat('land'), low }); g.add(ground.group); await rest(); tell(0.65);
    const P = { name, mats, D, land, gorge, group: g, at, ground, tex, mat, parts: [], free() { for (const p of P.parts) p.free?.(); ground.free(); for (const m of mats) m.dispose(); for (const t of Object.values(tex)) t?.dispose?.(); g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); g.removeFromParent(); } };
    if (name === 'petra') { const candles = (P.candles = makeCandles({ gorge, low })); g.add(candles.group); P.parts.push({ free: candles.free }); const siq = makeSiq({ gorge, glow: candles.glow, wall: mat('wall'), floor: mat('floor'), low }); g.add(siq.group); P.parts.push(siq); g.add(channel(gorge, mat('cut'))); await rest(); tell(0.85); const t = makeTreasury({ mat: mat('cut'), y: gorge.plaza, low }); g.add(t); }
    let more = null; if (M) { more = M.build({ S: shaped, land, gorge, mat, low, w, D, place: P }); g.add(more.group); P.parts.push(more); P.sites = shaped; P.decks = more.decks; await rest(); }
    const [sx, sz, sy, r] = at.stop; P.stop = S.travel.stopFor(P, sx, sz, sy); g.add(P.stop.group); P.solid = [P.stop.push, ...(more?.solid ?? [])]; void r; P.parts.push({ free: () => P.stop.free() });
    tell(0.9); return P;
  }

  /* ---------- the ground for feet, cameras and everybody who asks ---------- */
  const mine = (x, z) => now && now.land.inside(x - now.at.x, z - now.at.z, 5);
  const foot = (x, z) => { const a = x - now.at.x, b = z - now.at.z; for (const f of now.decks ?? []) { const y = f(a, b); if (y !== null) return y; } return now.gorge?.foot(a, b) ?? now.land.foot(a, b); };
  const S = {
    get name() { return now?.name ?? null; }, get place() { return now; }, get busy() { return busy; }, get spot() { if (!now?.spots) return null; const [a, b] = S.local(w.pos.x, w.pos.z); let s = null, m = 1; for (const q of now.spots) { const d = Math.hypot(q[0] - a, q[1] - b) / q[2]; if (d < m) { m = d; s = q[3]; } } return s; }, foot: (x, z) => (mine(x, z) ? foot(x, z) : null),
    local: (x, z) => [x - now.at.x, z - now.at.z], world: (x, z) => [x + now.at.x, z + now.at.z],
    // names of the places people can start at: local metres and the way you look
    start(name, P = now) { const p = P.D.points, g = P.gorge; if (P.sites?.starts) { const o = P.sites.starts(); return { ...o, stop: P.stop.out }[name] ?? P.stop.out; } if (P.name === 'aqaba') { const o = P.sites; return { stop: P.stop.out, corniche: [58, -112, -2.6], marina: [78, 300, -1.4], market: [84, -151, 1.45], beach: [o.edge(-380) + 12, -380, -1.5], pier: [-40, -248, -1.57], flag: [34, -40, -1.9], top: [300, -172, -1.67] }[name] ?? P.stop.out; } if (P.name === 'sea') { const o = P.sites; return { stop: P.stop.out, beach: [21, 3, -1.45], mud: [22.5, 50, -1.35], salt: [17, -84, -2.6], poles: [25, 92, 1.2], pier: [-20, 6, -1.57], hill: [o.poles[3].x - 4, o.poles[3].z + 2, -1.5] }[name] ?? P.stop.out; } if (P.name === 'rum') return { stop: P.stop.out, centre: [p.centre[0], p.centre[1], Math.PI], khazali: [124, 5935, Math.PI * 1.02 - Math.PI], tents: [-15, 3111, -0.87 + Math.PI], domes: [1158, 5524, 0.55], spring: [-1030, 1676, -1.5], little: [...P.sites.arches.little.view, P.sites.arches.little.yaw + Math.PI], fruth: [...P.sites.arches.fruth.view, P.sites.arches.fruth.yaw + Math.PI], burdah: [6480, 11290, 0.9] }[name] ?? P.stop.out; const on = (s) => { const i = g.S.findIndex((v) => v >= s), [x, z] = g.line[i], [a, b] = g.dir[i]; return [x, z, Math.atan2(a, b)]; }; return { stop: P.stop.out, gate: on(4), siq: on(420), mouth: on(g.exit - 14), treasury: [22, -9, Math.atan2(-25, 9)], facades: on(g.exit + 190), qasr: [p.qasr[0] + 30, p.qasr[1] - 24, 2.2] }[name] ?? on(4); },
  };
  function enter(P) {
    now = P; scene.add(P.group); const hill = geo.hill, raised = geo.raised, push = geo.push, own = Object.hasOwn(geo, 'push'), ownHill = Object.hasOwn(geo, 'hill');
    geo.hill = (x, z) => (mine(x, z) ? now.land.bare(x - now.at.x, z - now.at.z) : hill.call(geo, x, z));
    geo.raised = (x, z) => (mine(x, z) ? foot(x, z) : raised?.(x, z) ?? null);
    geo.push = (x, z, r, solid) => {
      if (!mine(x, z)) return push.call(geo, x, z, r, solid); let a = x - now.at.x, b = z - now.at.z; if (now.gorge) { [a, b] = now.gorge.push(a, b, r); const o = now.name === 'petra' ? now.gorge.near(a, b) : null; if (o && o.side === 1 && o.p.s > 84 && o.p.s < 300 && o.d < 0.5 + r) { const k = 0.5 + r - o.d; a += o.p.nx * k; b += o.p.nz * k; } } // not through the water channel
      for (const q of now.solid ?? []) [a, b] = q(a, b, r);
      if (!now.gorge?.near(a, b) && !now.land.trailAt(a, b) && !now.decks?.some((f) => f(a, b) !== null)) { const [u, v] = now.land.steep(a, b), s = Math.hypot(u, v), k = Math.min(0.14, Math.max(0, s - 0.95) * 0.12); if (k > 0) { a -= (u / s) * k; b -= (v / s) * k; } } // too steep to stand on: you slide down again
      return [a + now.at.x, b + now.at.z];
    };
    P.undo = () => { if (ownHill) geo.hill = hill; else delete geo.hill; geo.raised = raised; if (own) geo.push = push; else delete geo.push; };
    if (!w.southTest?.empty) { const folk = (P.folk = makeFolk(w, S, P, low, file)); P.parts.push(folk); P.solid.push(folk.solid); if (P.name === 'aqaba') { P.parts.push((P.swim = makeSwim(w, S, P))); const b = makeBathers(w, S, P, folk, low); P.bathers = b; P.parts.push(b); } if (P.name === 'sea') { const b = makeBathers(w, S, P, folk, low); P.bathers = b; P.parts.push((P.swim = makeFloat(w, S, P)), b); P.solid.push(b.solid); } P.parts.push((P.quests = makeQuests(w, S, P, folk, file))); makeAnimals(herd(P), (x, z) => foot(x + P.at.x, z + P.at.z), low, file).then((a) => { P.animals = a; if (now !== P) return a.free(); P.group.add(a.group); P.solid.push(a.push); P.parts.push({ update: (x, z, dt = 0) => a.update(dt), free: a.free }); }).catch((e) => console.warn('animals', e)); }
    w.far = { near: P.at.fog[0] * (low ? 0.8 : 1), far: P.at.fog[1] * (low ? 0.8 : 1), hill: (x, z) => foot(x, z), ground: (x, z) => (now?.decks?.some((f) => f(x - now.at.x, z - now.at.z) !== null) ? 'stone' : 'earth'), inside: (x, z) => mine(x, z), leave, route: (a, b) => way(a, b) };
    // the small map: the paths and the sights
    P.spots = spotsOf(P); const line = (L, wide) => ({ pts: L.map(([x, z]) => [x + P.at.x, z + P.at.z]), wide }); P.lines = [...(P.gorge ? [line(P.gorge.line, 5)] : []), ...P.land.trails.map((t) => line(t.P, t.wide * 2)), ...(P.sites?.tracks ?? []).map((t) => line(t.P, 6))]; if (P.name === 'rum') P.lines.push(line(P.sites.khazali.line, 3));
    geo.lines = P.lines; P.spots.forEach(([x, z, , , pin], i) => pin !== 0 && hud.blip(`south-${i}`, { x: x + P.at.x, z: z + P.at.z, color: '#ff9d5c', icon: 'star' }));
    document.body.classList.add('south');
  }
  // the way for the yellow path: a net of the gorges, the paths and the tracks. From the nearest point of it to the one nearest to the goal
  function net() {
    if (now.net) return now.net; const N = [], add = (L) => { let p = -1; for (const [x, z] of L) { const k = N.length; N.push({ x, z, to: [] }); if (p >= 0) { const d = Math.hypot(N[p].x - x, N[p].z - z); N[p].to.push([k, d]); N[k].to.push([p, d]); } p = k; } }, thin = (L, n) => L.filter((_, i) => i % n === 0 || i === L.length - 1);
    if (now.gorge) add(thin(now.gorge.line, 3)); for (const t of now.land.trails) add(thin(t.P, 3)); for (const t of now.sites?.tracks ?? []) add(t.P);
    const B = new Map(), key = (a, b) => `${a},${b}`, R = 26; N.forEach((n, i) => { const k = key(Math.floor(n.x / R), Math.floor(n.z / R)); if (!B.has(k)) B.set(k, []); B.get(k).push(i); });
    N.forEach((n, i) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const j of B.get(key(Math.floor(n.x / R) + a, Math.floor(n.z / R) + b)) ?? []) { if (j <= i + 1) continue; const d = Math.hypot(N[j].x - n.x, N[j].z - n.z); if (d < R) { n.to.push([j, d * 1.6 + 2]); N[j].to.push([i, d * 1.6 + 2]); } } }); return (now.net = N);
  }
  function way(a, b) {
    const N = net(), A = S.local(...a), B = S.local(...b), at = (p) => { let m = 1e9, k = -1; N.forEach((n, i) => { const d = Math.hypot(n.x - p[0], n.z - p[1]); if (d < m) { m = d; k = i; } }); return [k, m]; }, [i, di] = at(A), [j, dj] = at(B), straight = Math.hypot(A[0] - B[0], A[1] - B[1]); if (i < 0 || straight < 25 || di + dj > straight) return [a, b];
    const D = new Float64Array(N.length).fill(1e12), from = new Int32Array(N.length).fill(-1), heap = [[0, i]]; D[i] = 0; const up = (k) => { while (k) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; } }, pop = () => { const t = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; let k = 0; for (;;) { const l = 2 * k + 1; if (l >= heap.length) break; const c = l + 1 < heap.length && heap[l + 1][0] < heap[l][0] ? l + 1 : l; if (heap[c][0] >= heap[k][0]) break; [heap[c], heap[k]] = [heap[k], heap[c]]; k = c; } } return t; };
    while (heap.length) { const [d, k] = pop(); if (k === j) break; if (d > D[k]) continue; for (const [q, e] of N[k].to) if (d + e < D[q]) { D[q] = d + e; from[q] = k; heap.push([D[q], q]); up(heap.length - 1); } }
    if (D[j] > 1e11) return [a, b]; const l = [b]; for (let k = j; k >= 0; k = from[k]) l.push(S.world(N[k].x, N[k].z)); l.push(a); return l.reverse();
  }
  function leave() { if (!now) return; geo.lines = null; if (w.sound) w.sound.wild = null; now.spots.forEach((_, i) => hud.blip(`south-${i}`, null)); now.undo(); now.free(); now = null; w.far = null; document.body.classList.remove('south'); }
  S.to = async (name, start, tell = () => {}) => { // the journey itself, without the screen
    if (busy) return false; busy = true; now?.swim?.stop();
    try {
      if (name === 'amman') { leave(); tell(0.6); const [x, z, f] = start; await w.go(x, z, f); tell(1); return true; }
      if (now?.name !== name) { const P = await build(name, tell); leave(); enter(P); }
      const [a, b, f] = Array.isArray(start) ? start : S.start(start); now.ground.update(a, b, true); tell(0.96); await w.go(a + now.at.x, b + now.at.z, f); w.look(f, 0.08, 3.6); w.city.changed = true; tell(1); return true;
    } finally { busy = false; }
  };
  w.tick.push((dt) => { if (!now) return; const dark = Math.min(1, Math.max(0, (2 - w.sun.intensity) / 1.1)), fire = now.candles?.update(w.pos.x - now.at.x, w.pos.z - now.at.z, dark, dt) ?? 0; now.mats.forEach((m, i) => { m.userData.U.moon.value = 1 + (i ? 0.5 : 1.9) * dark; m.userData.U.fire.value = fire; }); const o = w.flying ? w.fp : w.pos, a = o.x - now.at.x, b = o.z - now.at.z; now.ground.update(a, b); if (w.sound) { const q = (w.sound.wild ??= { beasts: [] }), deep = now.gorge?.near(a, b) ? 1 : 0; q.deep = (q.deep ?? 0) + (deep - (q.deep ?? 0)) * Math.min(1, dt); q.sand = now.name === 'rum' ? 1 : 0; q.sea = now.D.sea === undefined ? 0 : Math.min(1, Math.max(0, 1 - (now.land.foot(a, b) - now.D.sea - 0.4) / 5)); q.beach = now.name === 'sea' ? Math.max(0, 1 - Math.hypot(a - 14, b - 4) / 110) : now.crowd?.(a, b) ?? 0; if (now.animals && q.of !== now.animals) { q.of = now.animals; q.beasts = now.animals.beasts.map(([k, x, h, z]) => [k, x + now.at.x, h, z + now.at.z]); } } for (const p of now.parts) p.update?.(a, b, dt, dark); });
  w.tick.push(() => { const c = now && w.ride ? w.drive?.car : null; if (!c) return; const a = c.x - now.at.x, b = c.z - now.at.z; let [x, z] = [a, b]; for (const f of now.solid ?? []) [x, z] = f(x, z, 1.1); const d = Math.hypot(x - a, z - b); if (d > 0.01) { c.x = x + now.at.x; c.z = z + now.at.z; const n = [(x - a) / d, (z - b) / d], v = c.vx * n[0] + c.vz * n[1]; if (v < 0) { c.vx -= v * n[0] * 1.2; c.vz -= v * n[1] * 1.2; } } });
  S.travel = makeTravel(w, S); listQuests(S, w); return S;
}
