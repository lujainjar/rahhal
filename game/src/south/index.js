// Petra and Wadi Rum. world.south.go('petra' | 'rum' | 'amman', { at }) takes you there, with the loading screen. What is where: plan.js and docs/SOUTH.md
// Nothing of this is loaded before somebody goes there, and only one of the two places is kept in memory.
import * as T from 'three';
import { Land, PLACES, unpack } from './plan.js';
import { Gorge } from './gorge.js';
import { earthen } from './look.js';
import { makeGround, slopes } from './ground.js';
import { makeSiq } from './siq.js';
import { makeTreasury } from './treasury.js';
import { makeCandles } from './candles.js';
import { makeTravel } from './travel.js';

const bytes = async (r) => new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
const rest = () => new Promise((r) => setTimeout(r, 0));

export function makeSouth(w) {
  const { scene, geo, low } = w, base = `${w.base}south/`; let now = null, busy = false;
  const file = async (f) => { const r = await fetch(base + f); if (!r.ok) throw new Error(`${f} ${r.status}`); return r; };
  const pic = (f, srgb, tile) => new Promise((ok, no) => new T.TextureLoader().load(base + f, (t) => { if (srgb) t.colorSpace = T.SRGBColorSpace; if (tile) { t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = low ? 4 : 12; } t.flipY = false; t.needsUpdate = true; ok(t); }, undefined, () => no(new Error(f))));

  /* ---------- building one place ---------- */
  async function build(name, tell) {
    tell(0.05); const D = await (await file(`${name}.json`)).json(); tell(0.1);
    const [H, rock, sand, col, mask] = await Promise.all([file(`${name}.bin`).then(bytes), pic(`rock-${name}.webp`, false, true), pic(`sand-${name}.webp`, false, true), pic(`${name}.webp`, true), pic(`${name}-m.webp`, false)]); tell(0.45);
    const land = new Land(name, D, unpack(H, D)); { const [x, z, , r] = PLACES[name].stop; land.flat.push({ x, z, r, soft: 18, y: land.bare(x, z) }); } await rest(); const gorge = name === 'petra' ? new Gorge(D.siq, land) : null; await rest(); tell(0.55);
    const W = (D.px ?? D.nx) * 10, L = (D.pz ?? D.nz) * 10, tex = { rock, sand, col, mask, nor: slopes(land), box: new T.Vector4(D.x0, D.z0, 1 / W, 1 / L) }, g = new T.Group(), at = PLACES[name], mats = []; g.position.set(at.x, 0, at.z); g.updateMatrixWorld(true);
    const mat = (what) => { const m = earthen(name, what, tex, low); mats.push(m); return m; };
    const ground = makeGround({ land, gorge, mat: mat('land'), low }); g.add(ground.group); await rest(); tell(0.65);
    const P = { name, mats, D, land, gorge, group: g, at, ground, tex, mat, parts: [], free() { for (const p of P.parts) p.free?.(); ground.free(); for (const m of mats) m.dispose(); for (const t of Object.values(tex)) t.dispose?.(); g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); g.removeFromParent(); } };
    if (gorge) { const candles = (P.candles = makeCandles({ gorge, low })); g.add(candles.group); P.parts.push({ free: candles.free }); const siq = makeSiq({ gorge, glow: candles.glow, wall: mat('wall'), floor: mat('floor'), low }); g.add(siq.group); P.parts.push(siq); await rest(); tell(0.85); const t = makeTreasury({ mat: mat('cut'), y: gorge.plaza, low }); g.add(t); }
    const [sx, sz, sy, r] = at.stop; P.stop = S.travel.stopFor(P, sx, sz, sy); g.add(P.stop.group); P.solid = [P.stop.push]; P.parts.push({ free: () => P.stop.free() });
    tell(0.9); return P;
  }

  /* ---------- the ground for feet, cameras and everybody who asks ---------- */
  const mine = (x, z) => now && now.land.inside(x - now.at.x, z - now.at.z, 5);
  const foot = (x, z) => { const a = x - now.at.x, b = z - now.at.z; return now.gorge?.foot(a, b) ?? now.land.foot(a, b); };
  const S = {
    get name() { return now?.name ?? null; }, get place() { return now; }, get busy() { return busy; }, foot: (x, z) => (mine(x, z) ? foot(x, z) : null),
    local: (x, z) => [x - now.at.x, z - now.at.z], world: (x, z) => [x + now.at.x, z + now.at.z],
    // names of the places people can start at: local metres and the way you look
    start(name, P = now) { const p = P.D.points, g = P.gorge; if (P.name === 'rum') return { stop: P.stop.out, centre: [p.centre[0], p.centre[1], Math.PI], khazali: [p.khazali[0] + 120, p.khazali[1] - 620, 0.1] }[name] ?? P.stop.out; const on = (s) => { const i = g.S.findIndex((v) => v >= s), [x, z] = g.line[i], [a, b] = g.dir[i]; return [x, z, Math.atan2(a, b)]; }; return { stop: P.stop.out, gate: on(4), siq: on(420), mouth: on(g.exit - 14), treasury: [22, -9, Math.atan2(-25, 9)], facades: on(g.exit + 190) }[name] ?? on(4); },
  };
  function enter(P) {
    now = P; scene.add(P.group); const hill = geo.hill, raised = geo.raised, push = geo.push, own = Object.hasOwn(geo, 'push'), ownHill = Object.hasOwn(geo, 'hill');
    geo.hill = (x, z) => (mine(x, z) ? now.land.bare(x - now.at.x, z - now.at.z) : hill.call(geo, x, z));
    geo.raised = (x, z) => (mine(x, z) ? foot(x, z) : raised?.(x, z) ?? null);
    geo.push = (x, z, r, solid) => {
      if (!mine(x, z)) return push.call(geo, x, z, r, solid); let a = x - now.at.x, b = z - now.at.z; if (now.gorge) [a, b] = now.gorge.push(a, b, r);
      for (const q of now.solid ?? []) [a, b] = q(a, b, r);
      if (!now.gorge?.near(a, b) && !now.trail?.(a, b)) { const [u, v] = now.land.steep(a, b), s = Math.hypot(u, v), k = Math.min(0.14, Math.max(0, s - 0.95) * 0.12); if (k > 0) { a -= (u / s) * k; b -= (v / s) * k; } } // too steep to stand on: you slide down again
      return [a + now.at.x, b + now.at.z];
    };
    P.undo = () => { if (ownHill) geo.hill = hill; else delete geo.hill; geo.raised = raised; if (own) geo.push = push; else delete geo.push; };
    w.far = { near: P.at.fog[0] * (low ? 0.8 : 1), far: P.at.fog[1] * (low ? 0.8 : 1), hill: (x, z) => foot(x, z), inside: (x, z) => mine(x, z), leave, route: (a, b) => way(a, b) };
    document.body.classList.add('south');
  }
  // the way on foot, for the yellow path: along the gorge where there is one
  function way(a, b) {
    const g = now.gorge, l = [a]; if (g) { const on = ([x, z]) => { let m = 1e9, k = 0; g.line.forEach((p, i) => { const d = Math.hypot(p[0] + now.at.x - x, p[1] + now.at.z - z); if (d < m) { m = d; k = i; } }); return k; }, i = on(a), j = on(b); if (Math.abs(i - j) > 8) for (let k = i; k !== j; k += Math.sign(j - i) * Math.min(3, Math.abs(j - k))) l.push([g.line[k][0] + now.at.x, g.line[k][1] + now.at.z]); } l.push(b); return l;
  }
  function leave() { if (!now) return; now.undo(); now.free(); now = null; w.far = null; document.body.classList.remove('south'); }
  S.to = async (name, start, tell = () => {}) => { // the journey itself, without the screen
    if (busy) return false; busy = true;
    try {
      if (name === 'amman') { leave(); tell(0.6); const [x, z, f] = start; await w.go(x, z, f); tell(1); return true; }
      if (now?.name !== name) { const P = await build(name, tell); leave(); enter(P); }
      const [a, b, f] = Array.isArray(start) ? start : S.start(start); now.ground.update(a, b, true); tell(0.96); await w.go(a + now.at.x, b + now.at.z, f); w.look(f, 0.08, 3.6); w.city.changed = true; tell(1); return true;
    } finally { busy = false; }
  };
  w.tick.push((dt) => { if (!now) return; const dark = Math.min(1, Math.max(0, (2 - w.sun.intensity) / 1.1)), fire = now.candles?.update(w.pos.x - now.at.x, w.pos.z - now.at.z, dark, dt) ?? 0; now.mats.forEach((m, i) => { m.userData.U.moon.value = 1 + (i ? 0.5 : 1.9) * dark; m.userData.U.fire.value = fire; }); const o = w.flying ? w.fp : w.pos, a = o.x - now.at.x, b = o.z - now.at.z; now.ground.update(a, b); for (const p of now.parts) p.update?.(a, b); });
  S.travel = makeTravel(w, S); return S;
}
