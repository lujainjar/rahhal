// The yellow path to the place you have to go: a wide one on the street while you drive, a narrow one on pavements, footpaths and stairs while you walk.
//   Where to: hud.heading, the place of hud.goal(...), or else an order from the phone or a shop marked there. Missions and jobs do nothing for it.
//   Which way: route() in police.js, but in a car one-way streets count and it does not begin with a turn on the spot. On foot it goes on from the last street to the door.
import * as T from 'three';
import { route, street } from './police.js';
import { hud } from '../ui/hud.js';
import { out } from '../city/rooms.js';
import { DOOR as CIVIL_DOOR, aisle } from '../civil/plan.js';

// step: metres from one row of the path to the next. wide: half its width. arrow: metres from one arrow to the next. near: no path when the place is so close. off: so far from it, it looks for a new way
const CAR = { step: 2, wide: 1.05, arrow: 3.2, near: 14, off: 18, far: 1e9 }, FOOT = { step: 1, wide: 0.42, arrow: 1.5, near: 5, off: 11, far: 3000, foot: true }; // far: nobody walks 3 km

// the way as rows [x, z, on a bridge?], one every so many metres, in the right-hand lane and round at the corners
export function rows(way, STEP = CAR.step) {
  const l = []; let left = 0;
  for (let i = 1; i < way.length; i++) {
    const [ax, az] = way[i - 1], [bx, bz, off = 0, up = 0, edge = 0] = way[i], d = Math.hypot(bx - ax, bz - az); if (d < 0.01) continue; const tx = (bx - ax) / d, tz = (bz - az) / d;
    for (; left < d; left += STEP) l.push([ax + tx * left - tz * off, az + tz * left + tx * off, up, undefined, edge, tx, tz]);
    left -= d;
  }
  for (let k = 0; k < 2; k++) { const was = l.map((p) => [p[0], p[1]]); for (let i = 1; i < l.length - 1; i++) { let x = 0, z = 0, n = 0; const r = Math.min(3, i, l.length - 1 - i); for (let j = i - r; j <= i + r; j++) { x += was[j][0]; z += was[j][1]; n++; } l[i][0] = x / n; l[i][1] = z / n; } }
  return l;
}

export function makePath(w) {
  const { geo, life, scene, low } = w, MANY = low ? 80 : 130, pos = new Float32Array(MANY * 6), uv = new Float32Array(MANY * 4), col = new Float32Array(MANY * 8).fill(1), index = [];
  for (let i = 0; i < MANY - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('uv', new T.BufferAttribute(uv, 2).setUsage(T.DynamicDrawUsage)); g.setAttribute('color', new T.BufferAttribute(col, 4).setUsage(T.DynamicDrawUsage)); g.setIndex(index);
  // a yellow band with arrows that run ahead
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = 'rgba(255,190,20,.62)'; x.fillRect(0, 0, 128, 128); x.fillStyle = 'rgba(255,214,60,.95)'; x.fillRect(0, 0, 9, 128); x.fillRect(119, 0, 9, 128);
  x.fillStyle = 'rgba(255,240,170,.98)'; x.beginPath(); for (const [a, b] of [[24, 84], [64, 40], [104, 84], [104, 112], [64, 68], [24, 112]]) x.lineTo(a, b); x.fill();
  const map = new T.CanvasTexture(c); map.wrapT = T.RepeatWrapping; map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  const mesh = new T.Mesh(g, new T.MeshBasicMaterial({ map, vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -14 }));
  mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 2; mesh.name = 'path'; scene.add(mesh);

  let way = null, goal = null, M = CAR, at = 0, drawn = -1, rest = 0, asking = 0, wrong = 0, lead = 0, far = false; // lead: how far away the path begins
  const forget = () => { way = null; goal = null; drawn = -1; asking++; mesh.visible = false; };
  // one step for a walker, from height y to (x, z): the new height, or null at a wall or a house
  const tread = (x, z, y) => { const h = geo.foot(x, z, y); if (Math.abs(h - y) > 0.5 || geo.inside(x, z) || w.rooms?.at(x, z)) return null; const q = geo.push(x, z, 0.3), e = w.abdali?.push(x, z, 0.3); if (e && Math.hypot(e[0] - x, e[1] - z) > 0.3) return null; return q && Math.hypot(q[0] - x, q[1] - z) > 0.3 ? null : h; };
  // can you walk there in a straight line? up to the wall when b is in a house: the end of the line, or null
  const line = (a, y, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.7) || 1, house = geo.inside(b[0], b[1]); let h = y, X = a[0], Z = a[1]; for (let i = 1; i <= n; i++) { const x = a[0] + ((b[0] - a[0]) * i) / n, z = a[1] + ((b[1] - a[1]) * i) / n; if (house && geo.inside(x, z)) break; h = tread(x, z, h); if (h === null) return null; X = x; Z = z; } return [X, Z]; };
  // over open ground, round walls and houses, to the nearest street: points, or null. It looks at one place after the other, a few at a time
  const S = 1.5;
  async function toStreet(a, y) {
    const key = (i, j) => (i + 500) * 1000 + j, seen = new Map([[key(0, 0), { i: 0, j: 0, y, g: 0, from: null }]]), rings = [[seen.get(key(0, 0))]], mine = asking; let n = 0, slice = performance.now();
    for (let k = 0; k < rings.length && n < 26000; k++) for (const c of rings[k] ?? []) { // rings: what is about k half metres away
      if (c.done) continue; c.done = true; if (++n % 20 === 0 && performance.now() - slice > 3) { await new Promise((q) => setTimeout(q, 8)); if (mine !== asking) return null; slice = performance.now(); } const x = a[0] + c.i * S, z = a[1] + c.j * S;
      if (geo.roadsAt(x, z).some((q) => q.e < -0.4 && street(q.r))) { const l = []; for (let e = c; e; e = e.from) l.push([a[0] + e.i * S, a[1] + e.j * S]); return l.reverse(); }
      for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const q = key(c.i + u, c.j + v), g = c.g + Math.hypot(u, v) * S, o = seen.get(q); if (o && (o.done || o.g <= g)) continue; const m = tread(x + (u * S) / 2, z + (v * S) / 2, c.y), t = m === null ? null : tread(x + u * S, z + v * S, m); if (t === null) continue; const e = { i: c.i + u, j: c.j + v, y: t, g, from: c }; seen.set(q, e); (rings[Math.round(g * 2)] ??= []).push(e); }
    }
    return null;
  }
  // the whole way of a walker: from your feet to a street or path, along those, and on to the door
  async function onFoot(o, to) {
    if (w.far) return w.far.inside(...to) ? w.far.route([o.x, o.z], to) : null; // Petra and Wadi Rum: src/south
    if (o.z > 12500) return [[o.x, o.z], to]; // the airport stands alone, without streets: straight on
    const mine = asking, a = [o.x, o.z], y = o.y, go = (a, b, onA, onB) => route(geo, life, a[0], a[1], b[0], b[1], { full: true, foot: true, onA, onB }); if (line(a, y, to) && Math.hypot(to[0] - a[0], to[1] - a[1]) < 60) return [a, line(a, y, to)];
    let l = go(a, to), pre = l && line(a, y, l[0]) ? [a] : null, post = null; const ends = (l) => { const e = l.at(-1), q = line(e, geo.foot(e[0], e[1]), to); return q && [q]; };
    if (!pre) { const k = await toStreet(a, y); if (mine !== asking) return null; if (k) { pre = k; l = go(k.at(-1), to, true) ?? l; } }
    post = l && ends(l); if (!post) { const k = await toStreet(to, geo.foot(...to)); if (mine !== asking) return null; if (k) { const q = go(pre?.at(-1) ?? a, k.at(-1), pre?.length > 1, true) ?? go(a, k.at(-1), false, true); if (q) { l = q; post = k.reverse(); } } }
    l ??= go(pre?.at(-1) ?? a, to, true, true); // closed in, or too far from a street: at least the way from the nearest one
    return l && [...(pre ?? []), ...l, ...(post ?? [])];
  }
  // the map between here and there comes first: the streets of the city load in big squares
  async function find(o, to) {
    const mine = M;
    const me = ++asking, R = geo.meta.region, d = Math.hypot(to[0] - o.x, to[1] - o.z), n = Math.ceil(d / (R / 2)) || 1, all = []; goal = [to[0], to[1]]; rest = 1e9; wrong = 0; // rest: seconds before it may look again
    if (o.z < 12500 && !w.far) for (let i = 0; i <= n; i++) { const a = o.x + ((to[0] - o.x) * i) / n, b = o.z + ((to[1] - o.z) * i) / n; all.push(geo.need(a - 450, b - 450, a + 450, b + 450)); }
    try { await Promise.all(all); } catch { rest = 10; return; } if (me !== asking) return;
    const r = mine.foot ? w.rooms?.in(o.x, o.z) : null, door = r && [-1.1, 1.15].map((b) => out(r, r.door, b)), hall = mine.foot && geo.civil, here = hall?.hall(o.x, o.z), there = hall?.hall(...to), l = here && there ? [[o.x, o.z], ...aisle([o.x, o.z], to), to] : here || there ? await onFoot(here ? { x: CIVIL_DOOR[1][0], y: geo.foot(...CIVIL_DOOR[1]), z: CIVIL_DOOR[1][1] } : o, there ? CIVIL_DOOR[1] : to).then((q) => q && [...(here ? [[o.x, o.z], ...aisle([o.x, o.z], CIVIL_DOOR[0]), CIVIL_DOOR[0]] : []), ...q, ...(there ? [CIVIL_DOOR[0], ...aisle(CIVIL_DOOR[0], to), to] : [])]) : r ? await onFoot({ x: door[1][0], y: geo.foot(...door[1]), z: door[1][1] }, to).then((q) => q && [[o.x, o.z], ...door, ...q.slice(1)]) : mine.foot ? await onFoot(o, to) : route(geo, life, o.x, o.z, to[0], to[1], { full: true, yaw: o.yaw, wrong: 14 }); if (me !== asking) return;
    rest = l ? 3 : 10; way = l && rows(l, mine.step); if (way && mine.foot) for (const p of way) if (!p[2] && geo.inside(p[0], p[1]) && !(r && w.rooms.at(p[0], p[1])) && !geo.civil?.in(p[0], p[1], 0.3)) { const q = geo.push(p[0], p[1], 0.5); if (q) { p[0] = q[0]; p[1] = q[1]; } } // round the corners of houses
    if (way && way.length < 3) way = null; at = 0; drawn = -1; lead = way ? Math.hypot(way[0][0] - o.x, way[0][1] - o.z) : 0; if (!way) { mesh.visible = false; return; }
    way[0][3] = mine.foot ? geo.foot(way[0][0], way[0][1], o.y) : geo.ride(way[0][0], way[0][1], way[1][0] - way[0][0], way[1][1] - way[0][1], o.y);
  }
  // thin walls (the glass of a bus station, a railing) are only known when you are near. The way walks itself 30 m ahead of you; where it cannot go on, it gets a new piece round the thing
  let mending = false, nextMend = 0;
  const free_ = (x, z, r = 0.34) => { let [a, b] = geo.push(x, z, r) ?? [x, z]; [a, b] = w.city.push(a, b, r); for (const o of [w.abdali, w.taj, w.civil]) { const e = o?.push?.(a, b, r); if (e) [a, b] = e; } return [a, b, Math.hypot(a - x, b - z)]; };
  async function mend() {
    if (mending || !way || !M.foot || w.far || performance.now() < nextMend) return; nextMend = performance.now() + 1500; const l = way, from = Math.max(at, l.sure ?? 0), to = Math.min(l.length - 2, at + 26); if (to - from < 4 || w.rooms?.at(l[from][0], l[from][1])) return; mending = true; // again and again: a station is only built when you are near
    try {
      let k = from, [x, z] = free_(l[k][0], l[k][1]), best = k, still = 0; // a walker who looks two rows ahead, as you do
      for (let n = 0; n < 800 && k < to; n++) { const t = l[Math.min(l.length - 1, k + 2)], d = Math.hypot(t[0] - x, t[1] - z) || 1; [x, z] = free_(x + ((t[0] - x) / d) * 0.2, z + ((t[1] - z) / d) * 0.2); while (k < to && Math.hypot(l[k + 1][0] - x, l[k + 1][1] - z) < 1.15) k++; if (k > best) { best = k; still = 0; } else if (++still > 40) break; }
      if (k >= to) return;
      k = Math.max(from, k - 1); const S = 0.7, sx = x, sz = z, y0 = geo.foot(x, z, l[k][3]), key = (i, j) => (i + 500) * 1000 + j, seen = new Map([[key(0, 0), { i: 0, j: 0, y: y0, g: 0, from: null }]]), rings = [[seen.get(key(0, 0))]], goals = new Map(); let end = null, total = 1e9, n = 0, slice = performance.now();
      for (let q = k + 4; q < Math.min(l.length, k + 70); q++) if (free_(l[q][0], l[q][1])[2] < 0.1) goals.set(key(Math.round((l[q][0] - sx) / S), Math.round((l[q][1] - sz) / S)), q);
      const least = (l.length - Math.min(l.length, k + 70)) * M.step; for (let r = 0; r < rings.length && n < 24000 && (r / 2) * S + least < total; r++) for (const c of rings[r] ?? []) { if (c.done) continue; c.done = true; if (++n % 12 === 0 && performance.now() - slice > 4) { await new Promise((q) => setTimeout(q, 2)); if (way !== l) return; slice = performance.now(); }
        const q = goals.get(key(c.i, c.j)); if (q !== undefined && c.g * S + (l.length - q) * M.step < total) { total = c.g * S + (l.length - q) * M.step; end = { c, q }; } if (Math.hypot(c.i, c.j) * S > 90) continue;
        for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const e = key(c.i + u, c.j + v), g = c.g + Math.hypot(u, v) * S, o = seen.get(e); if (o && (o.done || o.g <= g)) continue; let h = c.y; for (const m of [0.5, 1]) { const X = sx + (c.i + u * m) * S, Z = sz + (c.j + v * m) * S; h = h === null || free_(X, Z, 0.45)[2] > 0.06 ? null : tread(X, Z, h); } if (h === null) continue; const t = { i: c.i + u, j: c.j + v, y: h, g, from: c }; seen.set(e, t); (rings[Math.round(g * 2)] ??= []).push(t); } }
      if (way !== l) return; if (!end) { l.sure = to; return; }
      let pts = []; for (let c = end.c; c; c = c.from) pts.push([sx + c.i * S, sz + c.j * S]); pts.reverse(); // straighten what can be straight
      const clear = (p, q) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]), m = Math.ceil(d / 0.3); let h = geo.foot(p[0], p[1]); for (let i = 1; i <= m; i++) { const X = p[0] + ((q[0] - p[0]) * i) / m, Z = p[1] + ((q[1] - p[1]) * i) / m; if (free_(X, Z, 0.6)[2] > 0.06) return false; h = tread(X, Z, h); if (h === null) return false; } return true; };
      const short = [pts[0]]; for (let i = 0; i < pts.length - 1; ) { let j = Math.min(pts.length - 1, i + 60); while (j > i + 1 && !clear(pts[i], pts[j])) j = i + 1 + ((j - i - 1) >> 1); short.push(pts[j]); i = j; }
      const piece = []; for (let i = 1; i < short.length; i++) { const [p, q] = [short[i - 1], short[i]], d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, m = Math.max(1, Math.round(d / M.step)); for (let e = 1; e <= m; e++) piece.push([p[0] + ((q[0] - p[0]) * e) / m, p[1] + ((q[1] - p[1]) * e) / m, 0, undefined, 0, (q[0] - p[0]) / d, (q[1] - p[1]) / d]); } const nw = [...l.slice(0, k + 1), ...piece, ...l.slice(end.q)]; for (let i = k + 1; i < nw.length; i++) nw[i][3] = undefined; nw.sure = at; way = nw; drawn = -1; nextMend = 0;
    } finally { mending = false; }
  }
  // how high the street is there. Asked once for each row, one after the other, so the path stays on its bridge or below it
  const high = (i) => { const p = way[i]; if (p[3] !== undefined) return p[3]; const q = way[Math.min(way.length - 1, i + 1)], r = way[i - 1], tx = q[0] - r[0], tz = q[1] - r[1], d = Math.hypot(tx, tz) || 1; if (M.foot) {
      const y = high(i - 1); let h = geo.foot(p[0], p[1], y);
      if (p[4]) { const X = p[0] + p[6] * p[4], Z = p[1] - p[5] * p[4], e = geo.foot(X, Z, y); if (Math.abs(e - h) > 0.45 || geo.inside(p[0], p[1])) { p[0] = X; p[1] = Z; h = e; } } // the pavement lies behind a wall or under a house: along the edge of the street
      if (!p[2]) for (const f of [w.city.push, w.abdali?.push]) { const q = f?.(p[0], p[1], 0.45); if (q && Math.hypot(q[0] - p[0], q[1] - p[1]) < 1.6) { const e = geo.foot(q[0], q[1], y); if (Math.abs(e - h) < 0.45) { p[0] = q[0]; p[1] = q[1]; h = e; } } } // round trees, poles and benches
      return (p[3] = h);
    }
    return (p[3] = geo.ride(p[0], p[1], tx / d, tz / d, high(i - 1), undefined, p[2] ? 1 : 0)); };
  function draw(o) {
    const from = Math.min(way.length - 1, at + Math.ceil(o.hl / M.step)), n = Math.min(MANY, way.length - from), end = from + n >= way.length; if (n < 3) { mesh.visible = false; return; }
    for (let k = at; k <= from; k += 40) high(k);
    for (let i = 0; i < n; i++) {
      const k = from + i, p = way[k], a = way[Math.max(0, k - 1)], b = way[Math.min(way.length - 1, k + 1)], tx = b[0] - a[0], tz = b[1] - a[1], d = Math.hypot(tx, tz) || 1, sx = (-tz / d) * M.wide, sz = (tx / d) * M.wide, y = high(k) + 0.06, f = Math.min(1, (i + 0.3) / 3, end ? 1 : (n - 1 - i) / 14);
      pos.set([p[0] - sx, y, p[1] - sz, p[0] + sx, y, p[1] + sz], i * 6); const v = (k % 960) * M.step / M.arrow; uv.set([0, v, 1, v], i * 4); col[i * 8 + 3] = col[i * 8 + 7] = f;
    }
    g.setDrawRange(0, (n - 1) * 6); for (const k of ['position', 'uv', 'color']) g.attributes[k].needsUpdate = true; mesh.visible = true; drawn = at;
  }
  // you, when you walk in the city: not in a bus or a chair, not in a shop, the mall, jail or at the Dead Sea
  const me = { x: 0, y: 0, z: 0, yaw: 0, v: 0, hl: 0.9 }, walker = () => { const p = w.pos; if (w.ride || w.hold || (w.lock && p.z < 12500) || w.buses?.riding || document.body.classList.contains('away') || geo.mall?.me || geo.taj?.me || geo.civil?.room) return null; const r = w.rooms?.in(p.x, p.z); if (r) { const to = hud.heading; if (!to || r.mall || w.rooms.in(...to) === r) return null; } /* in a shop: only when the place is outside it */ me.x = p.x; me.y = p.y; me.z = p.z; me.yaw = w.face; me.v = w.speedOf(); return me; };
  // every picture. car: the car you drive, or null
  function update(dt, car) {
    const o = car ?? walker(), m = car ? CAR : FOOT; if (m !== M) { if (goal) forget(); M = m; }
    const to = o && !w.flying && w.alt < 400 ? hud.heading : null, d = to ? Math.hypot(to[0] - o.x, to[1] - o.z) : 0; const most = w.far ? 20000 : M.far; /* outside the city there is one way, however long */ far = !!to && d > most; if (!to || d < M.near || d > most) { if (goal) forget(); return; }
    rest -= dt; map.offset.y = (map.offset.y - dt * 0.7) % 1;
    const moved = !goal || Math.hypot(goal[0] - to[0], goal[1] - to[1]); if (!goal || (moved > 6 && (rest < 1 || rest > 1e6 || moved > 60))) { find(o, to); return; } if (!way) { if (rest < 0) find(o, to); return; }
    let best = 1e9, n = at; for (let i = Math.max(0, at - 12); i < Math.min(way.length, at + 40); i++) { const d = Math.hypot(way[i][0] - o.x, way[i][1] - o.z); if (d < best) { best = d; n = i; } } at = n;
    // off the path, or the other way: look for a new one
    const a = way[Math.max(0, at - 1)], b = way[Math.min(way.length - 1, at + 1)], back = !M.foot && o.v > 3 && (b[0] - a[0]) * Math.sin(o.yaw) + (b[1] - a[1]) * Math.cos(o.yaw) < -1; wrong = best > M.off + lead || back ? wrong + dt : 0;
    if (wrong > 1.2 && rest < 0) { find(o, to); return; }
    if (M.foot && rest < 0 && at > way.length - 6 && Math.hypot(way.at(-1)[0] - to[0], way.at(-1)[1] - to[1]) > 5) { find(o, to); return; } // it ended too early: from here the last piece can be seen
    if (at !== drawn) draw(o);
    if (M.foot) mend();
  }
  return { get step() { return M.step; }, get onFoot() { return !!M.foot; }, get tooFar() { return far; }, update, mesh, measure() { if (way) for (let i = 1; i < way.length; i++) high(i); }, // measure: for tests, the height of every row
    get way() { return way; }, get at() { return at; }, get left() { return way ? (way.length - 1 - at) * M.step : null; } };
}
