// Walks people of the game along a line in the real city and measures every point of their soles against the triangles that are drawn.
import { geo, city, src, PUBLIC, T } from './city.mjs';
import { loadPerson } from './person.mjs';
const { mover } = await src('moves/layer.js'), { bake, frame } = await src('street/people.js'), { crowd, stride } = await src('moves/feet.js'), G = await src('moves/ground.js');
const V = new T.Vector3(), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), nice = (n) => n.replace(/^Bip01/, '').replace(/[ _]/g, '');
G.use(city);
export const settle = (x, z) => { for (let i = 0; i < 4000; i++) G.tick(x, z, 5); };
// the drawn surface near a line, asked in another way than the game does it: plain list, every triangle
export function surface(line) {
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of line) { x0 = Math.min(x0, x - 1.5); x1 = Math.max(x1, x + 1.5); z0 = Math.min(z0, z - 1.5); z1 = Math.max(z1, z + 1.5); }
  const S = geo.meta.cell, l = []; for (const c of city.cells.values()) for (const m of c.g.children) { const P = m.geometry.attributes.position.array, I = m.geometry.index.array, X = c.i * S, Z = c.j * S; for (let q = 0; q < I.length; q += 3) { const t = [0, 1, 2].flatMap((k) => { const a = I[q + k] * 3; return [P[a] + X, P[a + 1], P[a + 2] + Z]; }); if (Math.min(t[0], t[3], t[6]) > x1 || Math.max(t[0], t[3], t[6]) < x0 || Math.min(t[2], t[5], t[8]) > z1 || Math.max(t[2], t[5], t[8]) < z0) continue; l.push(t); } }
  return (x, z, y) => { let b = null; for (const t of l) { const d = (t[5] - t[8]) * (t[0] - t[6]) + (t[6] - t[3]) * (t[2] - t[8]); if (Math.abs(d) < 1e-7) continue; const u = ((t[5] - t[8]) * (x - t[6]) + (t[6] - t[3]) * (z - t[8])) / d, v = ((t[8] - t[2]) * (x - t[6]) + (t[0] - t[6]) * (z - t[8])) / d; if (u < 0 || v < 0 || u + v > 1) continue; const h = u * t[1] + v * t[4] + (1 - u - v) * t[7]; if (h < y + 0.95 && h > y - 1.2 && (b === null || h > b)) b = h; } return b; };
}
// the points of the soles of a model: [mesh, number, side]
function points(meshes) {
  const out = []; for (const m of meshes) { const g = m.geometry.attributes, id = (n) => m.skeleton.bones.findIndex((b) => nice(b.name) === n); for (const s of ['L', 'R']) { const F = [id(s + 'Foot'), id(s + 'Toe0')], l = []; for (let i = 0; i < g.position.count; i++) { let w = 0; for (let k = 0; k < 4; k++) if (F.includes(g.skinIndex.getComponent(i, k))) w += g.skinWeight.getComponent(i, k); if (w > 0.9) l.push(i); } out.push({ m, s, l }); } } return out;
}
const under = (pts) => { for (const s of ['L', 'R']) { const q = pts.filter((p) => p.s === s); if (!q.length) continue; let lo = 1e9; for (const p of q) for (const i of p.l) lo = Math.min(lo, p.at(i).y); for (const p of q) p.l = p.l.filter((i) => p.at(i).y < lo + 0.02); } };
const raw = {}; const load = async (w) => (raw[w] ??= await loadPerson(PUBLIC + `people/${w}.glb`));
// kinds of people: bones of their own (the player, mission people), and the crowd
export async function bones(who) {
  const g = await loadPerson(PUBLIC + `people/${who}.glb`), root = g.scene, mx = new T.AnimationMixer(root), act = Object.fromEntries(g.animations.map((a) => [a.name.toLowerCase(), mx.clipAction(a)])), meshes = []; root.traverse((o) => o.isSkinnedMesh && meshes.push(o));
  for (const k of ['idle', 'walk', 'run']) { act[k].play(); act[k].setEffectiveWeight(k === 'idle' ? 1 : 0); } let on = true;
  const m = mover(root, mx, { ground: (x, z, y) => geo.foot(x, z, y), push: () => null, feet: () => on }), pts = points(meshes).map((p) => ({ ...p, at: (i) => p.m.getVertexPosition(i, V).applyMatrix4(p.m.matrixWorld) })); mx.update(0); root.updateMatrixWorld(true); under(pts);
  return { who, pts, f: () => m.feet, set on(v) { on = v; }, knee: (s, o) => m.b[s + 'Calf'].getWorldPosition(o), pose(p, dt) { const w = clamp(p.v / 1.1, 0, 1), r = clamp((p.v - 1.8) / 1.4, 0, 1); act.idle.setEffectiveWeight(1 - w); act.walk.setEffectiveWeight(w * (1 - r)); act.run.setEffectiveWeight(r); const Z = m.feet.q; act.walk.timeScale = clamp(p.v / 1.2 / Z, 0.6, 1.6); act.run.timeScale = clamp(p.v / 2.9 / Z, 0.8, 1.7); root.position.set(p.x, p.y, p.z); root.rotation.set(0, p.yaw, 0); mx.update(dt); root.updateMatrixWorld(true); return p.y; } };
}
export async function many(who, info = {}) {
  const g = await loadPerson(PUBLIC + `people/${who}.glb`), meshes = []; g.scene.traverse((o) => o.isSkinnedMesh && meshes.push(o)); const k = bake(g, 1, 1), scale = info.scale ?? 1; let q = { t: 0, pt: 0, mix: 0, clip: 'idle', prev: 'idle', scale }, on = true; const M = new T.Matrix4(), Q = new T.Quaternion(), U = new T.Vector3(0, 1, 0), S = new T.Vector3(); let plain = null;
  const row = (b) => (plain ? (o) => { let v = 0; for (let j = 0; j < 4; j++) { const [r, w] = plain[j]; if (w) v += T.DataUtils.fromHalfFloat(k.data[(r * k.bones + b) * 12 + o]) * w; } return v; } : (o) => k.live.image.data[b * 12 + o]);
  const skin = (m, i) => { const a = m.geometry.attributes, p = new T.Vector3().fromBufferAttribute(a.position, i); let x = 0, y = 0, z = 0; for (let c = 0; c < 4; c++) { const w = a.skinWeight.getComponent(i, c); if (!w) continue; const e = row(a.skinIndex.getComponent(i, c)); x += w * (e(0) * p.x + e(1) * p.y + e(2) * p.z + e(3)); y += w * (e(4) * p.x + e(5) * p.y + e(6) * p.z + e(7)); z += w * (e(8) * p.x + e(9) * p.y + e(10) * p.z + e(11)); } return V.set(x, y, z).applyMatrix4(M); };
  const pts = points(meshes).map((p) => ({ ...p, at: (i) => skin(p.m, i) })), J = k.soles;
  const o = { who, pts, f: () => q.feet, set on(v) { on = v; }, knee: (s, o) => { const b = J[s].calf, e = row(b), p = J[s].K; return o.set(e(0) * p.x + e(1) * p.y + e(2) * p.z + e(3), e(4) * p.x + e(5) * p.y + e(6) * p.z + e(7), e(8) * p.x + e(9) * p.y + e(10) * p.z + e(11)).applyMatrix4(M); }, pose(p, dt) {
    const c = p.v > 2.4 ? 'run' : p.v > 0.1 ? 'walk' : 'idle'; if (c !== q.clip) { q.prev = q.clip; q.pt = q.t; q.clip = c; q.t = 0.3; q.mix = 1; } q.t += dt * (c === 'walk' ? clamp(p.v / ((info.pace ?? 1.2) * scale) / (q.feet?.q ?? 1), 0.4, 1.8) : 1); q.pt += dt; q.mix = Math.max(0, q.mix - dt * 4);
    const A = k.A.array, B = k.B.array; frame(k.clips[q.clip], q.t, A, 0); A[3] = q.mix; frame(k.clips[q.prev], q.pt, B, 0); Object.assign(q, { x: p.x, y: p.y, z: p.z, yaw: p.yaw }); const w = A[3], was = [[A[0], (1 - A[2]) * (1 - w)], [A[1], A[2] * (1 - w)], [B[0], (1 - B[2]) * w], [B[1], B[2] * w]]; const up = on ? crowd(q, k, 0, 0, dt, 1) : null; plain = up === null ? was : null; M.compose(S.set(p.x, p.y + (up ?? 0), p.z), Q.setFromAxisAngle(U, p.yaw), new T.Vector3(scale, scale, scale)); return p.y;
  } };
  o.pose({ x: 1e5, y: 0, z: 0, yaw: 0, v: 0 }, 0.01); plain = [[k.clips.idle.at, 1], [0, 0], [0, 0], [0, 0]]; M.identity(); under(pts); return o;
}
// line: [[x, z], ...] every few cm. Returns the worst numbers in metres
export function walk(who, line, v, top, { fps = 30, stand = 0, turn = 0 } = {}) {
  const dt = 1 / fps, L = [0]; for (let i = 1; i < line.length; i++) L.push(L[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const at = (s) => { let i = 0; while (i < L.length - 2 && L[i + 1] < s) i++; const t = clamp((s - L[i]) / (L[i + 1] - L[i] || 1), 0, 1), [a, b] = line[i], [c, d] = line[i + 1]; return [a + (c - a) * t, b + (d - b) * t, Math.atan2(c - a, d - b)]; };
  const o = { deep: 0, gap: 0, both: 0, slide: 0, jerk: 0, n: 0, where: '' }, K = {}, W = {}, last = {}; let s = 0.3, [x, z, yaw] = at(s), y = geo.foot(x, z), n = 0, time = 0, pace = 1;
  for (;;) {
    if (v) { const g0 = geo.foot(x, z, y); s += v * pace * dt; if (s > L.at(-1) - 0.3) break; const q = at(s); [x, z] = q; let d = q[2] - yaw; d = ((((d + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI; yaw += d * Math.min(1, dt * 9); pace += (stride((geo.foot(x, z, y) - g0) / (v * pace * dt)) - pace) * Math.min(1, dt * 6); } else { if (time > stand) break; [x, z] = at(L.at(-1) / 2); if (!n) y = geo.foot(x, z); yaw += turn * dt; }
    time += dt; const g = geo.foot(x, z, y); y += (g - y) * Math.min(1, dt * 15); who.pose({ x, y, z, yaw, v: v * pace }, dt); if (++n < 12) { continue; }
    const f = who.f(), low = {}; let dn = 0, gn = 0; let cm = {}; for (const e of ['L', 'R']) low[e] = 9;
    for (const p of who.pts) { let cx = 0, cz = 0; for (const i of p.l) { const q = p.at(i), h = top(q.x, q.z, y); cx += q.x; cz += q.z; if (h === null) continue; const d = h - q.y; dn = Math.max(dn, d); if (d > o.deep) { o.deep = d; o.where = `${e2(q.x)},${e2(q.z)} ${p.s} c=${f?.[p.s]?.c.toFixed(2)}`; } low[p.s] = Math.min(low[p.s], -d); } if (p.l.length) cm[p.s] = [cx / p.l.length, cz / p.l.length]; }
    for (const e of ['L', 'R']) { if (f?.[e].c > 0.97) { gn = Math.max(gn, low[e]); if (low[e] > o.gap) { o.gap = low[e]; o.gapAt = `${e2(x)},${e2(z)} ${e}`; } } who.knee(e, (K[e] ??= new T.Vector3())); const r = [K[e].x - x, K[e].y - y, K[e].z - z], w = W[e]; if (w?.length === 2) { const a = Math.hypot(...r.map((q, i) => q - 2 * w[1][i] + w[0][i])); o.jerk = Math.max(o.jerk, a); (o.J ??= []).push(a); } W[e] = [...(w ?? []), r].slice(-2); }
    if (v < 2) o.both = Math.max(o.both, Math.min(low.L, low.R)); // walking: one foot is always down
    o.n++; if (dn > 0.03) o.nd = (o.nd ?? 0) + 1; if (gn > 0.05) o.ng = (o.ng ?? 0) + 1;
  }
  return o;
}
const e2 = (v) => v.toFixed(1);
