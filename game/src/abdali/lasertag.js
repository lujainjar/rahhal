// Laser tag in basement one. First part: the rules, without drawing (node can test them). Second part: how the hall looks.
// A friendly game with light between grown-ups: a hit makes the vest blink, that person waits 3 seconds, and goes on.
// Where the walls stand: basement-plan.js. Playing it: laser-play.js.
import * as T from 'three';
import { B1, HALL, WALLS, START, LOBBY, DESK, PAY } from './basement-plan.js';

/* ---------- the rules ---------- */
export const TAG = { time: 90, wait: 3, safe: 2.2, cool: 0.5, range: 18, cone: 0.42, wide: 0.62, walk: 1.5, run: 2.5, camp: 1.8 }; // camp: who stands on one spot longer than this (seconds) is hunted by the other side
// cone: how far beside someone you may aim (radians), wide: on a phone
const R = 0.34, wrap = (t) => ((((t + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
const luck = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
// does the straight line from p to q pass a box (made bigger by m)?
const hits = (o, p, q, m) => { let t0 = 0, t1 = 1; for (const [s, d, l, h] of [[p[0], q[0] - p[0], o.a - o.w - m, o.a + o.w + m], [p[1], q[1] - p[1], o.b - o.d - m, o.b + o.d + m]]) { if (Math.abs(d) < 1e-9) { if (s < l || s > h) return null; continue; } let x = (l - s) / d, y = (h - s) / d; if (x > y) [x, y] = [y, x]; t0 = Math.max(t0, x); t1 = Math.min(t1, y); if (t0 > t1) return null; } return t0; };
export const sight = (p, q, m = 0.02) => !WALLS.some((o) => hits(o, p, q, m) !== null);
// where a beam that hits nobody ends: at a wall
export function endOf(p, yaw) { const far = [p[0] + Math.sin(yaw) * 40, p[1] + Math.cos(yaw) * 40]; let t = 1; for (const o of WALLS) { const x = hits(o, p, far, 0); if (x !== null) t = Math.min(t, x); } const [a, b] = [far[0] - p[0], far[1] - p[1]]; if (a) t = Math.min(t, ((a > 0 ? HALL.a1 : HALL.a0) - p[0]) / a); if (b) t = Math.min(t, ((b > 0 ? HALL.b1 : HALL.b0) - p[1]) / b); return [p[0] + a * t, p[1] + b * t]; }

// ways round the walls: a net of points 0.75 m apart, made once
const G = 0.75, NI = Math.floor((HALL.a1 - HALL.a0) / G), NJ = Math.floor((HALL.b1 - HALL.b0) / G); let net = null;
const spot = (k) => [HALL.a0 + ((k % NI) + 0.5) * G, HALL.b0 + (Math.floor(k / NI) + 0.5) * G], open = (p, q) => sight(p, q, R);
function nets() { if (net) return net; net = []; for (let k = 0; k < NI * NJ; k++) { const p = spot(k); net.push(B1.floor(...p, 0.42) ? [] : null); }
  for (let k = 0; k < net.length; k++) if (net[k]) for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const a = (k % NI) + i, b = Math.floor(k / NI) + j, q = b * NI + a; if (a >= 0 && a < NI && b >= 0 && b < NJ && net[q] && open(spot(k), spot(q))) net[k].push(q); } return net; }
const closest = (p) => { let o = -1, d = 1e9; nets().forEach((n, k) => { if (!n?.length) return; const q = spot(k), l = Math.hypot(q[0] - p[0], q[1] - p[1]), e = l + (l < 2 && open(p, q) ? 0 : 50); if (e < d) { d = e; o = k; } }); return o; };
export function way(p, q) { // points from p to q, without cutting through a wall
  const n = nets(), a = closest(p), z = closest(q), from = new Map([[a, -1]]), l = [a]; for (let i = 0; i < l.length && !from.has(z); i++) for (const k of n[l[i]]) if (!from.has(k)) { from.set(k, l[i]); l.push(k); }
  if (!from.has(z)) return []; const o = []; for (let k = z; k !== -1; k = from.get(k)) o.unshift(spot(k)); const s = [], all = [p, ...o]; for (let i = 0; i < all.length - 1; ) { let j = all.length - 1; while (j > i + 1 && !open(all[i], all[j])) j--; s.push(all[j]); i = j; } return s;
}

// people: how many on each side, the player is one of blue. 3 against 3, on a phone 2 against 2
export function newRound({ each = 3, seed = 7 } = {}) {
  const people = []; for (const side of [0, 1]) for (let i = 0; i < each; i++) { const [a, b] = START[side][i]; people.push({ id: people.length, side, me: !side && !i, a, b, yaw: Math.atan2(HALL.mid[0] - a, HALL.mid[1] - b), wait: 0, safe: 1.5, cool: 0.6 + i * 0.3, see: 0, go: 0, path: [], best: 1e9, late: 0, hunt: false, tags: 0, got: 0, aim: null, move: false }); }
  return { t: 0, score: [0, 0], people, rnd: luck(seed * 7919 + 13), over: false, spot: null, still: 0 };
}
const can = (q) => q.wait <= 0 && q.safe <= 0;
// whom would the player hit now? yaw: where the camera looks. Strong help: the one closest to the middle, walls count
// still: who stays on one spot gets much less help and must really point at someone
export function aimAt(g, me, yaw, wide = false, still = false) {
  let best = null, bs = 1e9; for (const q of g.people) { if (q.side === me.side || !can(q)) continue; const da = q.a - me.a, db = q.b - me.b, d = Math.hypot(da, db), off = Math.abs(wrap(Math.atan2(da, db) - yaw)); if (d > TAG.range || off > (still ? 0.1 : d < 3.5 ? 0.95 : wide ? TAG.wide : TAG.cone)) continue; const s = off + d * 0.015; if (s < bs && sight([me.a, me.b], [q.a, q.b])) { bs = s; best = q; } }
  return best;
}
function tag(g, p, q, out) { q.wait = TAG.wait; q.safe = TAG.wait + TAG.safe + (q.me ? 0.4 : 0); q.got++; q.see = 0; q.path = []; q.move = true; p.tags++; g.score[p.side]++; out.push({ what: 'tag', by: p, who: q }); }
// one step. input: { a, b, yaw, fire, wide } of the player. Gives what happened: beam (from, to), tag, ready, over
export function stepRound(g, dt, input) {
  const out = []; if (g.over) return out; g.t += dt;
  for (const p of g.people) { const was = p.wait; p.wait = Math.max(0, p.wait - dt); p.safe = Math.max(0, p.safe - dt); p.cool = Math.max(0, p.cool - dt); if (was > 0 && p.wait === 0) out.push({ what: 'ready', who: p }); }
  const me = g.people[0]; if (input) { me.a = input.a; me.b = input.b; if (!g.spot || Math.hypot(me.a - g.spot[0], me.b - g.spot[1]) > 1) { g.spot = [me.a, me.b]; g.still = 0; } else if (me.wait <= 0) g.still += dt; me.yaw = input.yaw; me.aim = me.wait > 0 ? null : aimAt(g, me, input.yaw, input.wide, g.still > TAG.camp); if (input.fire && me.wait <= 0 && me.cool <= 0) { const lazy = g.still > TAG.camp; me.cool = TAG.cool * (lazy ? 2.4 : 1); const q = me.aim; if (lazy) me.safe = 0; if (q) { me.yaw = Math.atan2(q.a - me.a, q.b - me.b); out.push({ what: 'beam', by: me, to: [q.a, q.b], hit: true }); tag(g, me, q, out); } else out.push({ what: 'beam', by: me, to: endOf([me.a, me.b], input.yaw), hit: false }); } }
  const camp = g.still > TAG.camp;
  for (const p of g.people) { p.go = 0; if (p.me || p.wait > 0) continue; const hunt = camp && p.side === 1;
    // whom do they see? Just after a wait nobody can hit them, and they only run to another place. The orange ones look round a little earlier: who tags is no longer safe
    let see = null, sd = 13; if (p.safe <= (p.side ? 1 : 0)) for (const q of g.people) if (q.side !== p.side && can(q)) { const d = Math.hypot(q.a - p.a, q.b - p.b), off = Math.abs(wrap(Math.atan2(q.a - p.a, q.b - p.b) - p.yaw)); if (d < sd && (off < 1.3 || d < 2.5) && sight([p.a, p.b], [q.a, q.b])) { sd = d; see = q; } }
    if (see !== p.aim) { p.aim = see; p.see = 0; } let want = p.yaw;
    if (see) { p.see += dt; want = Math.atan2(see.a - p.a, see.b - p.b); if (p.see > (hunt && see.me ? 0.35 : 0.6) && p.cool <= 0 && Math.abs(wrap(want - p.yaw)) < 0.2) { p.cool = (p.side ? 1.15 : 1.5) + g.rnd() * 1.1; p.move = true; p.safe = 0; const hit = g.rnd() < (hunt && see.me ? 0.95 : Math.max(0.2, 0.72 - sd * 0.035) * (see.me ? 0.85 : 1)); if (hit) { out.push({ what: 'beam', by: p, to: [see.a, see.b], hit }); tag(g, p, see, out); } else out.push({ what: 'beam', by: p, to: endOf([p.a, p.b], want + (g.rnd() < 0.5 ? -1 : 1) * (0.08 + g.rnd() * 0.08)), hit }); } }
    // where to? Somewhere else in the hall, more often on the other side
    // someone who stands still: come round the walls to a place where you see them and they do not look
    if (hunt && !p.hunt && !see?.me) { p.path = []; for (let k = 0; k < 60 && !p.path.length; k++) { const s = Math.floor(g.rnd() * NI * NJ), q = spot(s), d = Math.hypot(q[0] - me.a, q[1] - me.b); if (nets()[s]?.length && d > 2.5 && d < 9 && (k > 40 || Math.abs(wrap(Math.atan2(q[0] - me.a, q[1] - me.b) - me.yaw)) > 1.1) && sight(q, [me.a, me.b])) p.path = way([p.a, p.b], q); } p.hunt = p.path.length > 0; p.best = 1e9; p.late = 0; } if (!camp) p.hunt = false;
    if (p.hunt && !p.path.length && !see) { want = Math.atan2(me.a - p.a, me.b - p.b); if (!sight([p.a, p.b], [me.a, me.b])) p.hunt = false; }
    else if (!p.path.length && (p.move || !see || sd > 9)) { p.move = false; for (let k = 0; k < 8 && !p.path.length; k++) { const s = Math.floor(g.rnd() * NI * NJ), q = spot(s), d = Math.hypot(q[0] - p.a, q[1] - p.b), own = Math.hypot(q[0] - START[p.side][0][0], q[1] - START[p.side][0][1]); if (nets()[s]?.length && d > 4 && d < 14 && own > 5) { p.path = way([p.a, p.b], q); p.best = 1e9; p.late = 0; } } }
    if (p.path.length && !(see && p.see < 1.2 && p.cool < 0.4)) { const [a, b] = p.path[0], da = a - p.a, db = b - p.b, d = Math.hypot(da, db); if (d < 0.2) { p.path.shift(); p.best = 1e9; p.late = 0; } else { const v = see ? TAG.walk : TAG.run, s = Math.min(d, v * dt); const step = (x, y) => { const n = B1.push(p.a + x * s, p.b + y * s, R - 0.02), l = n[0] > HALL.a1 - R ? 0 : Math.hypot(n[0] - p.a, n[1] - p.b); return l > s * 0.3 && !g.people.some((q) => { const e = Math.hypot(q.a - n[0], q.b - n[1]); return p.late < 0.5 && q !== p && e < 0.7 && e < Math.hypot(q.a - p.a, q.b - p.b); }) ? n : null; }, x = da / d, y = db / d;
        // straight on, or past someone who stands in the way
        const n = step(x, y) ?? step(x * 0.3 - y, y * 0.3 + x) ?? step(x * 0.3 + y, y * 0.3 - x) ?? step(-x, -y); if (d < p.best - 0.1) { p.best = d; p.late = 0; } else if ((p.late += dt) > 1.2) { p.path = []; p.best = 1e9; p.late = 0; } if (n) { const [na, nb] = n; p.go = Math.hypot(na - p.a, nb - p.b) / dt; p.a = na; p.b = nb; if (!see) want = Math.atan2(da, db); } } }
    p.yaw += Math.max(-dt * 5, Math.min(dt * 5, wrap(want - p.yaw))); }
  if (g.t >= TAG.time) { g.over = true; out.push({ what: 'over' }); }
  return out;
}
export const winner = (g) => (g.score[0] === g.score[1] ? -1 : g.score[0] > g.score[1] ? 0 : 1);

/* ---------- the look ---------- */
export const BLUE = '#2fb4ff', ORANGE = '#ff8a2a', SIDES = [BLUE, ORANGE]; const PINK = '#e04aa8', NIGHT = '#1b2036', SHELL = '#262c47', DARK = '#0c0e18';
// t: the tools of basement.js (box, soft, flat, wall, geo, pic, lamp...). Draws into its Make
export function* hall(t) {
  const { a0, a1, b0, b1, top, door } = HALL, mid = [(a0 + a1) / 2, (b0 + b1) / 2], W = a1 - a0, D = b1 - b0, lamp = (a, y, b, c, k) => t.lamp(a, y, b, c, k);
  // floor, ceiling with black beams, walls in two dark colours
  t.flat('floor', a0, a1, b0, b1, 0, 0.6, '#5a5f7c', true); t.flat('floor', a1, a1 + 1.5, door.b - door.w / 2, door.b + door.w / 2, 0, 0.6, '#5a5f7c', true);
  t.flat('solid', a0, a1, b0, b1, top, 1.5, '#141726', false); for (let a = a0 + 2; a < a1; a += 4) t.box('solid', 0.16, 0.22, D, a, top - 0.24, mid[1], DARK); for (const b of [b0 + 4.5, mid[1], b1 - 4.5]) t.box('solid', W, 0.1, 0.1, mid[0], top - 0.14, b, DARK); yield;
  const side = (p, q, n, c) => { t.wall('solid', p, q, 0, 1.1, 0.6, c, n); t.wall('solid', p, q, 1.1, top, 0.8, NIGHT, n); };
  side([a0, b0], [a1, b0], [0, 1], SHELL); side([a0, b1], [a1, b1], [0, -1], SHELL); side([a0, b0], [a0, b1], [1, 0], '#3a2a30'); for (const [p, q] of [[b0, door.b - door.w / 2], [door.b + door.w / 2, b1]]) side([a1, p], [a1, q], [-1, 0], '#20344c'); t.wall('solid', [a1, door.b - door.w / 2], [a1, door.b + door.w / 2], 2.5, top, 0.8, NIGHT, [-1, 0]);
  // big quiet shapes on the walls: rings and slanted bars in glowing paint
  for (const [a, b, n, c] of [[a0, 100.4, [1, 0], ORANGE], [a0, 105.6, [1, 0], PINK], [a1, 107.4, [-1, 0], BLUE], [a1, 111.6, [-1, 0], PINK]]) for (const r of [1.25, 0.8]) t.geo('glow', new T.RingGeometry(r - 0.07, r, 36), t.dim(c, 0.55), a + n[0] * 0.012, 2.15, b, Math.atan2(n[0], n[1]));
  for (const [b, s] of [[b0, 1], [b1, -1]]) for (let i = 0; i < 9; i++) { const a = a0 + 2 + i * 2.5, c = t.dim([ORANGE, PINK, BLUE][Math.floor(i / 3)], 0.5), y = 1.5, z = b + s * 0.012, P = (x, h) => [a + x, t.y + y + h, z], q = [P(0, 0), P(0.16, 0), P(1.06, 1.5), P(0.9, 1.5)]; t.k.quad('glow', ...(s > 0 ? q : q.reverse()), c, null, [0, 0, s]); }
  // a line of light round the foot of the hall, orange in the west, blue in the east
  for (const b of [b0 + 0.04, b1 - 0.04]) for (let i = 0; i < 4; i++) { const c = [ORANGE, PINK, PINK, BLUE][i]; t.box('glow', W / 4 - 0.1, 0.035, 0.03, a0 + (i + 0.5) * (W / 4), 0.14, b, t.dim(c, 0.9)); for (let j = 0; j < 3; j++) lamp(a0 + (i + (j + 0.5) / 3) * (W / 4), 0.5, b + (b < mid[1] ? 0.5 : -0.5), c, 0.9); }
  for (const [a, c] of [[a0 + 0.04, ORANGE], [a1 - 0.04, BLUE]]) { t.box('glow', 0.03, 0.035, 12.8, a, 0.14, 108, t.dim(c, 0.9)); for (let b = b0 + 1; b < b1; b += 2) lamp(a + (a < mid[0] ? 0.5 : -0.5), 0.5, b, c, 0.9); }
  yield;
  // the walls to hide behind: dark padded blocks with a bright edge on top and a line at the foot, in the colour of the half they stand in
  for (const o of WALLS) { const c = o.mid ? PINK : o.a > mid[0] ? BLUE : ORANGE, w = o.w * 2, d = o.d * 2, long = w > d; t.soft(w, o.h, d, o.a, 0, o.b, o.mid ? '#39305a' : SHELL, 0.05);
    if (o.high) { t.box('glow', d > w ? 0.02 : w, 0.05, d > w ? d : 0.02, o.a - o.w - 0.012, 2.7, o.b, t.dim(c, 0.9)); t.box('glow', 0.02, 0.05, d, o.a + o.w + 0.012, 2.7, o.b, t.dim(c, 0.9)); }
    else { for (const s of [-1, 1]) { t.box('glow', long ? w - 0.12 : 0.03, 0.03, long ? 0.03 : d - 0.12, o.a + (long ? 0 : s * (o.w - 0.03)), o.h - 0.018, o.b + (long ? s * (o.d - 0.03) : 0), c); t.box('solid', long ? w * 0.9 : 0.02, 0.5, long ? 0.02 : d * 0.9, o.a + (long ? 0 : s * (o.w + 0.006)), 0.45, o.b + (long ? s * (o.d + 0.006) : 0), '#3b4366'); }
      const n = Math.max(1, Math.round(Math.max(w, d) / 1.2)); for (let i = 0; i < n; i++) { const e = ((i + 0.5) / n - 0.5) * Math.max(w, d); lamp(o.a + (long ? e : 0), o.h + 0.35, o.b + (long ? 0 : e), c, 1.1); } }
    if (o.mid) for (const y of [0.35, 1.2, 1.9]) for (const [x, z, e] of [[0, 0.81, 0], [0, -0.81, 0], [0.81, 0, 1], [-0.81, 0, 1]]) t.box('glow', e ? 0.02 : 1.2, 0.05, e ? 1.2 : 0.02, o.a + x, y, o.b + z, t.dim(PINK, 0.9)); }
  for (const [a, b] of [[24, 104.2], [24, 106.8], [22.7, 105.5], [25.3, 105.5]]) lamp(a, 1.4, b, PINK, 1.3);
  // lamps in the ceiling, few and soft
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const a = a0 + 3 + i * 6, b = b0 + 3 + j * 6, c = i < 1 ? ORANGE : i > 2 ? BLUE : j % 2 ? '#8f7bff' : PINK; t.geo('solid', new T.CylinderGeometry(0.13, 0.13, 0.26, 12, 1, true), DARK, a, top - 0.36, b); t.geo('glow', new T.CircleGeometry(0.11, 12).rotateX(Math.PI / 2), c, a, top - 0.48, b); lamp(a, top - 0.6, b, c, 9); }
  // start places on the floor, and the way out in green over the door
  START.forEach((l, s) => l.forEach(([a, b]) => t.geo('glow', new T.RingGeometry(0.42, 0.48, 28).rotateX(-Math.PI / 2), t.dim(SIDES[s], 0.7), a, 0.016, b)));
  t.pic('exit', [a1 - 0.02, 2.62, door.b], 0.9, 0.3, [-1, 0]); t.pic('exit', [32.8, 2.95, 100], 0.9, 0.3, [-1, 0]); lamp(a1 - 0.6, 2.5, door.b, '#4be08a', 0.7); lamp(32.3, 2.9, 100, '#4be08a', 0.6);
  // a panel for the score, high on the north wall; laser-play.js draws on it
  t.box('solid', 3.3, 1.15, 0.1, mid[0], 2.72, b0 + 0.05, DARK); yield;
  /* the entrance: a counter, vests on the wall, the rules, the big name */
  { const { a, b, w, d, h } = DESK; t.box('solid', w * 2 - 0.1, 0.1, d * 2 - 0.1, a, 0, b, DARK); t.box('solid', w * 2, h - 0.15, d * 2, a, 0.1, b, SHELL); for (let i = 0; i < 9; i++) t.box('glow', 0.05, 0.62, 0.02, a - w + 0.3 + i * 0.45, 0.24, b - d - 0.012, t.dim(i < 3 ? ORANGE : i > 5 ? BLUE : PINK, 0.8)); t.soft(w * 2 + 0.1, 0.06, d * 2 + 0.1, a, h - 0.05, b, '#e6e2d8', 0.02); t.soft(0.4, 0.28, 0.04, a + 1.1, h + 0.1, b, DARK, 0.015); t.box('solid', 0.06, 0.12, 0.06, a + 1.1, h, b, DARK); t.soft(0.26, 0.03, 0.18, a + 0.5, h + 0.01, b - 0.05, DARK, 0.01); }
  t.pic('laser', [a1 + 5.85, 2.2, LOBBY.b1 - 0.03], 5.4, 1.35, [0, -1]); t.pic('rules', [LOBBY.a1 - 0.02, 0.9, 99.4], 1.35, 1.8, [-1, 0]);
  t.box('solid', 0.07, 0.07, 3, LOBBY.a0 + 0.12, 1.75, 102.65, '#8f979c'); // vests on a rail beside the door
  for (let i = 0; i < 5; i++) { const b = 101.55 + i * 0.52, c = i % 2 ? BLUE : ORANGE; t.soft(0.1, 0.5, 0.38, LOBBY.a0 + 0.2, 1.12, b, '#23283c', 0.04); for (const s of [-1, 1]) t.box('solid', 0.05, 0.16, 0.06, LOBBY.a0 + 0.2, 1.6, b + s * 0.13, '#23283c'); t.box('glow', 0.012, 0.05, 0.26, LOBBY.a0 + 0.256, 1.42, b, c); t.geo('glow', new T.CircleGeometry(0.06, 14).rotateY(Math.PI / 2), c, LOBBY.a0 + 0.258, 1.28, b); }
  for (const s of [-1, 1]) { t.soft(1.56, 2.5, 0.12, a1 + 0.75, 0, door.b + s * (door.w / 2 + 0.02), DARK, 0.02); t.box('glow', 0.03, 2.4, 0.04, a1 + 1.53, 0.05, door.b + s * (door.w / 2 - 0.05), s < 0 ? ORANGE : BLUE); } t.flat('solid', a1, a1 + 1.5, door.b - door.w / 2, door.b + door.w / 2, 2.5, 1, DARK, false);
  t.geo('glow', new T.RingGeometry(0.44, 0.5, 28).rotateX(-Math.PI / 2), t.dim(PINK, 0.9), PAY.a, 0.016, PAY.b);
}
