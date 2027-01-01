// The police. Do something wrong and stars light up; the more stars, the more cars come.
// They drive the real streets to where you were last seen. Get out of their sight long enough and they give up. If they reach you, you are arrested. From 3 stars on they shoot (src/missions/fight.js).
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { nodeKey } from '../city/geo.js';
import { along } from '../city/life.js';
import { mover } from '../moves/layer.js';

export const STARS = [10, 30, 60, 100, 160]; // points for 1 to 5 stars
const POINTS = { parked: 14, driver: 22, person: 24, hard: 34, police: 34, policeCar: 50, crash: 5, blow: 7, kill: 46, shot: 12, cop: 34, copKill: 60 }, FAST = { motorway: 28, trunk: 25, primary: 21, secondary: 19, tertiary: 16, residential: 12, living_street: 7, unclassified: 13 };
const wrap = (a) => ((((a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// the quickest way over the streets from one place to another: a list of points, or null
// wrong: how much slower a one-way street counts against its direction. yaw: the way the car looks, so that it does not begin with a turn on the spot.
// full: it also looks for a street further from both ends, and every point says how far to the right the lane is, and if the street that leads to it is a bridge: [x, z, metres, 1 or 0, on foot: metres from there to the edge of the street]
// foot: for a walker: footpaths and stairs too, on the pavement of a street, one-way or not. onA, onB: it begins, ends at a street, not at a footpath beside it
const PATHS = /footway|pedestrian|steps|path|living_street/, pace = (r) => (PATHS.test(r.c) ? 1.5 : r.pave > 0 ? 1.4 : r.bridge ? 0.7 : 1.2), walks = (r) => !/motorway|cycleway/.test(r.c) && (r.c !== 'trunk' || r.pave > 0);
export const street = (r) => !!FAST[r.c] && r.w >= 4 && !r.bridge && walks(r); // one that surely leads on, for a walker
export function route(geo, life, x, z, tx, tz, { wrong = 2.2, yaw = null, full = false, foot = false, onA = false, onB = false } = {}) {
  const P = (x, z, r) => (full ? [x, z, !r ? 0 : foot ? (PATHS.test(r.c) ? 0 : r.pave > 0 ? r.w / 2 + r.pave * 0.55 : Math.max(0, r.w / 2 - 0.7)) : r.one ? 0 : r.w < 7.6 ? (r.w > 5.9 ? 0.62 : 0) : r.w > 9.4 ? Math.min(2.4, r.w / 4) : Math.max(1, r.w / 2 - 3.05) /* the lane of the traffic (life.js), past the parked cars */, r?.bridge ? 1 : 0, foot && r?.pave > 0 && !PATHS.test(r.c) ? r.pave * 0.55 + 0.7 : 0] : [x, z]);
  const ok = foot ? walks : (r) => FAST[r.c] && r.w >= 4 && !r.works, fast = foot ? pace : (r) => FAST[r.c], near = (x, z, on) => { const good = on ? street : ok; let q = life.place(x, z, good); for (let d = 12; !q && full && d <= 200; d += 12) { let e = 1e9; for (let i = 0; i < 16; i++) { const f = (i * Math.PI) / 8, X = x + Math.sin(f) * d, Z = z + Math.cos(f) * d, o = life.place(X, Z, good); if (!o) continue; const k = geo.roadsAt(X, Z).find((n) => n.r === o.r), m = Math.hypot(k.x - x, k.z - z); if (m < e) { e = m; q = o; } } } return q; }, a = near(x, z, onA), b = near(tx, tz, onB); if (!a || !b) return null; // full: the nearest street, up to 200 m away
  const at = (q) => { const S = along(q.r); let i = 0; while (i < S.length - 2 && S[i + 1] < q.s) i++; const t = (q.s - S[i]) / (S[i + 1] - S[i] || 1), p = q.r.p; return { i, x: p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * t, z: p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * t }; }, A = at(a), B = at(b);
  if (a.r === b.r && !(full && !foot && a.r.one && a.s > b.s)) { const l = [P(A.x, A.z)], p = a.r.p; if (a.s < b.s) for (let i = A.i + 1; i <= B.i; i++) l.push(P(p[i * 2], p[i * 2 + 1], a.r)); else for (let i = A.i; i > B.i; i--) l.push(P(p[i * 2], p[i * 2 + 1], a.r)); l.push(P(B.x, B.z, a.r)); return l; }
  const goal = new Map([[nodeKey(b.r.p[B.i * 2], b.r.p[B.i * 2 + 1]), 1], ...(full && !foot && b.r.one ? [] : [[nodeKey(b.r.p[B.i * 2 + 2], b.r.p[B.i * 2 + 3]), 1]])]), best = new Map(), heap = [];
  const add = (n) => { let i = heap.push(n) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p].f <= n.f) break; heap[i] = heap[p]; i = p; } heap[i] = n; }, take = () => { const top = heap[0], n = heap.pop(); if (heap.length) { let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1].f < heap[c].f) c++; if (heap[c].f >= n.f) break; heap[i] = heap[c]; i = c; } heap[i] = n; } return top; };
  const go = (r, i, g, from) => { const px = r.p[i * 2], pz = r.p[i * 2 + 1], k = nodeKey(px, pz), o = best.get(k); if (o && o.g <= g) return; const n = { k, x: px, z: pz, g, f: g + Math.hypot(px - B.x, pz - B.z) / (foot ? 1.5 : full ? 17 : 22), from, r }; best.set(k, n); add(n); };
  const cost = (r, l, back) => (l / fast(r)) * (r.one && back && !foot ? wrong : 1), S = along(a.r), q = a.r.p, turn = yaw === null ? 0 : ((q[A.i * 2 + 2] - q[A.i * 2]) * Math.sin(yaw) + (q[A.i * 2 + 3] - q[A.i * 2 + 1]) * Math.cos(yaw)) / (S[A.i + 1] - S[A.i] || 1);
  go(a.r, A.i, cost(a.r, a.s - S[A.i], true) + (turn > 0.3 ? 14 : 0), null); go(a.r, A.i + 1, cost(a.r, S[A.i + 1] - a.s) + (turn < -0.3 ? 14 : 0), null);
  for (let n = 0; heap.length && n < (foot ? 16000 : full ? 60000 : 9000); n++) {
    const q = take(); if (best.get(q.k) !== q) continue;
    if (goal.has(q.k)) { const l = [P(B.x, B.z, b.r)]; for (let o = q; o; o = o.from) l.push(P(o.x, o.z, o.r)); l.push(P(A.x, A.z)); return l.reverse(); }
    for (const [r, i] of geo.nodes.get(q.k) ?? []) { if (!ok(r)) continue; const s = along(r); if (i + 1 < s.length) go(r, i + 1, q.g + cost(r, s[i + 1] - s[i]), q); if (i > 0) go(r, i - 1, q.g + cost(r, s[i] - s[i - 1], true), q); }
  }
  return null;
}

export function makePolice(w, G, D) { // G: ground.js. D: { me(): { x, y, z, car, v }, busted(), sound, hud }
  const { geo, life, low, scene } = w, cars = [], men = []; let since = 0, heat = 0, stars = 0, last = null, hidden = 0, held = 0, tick = 0, calm = 0, t = 0, model = null, asked = false, shown = -1, shownHunt = false;
  const MAX = low ? 3 : 5;
  const free = (x, z, a, b, ya = 0, yb = 0) => { const d = Math.hypot(a - x, b - z), n = Math.ceil(d / 2.5); for (let i = 1; i < n; i++) { const k = i / n, q = geo.inside(x + (a - x) * k, z + (b - z) * k); if (q && (q.top === undefined || q.top > ya + (yb - ya) * k + 1.2)) return false; } return true; };

  /* ---------- officers ---------- */
  async function dress() { // the bus driver's clothes in police blue, with the word on the back; and a cap
    if (asked) return; asked = true;
    const g = await new GLTFLoader().loadAsync(`${w.base}people/abu-samer-bus-driver.glb`); let mesh = null; g.scene.traverse((o) => { if (o.isSkinnedMesh) mesh = o; });
    const im = mesh.material.map.image, c = document.createElement('canvas'), n = 1024; c.width = c.height = n; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, n, n);
    const px = x.getImageData(n / 2, 0, n / 2, n / 2), d = px.data; for (let i = 0; i < d.length; i += 4) { const hi = Math.max(d[i], d[i + 1], d[i + 2]), lo = Math.min(d[i], d[i + 1], d[i + 2]); if (hi > 58 && hi - lo < 46) { const v = (d[i] + d[i + 1] + d[i + 2]) / 765; d[i] = 34 * v * 1.5; d[i + 1] = 54 * v * 1.5; d[i + 2] = 104 * v * 1.5; } } x.putImageData(px, n / 2, 0);
    x.save(); x.translate(n * 0.75, n * 0.095); x.rotate(Math.PI); x.fillStyle = '#eef1f4'; x.textAlign = 'center'; x.font = '800 40px Tajawal, sans-serif'; x.fillText('شرطة', 0, 0); x.font = '800 24px Tajawal, sans-serif'; x.fillText('POLICE', 0, 27); x.restore();
    const tx = new T.CanvasTexture(c); tx.flipY = false; tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4; const mat = mesh.material.clone(); mat.map = tx; model = { g, mat };
  }
  const CAP = new T.MeshStandardMaterial({ color: '#131b2e', roughness: 0.75 }), capA = new T.CylinderGeometry(0.122, 0.106, 0.055, 20), capB = new T.CylinderGeometry(0.115, 0.12, 0.012, 18, 1, false, -0.95, 1.9);
  function officer(car) {
    if (!model) { dress(); return null; }
    const o = clone(model.g.scene), mx = new T.AnimationMixer(o), act = {}; let head = null; o.traverse((m) => { if (m.isSkinnedMesh) { m.material = model.mat; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; } if (/Bip01.?Head$/.test(m.name)) head = m; });
    for (const a of model.g.animations) { const k = a.name.toLowerCase(), q = (act[k] = mx.clipAction(a)); q.play(); q.setEffectiveWeight(k === 'idle' ? 1 : 0); }
    const cap = new T.Group(), up = new T.Mesh(capA, CAP), peak = new T.Mesh(capB, CAP); peak.position.set(0, -0.035, 0.055); cap.add(up, peak); scene.add(o, cap);
    const s = Math.sin(car.o.yaw), c = Math.cos(car.o.yaw), [x, z] = w.city.push(car.o.x + c * (car.o.hw + 0.6) + s * 0.3, car.o.z - s * (car.o.hw + 0.6) + c * 0.3, 0.3);
    const m = { x, z, y: geo.foot(x, z), yaw: car.o.yaw, v: 0, o, mx, act, head, cap, car, stuck: 0, mv: mover(o, mx, { ground: (x, z, y) => geo.foot(x, z, y), push: (x, z, r) => w.city.push(x, z, r) }) }; men.push(m); car.man = m; return m;
  }
  const MX = new T.Matrix4(), HP = new T.Vector3(), HQ = new T.Quaternion();
  function walk(m, dt, P) {
    if (m.down && m.mv) { // the body falls by itself; the cap stays on the head
      const f = m.mv.falling ?? m.mv.fall(m.push, 1.2 + (m.power ?? 1), 0.9); m.v = 0; m.mx.update(dt); f.hips(HP); m.x = HP.x; m.z = HP.z; m.o.updateMatrixWorld(true); if (m.capM) { MX.multiplyMatrices(m.head.matrixWorld, m.capM); MX.decompose(m.cap.position, m.cap.quaternion, HP); } m.gun?.hide(); if (t - m.down > 25 && Math.hypot(m.x - P.x, m.z - P.z) > 30) gone(m); return;
    }
    if (m.down || m.daze > 0) { // hit: takes a step back, or lies there
      m.daze -= dt; m.fall = m.down ? Math.min(1, (m.fall ?? 0) + dt * 3.2) : 0; m.v = 0; const k = m.down ? (1 - m.fall) * 2.4 : 1.2; [m.x, m.z] = w.city.push(m.x + Math.sin(m.push) * k * dt, m.z + Math.cos(m.push) * k * dt, 0.3); m.y = geo.foot(m.x, m.z); for (const a in m.act) m.act[a].setEffectiveWeight(a === 'idle' ? 1 : 0);
      m.o.rotation.order = 'YXZ'; m.o.position.set(m.x, m.y + 0.13 * m.fall, m.z); m.o.rotation.set(-1.5 * m.fall, m.yaw, 0); if (!m.down) m.mx.update(dt); m.o.updateMatrixWorld(true); m.head.getWorldPosition(HP); m.cap.position.copy(HP); if (m.down) { m.cap.position.set(HP.x + Math.sin(m.push) * 0.35, m.y + 0.05, HP.z + Math.cos(m.push) * 0.35); } else m.cap.position.y += 0.158; m.gun?.hide();
      if (m.down && t - m.down > 25 && Math.hypot(m.x - P.x, m.z - P.z) > 30) gone(m); return;
    }
    const back = m.back || P.car && P.v > 4 && Math.hypot(P.x - m.x, P.z - m.z) > 14 || !stars, to = back ? { x: m.car.o.x + Math.cos(m.car.o.yaw) * (m.car.o.hw + 0.5), z: m.car.o.z - Math.sin(m.car.o.yaw) * (m.car.o.hw + 0.5) } : last ?? P;
    const dx = to.x - m.x, dz = to.z - m.z, d = Math.hypot(dx, dz), near = back ? 0.7 : P.car ? P.car.hw + 0.75 : 0.85; m.back = back;
    if (back && d < 1.1) { gone(m); return; }
    m.yaw += wrap(Math.atan2(dx, dz) + (m.turn ?? 0) - m.yaw) * Math.min(1, dt * 8); const want = d > near ? (d > 3 ? 4.7 : 2.6) : 0; m.v += (want - m.v) * Math.min(1, dt * 6);
    const x = m.x + Math.sin(m.yaw) * m.v * dt, z = m.z + Math.cos(m.yaw) * m.v * dt; let [a, b] = w.city.push(...life.push(x, z, 0.3), 0.3); const g = geo.foot(a, b, m.y); if (g - m.y < 0.6) { m.x = a; m.z = b; } m.y += (geo.foot(m.x, m.z) - m.y) * Math.min(1, dt * 14);
    if (Math.hypot(m.x - x, m.z - z) > m.v * dt * 0.6 && want) { m.stuck += dt; m.turn = (m.turn ?? 0) + (m.way ??= Math.random() < 0.5 ? 1 : -1) * dt * 3; if (m.stuck > 6) { m.stuck = 0; m.way *= -1; if (back) { gone(m); return; } } } else { m.turn = (m.turn ?? 0) * Math.exp(-dt * 1.5); m.stuck = Math.max(0, m.stuck - dt); }
    const r = clamp((m.v - 1.8) / 1.4, 0, 1), k = clamp(m.v / 1.1, 0, 1); m.act.idle?.setEffectiveWeight(1 - k); m.act.walk?.setEffectiveWeight(k * (1 - r)); m.act.run?.setEffectiveWeight(r); m.act.talk?.setEffectiveWeight(0);
    m.o.position.set(m.x, m.y, m.z); m.o.rotation.y = m.yaw; m.o.visible = Math.hypot(m.x - w.cam.position.x, m.z - w.cam.position.z) < 150; if (m.o.visible) { m.mx.update(dt); m.o.updateMatrixWorld(true); m.head.getWorldPosition(HP); m.cap.position.copy(HP); m.cap.position.y += 0.158; m.cap.rotation.set(0.06, m.yaw, 0); m.cap.position.x += Math.sin(m.yaw) * 0.025; m.cap.position.z += Math.cos(m.yaw) * 0.025; if (!m.capM) { m.cap.updateMatrix(); m.capM = m.head.matrixWorld.clone().invert().multiply(m.cap.matrix); } } m.cap.visible = m.o.visible; if (m.after) m.after(dt);
  }
  function gone(m) { scene.remove(m.o, m.cap); m.gun?.free(); const i = men.indexOf(m); if (i >= 0) men.splice(i, 1); m.car.man = null; m.o.traverse((q) => q.isSkinnedMesh && q.skeleton.dispose()); }

  /* ---------- their cars ---------- */
  const unseen = (x, z) => { const c = w.cam, m = c.matrixWorld.elements, ax = x - c.position.x, az = z - c.position.z, d = Math.hypot(ax, az); return d > 170 || (d > 45 && -(ax * m[8] + az * m[10]) < 0) || (d > 45 && !free(c.position.x, c.position.z, x, z, c.position.y, geo.foot(x, z) + 1)); };
  function come(P) {
    for (let n = 0; n < 24; n++) {
      const a = Math.random() * 6.28, d = 75 + Math.random() * 95, q = life.place(P.x + Math.sin(a) * d, P.z + Math.cos(a) * d, (r) => FAST[r.c] && r.w >= 5 && !r.bridge); if (!q) continue;
      const s = life.spot(q.r, q.s, 1, 0, {}); if (!unseen(s.x, s.z) || Math.hypot(s.x - P.x, s.z - P.z) < 45) continue;
      if ([...life.cars, ...life.extra, ...(w.buses?.near ?? [])].some((c) => Math.hypot(c.x - s.x, c.z - s.z) < 5 + (c.hl ?? 2)) || w.city.parkedNear(s.x, s.z, 4).length) continue; const way = route(geo, life, s.x, s.z, P.x, P.z); if (!way || way.length < 2) continue;
      const b = way.find((p) => Math.hypot(p[0] - s.x, p[1] - s.z) > 4) ?? way[way.length - 1], f = Math.atan2(b[0] - s.x, b[1] - s.z), dir = Math.abs(wrap(f - Math.atan2(s.tx, s.tz))) < 1.57 ? 1 : -1, yaw = Math.atan2(s.tx * dir, s.tz * dir), k = cars.length % 3 === 1 ? 'police-suv' : 'police';
      const o = G.body(k, { x: s.x, z: s.z, y: geo.foot(s.x, s.z), yaw, color: '#eef0f0', vx: Math.sin(yaw) * 8, vz: Math.cos(yaw) * 8 }); o.off = false; o.police = true; life.extra.push(o);
      cars.push({ o, way, at: 0, plan: 2 + Math.random(), stuck: 0, back: 0, bad: 0, siren: true, lost: 0 }); return true;
    }
    return false;
  }
  function chase(c, dt, P, sees) {
    const { o } = c, goal = stars ? (calmNow() && c.look) || last || P : c.look ?? P, d = Math.hypot(goal.x - o.x, goal.z - o.z); let tx, tz, want, direct = false;
    if (c.man) return { gas: 0, steer: 0, hand: 1 };
    if (stars && !P.car && Math.hypot(P.x - o.x, P.z - o.z) < 11 && sees && o.v < 9 || stars && P.car && P.v < 1.5 && Math.hypot(P.x - o.x, P.z - o.z) < 9 && sees) { if (o.v < 1.2) { if (!officer(c)) return { gas: 0, steer: 0, hand: 1 }; D.voice?.(c); } return { gas: o.u > 0.6 ? -1 : 0, steer: 0, hand: 1 }; }
    if (c.back > 0) { c.back -= dt; return { gas: -0.9, steer: c.side, hand: 0 }; }
    if ((c.plan -= dt) < 0) { c.plan = sees ? 1.6 : 2.6; if (d > 25 || !sees) { const l = route(geo, life, o.x, o.z, goal.x, goal.z); if (l) { c.way = l; c.at = 0; } } }
    if (stars && sees && d < 48 && Math.abs(P.y - o.y) < 5) { // sees you: straight at the place where you will be
      direct = true; const lead = P.car ? Math.min(1.2, d / 25) : 0; tx = P.x + (P.vx ?? 0) * lead; tz = P.z + (P.vz ?? 0) * lead; want = P.car ? P.v + clamp((d - (stars > 2 ? 2 : 8)) * 0.9, -4, 14) : Math.sqrt(Math.max(0, d - 6) * 9);
    } else {
      const W = c.way; while (c.at < W.length - 1 && Math.hypot(W[c.at][0] - o.x, W[c.at][1] - o.z) < 6 + o.v * 0.35) c.at++;
      // never back to a corner that is already behind
      while (c.at < W.length - 1) { const a = W[c.at], b = W[c.at + 1]; if ((o.x - a[0]) * (b[0] - a[0]) + (o.z - a[1]) * (b[1] - a[1]) > 0 && Math.hypot(a[0] - o.x, a[1] - o.z) < 14) c.at++; else break; }
      const q = W[Math.min(c.at, W.length - 1)]; [tx, tz] = q; const far = Math.hypot(tx - o.x, tz - o.z);
      if (far > 14 && c.at) { const p = W[c.at - 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, s = clamp(((o.x - p[0]) * (q[0] - p[0]) + (o.z - p[1]) * (q[1] - p[1])) / l + 8 + o.v * 0.4, 0, l); tx = p[0] + ((q[0] - p[0]) * s) / l; tz = p[1] + ((q[1] - p[1]) * s) / l; }
      want = 26; let x = o.x, z = o.z, f = o.yaw, run = 0; for (let i = c.at; i < W.length && run < 45; i++) { const e = Math.hypot(W[i][0] - x, W[i][1] - z); if (e < 1) continue; const h = Math.atan2(W[i][0] - x, W[i][1] - z), a = Math.abs(wrap(h - f)); if (i > c.at || run === 0) want = Math.min(want, Math.sqrt(clamp(30 / (a * a + 0.02), 16, 900) + 11 * run)); run += e; x = W[i][0]; z = W[i][1]; f = h; }
      if (c.at >= W.length - 1) { want = Math.min(want, Math.max(0, Math.hypot(tx - o.x, tz - o.z) - 3)); if (want < 1.5) { c.done = true; } }
      if (!stars) want = Math.min(want, 11);
    }
    // round the cars in front
    const si = Math.sin(o.yaw), co = Math.cos(o.yaw); let a = wrap(Math.atan2(tx - o.x, tz - o.z) - o.yaw);
    if ((c.see = (c.see ?? 0) - dt) < 0) { c.see = low ? 0.16 : 0.08; const len = 9 + o.v * 0.9; c.way2 = G.clear(o, a, Math.min(len, direct ? Math.max(5, d) : len), direct ? P.car : null); c.off = wrap(c.way2[0] - a); for (const q of life.cars) if (Math.hypot(q.x - o.x, q.z - o.z) < 14) q.fear = Math.max(q.fear ?? 0, 0.5); }
    if (Math.abs(a) < 1.5) { a += c.off; want = Math.min(want, 2.5 + Math.sqrt(c.way2[1] * 9)); }
    for (const p of life.people) { const ax = p.x - o.x, az = p.z - o.z; if (p.down || Math.abs(ax) > 16 || Math.abs(az) > 16) continue; const f = ax * si + az * co; if (f > 0 && f < 4 + o.v && Math.abs(ax * co - az * si) < 1.4) want = Math.min(want, Math.max(0, f - 4)); }
    if (Math.abs(a) > 1.9 && o.v < 6 && !direct) { c.back = 1.2; c.side = -Math.sign(a); }
    if (o.v < 0.8 && want > 2) { c.stuck += dt; if (c.stuck > 1.3) { c.stuck = 0; c.bad++; c.back = 0.9 + Math.random() * 0.7; c.side = a > 0 ? -1 : 1; } } else { c.stuck = Math.max(0, c.stuck - dt); if (o.v > 6) c.bad = Math.max(0, c.bad - dt * 0.4); }
    return { gas: clamp((want - o.u) * 0.45, -1, 1), steer: clamp(a * 2.4, -1, 1), hand: 0 };
  }
  const calmNow = () => hidden > 3.5;
  function leave(c) { if (c.man) gone(c.man); const i = cars.indexOf(c); if (i >= 0) cars.splice(i, 1); const j = life.extra.indexOf(c.o); if (j >= 0 && !c.stolen) life.extra.splice(j, 1); }

  const api = {
    cars, men, route: (a, b, c, d) => route(geo, life, a, b, c, d), get stars() { return stars; }, get heat() { return heat; }, get hunting() { return calmNow(); }, get held() { return held; },
    crime(what, k = 1) { if (w.calm) return; /* the opening mission: nobody goes to jail in their first five minutes */ const add = (POINTS[what] ?? 5) * k; heat = Math.min(220, heat + add); const n = STARS.filter((s) => heat >= s).length; if (n > stars) { stars = n; dress(); } if (stars) { const P = D.me(); last = { x: P.x, y: P.y, z: P.z }; hidden = Math.min(hidden, 1); calm = since = 0; } },
    set(n) { if (n <= 0) { api.clear(); return; } n = Math.min(5, n); heat = STARS[n - 1] + 1; stars = n; dress(); const P = D.me(); last = { x: P.x, y: P.y, z: P.z }; hidden = calm = since = 0; },
    clear() { heat = stars = hidden = held = 0; last = null; for (const m of [...men]) gone(m); for (const c of cars) { c.siren = false; c.plan = 0; } },
    remove() { for (const c of [...cars]) leave(c); },
    dress, get uniform() { return model?.mat; }, cap: () => { const c = new T.Group(), up = new T.Mesh(capA, CAP), peak = new T.Mesh(capB, CAP); peak.position.set(0, -0.035, 0.055); c.add(up, peak); return c; },
    // somebody hits an officer
    hurt(m, n, push, power = 1, side = 0) { m.power = power; m.mv?.hit(push, 0.8 * power, side); m.hp = (m.hp ?? 90) - n; m.push = push; m.daze = 0.7; held = 0; if (m.hp <= 0 && !m.down) m.down = t; },
    stole(o) { const c = cars.find((q) => q.o === o); if (c) { c.stolen = true; if (c.man) c.man.back = false; cars.splice(cars.indexOf(c), 1); if (c.man) c.man.car = c; } o.police = false; },
    update(dt) {
      t += dt; const P = D.me(); D.sound.siren(stars ? cars.filter((c) => c.siren && !c.o.hero && c.o.hurt < 1).map((c) => c.o) : []); w.city.siren.value = stars || (P.car && /^police/.test(P.car.k) && D.lights?.()) ? 1 + ((t * 1.9) % 1) * 0.98 : 0;
      if (!stars && heat) heat = Math.max(0, heat - dt * 0.5);
      if (stars && (tick -= dt) < 0) { tick = 0.6; const n = Math.min(MAX, stars); if (cars.length < n) come(last ?? P); }
      let seen = false;
      for (const c of [...cars]) {
        const d = Math.hypot(P.x - c.o.x, P.z - c.o.z); if ((c.eye = (c.eye ?? 0) - dt) < 0) { c.eye = 0.2; const e = c.man && !c.man.down ? c.man : c.o; c.sees = Math.hypot(P.x - e.x, P.z - e.z) < (c.man ? 45 : 75) && free(e.x, e.z, P.x, P.z, e.y, P.y); }
        if (c.sees) seen = true; if (stars && calmNow() && (c.look ? c.done : c.done || Math.hypot(c.o.x - (last ?? P).x, c.o.z - (last ?? P).z) < 18)) { const a = Math.random() * 6.28, r = 25 + Math.random() * 70, l = last ?? P; c.look = { x: l.x + Math.sin(a) * r, z: l.z + Math.cos(a) * r }; c.plan = 0; c.done = false; } if (c.sees) c.look = null;
        if (!stars && !c.look) { const a = Math.random() * 6.28; c.look = { x: c.o.x + Math.sin(a) * 220, z: c.o.z + Math.cos(a) * 220 }; c.plan = 0; }
        G.move(c.o, dt, c.o.hurt < 1 ? chase(c, dt, P, c.sees) : { gas: 0, steer: 0, hand: 1, off: true }); c.o.siren = c.siren;
        const hid = unseen(c.o.x, c.o.z); if (hid && (!c.man || c.man.down) && (d > 260 || (!stars && d > 90) || (c.bad > 3 && d > 60) || c.o.hurt >= 1) || (d > 420)) leave(c); else if (!stars && d > 60 && hid && t % 5 < 0.05) leave(c);
      }
      for (const m of [...men]) { walk(m, dt, P); if (stars > 2 && !m.down && !(m.daze > 0) && !m.back) { const d = Math.hypot(m.x - P.x, m.z - P.z); m.armed = true; if (m.car.sees && d < 28 && d > 1.6 && (m.wait = (m.wait ?? 1) - dt) < 0) { m.wait = 1 + Math.random() * 0.9; D.shoot?.(m); } } else m.armed = false; }
      // caught?
      const arm = stars && men.some((m) => !m.back && !m.down && !(m.daze > 0) && Math.hypot(m.x - P.x, m.z - P.z) < (P.car ? P.car.hw + 1.5 : 1.35) && Math.abs(m.y - P.y) < 1.5) && P.v < (P.car ? 1.6 : 6); held = arm ? held + dt : Math.max(0, held - dt * 1.5);
      if (stars && held > (P.car ? 1.8 : 0.9)) { held = 0; D.busted(); return; }
      if (stars) { if (seen) { since = 0; hidden = 0; calm = 0; last = { x: P.x, y: P.y, z: P.z }; } else { since += dt; if (since > 28 || calmNow() || cars.some((c) => Math.hypot(c.o.x - last.x, c.o.z - last.z) < 60)) hidden += dt; if (calmNow() && (calm += dt) > 7 + stars * 6) { heat = 0; stars = 0; calm = 0; hidden = 0; last = null; for (const c of cars) { c.siren = false; c.look = null; } D.lost(); } } }
      const h = stars > 0 && calmNow(); if (shown !== stars || shownHunt !== h) { shown = stars; shownHunt = h; D.hud.wanted(stars, h); }
      for (let i = 0; i < 5; i++) { const c = stars ? cars[i] : null; D.hud.blip('police' + i, c ? { x: c.o.x, z: c.o.z, icon: 'police', color: '#2f6bff', rim: true } : null); }
    },
  };
  return api;
}
