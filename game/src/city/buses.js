// The real bus lines of Amman: the fast bus (BRT) and the city bus. The lines and stops are in public/bus/, made by tools/bus/.
// Every bus of the city is always on its way: far ones only as a number on their line, near ones with doors, wheels and passengers.
// For other parts of the game: world.buses.routes, .stops, .list (every bus: x, z, yaw, route), .riding, .board(), .leave(), .on(f)
import * as T from 'three';
import { busShape, wheel, furniture, WHEEL } from './busshape.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), RED = '#8e1029', BLUE = '#1c659f';
export async function makeBuses({ scene, city, life, low, base }) {
  const { geo } = city, [data, stops] = await Promise.all(['lines', 'stops'].map((f) => fetch(`${base}bus/${f}.json`).then((r) => r.json())));
  const NEAR = low ? 170 : 330, FINE = low ? 40 : 75, tell = new Set(), say = (what, bus) => { for (const f of tell) f(what, bus); };

  /* ---------- the ways ---------- */
  const routes = data.routes, rows = [];
  for (const r of routes) {
    const ar = r.ar.split(/\s*[/–]\s*/), en = r.en.split(' – ');
    r.ways.forEach((w, k) => {
      const n = w.p.length / 2, x = new Float32Array(n), z = new Float32Array(n), S = new Float32Array(n), V = new Float32Array(n), B = new Uint8Array(n);
      for (let i = 0, a = 0, b = 0; i < n; i++) { x[i] = (a += w.p[i * 2]) / 10; z[i] = (b += w.p[i * 2 + 1]) / 10; if (i) S[i] = S[i - 1] + Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1]); }
      for (let q = 0; q < w.v.length; q += 2) for (let i = w.v[q]; i < (w.v[q + 2] ?? n); i++) { V[i] = (w.v[q + 1] % 100) / 2; B[i] = w.v[q + 1] >= 100 ? 1 : 0; }
      // slower where the way bends: look 8 m back and ahead
      for (let i = 1; i < n - 1; i++) { let a = i, b = i; while (a > 0 && S[i] - S[a] < 8) a--; while (b < n - 1 && S[b] - S[i] < 8) b++; const t = Math.abs(Math.atan2(Math.sin(Math.atan2(x[b] - x[i], z[b] - z[i]) - Math.atan2(x[i] - x[a], z[i] - z[a])), Math.cos(Math.atan2(x[b] - x[i], z[b] - z[i]) - Math.atan2(x[i] - x[a], z[i] - z[a])))); if (t > 0.08) V[i] = Math.min(V[i], Math.max(2.6, Math.sqrt(1.5 * (S[b] - S[a]) / 2 / t))); }
      for (let i = n - 2; i >= 0; i--) V[i] = Math.min(V[i], Math.sqrt(V[i + 1] ** 2 + 2 * 0.9 * (S[i + 1] - S[i]))); // brake in time
      const last = k ? 0 : ar.length - 1; // where it goes, for the sign
      w.lights = geo.lights?.way({ x, z, S, B }) ?? []; // the stop lines it passes: [metres, light]
      w.row = rows.push([r.no, ar[last], en[k ? 0 : en.length - 1]]) - 1; w.to = { ar: ar[last], en: en[k ? 0 : en.length - 1] };
      Object.assign(w, { x, z, S, V, B, len: S[n - 1], r, k }); delete w.p; delete w.v;
    });
  }
  // the place s metres along a way
  function at(w, s, o) {
    s = clamp(s, 0, w.len); let a = 0, b = w.S.length - 1; while (b - a > 1) { const m = (a + b) >> 1; w.S[m] <= s ? (a = m) : (b = m); }
    const l = w.S[b] - w.S[a] || 1, t = (s - w.S[a]) / l; o.x = w.x[a] + (w.x[b] - w.x[a]) * t; o.z = w.z[a] + (w.z[b] - w.z[a]) * t; o.v = w.V[a] + (w.V[b] - w.V[a]) * t; o.b = w.B[a]; return o;
  }

  /* ---------- the buses ---------- */
  const list = [], min = (t) => t.split(':').reduce((h, m) => h * 60 + +m, 0);
  const every = (r) => (r.t?.[0] > 1 ? ((min(r.t[2]) - min(r.t[1])) * 60) / (r.t[0] - 1) : 1200); // seconds between two buses
  for (const r of routes) r.every = Math.round(every(r) / 60);
  for (const r of routes) {
    const L = r.ways.reduce((s, w) => s + w.len, 0); if (!L) continue;
    const n = Math.max(1, Math.round(L / (r.brt ? 6.5 : 5.5) / every(r))); // as many as the real timetable of a working day needs
    for (let i = 0; i < n; i++) { let s = ((i + ((+r.no * 0.37) % 1)) * L) / n, k = 0; while (s > r.ways[k].len) s -= r.ways[k++].len; const w = r.ways[k]; list.push({ id: list.length, r, w, s, v: 6, hold: 0, door: 0, next: w.stops.findIndex((q) => q[0] > s), x: 0, z: 0, y: 0, yaw: 0, roll: 0, near: false }); }
  }
  const a = {}, b = {}, near = [];
  function turnRound(c) { c.w = c.r.ways[(c.w.k + 1) % c.r.ways.length]; c.s = 0; c.next = c.w.stops.length ? 0 : -1; c.fresh = 1; }
  const nextStop = (c) => { const i = c.w.stops.findIndex((q) => q[0] > c.s + 0.5); return i < 0 ? -1 : i; };
  function far(c, dt) {
    c.near = false;
    if (c.hold > 0) { c.hold -= dt; return; }
    at(c.w, c.s, a); c.v = Math.max(2.5, a.v * 0.85); const to = c.s + c.v * dt, q = c.w.stops[c.next];
    if (q && to >= q[0]) { c.s = q[0]; c.hold = 11; c.next = c.next + 1 < c.w.stops.length ? c.next + 1 : -1; } else c.s = to;
    if (c.s >= c.w.len - 0.5) turnRound(c); at(c.w, c.s, a); c.x = a.x; c.z = a.z;
  }
  const height = (w, s, o) => {
    if (o.b) { let q = null; for (const e of geo.roadsAt(o.x, o.z)) if (e.r.bridge && (!q || e.e < q.e)) q = e; if (q) { let L = 0; const p = q.r.p; for (let i = 2; i < p.length; i += 2) L += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]); return geo.deck(q.r, q.s.s0 + Math.hypot(q.x - q.s.ax, q.z - q.s.az), L) + 0.03; } }
    return geo.ground(o.x, o.z) + 0.04;
  };
  const base_ = (c) => (c.r.brt ? shapes.brt : shapes.city);
  function pose(c, dt) {
    const f = base_(c).axles, back = c.w.len < 20 ? 0 : 1;
    at(c.w, c.s + f[0], a); at(c.w, c.s + f[1], b);
    if (c.s + f[1] < 0) { at(c.w, 6, a); at(c.w, 0, b); const l = Math.hypot(a.x - b.x, a.z - b.z) || 1, ux = (a.x - b.x) / l, uz = (a.z - b.z) / l; at(c.w, 0, b); a.x = b.x + ux * (c.s + f[0]); a.z = b.z + uz * (c.s + f[0]); b.x += ux * (c.s + f[1]); b.z += uz * (c.s + f[1]); }
    if (c.s + f[0] > c.w.len && back) { const w = c.w, n = w.S.length - 1; at(w, w.len - 6, a); const l = Math.hypot(w.x[n] - a.x, w.z[n] - a.z) || 1, e = c.s + f[0] - w.len; a.x = w.x[n] + ((w.x[n] - a.x) / l) * e; a.z = w.z[n] + ((w.z[n] - a.z) / l) * e; }
    const ya = height(c.w, 0, a), yb = height(c.w, 0, b), l = Math.hypot(a.x - b.x, a.z - b.z) || 1, k = !c.near || c.fresh ? 1 : Math.min(1, dt * 7), yaw = Math.atan2(a.x - b.x, a.z - b.z), W = f[0] - f[1], m = -f[1] / W;
    c.near = true; c.fresh = 0; c.px = c.x; c.pz = c.z;
    c.x = b.x + (a.x - b.x) * m; c.z = b.z + (a.z - b.z) * m; const y = yb + (ya - yb) * m, t = Math.atan2(ya - yb, l);
    c.y = c.y0 = k === 1 ? y : c.y0 + (y - c.y0) * k; c.tilt = k === 1 ? t : c.tilt + (t - c.tilt) * k;
    let d = yaw - c.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); c.steer = k === 1 ? 0 : clamp((c.steer ?? 0) + (clamp((d / Math.max(0.02, c.v * dt)) * W, -0.7, 0.7) - (c.steer ?? 0)) * Math.min(1, dt * 5), -0.7, 0.7);
    c.dyaw = k === 1 ? 0 : d; c.yaw = yaw; c.roll += (c.v * dt) / WHEEL;
  }
  function drive(c, dt, P) {
    at(c.w, c.s, a); let want = a.v, stopAt = null;
    const ux = Math.sin(c.yaw), uz = Math.cos(c.yaw), H = base_(c).H, q = c.w.stops[c.next];
    if (q) stopAt = q[0]; if (c.pull !== undefined && (stopAt === null || c.pull < stopAt - 30)) stopAt = c.pull;
    if (c.hold > 0) {
      c.hold -= dt; c.v = 0; c.door = clamp(c.door + dt * (c.hold > 1.3 ? 0.9 : -1), 0, 1);
      if (c.hold <= 0) { if (c.door > 0) { c.hold = 0.2; } else { c.pull = undefined; c.next = nextStop(c); say('go', c); } }
      if (P && c.hold > 0 && c.hold < 2 && api.riding !== c && inWay(c, P)) c.hold = 2; // never on top of you
      return pose(c, dt);
    }
    if (stopAt !== null) { const d = stopAt - c.s; if (d < 0.35) { c.hold = c.pull !== undefined ? 9 : 10; c.at = c.pull === undefined || !q ? c.w.stops[c.next]?.[1] : (Math.abs(q[0] - c.s) < 3 ? q[1] : undefined); if (q && Math.abs(q[0] - c.s) < 3) c.at = q[1]; c.v = 0; arrive(c); say('stop', c); return pose(c, dt); } want = Math.min(want, Math.sqrt(2 * 1.0 * Math.max(0.02, d))); }
    let block = 0;
    const see = (x, z, len, wide, r) => { const ax = x - c.x, az = z - c.z, f = ax * ux + az * uz - H - r; if (f > -1.5 && f < len && Math.abs(ax * uz - az * ux) < wide) { want = Math.min(want, Math.sqrt(2 * 1.6 * Math.max(0, f - 1.6))); block = 1; } };
    const free = (c.jam ?? 0) > 9;
    if (!free) { for (const o of life.cars) if (Math.sin(o.yaw) * ux + Math.cos(o.yaw) * uz > -0.5 || Math.hypot(o.x - c.x, o.z - c.z) < H + 5) see(o.x, o.z, 24, 1.95, 2.3); for (const o of life.extra) see(o.x, o.z, 24, 1.95, o.hl ?? 2.3); for (const o of near) if (o !== c && Math.sin(o.yaw) * ux + Math.cos(o.yaw) * uz > -0.3 && !(o.id > c.id && Math.hypot(o.x - c.x, o.z - c.z) < 11)) see(o.x, o.z, 26, 1.9, base_(o).H); }
    for (const p of life.people) if (Math.abs(p.x - c.x) < 22 && !p.goto) see(p.x, p.z, 12, 1.5, 0.3);
    if (P && api.riding !== c) see(P.x, P.z, 16, 1.6, 0.4);
    c.red = false; // traffic lights
    for (const [s, a] of c.w.lights) { const m = s - c.s - H - 0.7; if (m < -0.6) continue; if (m > 45) break; if (geo.lights.stop(a, m, c.v, 2.8, 4)) { want = Math.min(want, m < 0.2 ? 0 : Math.sqrt(2.4 * m)); c.red = m < 14; } break; }
    if (!c.red && c.v < 3) for (const l of [life.cars, near]) for (const o of l) if (o !== c && o.red) { const ax = o.x - c.x, az = o.z - c.z, f = ax * ux + az * uz; if (f > 0 && f < H + 12 && Math.abs(ax * uz - az * ux) < 1.95) c.red = true; }
    c.jam = c.red ? 0 : c.v < 0.3 && block ? (c.jam ?? 0) + dt : c.v > 2 ? 0 : c.jam;
    c.v = Math.max(0, c.v + clamp(want - c.v, -4.5 * dt, 1.15 * dt)); c.s += c.v * dt; c.door = 0;
    if (c.s >= c.w.len - 0.6) { if (api.riding === c) { c.hold = 9; c.end = 1; say('end', c); api.leave(); } else turnRound(c); }
    pose(c, dt);
  }
  const inWay = (c, P) => { const dx = P.x - c.x, dz = P.z - c.z, s = Math.sin(c.yaw), k = Math.cos(c.yaw), f = dx * s + dz * k, e = dx * k - dz * s; return Math.abs(e) < 1.7 && f > 0 && f < base_(c).H + 2.5; };
  const local = (c, x, y, z) => { const s = Math.sin(c.yaw), k = Math.cos(c.yaw); return [c.x + x * k + z * s, c.y + y - z * Math.sin(c.tilt) * -1, c.z - x * s + z * k]; };

  /* ---------- people who wait ---------- */
  const waiting = new Map();
  function arrive(c) { // those who wait here get in
    const D = base_(c).doors; for (const [k, l] of waiting) { const q = stops[k]; if (Math.hypot(q.x - c.x, q.z - c.z) > 16) continue; l.forEach((p, i) => { if (p.gone) return; const d = D[i % Math.min(2, D.length)], t = local(c, -1.0, 0.4, (d[0] + d[1]) / 2); setTimeout(() => (p.goto = [t[0], t[2], t[1]]), 1300 + i * 700); }); waiting.delete(k); q.empty = 25; }
  }
  function crowd(P, dt) {
    for (const q of close) if (q.empty > 0) q.empty -= dt;
    if (!life.ready) return;
    for (const [k, l] of waiting) if (Math.hypot(stops[k].x - P.x, stops[k].z - P.z) > 90 || l.every((p) => p.gone)) { for (const p of l) if (!p.goto) p.gone = true; waiting.delete(k); }
    for (const q of close) if (q.w && q.kind !== 'pole' && !waiting.has(q.i) && !(q.empty > 0) && q.routes.length) {
      const d = Math.hypot(q.x - P.x, q.z - P.z); if (d > (low ? 45 : 75) || (d < 14 && !life.fresh)) continue;
      const l = [], n = low ? 1 : 2 + (q.i % 2); for (let i = 0; i < n; i++) { const s = Math.sin(q.t), c = Math.cos(q.t), v = q.kind === 'platform' ? (i - 1) * 1.7 - 2.6 : (i - 0.8) * 1.1, u = q.kind === 'platform' ? 0.1 : 0.25; const p = life.wait(q.x - u * c + v * s, q.z + u * s + v * c, q.t + Math.PI / 2, 1e6); if (p) l.push(p); }
      if (l.length) waiting.set(q.i, l); else q.empty = 4;
    }
  }

  /* ---------- drawing ---------- */
  const shapes = { brt: busShape({ L: 12, one: RED }), city: busShape({ L: 9.4, one: BLUE }) }, plain = { brt: busShape({ L: 12, one: RED, simple: true }), city: busShape({ L: 9.4, one: BLUE, simple: true }) };
  const bodyM = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.12 }), dull = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }),
    glassM = new T.MeshStandardMaterial({ color: '#2b3a40', roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.42, depthWrite: false, side: T.DoubleSide }), clear = new T.MeshStandardMaterial({ color: '#b9d0d2', roughness: 0.06, transparent: true, opacity: 0.28, depthWrite: false });
  // lamps shine, and the seats are lit at night: only bright yellow-white, orange and ceiling parts glow
  const night = { value: 0 };
  bodyM.onBeforeCompile = (s) => { s.uniforms.night = night; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float night;varying vec3 vL;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{float in_=step(abs(vL.x),1.2)*step(.37,vL.y)*step(vL.y,2.86)*(1.-smoothstep(3.9,4.6,abs(vL.z)));float lamp=step(.93,vColor.r)*step(.6,vColor.g)*step(vColor.b,.8);totalEmissiveRadiance+=vColor.rgb*(night*(in_*1.6+lamp*2.5)+lamp*.15);}'); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=position;'); };
  const inst = (g, m, n, sh = true) => { const q = new T.InstancedMesh(g, m, n); q.frustumCulled = false; q.count = 0; q.castShadow = sh; q.receiveShadow = true; scene.add(q); return q; };
  const F = low ? 3 : 8, A = low ? 14 : 40, I = {};
  for (const k of ['brt', 'city']) { const s = shapes[k]; I[k] = { body: inst(s.body, bodyM, F), glass: inst(s.glass, glassM, F, false), leaf: inst(s.leaf, dull, F * 6), pane: inst(s.pane, glassM, F * 6, false), far: inst(plain[k].body, bodyM, A) }; I[k].glass.renderOrder = 3; I[k].pane.renderOrder = 3; }
  const wheels = inst(wheel(low), dull, (F + A) * 4);
  // the signs: one picture with a line of text for every way, in amber like the real ones
  const SW = 384, SH = 58, cv = document.createElement('canvas'); cv.width = SW; cv.height = SH * rows.length;
  { const g = cv.getContext('2d'); g.fillStyle = '#060504'; g.fillRect(0, 0, SW, cv.height); g.fillStyle = '#ffa51f'; g.textBaseline = 'middle'; rows.forEach(([no, ar], i) => { const y = (i + 0.55) * SH; g.font = '800 48px Tajawal, sans-serif'; g.textAlign = 'right'; g.direction = 'ltr'; g.fillText(no, SW - 10, y); const w = g.measureText(no).width; g.font = '800 42px Tajawal, sans-serif'; g.textAlign = 'center'; g.direction = 'rtl'; g.fillText(ar, (SW - 22 - w) / 2, y, SW - 44 - w); }); g.fillStyle = '#0604048c'; for (let y = 0; y < cv.height; y += 3) g.fillRect(0, y, SW, 1); }
  const led = new T.CanvasTexture(cv); led.colorSpace = T.SRGBColorSpace; led.anisotropy = 8; led.generateMipmaps = !low; if (low) led.minFilter = T.LinearFilter;
  const signG = (() => { const g = new T.PlaneGeometry(1, 0.24); return g; })(), signM = new T.MeshBasicMaterial({ map: led, toneMapped: false }), signN = (F + A) * 3, signs = inst(signG, signM, signN, false), row = new T.InstancedBufferAttribute(new Float32Array(signN), 1); signG.setAttribute('row', row); signs.receiveShadow = false;
  signM.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float row;').replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv.y=1.-(row+1.-uv.y)/${rows.length.toFixed(1)};`); };

  const G = furniture(), few = (g, m, n, sh) => inst(g, m, n, sh), n0 = low ? 26 : 60, X = { slab: few(G.slab, dull, n0), line: few(G.line, dull, n0, false), rail: few(G.rail, dull, low ? 120 : 400), shelter: few(G.shelter, dull, n0), pane: few(G.pane, clear, n0, false), pole: few(G.pole, dull, n0), mast: few(G.mast, dull, n0) };
  // name boards of the stops near you
  const boards = Array.from({ length: low ? 4 : 8 }, () => { const c = document.createElement('canvas'); c.width = 512; c.height = 320; const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; const m = new T.Mesh(new T.BoxGeometry(1.12, 0.7, 0.1), new T.MeshStandardMaterial({ map: t, roughness: 0.5, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0.12 })); m.castShadow = true; m.visible = false; scene.add(m); return { m, c, t, q: null }; });
  stops.forEach((q, i) => { q.i = i; if (q.w) { q.s = Math.sin(q.t); q.c = Math.cos(q.t); } });
  const byNo = new Map(routes.map((r) => [r.no, r]));
  function write(b, q) {
    b.q = q; const g = b.c.getContext('2d'), col = q.brt ? RED : BLUE; g.fillStyle = col; g.fillRect(0, 0, 512, 320); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.direction = 'rtl'; g.font = '800 58px Tajawal, sans-serif'; g.fillText(q.ar || 'موقف باص', 256, 72, 480); g.direction = 'ltr'; g.font = '700 32px Changa, sans-serif'; g.fillText(q.en || 'Bus stop', 256, 136, 480);
    const l = q.routes.slice(0, 12); g.font = '800 34px Changa, sans-serif'; g.fillStyle = '#f7f3ea'; g.fillRect(0, 180, 512, 140); const w = Math.min(84, 480 / Math.max(1, Math.min(6, l.length)));
    l.forEach((no, i) => { const y = l.length > 6 ? 216 + Math.floor(i / 6) * 62 : 250, n = l.length > 6 ? (i < 6 ? 6 : l.length - 6) : l.length, x = 256 + ((i % 6) - (n - 1) / 2) * w; g.fillStyle = byNo.get(no).brt ? RED : BLUE; g.beginPath(); g.roundRect(x - w / 2 + 4, y - 24, w - 8, 48, 10); g.fill(); g.fillStyle = '#fff'; g.fillText(no, x, y + 2, w - 16); });
    b.t.needsUpdate = true;
  }
  const M = new T.Matrix4(), M2 = new T.Matrix4(), M3 = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), U = new T.Vector3(1, 1, 1), col = new T.Vector3();
  const put = (m, x, y, z, yaw, sx = 1, sy = 1, sz = 1) => { if (m.count < m.instanceMatrix.count) m.setMatrixAt(m.count++, M.compose(V.set(x, y, z), Q.setFromEuler(E.set(0, yaw, 0)), col.set(sx, sy, sz))); };
  let close = [], spotX = 1e9, spotZ = 0;
  function placeStops(P) {
    spotX = P.x; spotZ = P.z; const R = low ? 240 : 480; close = stops.filter((q) => Math.hypot(q.x - P.x, q.z - P.z) < R).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z)).slice(0, n0);
    for (const k in X) X[k].count = 0;
    for (const q of close) {
      if (!q.w) continue; const { s, c } = q, off = (u, v) => [q.x + u * c + v * s, q.z - u * s + v * c]; // u: to the left, towards the road; v: along
      if (q.kind === 'pole') { put(X.pole, q.x, q.lo, q.z, q.t); continue; }
      put(X.slab, q.x, q.y, q.z, q.t, q.w * 2, q.y - q.lo + 0.45, q.d * 2);
      if (q.kind === 'shelter') { put(X.shelter, q.x, q.y, q.z, q.t); put(X.pane, q.x, q.y, q.z, q.t); const e = off(0.35, q.d - 0.12); put(X.pole, e[0], q.y, e[1], q.t); continue; }
      const e = off(q.w - 0.42, 0); put(X.line, e[0], q.y + 0.008, e[1], q.t, 1, 1, q.d * 2 - 0.6); for (let k = 0, n = Math.max(1, Math.round(q.d)); k < n; k++) { const l = (q.d * 2) / n, f = off(-q.w + 0.06, -q.d + (k + 0.5) * l); put(X.rail, f[0], q.y, f[1], q.t, 1, 1, l); }
      for (const v of q.d > 10 ? [-q.d * 0.45, q.d * 0.35] : [0.6]) { const h = off(-0.32 - (1.5 - q.w) * -0.4, v); put(X.shelter, h[0], q.y, h[1], q.t); put(X.pane, h[0], q.y, h[1], q.t); }
      for (const v of q.d > 8 ? [-q.d + 0.5, q.d - 0.5] : []) { const h = off(-q.w + 0.2, v); put(X.mast, h[0], q.y - 0.02, h[1], q.t); }
      const g = off(-q.w + 0.45, q.d - 1.3); put(X.pole, g[0], q.y, g[1], q.t);
    }
    for (const k in X) { X[k].visible = X[k].count > 0; X[k].instanceMatrix.needsUpdate = true; }
    const l = close.filter((q) => q.w).slice(0, boards.length);
    for (const b of boards) if (b.q && !l.includes(b.q)) { b.q = null; b.m.visible = false; }
    for (const q of l) if (!boards.some((b) => b.q === q)) { const b = boards.find((b) => !b.q); write(b, q); const [u, v] = q.kind === 'pole' ? [0, 0] : q.kind === 'shelter' ? [0.35, q.d - 0.12] : [-q.w + 0.45, q.d - 1.3]; b.m.position.set(q.x + u * q.c + v * q.s, (q.kind === 'pole' ? q.lo : q.y) + 2.65, q.z - u * q.s + v * q.c); b.m.rotation.y = q.t; b.m.visible = true; }
  }
  // people can stand on the stations
  geo.raised = (x, z) => { for (const q of close) if (q.kind !== 'pole' && q.w && Math.abs(x - q.x) < 15 && Math.abs(z - q.z) < 15) { const dx = x - q.x, dz = z - q.z; if (Math.abs(dx * q.c - dz * q.s) < q.w && Math.abs(dx * q.s + dz * q.c) < q.d) return q.y; } return null; };
  function draw(cam) {
    for (const k in I) for (const m in I[k]) I[k][m].count = 0; wheels.count = signs.count = 0;
    near.sort((p, q) => Math.hypot(p.x - cam.position.x, p.z - cam.position.z) - Math.hypot(q.x - cam.position.x, q.z - cam.position.z));
    for (const c of near) {
      const k = c.r.brt ? 'brt' : 'city', o = I[k], s = shapes[k], d = Math.hypot(c.x - cam.position.x, c.z - cam.position.z), fine = (d < FINE || api.riding === c) && o.body.count < F;
      M2.compose(V.set(c.x, c.y, c.z), Q.setFromEuler(E.set(-c.tilt, c.yaw, 0, 'YXZ')), U);
      if (fine) {
        o.body.setMatrixAt(o.body.count++, M2); o.glass.setMatrixAt(o.glass.count++, M2);
        for (const [z0, z1] of s.doors) for (const g of [1, -1]) { // two leaves for each door: out a little, then to the side
          const e = c.door * c.door * (3 - 2 * c.door), w = (z1 - z0) / 2; M3.compose(V.set(-1.262 - Math.min(1, e * 3) * 0.07, 0, g > 0 ? z0 - e * w * 0.92 : z1 + e * w * 0.92), Q.setFromEuler(E.set(0, g > 0 ? 0 : Math.PI, 0)), U).premultiply(M2); o.leaf.setMatrixAt(o.leaf.count++, M3); o.pane.setMatrixAt(o.pane.count++, M3); }
      } else if (o.far.count < A) o.far.setMatrixAt(o.far.count++, M2); else continue;
      if (d < 160) s.axles.forEach((z, i) => { for (const x of [-1.1, 1.1]) if (wheels.count < wheels.instanceMatrix.count) { M3.compose(V.set(x, WHEEL, z), Q.setFromEuler(E.set(c.roll, i ? 0 : c.steer ?? 0, 0, 'YXZ')), U).premultiply(M2); wheels.setMatrixAt(wheels.count++, M3); } });
      if (d < 200) for (const [x, y, z, ry, w, h] of [[0, 2.57, s.H - 0.06, 0, 1.75, 1.15], [-1.262, 2.56, s.H - 2.55, -Math.PI / 2, 1.3, 0.85], [0, 2.58, -s.H - 0.005, Math.PI, 1.2, 0.8]]) if (signs.count < signN) { row.array[signs.count] = c.w.row; M3.compose(V.set(x, y, z), Q.setFromEuler(E.set(ry ? 0 : -0.13, ry, 0, 'YXZ')), col.set(w, h, 1)).premultiply(M2); signs.setMatrixAt(signs.count++, M3); }
    }
    for (const m of [wheels, signs, ...Object.values(I).flatMap((o) => Object.values(o))]) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; } row.needsUpdate = true;
  }

  /* ---------- every picture ---------- */
  let turn = 0, tick = 0;
  const pseudo = [];
  const api = {
    routes, stops, list, near, riding: null, credit: data.about, at, get close() { return close; },
    on(f) { tell.add(f); return () => tell.delete(f); },
    set night(v) { night.value = v; for (const b of boards) b.m.material.emissiveIntensity = 0.12 + v * 0.75; },
    update(dt, P, cam, show = true) {
      // far buses take turns: an eighth of them in every picture
      turn = (turn + 1) % 8; near.length = 0; const R = NEAR;
      for (const c of list) { const d = Math.hypot(c.x - P.x, c.z - P.z); c.hl = base_(c).H; c.hw = 1.29; if (show && (d < R || api.riding === c) && c.x) near.push(c); else if (c.id % 8 === turn || !c.x) far(c, c.x ? dt * 8 : 0.01); }
      for (const c of near) drive(c, dt, P);
      // for the cars a bus is three things in a row
      let n = 0; for (const c of near) for (const f of [base_(c).H - 2, 0, 2 - base_(c).H]) { const o = (pseudo[n] ??= {}); n++; o.x = c.x + Math.sin(c.yaw) * f; o.z = c.z + Math.cos(c.yaw) * f; o.yaw = c.yaw; o.v = c.v; o.red = c.red; } life.others.length = 0; for (let i = 0; i < n; i++) life.others.push(pseudo[i]);
      if (Math.hypot(P.x - spotX, P.z - spotZ) > 25) placeStops(P);
      if ((tick -= dt) < 0) { tick = 0.5; crowd(P, 0.5); }
      if (show) draw(cam);
    },
    hide() { for (const m of [wheels, signs, ...Object.values(I).flatMap((o) => Object.values(o))]) m.visible = false; },
    // keep the player out of the buses, and out of the glass of a shelter
    push(x, z, r) {
      for (const c of near) { if (c === api.riding || Math.abs(c.x - x) > 9 || Math.abs(c.z - z) > 9) continue; const s = Math.sin(c.yaw), k = Math.cos(c.yaw), dx = x - c.x, dz = z - c.z, f = dx * s + dz * k, e = dx * k - dz * s, L = base_(c).H + r, W = 1.29 + r; if (Math.abs(f) > L || Math.abs(e) > W) continue; let nf = f, ne = e; if (W - Math.abs(e) < L - Math.abs(f)) ne = Math.sign(e || 1) * W; else nf = Math.sign(f || 1) * L; x = c.x + nf * s + ne * k; z = c.z + nf * k - ne * s; }
      for (const q of close) if (q.kind === 'shelter' && Math.abs(q.x - x) < 4 && Math.abs(q.z - z) < 4) { const dx = x - q.x, dz = z - q.z, u = dx * q.c - dz * q.s + 0.6, v = dx * q.s + dz * q.c; if (Math.abs(u) < 0.08 + r && Math.abs(v) < 1.9 + r) { const m = Math.sign(u || 1) * (0.08 + r) - u; x += m * q.c; z -= m * q.s; } }
      return [x, z];
    },
    // the bus you can get into or wave at from here: { bus, open }
    offer(P) {
      let best = null; for (const c of near) { const s = Math.sin(c.yaw), k = Math.cos(c.yaw), dx = P.x - c.x, dz = P.z - c.z, f = dx * s + dz * k, e = dx * k - dz * s, H = base_(c).H, open = c.hold > 1.3 && c.door > 0.5; if (open && Math.abs(f) < H + 1 && e < 0 && e > -4.5) return { bus: c, open: true }; if (!open && c.hold <= 0 && f > H + 6 && f < 75 && e < 2 && e > -9 && c.pull === undefined && (!best || f < best.f)) best = { bus: c, open: false, f }; }
      return best;
    },
    wave(c, P) { const s = Math.sin(c.yaw), k = Math.cos(c.yaw), f = (P.x - c.x) * s + (P.z - c.z) * k; let best = null; for (let q = c.s + 8; q < Math.min(c.w.len - 8, c.s + f + 30); q += 1) { at(c.w, q, a); const d = Math.hypot(a.x - P.x, a.z - P.z); if (!best || d < best[0]) best = [d, q]; } if (best) c.pull = Math.max(c.s + (c.v * c.v) / 2 + 2, best[1] - base_(c).doors[0][0] + 0.6); },
    board(c) { api.riding = c; c.hold = Math.max(c.hold, 2.6); c.ring = false; say('board', c); },
    // ask for the next stop; without one close by the driver stops at the side
    ring() { const c = api.riding, q = c?.w.stops[c.next]; if (!c || c.hold > 0) return; c.ring = true; if (!q || q[0] - c.s > 260) c.pull = c.s + (c.v * c.v) / 1.6 + 12; say('ring', c); },
    leave() { const c = api.riding; if (!c) return null; api.riding = null; c.hold = Math.max(c.hold, 3); const D = base_(c).doors[1], p = local(c, -2.1, 0, (D[0] + D[1]) / 2); say('leave', c); return (api.out = [p[0], p[2]]); },
    // where the passenger stands
    seat(v) { const p = local(api.riding, -0.05, 0.38, base_(api.riding).doors[1][0] + 1.9); v.set(p[0], p[1], p[2]); },
    nextStop(c = api.riding) { const q = c?.w.stops[c.next]; return q ? { stop: stops[q[1]], in: q[0] - c.s } : null; },
  };
  for (const c of list) far(c, 0.01);
  return api;
}
