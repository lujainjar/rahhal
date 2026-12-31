// The yellow path on the street, from the car you drive to the place you have to go. It shows only while you sit at the wheel.
//   Where to: hud.heading, the place of hud.goal(...), or else an order from the phone or a shop marked there. Missions and jobs do nothing for it.
//   Which way: route() in police.js, but one-way streets count and it does not begin with a turn on the spot.
import * as T from 'three';
import { route } from './police.js';
import { hud } from '../ui/hud.js';

const STEP = 2, WIDE = 1.05; // metres from one row of the path to the next, half its width

// the way as rows [x, z, on a bridge?], one every 2 m, in the right-hand lane and round at the corners
export function rows(way) {
  const l = []; let left = 0;
  for (let i = 1; i < way.length; i++) {
    const [ax, az] = way[i - 1], [bx, bz, off = 0, up = 0] = way[i], d = Math.hypot(bx - ax, bz - az); if (d < 0.01) continue; const tx = (bx - ax) / d, tz = (bz - az) / d;
    for (; left < d; left += STEP) l.push([ax + tx * left - tz * off, az + tz * left + tx * off, up]);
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

  let way = null, goal = null, at = 0, drawn = -1, rest = 0, asking = 0, wrong = 0;
  const forget = () => { way = null; goal = null; drawn = -1; asking++; mesh.visible = false; };
  // the map between here and there comes first: the streets of the city load in big squares
  async function find(o, to) {
    const me = ++asking, R = geo.meta.region, d = Math.hypot(to[0] - o.x, to[1] - o.z), n = Math.ceil(d / (R / 2)) || 1, all = []; goal = [to[0], to[1]]; rest = 3; wrong = 0;
    for (let i = 0; i <= n; i++) { const a = o.x + ((to[0] - o.x) * i) / n, b = o.z + ((to[1] - o.z) * i) / n; all.push(geo.need(a - 450, b - 450, a + 450, b + 450)); }
    try { await Promise.all(all); } catch { return; } if (me !== asking) return;
    const l = route(geo, life, o.x, o.z, to[0], to[1], { yaw: o.yaw, wrong: 14, full: true }); way = l && rows(l); if (way && way.length < 3) way = null; at = 0; drawn = -1; if (!way) { mesh.visible = false; return; }
    way[0][3] = geo.ride(way[0][0], way[0][1], way[1][0] - way[0][0], way[1][1] - way[0][1], o.y);
  }
  // how high the street is there. Asked once for each row, one after the other, so the path stays on its bridge or below it
  const high = (i) => { const p = way[i]; if (p[3] !== undefined) return p[3]; const q = way[Math.min(way.length - 1, i + 1)], r = way[i - 1], tx = q[0] - r[0], tz = q[1] - r[1], d = Math.hypot(tx, tz) || 1; return (p[3] = geo.ride(p[0], p[1], tx / d, tz / d, high(i - 1), undefined, p[2] ? 1 : 0)); };
  function draw(o) {
    const from = Math.min(way.length - 1, at + Math.ceil(o.hl / STEP)), n = Math.min(MANY, way.length - from), end = from + n >= way.length; if (n < 3) { mesh.visible = false; return; }
    for (let k = at; k <= from; k += 40) high(k);
    for (let i = 0; i < n; i++) {
      const k = from + i, p = way[k], a = way[Math.max(0, k - 1)], b = way[Math.min(way.length - 1, k + 1)], tx = b[0] - a[0], tz = b[1] - a[1], d = Math.hypot(tx, tz) || 1, sx = (-tz / d) * WIDE, sz = (tx / d) * WIDE, y = high(k) + 0.06, f = Math.min(1, (i + 0.3) / 3, end ? 1 : (n - 1 - i) / 14);
      pos.set([p[0] - sx, y, p[1] - sz, p[0] + sx, y, p[1] + sz], i * 6); const v = (k % 1000) * STEP / 3.2; uv.set([0, v, 1, v], i * 4); col[i * 8 + 3] = col[i * 8 + 7] = f;
    }
    g.setDrawRange(0, (n - 1) * 6); for (const k of ['position', 'uv', 'color']) g.attributes[k].needsUpdate = true; mesh.visible = true; drawn = at;
  }
  // every picture. o: the car you drive, or null
  function update(dt, o) {
    const to = o && !w.flying && w.alt < 400 ? hud.heading : null; if (!to || Math.hypot(to[0] - o.x, to[1] - o.z) < 14) { if (goal) forget(); return; }
    rest -= dt; map.offset.y = (map.offset.y - dt * 0.7) % 1;
    const moved = !goal || Math.hypot(goal[0] - to[0], goal[1] - to[1]); if (!goal || (moved > 6 && (rest < 1 || moved > 60))) { find(o, to); return; } if (!way) { if (rest < 0) find(o, to); return; }
    let best = 1e9, n = at; for (let i = Math.max(0, at - 12); i < Math.min(way.length, at + 40); i++) { const d = Math.hypot(way[i][0] - o.x, way[i][1] - o.z); if (d < best) { best = d; n = i; } } at = n;
    // off the path, or the other way: look for a new one
    const a = way[Math.max(0, at - 1)], b = way[Math.min(way.length - 1, at + 1)], back = o.v > 3 && (b[0] - a[0]) * Math.sin(o.yaw) + (b[1] - a[1]) * Math.cos(o.yaw) < -1; wrong = best > 18 || back ? wrong + dt : 0;
    if (wrong > 1.2 && rest < 0) { find(o, to); return; }
    if (at !== drawn) draw(o);
  }
  return { update, mesh, get way() { return way; }, get at() { return at; }, get left() { return way ? (way.length - 1 - at) * STEP : null; } };
}
