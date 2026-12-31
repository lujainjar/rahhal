// The fast bus's own things on the street: a red-brown lane with low kerb blocks beside it, and raised stations where the floor of the bus and the floor
// of the station are level. Where there is room for a station: public/bus/stops.json (tools/bus/6-stations.mjs). Shape and height follow the way of the bus.
//   const L = makeLanes({ scene, geo, low, routes, stops, at })   L.near(P) every now and then, L.step() every picture
//   L.foot(x, z) -> height or null, L.solids: what nobody can walk through, L.live: Map stop -> station, L.beside(q, v, u) -> [x, z] on it
// The parts of a station (roof, columns, glass, gates, benches, machine, boards) come from Blender: public/bus/station.glb, tools/station-model/. Their places: build() below.
//   L.step(P, cam): the roof over you turns to glass when the camera looks down on it
// For the traffic: street.bus = how far from the middle of the street the lane lies (to the right, in metres)
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const EDGE = 1.42, TOP = 0.4; // from the middle of the bus to the station, and how high the station is over the street
const RED = '#8e1029', clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rgb = (h) => { const c = new T.Color(h); return [c.r, c.g, c.b]; };
const dye = (g, hex) => { const q = g.index ? g.toNonIndexed() : g, n = q.attributes.position.count, a = new Float32Array(n * 3), c = rgb(hex); for (let i = 0; i < n; i++) a.set(c, i * 3); q.setAttribute('color', new T.BufferAttribute(a, 3)); q.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2).fill(0.3), 2)); return q; };
const box = (w, h, d, x, y, z, c, rz = 0) => dye(new T.BoxGeometry(w, h, d).rotateZ(rz).translate(x, y, z), c), rod = (r, h, x, y, z, c, n = 8) => dye(new T.CylinderGeometry(r, r, h, n).translate(x, y, z), c);

export function makeLanes({ scene, geo, low, routes, stops, at, base = '/' }) {
  const night = { value: 0 }, o = {}, o2 = {};
  // where the way is and where it goes, also a little before its start and after its end
  const pose = (w, s) => { const k = clamp(s, 0, w.len); at(w, Math.max(0, k - 1), o); const x = o.x, z = o.z; at(w, Math.min(w.len, k + 1), o); const l = Math.hypot(o.x - x, o.z - z) || 1, tx = (o.x - x) / l, tz = (o.z - z) / l; at(w, k, o); return { x: o.x + tx * (s - k), z: o.z + tz * (s - k), tx, tz, b: o.b }; };

  /* ---------- the pictures: worn paint, floor tiles ---------- */
  const paper = (n, f) => { const c = document.createElement('canvas'); c.width = c.height = n; f(c.getContext('2d'), n); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = low ? 2 : 8; return t; };
  const grain = (g, n, from, k) => { for (let i = 0; i < k; i++) { const v = from + Math.random() * (255 - from), a = Math.random() * 0.35; g.fillStyle = `rgba(${v},${v},${v},${a})`; const r = 0.6 + Math.random() * 2.2; g.fillRect(Math.random() * n, Math.random() * n, r, r); } };
  const paintT = paper(256, (g, n) => { g.fillStyle = '#e2e2e2'; g.fillRect(0, 0, n, n); grain(g, n, 90, 9000); g.strokeStyle = 'rgba(70,60,55,.22)'; for (let i = 0; i < 7; i++) { g.lineWidth = 0.6 + Math.random(); g.beginPath(); let x = Math.random() * n, y = Math.random() * n; g.moveTo(x, y); for (let k = 0; k < 6; k++) g.lineTo((x += (Math.random() - 0.5) * 60), (y += (Math.random() - 0.5) * 60)); g.stroke(); } });
  const tileT = paper(256, (g, n) => { g.fillStyle = '#f4f2ee'; g.fillRect(0, 0, n, n); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 226 + Math.random() * 22; g.fillStyle = `rgb(${v},${v - 2},${v - 6})`; g.fillRect(i * 64 + 1, j * 64 + 1, 62, 62); } grain(g, n, 150, 3500); g.fillStyle = 'rgba(95,90,82,.55)'; for (let i = 0; i < 4; i++) { g.fillRect(i * 64, 0, 1.6, n); g.fillRect(0, i * 64, n, 1.6); } });
  const laneM = new T.MeshStandardMaterial({ vertexColors: true, map: paintT, roughness: 0.93, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -12 }), kerbM = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }),
    solidM = new T.MeshStandardMaterial({ vertexColors: true, map: tileT, roughness: 0.72, side: T.DoubleSide }), paneM = new T.MeshStandardMaterial({ color: '#a9c4c6', roughness: 0.05, transparent: true, opacity: 0.13, depthWrite: false, side: T.DoubleSide });
  solidM.onBeforeCompile = (s) => { s.uniforms.night = night; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float night;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vColor.rgb*step(.97,vColor.r)*step(.8,vColor.g)*step(vColor.b,.75)*(night*2.6+.1);'); };

  const metalM = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.55 }), ghost = (m) => { const g = m.clone(); g.onBeforeCompile = m.onBeforeCompile; g.transparent = true; g.depthWrite = false; g.opacity = 1; return g; }, ghosts = [ghost(solidM), ghost(metalM)]; Object.assign(paneM, { envMapIntensity: 0.9 });
  // the parts from Blender. squeeze: a narrower station has the same parts, only the empty middle of the floor is shorter
  const parts = {}, BACK = 3.9, ready = new GLTFLoader().loadAsync(base + 'bus/station.glb').then((g) => g.scene.traverse((m) => { if (!m.isMesh) return; const [n, k] = m.name.split('_'), q = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, c = q.attributes.color, N = q.attributes.position.count, C = new Float32Array(N * 3), U = new Float32Array(N * 2).fill(0.3), o = new T.BufferGeometry(); for (let i = 0; i < N; i++) { C[i * 3] = c.getX(i); C[i * 3 + 1] = c.getY(i); C[i * 3 + 2] = c.getZ(i); }
    o.setAttribute('position', q.attributes.position); o.setAttribute('normal', q.attributes.normal); if (k !== 'pane') { o.setAttribute('color', new T.BufferAttribute(C, 3)); o.setAttribute('uv', new T.BufferAttribute(U, 2)); } (parts[n] ??= {})[k] = o; }));
  const squeeze = (g, back) => { const q = g.clone(), d = BACK - back; if (d > 0.01) { const p = q.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); if (x < -0.35) p.setX(i, x < -3.2 ? x + d : -0.35 + ((x + 0.35) * (2.85 - d)) / 2.85); } } return q; };

  /* ---------- the lane ---------- */
  const SEGS = 20, COLS = 5, VERTS = SEGS * 2 * COLS, SLOTS = low ? 22 : 60, REACH = low ? 150 : 270, KERBS = 32, pieces = [], RC = rgb('#8b4636'), WC = rgb('#dcd8cd');
  { // the same street belongs to many lines: each piece of it once
    const seen = new Map(), key = (x, z) => (Math.round(x / 4) + 9000) * 20000 + Math.round(z / 4) + 9000, D = 0.95;
    for (const r of routes) if (r.brt) for (const w of r.ways) {
      let from = null; const end = (s) => { if (from !== null && s - from > 3) pieces.push({ w, s0: from, s1: s }); from = null; };
      for (let s = 0; s <= w.len; s += 4) {
        const p = pose(w, s); let old = false; for (let i = -1; i < 2 && !old; i++) for (let j = -1; j < 2 && !old; j++) for (const q of seen.get(key(p.x + i * 4, p.z + j * 4)) ?? []) if (q.w !== w && q.tx * p.tx + q.tz * p.tz > D && Math.abs((q.x - p.x) * p.tz - (q.z - p.z) * p.tx) < 1.6 && Math.abs((q.x - p.x) * p.tx + (q.z - p.z) * p.tz) < 3) { old = true; break; }
        if (old) { end(s); continue; } if (from === null) from = s; const k = key(p.x, p.z), l = seen.get(k), q = { ...p, w }; l ? l.push(q) : seen.set(k, [q]); if (s - from >= 39.9) { end(s); from = s; }
      }
      end(w.len);
    }
    for (const c of pieces) { const p = pose(c.w, (c.s0 + c.s1) / 2); c.x = p.x; c.z = p.z; }
  }
  const laneG = new T.BufferGeometry(), LP = new Float32Array(SLOTS * VERTS * 3), LN = new Float32Array(LP.length), LC = new Float32Array(LP.length), LU = new Float32Array(SLOTS * VERTS * 2);
  { const idx = []; for (let k = 0; k < SLOTS; k++) for (let i = 0; i < SEGS; i++) for (const c of [0, 2, 3]) { const a = (k * SEGS + i) * 2 * COLS + c, b = a + COLS; idx.push(a, a + 1, b, a + 1, b + 1, b); } laneG.setIndex(idx); for (let i = 1; i < LN.length; i += 3) LN[i] = 1; for (const [n, a, d] of [['position', LP, 3], ['normal', LN, 3], ['color', LC, 3], ['uv', LU, 2]]) laneG.setAttribute(n, new T.BufferAttribute(a, d)); }
  const lane = new T.Mesh(laneG, laneM); lane.frustumCulled = false; lane.receiveShadow = true; scene.add(lane);
  // a kerb block: round on top, yellow ends
  const block = (() => { const L = 0.85, P = [[-0.12, -0.12], [-0.115, 0.07], [-0.06, 0.125], [0.06, 0.125], [0.115, 0.07], [0.12, -0.12]], pos = [], col = [], G = rgb('#c9c5b8'), Y = rgb('#d9a21c'), q = (a, b, c, d, k) => { for (const v of [a, b, c, a, c, d]) { pos.push(...v); col.push(...k); } }; for (const [z0, z1, k] of [[-L, -L + 0.28, Y], [-L + 0.28, L - 0.28, G], [L - 0.28, L, Y]]) for (let i = 0; i + 1 < P.length; i++) { const [x0, y0] = P[i], [x1, y1] = P[i + 1], e = (z) => (Math.abs(z) > L - 0.01 ? 0.8 : 1); q([x0 * e(z0), y0, z0], [x0 * e(z1), y0, z1], [x1 * e(z1), y1 * e(z1), z1], [x1 * e(z0), y1 * e(z0), z0], k); } for (const s of [-1, 1]) for (let i = 1; i + 1 < P.length; i++) { const t = [P[0], P[i], P[i + 1]].map(([x, y]) => [x * 0.8, y > 0 ? y * 0.8 : y, s * L]); for (const v of s > 0 ? [t[0], t[2], t[1]] : t) { pos.push(...v); col.push(...Y); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g; })();
  const kerbs = new T.InstancedMesh(block, kerbM, SLOTS * KERBS); kerbs.frustumCulled = false; kerbs.receiveShadow = true; kerbs.castShadow = !low; const NIL = new T.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < SLOTS * KERBS; i++) kerbs.setMatrixAt(i, NIL); scene.add(kerbs); const used = new Uint8Array(SLOTS), seenKerbs = () => { let n = SLOTS; while (n && !used[n - 1]) n--; kerbs.count = n * KERBS; kerbs.visible = n > 0; }; seenKerbs(); // where there is no bus lane nothing is drawn

  // the street under the bus, if it has a lane to give away: its own one, or the right lane of a wide one-way street
  function under(p) {
    let b = null, best = 9; for (const q of geo.roadsAt(p.x, p.z)) { if (!q.r.drive || q.e > 0.2 || !!q.r.bridge !== !!p.b) continue; const l = Math.hypot(q.s.bx - q.s.ax, q.s.bz - q.s.az) || 1, tx = (q.s.bx - q.s.ax) / l, tz = (q.s.bz - q.s.az) / l, c = tx * p.tx + tz * p.tz; if (Math.abs(c) < 0.975) continue; const own = q.r.c === 'service' && q.r.w < 5; if (!own && !(q.r.one && c > 0 && q.r.w >= 8.9)) continue; const k = q.e - (own ? 3 : 0); if (k < best) { best = k; b = { r: q.r, own, off: (q.x - p.x) * p.tz - (q.z - p.z) * p.tx }; } }
    return b; // off: the bus is so far to the right of the middle
  }
  const crossing = (x, z, tx, tz) => geo.roadsAt(x, z).some((q) => { if (!q.r.drive || q.r.bridge || q.e > 2.2) return false; const l = Math.hypot(q.s.bx - q.s.ax, q.s.bz - q.s.az) || 1; return Math.abs((q.s.bx - q.s.ax) * tz - (q.s.bz - q.s.az) * tx) / l > 0.3; });
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), U = new T.Vector3(1, 1, 1);
  const X4 = new Float32Array(COLS * 3), rowAt = (c, i, len, X) => { // one line across the lane: five points, or nothing where the street has no lane to give
    const p = pose(c.w, c.s0 + (len * i) / SEGS), u = under(p); if (!u) return false; const R = u.own ? 1.6 : Math.min(1.62, u.r.w / 2 - 0.12 - u.off); if (!u.own) u.r.bus = u.off; if (R < 0.9) return false;
    [-1.6, -1.47, -1.47, (R - 1.47) / 2, R].forEach((d, k) => { const x = p.x - p.tz * d, z = p.z + p.tx * d; X[k * 3] = x; X[k * 3 + 1] = geo.ride(x, z, p.tx, p.tz, undefined, undefined, p.b) + 0.03; X[k * 3 + 2] = z; }); return true;
  };
  let X3 = new Float32Array(COLS * 3), X5 = X4;
  function drawPiece(c, slot) {
    const len = c.s1 - c.s0, y = (x, z, p) => geo.ride(x, z, p.tx, p.tz, undefined, undefined, p.b) + 0.03; let n = 0, was = rowAt(c, 0, len, X3);
    for (let i = 0; i < SEGS; i++) {
      const now = rowAt(c, i + 1, len, X5), a = (slot * SEGS + i) * 2 * COLS;
      for (let e = 0; e < 2; e++) { const X = e ? X5 : X3, f0 = c.s0 * 7 + (i + e) * 2.1; for (let k = 0; k < COLS; k++) { const j = (a + e * COLS + k) * 3, h = k * 3, C = k < 2 ? WC : RC, f = 0.93 + 0.12 * Math.sin(f0 + k); for (let m = 0; m < 3; m++) { LP[j + m] = was && now ? X[h + m] : 0; LC[j + m] = C[m] * f; } LU[(a + e * COLS + k) * 2] = X[h] / 3.1; LU[(a + e * COLS + k) * 2 + 1] = X[h + 2] / 3.1; } }
      [X3, X5] = [X5, X3]; was = now;
    }
    for (let s = 1.2; s < len - 0.9 && n < KERBS; s += 2.6) {
      const p = pose(c.w, c.s0 + s), u = under(p); if (!u) continue;
      for (const e of u.own ? [-1, 1] : [-1]) { const d = e * 1.78, x = p.x - p.tz * d, z = p.z + p.tx * d; if (n >= KERBS || crossing(x, z, p.tx, p.tz) || (!p.b && geo.street(x - p.tz * e * 0.5, z + p.tx * e * 0.5).d > -0.35) || close.some((q) => q.h && Math.hypot(q.x - x, q.z - z) < q.d + 3 && e > 0)) continue; const f = pose(c.w, c.s0 + s + 0.8), g = y(x, z, p), h = y(f.x - f.tz * d, f.z + f.tx * d, f); kerbs.setMatrixAt(slot * KERBS + n++, M.compose(V.set(x, g, z), Q.setFromEuler(E.set(-Math.atan2(h - g, 0.8), Math.atan2(p.tx, p.tz), 0, 'YXZ')), U)); }
    }
    used[slot] = n ? 1 : 0; seenKerbs();
    for (; n < KERBS; n++) kerbs.setMatrixAt(slot * KERBS + n, NIL);
  }

  /* ---------- the stations ---------- */
  const live = new Map(), solids = []; let close = [], seen = null, fog = 0;
  for (const r of routes) if (r.brt) for (const w of r.ways) for (const [s, i] of w.stops) if (stops[i].h && !stops[i].way) stops[i].way = [w, s];
  // everything written on a station, in one picture: the name, the board of the next buses, the line map, the pillar outside. Pieces: [x, y, w, h] of 1280 x 1024
  const ART = { name: [0, 0, 1024, 176], next: [0, 176, 1024, 112], map: [0, 288, 1024, 641], post: [1024, 0, 256, 1024] };
  function mark(g, x, y, r, a, b) { g.save(); g.fillStyle = a; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.clip(); g.fillStyle = b; for (const [dx, dy, w] of [[-0.55, 0.15, 0.75], [0.5, 0.02, 0.9]]) { g.beginPath(); g.ellipse(x + dx * r, y + (dy + 0.62) * r, w * r, 0.62 * r, 0, 0, 7); g.fill(); } g.fillStyle = a; g.fillRect(x - r, y + 0.52 * r, 2 * r, 0.1 * r); g.restore(); } // our own mark: two hills and a road
  function write(q) {
    const k = low ? 0.5 : 1, c = document.createElement('canvas'); c.width = 1280 * k; c.height = 1024 * k; const g = c.getContext('2d'); g.scale(k, k); g.textBaseline = 'middle';
    const text = (t, x, y, font, col, al = 'center', max = 900) => { g.font = font; g.fillStyle = col; g.textAlign = al; g.direction = /[\u0600-\u06ff]/.test(t) ? 'rtl' : 'ltr'; g.fillText(t, x, y, max); }, AR = 'Tajawal, sans-serif', EN = 'Changa, sans-serif', ar = q.ar || 'محطة الباص السريع', en = q.en || 'Fast bus station';
    g.fillStyle = RED; g.fillRect(0, 0, 1024, 176); mark(g, 92, 88, 62, '#f7f3ea', RED); text(ar, 996, 66, `800 82px ${AR}`, '#fff', 'right', 560); text(en, 996, 138, `600 36px ${EN}`, '#f1dfd6', 'right', 560); text('BRT', 178, 74, `800 74px ${EN}`, '#fff', 'left', 200);
    g.font = `700 34px ${AR}`; g.fillStyle = '#f1dfd6'; g.textAlign = 'left'; g.direction = 'rtl'; g.fillText('الباص السريع', 178, 134, 200);
    // the next buses: every line that stops here and where it goes
    const here = routes.filter((r) => q.routes.includes(r.no) && r.brt), to = (r) => { const w = r.ways.find((w) => w.stops.some(([, i]) => stops[i] === q)) ?? r.ways[0]; return [w, w.to?.ar ?? stops[w.stops.at(-1)[1]].ar ?? '']; };
    g.fillStyle = '#0d0f10'; g.fillRect(0, 176, 1024, 112); here.slice(0, 2).forEach((r, i, l) => { const x = l.length > 1 ? 1000 - i * 512 : 900, w = l.length > 1 ? 330 : 640; text(r.no, x, 234, `800 66px ${EN}`, '#ffb21e', 'right'); text(to(r)[1], x - 130, 234, `700 50px ${AR}`, '#ffb21e', 'right', w); });
    // the line map: every stop of the lines, and where you are
    g.fillStyle = '#f8f5ee'; g.fillRect(0, 288, 1024, 641); g.fillStyle = RED; g.fillRect(0, 288, 1024, 84); mark(g, 52, 330, 30, '#f7f3ea', RED); text('خريطة الباص السريع', 994, 332, `800 46px ${AR}`, '#fff', 'right', 460); text('Fast bus map', 100, 332, `600 30px ${EN}`, '#f1dfd6', 'left', 300);
    const L = here.slice(0, 2), COL = [RED, '#1c659f'], H = 548 / Math.max(1, L.length); L.forEach((r, j) => {
      const [w, end] = to(r), l = w.stops.map(([, i]) => stops[i]), y = 372 + H * (j + 0.72), x = (i) => 976 - (i * 910) / Math.max(1, l.length - 1), big = L.length < 2 ? 1.25 : 1; g.fillStyle = COL[j]; g.beginPath(); g.roundRect(930, y + 28, 64, 38, 8); g.fill(); text(r.no, 962, y + 48, `800 28px ${EN}`, '#fff'); text(`باتجاه ${end}`, 916, y + 48, `700 26px ${AR}`, '#33302c', 'right', 420); g.fillRect(x(l.length - 1), y - 5, x(0) - x(l.length - 1), 10);
      l.forEach((s, i) => { const me = s === q; g.fillStyle = me ? '#ffb21e' : '#fff'; g.strokeStyle = COL[j]; g.lineWidth = 4; g.beginPath(); g.arc(x(i), y, me ? 14 : 8, 0, 7); g.fill(); g.stroke(); g.save(); g.translate(x(i) + 3, y - 20); g.rotate(Math.PI / 3.4); text(s.ar || s.en || '', 0, 0, `${me ? 800 : 700} ${me ? 29 * big : Math.min(26 * big, 860 / l.length)}px ${AR}`, me ? RED : '#33302c', 'right', H * 0.7); g.restore(); if (me) { text('أنت هنا', x(i), y + 34, `800 24px ${AR}`, RED); } });
    });
    // the pillar outside
    g.fillStyle = RED; g.fillRect(1024, 0, 256, 1024); mark(g, 1152, 120, 82, '#f7f3ea', RED); text('BRT', 1152, 262, `800 84px ${EN}`, '#fff'); text('الباص السريع', 1152, 336, `700 38px ${AR}`, '#f1dfd6'); g.fillStyle = '#f7f3ea'; g.fillRect(1024, 400, 256, 150); text(ar, 1152, 452, `800 40px ${AR}`, RED, 'center', 232); text(en, 1152, 512, `600 24px ${EN}`, '#33302c', 'center', 232); q.routes.slice(0, 5).forEach((no, i) => { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(1092, 590 + i * 78, 120, 60, 10); g.fill(); text(no, 1152, 622 + i * 78, `800 44px ${EN}`, RED); });
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = low ? 2 : 8; return t;
  }
  const page = (w, h, [x, y, W, H]) => { const g = new T.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, (x + u.getX(i) * W) / 1280, 1 - (y + (1 - u.getY(i)) * H) / 1024); return g; };
  function build(q) {
    const [w, s] = q.way, { h, ramp } = q, W = q.w * 2, n = Math.ceil((2 * h) / 1.4), secs = [], half = 6, ax = [3.3, -2.6];
    for (let i = 0; i <= n; i++) { const v = -h + (2 * h * i) / n, p = pose(w, s + v); p.v = v; p.e = EDGE; p.r = geo.ride(p.x, p.z, p.tx, p.tz, undefined, undefined, p.b); let hi = -1e9, lo = 1e9; for (let u = 0.9; u <= W; u += 0.5) { const g = geo.walkY(p.x - p.tz * (EDGE + u), p.z + p.tx * (EDGE + u)); hi = Math.max(hi, g); lo = Math.min(lo, g); } p.hi = hi; p.lo = Math.min(lo, p.r); secs.push(p); }
    // where the street bends, the long bus swings out: the edge keeps clear of it
    for (let k = -h - 6; k <= h + 6; k += 1) { const a = pose(w, s + k + ax[0]), b = pose(w, s + k + ax[1]), l = Math.hypot(a.x - b.x, a.z - b.z) || 1, ux = (a.x - b.x) / l, uz = (a.z - b.z) / l, m = -ax[1] / (ax[0] - ax[1]), cx = b.x + (a.x - b.x) * m, cz = b.z + (a.z - b.z) * m; for (const p of secs) { const f = (p.x - cx) * ux + (p.z - cz) * uz; if (Math.abs(f) > half) continue; const side = -((p.x - cx) * -uz + (p.z - cz) * ux) + EDGE; if (side > p.e) p.e = Math.min(side, EDGE + 0.5); } }
    // level with the floor of the bus, a smooth line, and never lower than the ground it stands on
    const want = secs.map((p) => Math.max(p.r + TOP, p.hi + 0.03)); secs.forEach((p, i) => { let a = 0, m = 0; for (let j = -2; j <= 2; j++) { const v = want[clamp(i + j, 0, n)]; a += v; m++; } p.y = a / m; });
    const st = { q, W, h, secs, ramps: [], solids: [], group: new T.Group(), x: q.x, z: q.z, R: h + 9 }, P = [], NO = [], C = [], UV = [], add = [], glass = [], at3 = (p, u, y) => [p.x - p.tz * (p.e + u), y, p.z + p.tx * (p.e + u)];
    const quad = (a, b, c, d, col, tile) => { const x1 = b[0] - a[0], y1 = b[1] - a[1], z1 = b[2] - a[2], x2 = d[0] - a[0], y2 = d[1] - a[1], z2 = d[2] - a[2]; let nx = y1 * z2 - z1 * y2, ny = z1 * x2 - x1 * z2, nz = x1 * y2 - y1 * x2; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; for (const v of [a, b, c, a, c, d]) { P.push(v[0] - q.x, v[1] - q.y, v[2] - q.z); NO.push(nx, ny, nz); C.push(...col); UV.push(...(tile ? [v[0] / 1.6, v[2] / 1.6] : [0.3, 0.3])); } };
    const FLOOR = rgb('#b3b0a9'), YEL = rgb('#e3a51d'), RUB = rgb('#26282a'), CON = rgb('#a39d90'), BUMP = rgb('#c9682f'), cols = [[0, 0.1, RUB, 0], [0.1, 0.24, YEL, 0], [0.24, 0.42, FLOOR, 1], [0.42, 0.72, BUMP, 1], [0.72, W, FLOOR, 1]];
    for (let i = 0; i < n; i++) { const a = secs[i], b = secs[i + 1]; for (const [u0, u1, c, t] of cols) quad(at3(a, u0, a.y), at3(b, u0, b.y), at3(b, u1, b.y), at3(a, u1, a.y), c, t); quad(at3(a, 0, a.r - 0.3), at3(b, 0, b.r - 0.3), at3(b, 0, b.y), at3(a, 0, a.y), CON); quad(at3(b, W, b.lo - 0.6), at3(a, W, a.lo - 0.6), at3(a, W, a.y), at3(b, W, b.y), CON); }
    const near0 = Math.min(0.85, W - 1.1); // the ramp is as wide as the pavement
    for (const e of [0, 1]) { const p = secs[e ? n : 0], g = e ? 1 : -1; quad(at3(p, 0, p.lo - 0.6), at3(p, W, p.lo - 0.6), at3(p, W, p.y), at3(p, 0, p.y), CON); if (!ramp[e]) continue; let L = ramp[e]; const far = (l) => { const m = pose(w, s + g * (h + l)); m.e = p.e; const x = at3(m, (near0 + W) / 2, 0); m.y = geo.walkY(x[0], x[2]); return m; }; for (let l = 2.5; l <= ramp[e]; l += 0.5) if (Math.abs(p.y - far(l).y) / l < 0.12) { L = l; break; }
      const k = Math.max(2, Math.round(L / 1.2)), R = { e, L, u0: near0, y0: p.y, y1: far(L).y + 0.01 }, y = (f) => R.y0 + (R.y1 - R.y0) * f; st.ramps.push(R); let a = p; for (let i = 1; i <= k; i++) { const b = pose(w, s + g * (h + (L * i) / k)); b.e = p.e; const y0 = y((i - 1) / k), y1 = y(i / k); quad(at3(a, near0, y0), at3(b, near0, y1), at3(b, W, y1), at3(a, W, y0), FLOOR, 1); for (const u of [near0, W]) quad(at3(a, u, Math.min(y0, R.y1) - 0.9), at3(b, u, Math.min(y1, R.y1) - 0.9), at3(b, u, y1), at3(a, u, y0), CON); rail(a, b, y0, y1, W - 0.05); rail(a, b, y0, y1, near0 + 0.05); a = b; } }
    function rail(a, b, y0, y1, u) { const G = rgb('#6c7377'), A = at3(a, u, y0), B = at3(b, u, y1); for (const [t, k] of [[1.02, 0.025], [0.55, 0.014]]) for (const [dx, dy] of [[k, 0], [0, k]]) { const up = dy ? [0, k, 0] : [(-a.tz) * k, 0, a.tx * k]; quad([A[0] - up[0], A[1] + t - up[1], A[2] - up[2]], [B[0] - up[0], B[1] + t - up[1], B[2] - up[2]], [B[0] + up[0], B[1] + t + up[1], B[2] + up[2]], [A[0] + up[0], A[1] + t + up[1], A[2] + up[2]], G); } add.push(rod(0.026, 1.04, B[0] - q.x, B[1] + 0.5 - q.y, B[2] - q.z, '#6c7377', 6)); st.solids.push([A[0], A[2], B[0], B[2], 0.04]); }
    // ways in at both ramps, and between them one bay after the other: columns, glass, roof, and what stands in it
    const between = (v) => { const f = clamp(((v + h) / (2 * h)) * n, 0, n - 0.001), i = f | 0, a = secs[i], b = secs[i + 1], t = f - i, k = (x) => a[x] + (b[x] - a[x]) * t, l = Math.hypot(k('tx'), k('tz')) || 1; return { x: k('x'), z: k('z'), tx: k('tx') / l, tz: k('tz') / l, e: k('e'), y: k('y'), r: k('r') }; }; st.between = between;
    const wide = W >= 3.4, back = wide ? W - 0.4 : W - 0.16, door = [0, 1].map((e) => wide && !!ramp[e]), v0 = -h + (door[0] ? 1.5 : 0.35), v9 = h - (door[1] ? 1.5 : 0.35), m = Math.max(1, Math.round((v9 - v0) / 4.4)), LEN = (v9 - v0) / m, over = [], steel = [], cover = [], made = {}, cut = (name, k) => (made[name + k] ??= squeeze(parts[name][k], back));
    const stand = (v, len = 0) => { const p = between(v), a = between(v - (len || 1) / 2), b = between(v + (len || 1) / 2), x = at3(p, 0, p.y); return new T.Matrix4().compose(new T.Vector3(x[0] - q.x, p.y - q.y, x[2] - q.z), new T.Quaternion().setFromEuler(new T.Euler(len ? -Math.atan2(b.y - a.y, len) : 0, Math.atan2(p.tx, p.tz), 0, 'YXZ')), new T.Vector3(1, 1, len ? len / 4.4 : 1)); };
    const put = (name, at, roof) => { for (const k in parts[name]) (k === 'pane' ? glass : roof ? (k === 'paint' ? cover : over) : k === 'paint' ? add : steel).push(cut(name, k).clone().applyMatrix4(at)); }, wall = (v, u, V, Y, w) => { const a = at3(between(v), u, 0), b = at3(between(V), Y, 0); st.solids.push([a[0], a[2], b[0], b[2], w]); };
    for (let i = 0; i <= m; i++) { const M = stand(v0 + i * LEN); put('frame', M); put('arm', M, 1); }
    for (let i = 0; i < m; i++) {
      const v = v0 + (i + 0.5) * LEN, M = stand(v, LEN), one = stand(v); put('roof', M, 1); put('wall', M); wall(v - LEN / 2, back, v + LEN / 2, back, 0.1);
      const kind = W < 1.9 ? (i === m >> 1 ? 'board' : '') : wide && m > 2 && i === 0 ? 'machine' : (i + (wide && m > 2 ? 0 : 1)) % 2 ? 'bench' : 'board'; if (kind) put(kind, one);
      if (kind === 'bench') wall(v - 1.1, back - 0.43, v + 1.1, back - 0.43, 0.25); if (kind === 'machine') { wall(v - 0.2, back - 0.42, v + 0.2, back - 0.42, 0.26); wall(v + 0.94, back - 0.42, v + 0.96, back - 0.42, 0.18); } if (kind === 'board') { wall(v - 1, back - 0.12, v + 1, back - 0.12, 0.08); (st.maps ??= []).push(one); }
      if (Math.abs(v) - LEN / 2 > 7.4 && wide) { put('screen', M); wall(v - LEN / 2 + 0.2, 0.59, v + LEN / 2 - 0.2, 0.59, 0.04); }
    }
    for (const e of [0, 1]) if (door[e]) { const v = (e ? 1 : -1) * (h - 0.75), M = stand(v); put('gate', M); put('beam', M, 1); for (const u of [1.83, 2.85]) wall(v - 0.55, u * (back / BACK), v + 0.55, u * (back / BACK), 0.1); for (const u of [0.65, back]) wall(v - 0.12, u, v + 0.12, u, 0.2); (st.gates ??= []).push(M); }
    for (let i = 0; i < n; i++) if (secs[i + 1].v <= v0 + 0.2 || secs[i].v >= v9 - 0.2) rail(secs[i], secs[i + 1], secs[i].y, secs[i + 1].y, W - 0.05);
    const top = new T.BufferGeometry(); for (const [k, a, d] of [['position', P, 3], ['normal', NO, 3], ['color', C, 3], ['uv', UV, 2]]) top.setAttribute(k, new T.Float32BufferAttribute(a, d));
    const signs = [], high = [], foot = ramp[0] ? 0 : ramp[1] ? 1 : -1, page_ = (list, g, M) => list.push(g.applyMatrix4(M));
    // the name on the edge of the roof for the street and over the gates, the next buses under the roof, the map, and the pillar at the foot of the way up
    { const v = v0 + (m >> 1) * LEN, M = stand(v); add.length && cover.push(...[-1.4, 1.4].map((z) => box(0.05, 0.3, 0.05, -0.38, 3.36, z, '#2e3235').applyMatrix4(M)), box(0.06, 0.78, 4.3, -0.38, 3.78, 0, '#2e3235').applyMatrix4(M)); for (const f of [1, -1]) page_(high, page(4.2, 0.72, ART.name).rotateY((f * Math.PI) / 2).translate(-0.38 + f * 0.035, 3.78, 0), M); }
    for (const M of st.gates ?? []) for (const f of [1, -1]) page_(high, page(Math.min(3.05, back - 1), 0.52, ART.name).rotateY(f > 0 ? 0 : Math.PI).translate(-0.42 - (back - 0.2) / 2, 3.0, f * 0.246), M);
    for (const v of m > 2 ? [v0 + LEN * 1.5, v9 - LEN * 1.5] : [0]) { const M = stand(v), w = Math.min(2.2, back - 0.5), x = -0.35 - w / 2; cover.push(box(w + 0.06, 0.3, 0.09, x, 2.62, 0, '#16181a').applyMatrix4(M), ...[-1, 1].map((s) => rod(0.012, 0.36, x + (s * w) / 2.6, 2.95, 0, '#83898b', 6).applyMatrix4(M))); for (const f of [1, -1]) page_(high, page(w, w * 0.109, ART.next).rotateY(f > 0 ? 0 : Math.PI).translate(x, 2.62, f * 0.048), M); }
    for (const M of st.maps ?? []) page_(signs, page(1.9, 1.19, ART.map).rotateY(Math.PI / 2).translate(-back + 0.182, 1.575, 0), M);
    if (foot >= 0) { const g = foot ? 1 : -1, p = secs[foot ? n : 0], o = pose(w, s + g * (h + 0.7)); o.e = p.e; const x = at3(o, 0.42, 0), y = geo.walkY(x[0], x[2]), M = new T.Matrix4().makeRotationY(Math.atan2(p.tx, p.tz)).setPosition(x[0] - q.x, y - q.y, x[2] - q.z); for (const k in parts.totem) (k === 'paint' ? add : steel).push(parts.totem[k].clone().applyMatrix4(M)); for (const f of [1, -1]) page_(signs, page(0.66, 2.64, ART.post).rotateY(f > 0 ? 0 : Math.PI).translate(0, 1.82, f * 0.104), M); st.solids.push([x[0] - p.tz * 0.25, x[2] + p.tx * 0.25, x[0] + p.tz * 0.25, x[2] - p.tx * 0.25, 0.12]); }
    const map = write(q), signM = new T.MeshStandardMaterial({ map, roughness: 0.5, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.12 + night.value * 0.75 }); st.signM = signM; const flat = (l) => mergeGeometries(l.map((g) => (g.index ? g.toNonIndexed() : g))), meshes = [[flat([top, ...add]), solidM], [flat(steel), metalM], [flat(glass), paneM], [flat(signs.length ? signs : [page(0.01, 0.01, ART.next)]), signM], [flat(cover), solidM], [flat(over), metalM], [flat(high), signM]].map(([g, m], i) => { const o = new T.Mesh(g, m); o.castShadow = m !== paneM && m !== signM; o.receiveShadow = m !== paneM; if (m === paneM) o.renderOrder = 3; st.group.add(o); return o; });
    st.back = back; st.roof = [meshes[4], meshes[5]]; st.high = meshes[6]; st.clear = (on) => { st.roof.forEach((o, i) => { o.material = on ? ghosts[i] : [solidM, metalM][i]; o.renderOrder = on ? 4 : 0; }); };
    st.group.position.set(q.x, q.y, q.z); scene.add(st.group); q.top = between(0).y;
    st.free = () => { scene.remove(st.group); for (const o of meshes) o.geometry.dispose(); map.dispose(); signM.dispose(); if (seen === st) seen = null; };
    return st;
  }
  // where on a station: metres from its edge (u) and along it (v), and how high the floor is there
  function where(st, x, z, out = o2) {
    if (Math.abs(x - st.x) > st.R || Math.abs(z - st.z) > st.R) return null; const S = st.secs, n = S.length - 1;
    for (let i = 0; i < n; i++) { const a = S[i], b = S[i + 1], L = b.v - a.v, f = ((x - a.x) * a.tx + (z - a.z) * a.tz) / L; if (f < -0.02 || f > 1.02) continue; const t = clamp(f, 0, 1), u = -(x - a.x) * a.tz + (z - a.z) * a.tx - (a.e + (b.e - a.e) * t); if (u < -4 || u > st.W + 4) continue; out.u = u; out.v = a.v + L * t; out.y = a.y + (b.y - a.y) * t; out.on = u >= 0 && u <= st.W; return out; }
    for (const r of st.ramps) { const p = S[r.e ? n : 0], g = r.e ? 1 : -1, f = (((x - p.x) * p.tx + (z - p.z) * p.tz) * g) / r.L, u = -(x - p.x) * p.tz + (z - p.z) * p.tx - p.e; if (f < 0 || f > 1 || u < -4 || u > st.W + 4) continue; out.u = u; out.v = g * (st.h + f * r.L); out.y = r.y0 + (r.y1 - r.y0) * f; out.on = u >= r.u0 && u <= st.W; return out; }
    return null;
  }

  /* ---------- what is near ---------- */
  const slots = new Array(SLOTS).fill(null), queue = []; let busy = false;
  async function work(job) { busy = true; try { await ready; await geo.need(job.x - 60, job.z - 60, job.x + 60, job.z + 60); job.run(); } catch (e) { console.warn('bus lane', e); } busy = false; }
  const api = {
    live, solids, night, pieces, EDGE, get left() { return queue.length + (busy ? 1 : 0); },
    set dark(v) { night.value = v; for (const s of live.values()) s.signM.emissiveIntensity = 0.12 + v * 0.75; },
    near(P, list) {
      close = list.filter((q) => q.h); const R = low ? 130 : 250;
      for (const [q, st] of live) if (Math.hypot(q.x - P.x, q.z - P.z) > R + 40) { st.free(); live.delete(q); }
      queue.length = 0; for (const q of close.slice(0, low ? 3 : 7)) if (q.way && !live.has(q) && Math.hypot(q.x - P.x, q.z - P.z) < R) queue.push({ x: q.x, z: q.z, run: () => { if (!live.has(q)) { live.set(q, build(q)); api.gather(); } } });
      const L = pieces.map((c) => [Math.hypot(c.x - P.x, c.z - P.z), c]).filter(([d]) => d < REACH).sort((a, b) => a[0] - b[0]).slice(0, SLOTS).map((c) => c[1]), keep = new Set(L); let change = false;
      slots.forEach((c, i) => { if (c && !keep.has(c)) { c.slot = undefined; slots[i] = null; LP.fill(0, i * VERTS * 3, (i + 1) * VERTS * 3); for (let k = 0; k < KERBS; k++) kerbs.setMatrixAt(i * KERBS + k, NIL); used[i] = 0; seenKerbs(); change = true; } }); if (change) fresh();
      for (const c of L) if (c.slot === undefined) queue.push({ x: c.x, z: c.z, run: () => { const i = slots.indexOf(null); if (i < 0 || c.slot !== undefined) return; slots[i] = c; c.slot = i; drawPiece(c, i); fresh(); } });
      api.gather();
    },
    step(dt, P, cam) {
      for (let k = 0; k < 2 && queue.length && !busy; k++) work(queue.shift()); if (!P || !cam) return;
      // from the camera to your head: does it go through a roof? Then this roof turns to glass
      let hit = null; const hy = P.y + 1.5, cy = cam.position.y; for (const st of live.values()) { const y = st.q.y + 3; if (cy < y || hy > y || Math.abs(P.x - st.x) > 60 || Math.abs(P.z - st.z) > 60) continue; const t = (y - hy) / (cy - hy), p = where(st, P.x + (cam.position.x - P.x) * t, P.z + (cam.position.z - P.z) * t); if (p && p.u > -0.6 && p.u < st.W + 0.9 && Math.abs(p.v) < st.h + 0.8) hit = st; }
      if (hit && hit !== seen) { seen?.clear(false); if (seen) seen.high.visible = true; seen = hit; fog = 0; hit.clear(true); } if (!seen) return;
      fog = clamp(fog + (hit ? dt : -dt) * 3.5, 0, 1); for (const g of ghosts) g.opacity = 1 - fog * 0.88; seen.high.visible = fog < 0.5; if (!hit && fog <= 0) { seen.clear(false); seen = null; }
    },
    gather() { solids.length = 0; for (const s of live.values()) solids.push(...s.solids); for (const q of close_()) solids.push(q); },
    foot(x, z) { for (const st of live.values()) { const p = where(st, x, z); if (p?.on) return p.y; } return null; },
    // for the camera: it does not go through the glass while you stand on a station
    blocks(P, x, y, z) { for (const st of live.values()) { if (y > st.q.y + 3 || Math.abs(P.x - st.x) > st.R || Math.abs(P.z - st.z) > st.R) continue; const a = where(st, P.x, P.z); if (!a?.on || Math.abs(a.v) > st.h) continue; const p = where(st, x, z); return !p ? false : p.u > st.back - 0.3; } return false; },
    where, station: (x, z, m = 0) => { for (const st of live.values()) { const p = where(st, x, z); if (p && p.u > -m && p.u < st.W + m) return st; } return null; },
    // a place on the station of stop q: v metres along, u metres from the edge
    beside(q, v, u) { const st = live.get(q); if (!st) return null; const p = st.between(clamp(v, -st.h + 0.4, st.h - 0.4)); return [p.x - p.tz * (p.e + u), p.z + p.tx * (p.e + u)]; },
    extra: [], // solids of the small stops, from buses.js
    // nobody walks through glass, railings and benches
    push(x, z, r) { for (const [ax, az, bx, bz, w] of solids) { if (Math.abs(ax - x) > 8 || Math.abs(az - z) > 8) continue; const dx = bx - ax, dz = bz - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1), ex = x - ax - dx * t, ez = z - az - dz * t, l = Math.hypot(ex, ez), m = r + w; if (l >= m) continue; if (l > 1e-4) { x += (ex / l) * (m - l); z += (ez / l) * (m - l); } else { const k = Math.hypot(dx, dz) || 1; x += (-dz / k) * m; z += (dx / k) * m; } } return [x, z]; },
  };
  const close_ = () => api.extra, fresh = () => { for (const k of ['position', 'color', 'uv']) laneG.attributes[k].needsUpdate = true; kerbs.instanceMatrix.needsUpdate = true; };
  return api;
}
