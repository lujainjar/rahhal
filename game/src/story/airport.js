// The airport and the desert highway. The real airport is about 30 km south of the centre, outside our map, so this is a small world of its own
// in the empty land south of the map: same sky, same sun, same walking. The shapes are made up (no real name or logo).
//   air.outside()  the kerb in front of the arrivals hall         air.road()  the highway: the car stands still and the land runs past
// Local metres: x along the building, z away from it. The highway goes along z, forward is -z.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const X = 2000, Z = 15500, ZR = 18500; // the hall; the highway
const TAU = Math.PI * 2, AR = '800 80px Tajawal, sans-serif';

export function makeAirport(w) {
  const { scene, city, geo, low } = w, Y = geo.hill(X, 11900) + 2, hall = new T.Group(), way = new T.Group(), made = [], near = (x, z) => x > X - 1800 && x < X + 1800 && z > Z - 700 && z < ZR + 1800;
  hall.position.set(X, Y, Z); way.position.set(X, Y, ZR); hall.visible = way.visible = false; scene.add(hall, way);
  const old = geo.raised; geo.raised = (x, z) => (z < 13000 ? old?.(x, z) ?? null : near(x, z) ? Y + (z < Z + 900 && Math.abs(z - Z - 22.5) > 7.5 && z > Z - 60 && z < Z + 42 ? 0.15 : 0) : null);
  const lights = [], keep = (o) => { made.push(o); return o; };
  const mat = (color, roughness = 0.85, more = {}) => keep(new T.MeshStandardMaterial({ color, roughness, ...more }));
  const tex = (f, rx, ry, srgb = true) => { const t = keep(new T.TextureLoader().load(`${w.base}tex/${f}.webp`)); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = low ? 4 : 12; t.repeat.set(rx, ry); if (srgb) t.colorSpace = T.SRGBColorSpace; return t; };
  const mesh = (g, m, to, sh = true) => { const o = new T.Mesh(keep(g), m); o.castShadow = sh; o.receiveShadow = true; to.add(o); return o; };
  const box = (a, b, c, x, y, z, r = 0) => new T.BoxGeometry(a, b, c).rotateY(r).translate(x, y, z), cyl = (a, b, h, n, x, y, z) => new T.CylinderGeometry(a, b, h, n).translate(x, y + h / 2, z);
  const canvas = (W, H, draw) => { const c = document.createElement('canvas'); c.width = W; c.height = H; draw(c.getContext('2d'), W, H); const t = keep(new T.CanvasTexture(c)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
  // many of one thing the city already has: palms, bushes, rocks
  const grow = (kind, list, to) => { for (const [g, m] of city.K[kind].parts) { const o = new T.InstancedMesh(g, m, list.length), M = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0); list.forEach(([x, z, s = 1, y = 0], i) => { o.setMatrixAt(i, M.compose(new T.Vector3(x, y, z), q.setFromAxisAngle(up, i * 2.4), new T.Vector3(s, s, s))); o.setColorAt(i, new T.Color(1, 1, 1)); }); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; to.add(o); } };
  let s = 11; const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

  /* ---------- the hall ---------- */
  function buildHall() {
    const stone = mat('#d9cdb8', 0.8), steel = mat('#8e9499', 0.35, { metalness: 0.7 }), dark = mat('#2a2f33', 0.5), paint = mat('#efece4', 0.7);
    mesh(new T.PlaneGeometry(3600, 3000).rotateX(-Math.PI / 2).translate(0, -0.06, 700), mat('#c7a67c', 1, { map: tex('hill', 90, 75) }), hall, false);
    const flat = (W, D, x, z, y, m) => mesh(new T.PlaneGeometry(W, D).rotateX(-Math.PI / 2).translate(x, y, z), m, hall, false);
    flat(420, 15, 0, 22.5, 0.01, mat('#8d8b88', 0.95, { map: tex('asphalt_d', 105, 3.7), normalMap: tex('asphalt_n', 105, 3.7, false) }));
    const tiles = mat('#d8cfc2', 0.7, { map: tex('walk_d', 105, 14), normalMap: tex('walk_n', 105, 14, false) }); mesh(box(420, 0.3, 75, 0, 0, -22.5), tiles, hall, false); mesh(box(420, 0.3, 12, 0, 0, 36), tiles, hall, false);
    mesh(mergeGeometries([...Array(9)].map((_, i) => box(0.55, 0.012, 14, -4.6 + i * 1.15, 0.022, 22.5))), paint, hall, false); // the crossing
    mesh(mergeGeometries([...Array(60)].filter((_, i) => Math.abs(i * 7 - 210) > 8).map((_, i) => box(2.6, 0.012, 0.14, -210 + i * 7 + (i > 28 ? 14 : 0), 0.022, 22.5))), paint, hall, false);

    // the roof: a row of shallow concrete domes on columns that open like palm trees
    const D = 18, N = low ? 10 : 18, shell = [], ribs = [], legs = [];
    for (let i = -4; i <= 4; i++) for (let j = 0; j < 3; j++) {
      const cx = i * D, cz = 6 - j * D, g = new T.PlaneGeometry(D, D, N, N).rotateX(-Math.PI / 2), p = g.attributes.position;
      for (let k = 0; k < p.count; k++) { const u = Math.abs(p.getX(k)) / (D / 2), v = Math.abs(p.getZ(k)) / (D / 2), r = Math.min(1, Math.hypot(u, v) / 1.32); p.setY(k, 8.1 + 4.2 * Math.sqrt(Math.max(0, 1 - r * r)) * (1 - 0.25 * Math.max(u, v) ** 6)); }
      g.computeVertexNormals(); shell.push(g.translate(cx, 0, cz));
      for (let a = 0; a < 12; a++) { const f = (a / 12) * TAU, pts = []; for (let q = 0; q <= 8; q++) { const e = (q / 8) * (D / 2) / Math.max(Math.abs(Math.sin(f)), Math.abs(Math.cos(f))), x = Math.sin(f) * e, z = Math.cos(f) * e, u = Math.abs(x) / (D / 2), v = Math.abs(z) / (D / 2), r = Math.min(1, Math.hypot(u, v) / 1.32); pts.push(new T.Vector3(cx + x, 7.98 + 4.2 * Math.sqrt(Math.max(0, 1 - r * r)) * (1 - 0.25 * Math.max(u, v) ** 6), cz + z)); } ribs.push(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 8, 0.11, 5)); }
    }
    for (let i = -5; i <= 4; i++) for (const z of [15, -3, -21]) { const x = i * D + D / 2; legs.push(cyl(0.34, 0.46, 5.4, 14, x, 0, z)); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const c = new T.CatmullRomCurve3([new T.Vector3(x, 5.1, z), new T.Vector3(x + a * 0.7, 6.9, z + b * 0.7), new T.Vector3(x + a * 3.1, 9.1, z + b * 3.1)]); legs.push(new T.TubeGeometry(c, 8, 0.17, 7)); } }
    const con = mat('#e6dccb', 0.88, { side: T.DoubleSide }); mesh(mergeGeometries(shell), con, hall); mesh(mergeGeometries(ribs), stone, hall); mesh(mergeGeometries(legs.map((g) => g.index ? g.toNonIndexed() : g)), con, hall);
    mesh(mergeGeometries([box(146, 0.9, 0.7, 0, 8, 15.2), box(146, 0.9, 0.7, 0, 8, -3)]), stone, hall);

    // the glass front with its doors, and the hall behind it
    const glass = keep(new T.MeshStandardMaterial({ color: '#8fa9b0', roughness: 0.05, metalness: 0.5, transparent: true, opacity: 0.38, depthWrite: false }));
    for (const [a, b] of [[-72, -3], [3, 72]]) mesh(box(b - a, 7.6, 0.06, (a + b) / 2, 3.95, -3.4), glass, hall, false); mesh(box(6, 4.4, 0.06, 0, 5.55, -3.4), glass, hall, false);
    const bars = []; for (let x = -72; x <= 72; x += 3) bars.push(box(0.09, x === 0 ? 4.4 : 7.6, 0.16, x, x === 0 ? 5.55 : 3.95, -3.4)); for (const y of [3.3, 5.6]) bars.push(box(144, 0.08, 0.14, 0, y, -3.4)); mesh(mergeGeometries(bars), steel, hall);
    mesh(mergeGeometries([box(146, 9, 0.5, 0, 4.4, -30), box(0.5, 9, 27, -73, 4.4, -16.5), box(0.5, 9, 27, 73, 4.4, -16.5)]), mat('#e9dfcd', 0.9), hall);
    const glow = keep(new T.MeshBasicMaterial({ color: '#fff0d2', toneMapped: true })); mesh(mergeGeometries([...Array(12)].map((_, i) => box(8, 0.08, 0.5, -66 + i * 12, 7.4, -14))), glow, hall, false);
    const board = canvas(1024, 384, (g, W, H) => { g.fillStyle = '#0e1418'; g.fillRect(0, 0, W, H); g.font = '700 34px Tajawal, sans-serif'; const rows = [['QK 117', 'Dubai', 'دبي', 'Landed'], ['QK 262', 'Chicago', 'شيكاغو', 'Landed'], ['QK 126', 'Berlin', 'برلين', 'Landed'], ['QK 504', 'Cairo', 'القاهرة', 'Soon, inshallah'], ['QK 118', 'Istanbul', 'إسطنبول', 'Soon, inshallah']]; g.fillStyle = '#ffc93c'; g.fillText('ARRIVALS', 30, 52); g.textAlign = 'right'; g.fillText('القادمون', W - 30, 52); rows.forEach((r, i) => { const y = 118 + i * 56; g.textAlign = 'left'; g.fillStyle = '#e9edf0'; g.fillText(r[0], 30, y); g.fillText(r[1], 220, y); g.fillText(r[2], 470, y); g.fillStyle = i < 3 ? '#66d68a' : '#ffb84d'; g.fillText(r[3], 700, y); }); });
    for (const x of [-15, 15]) mesh(new T.PlaneGeometry(9, 3.4).translate(x, 5, -12), keep(new T.MeshBasicMaterial({ map: board })), hall, false);
    const sign = canvas(1024, 160, (g, W, H) => { g.fillStyle = '#20282d'; g.fillRect(0, 0, W, H); g.fillStyle = '#ffc93c'; g.font = AR; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText('Arrivals', 60, 86); g.textAlign = 'right'; g.fillText('القادمون', W - 60, 86); });
    mesh(box(9.2, 1.46, 0.12, 0, 6.6, 15.6), dark, hall); mesh(mergeGeometries([new T.PlaneGeometry(9, 1.4).translate(0, 6.6, 15.68), new T.PlaneGeometry(9, 1.4).rotateY(Math.PI).translate(0, 6.6, 15.52)]), keep(new T.MeshBasicMaterial({ map: sign })), hall, false);
    const taxi = canvas(256, 256, (g) => { g.fillStyle = '#f2b80c'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#17181a'; g.textAlign = 'center'; g.font = '800 72px Tajawal, sans-serif'; g.fillText('TAXI', 128, 105); g.fillText('تاكسي', 128, 195); }); mesh(mergeGeometries([cyl(0.05, 0.05, 2.9, 8, 9, 0.1, 13.6)]), steel, hall); mesh(new T.BoxGeometry(0.9, 0.9, 0.06).translate(9, 3.2, 13.6), keep(new T.MeshStandardMaterial({ map: taxi, roughness: 0.6 })), hall);

    const more = []; for (let x = -66; x <= 66; x += 3) if (Math.abs(x) > 5) more.push(cyl(0.09, 0.09, 0.85, 10, x, 0.12, 14.3)); mesh(mergeGeometries(more), steel, hall); // bollards
    const cart = (x, z, r) => { const m = new T.Matrix4().makeRotationY(r).setPosition(x, 0.15, z); return [box(0.6, 0.05, 0.95, 0, 0.2, 0), box(0.6, 0.45, 0.04, 0, 0.45, 0.45), box(0.66, 0.05, 0.05, 0, 1.0, -0.55), box(0.04, 0.85, 0.04, -0.3, 0.6, -0.5), box(0.04, 0.85, 0.04, 0.3, 0.6, -0.5)].map((g) => g.applyMatrix4(m)); };
    mesh(mergeGeometries([[-9, 5, 0.3], [-9.9, 5.2, 0.3], [-10.8, 5.4, 0.3], [-11.7, 5.6, 0.3], [6.3, 8.5, 1.9]].flatMap((a) => cart(...a))), steel, hall); mesh(mergeGeometries([box(0.5, 0.35, 0.75, 6.3, 0.62, 8.5, 1.9), box(0.42, 0.3, 0.6, 6.32, 0.96, 8.5, 1.8)]), mat('#7a2c2c', 0.6), hall);
    for (const [x, z] of [[-18, 8], [18, 8], [-36, 8], [36, 8]]) mesh(mergeGeometries([box(4, 0.1, 0.6, x, 0.6, z), box(0.1, 0.45, 0.5, x - 1.7, 0.35, z), box(0.1, 0.45, 0.5, x + 1.7, 0.35, z)]), dark, hall);

    // far away: the tower, a hangar and two parked planes
    mesh(mergeGeometries([cyl(2.6, 3.4, 34, 16, -150, 0, -90), cyl(5.6, 3.4, 4, 16, -150, 34, -90), cyl(6, 6, 0.8, 16, -150, 42, -90)]), con, hall); mesh(cyl(5.2, 5.6, 4, 16, -150, 38, -90), glass, hall, false);
    const [a] = plane(), [b] = plane(); a.position.set(128, 0.6, -60); a.rotation.y = 0.5; b.position.set(190, 0.6, -40); b.rotation.y = 0.6; hall.add(a, b);
    const palms = []; for (let x = -200; x <= 200; x += 13) palms.push([x, 39 + (x % 2), 0.95 + rnd() * 0.3, 0.1]); grow('palm', palms, hall);
    const bush = []; for (let i = 0; i < 90; i++) bush.push([-200 + rnd() * 400, 34 + rnd() * 7, 0.7 + rnd() * 0.6, 0.1]); grow('bush', bush, hall);
    [fly] = plane(); fly.scale.setScalar(1.1); fly.visible = false; hall.add(fly);
  }
  let fly = null;
  function plane() {
    const g = new T.Group(), white = (plane.m ??= [mat('#f3f3f0', 0.35, { metalness: 0.1 }), mat('#9b1c2c', 0.4), mat('#2b3338', 0.3)]), [body, red, dark] = white, L = 17;
    const hull = new T.LatheGeometry([[0, -L], [0.7, -L + 1.2], [1.5, -L + 4], [1.95, -L + 8], [1.95, L - 4.5], [1.6, L - 2.2], [0.9, L - 0.6], [0, L]].map(([r, y]) => new T.Vector2(r, y)), 20).rotateX(Math.PI / 2).translate(0, 3.6, 0);
    const wing = (x0, x1, z0, z1, c0, c1, y, y1, t = 0.22) => { const p = new T.BoxGeometry(1, t, 1, 1, 1, 1), a = p.attributes.position; for (let i = 0; i < a.count; i++) { const k = a.getX(i) + 0.5, q = a.getZ(i); a.setXYZ(i, x0 + (x1 - x0) * k, y + (y1 - y) * k + a.getY(i) * (1 - k * 0.6), z0 + (z1 - z0) * k + q * (c0 + (c1 - c0) * k)); } p.computeVertexNormals(); return p; };
    const tail = new T.BoxGeometry(0.25, 1, 1), ta = tail.attributes.position; for (let i = 0; i < ta.count; i++) { const k = ta.getY(i) + 0.5, q = ta.getZ(i); ta.setXYZ(i, ta.getX(i), 5 + k * 6, -13 - k * 2.6 + q * (4.6 - k * 2.4)); } tail.computeVertexNormals();
    mesh(mergeGeometries([hull, wing(1.5, 16, 1, -5, 6, 1.6, 2.9, 4.1), wing(-1.5, -16, 1, -5, 6, 1.6, 2.9, 4.1), wing(0.8, 6, -14.2, -16, 3, 1.3, 4.4, 4.7), wing(-0.8, -6, -14.2, -16, 3, 1.3, 4.4, 4.7)].map((q) => { q.deleteAttribute('uv'); return q.index ? q.toNonIndexed() : q; })), body, g); body.side = T.DoubleSide;
    mesh(tail, red, g); mesh(mergeGeometries([-5.6, 5.6].map((x) => new T.CylinderGeometry(0.95, 0.75, 3.4, 16).rotateX(Math.PI / 2).translate(x, 2, 2.2))), dark, g); mesh(mergeGeometries([-1, 1].flatMap((q) => [...Array(18)].map((_, i) => box(0.05, 0.34, 0.24, q * 1.93, 4, -8 + i * 1.15)))), dark, g, false);
    return [g];
  }

  /* ---------- the highway ---------- */
  const PER = 320, moving = []; let sand, road, loop, gone = 0;
  function buildWay() {
    sand = mesh(new T.PlaneGeometry(3400, 3400).rotateX(-Math.PI / 2).translate(0, -0.05, 0), mat('#cba878', 1, { map: tex('hill', 85, 85) }), way, false);
    const rd = mat('#8b8988', 0.95, { map: tex('asphalt_d', 3, 480), normalMap: tex('asphalt_n', 3, 480, false) }); road = [-1, 1].map((q) => mesh(new T.PlaneGeometry(12.6, 1920).rotateX(-Math.PI / 2).translate(q * 9, 0, 0), rd, way, false)); road.m = rd;
    loop = new T.Group(); way.add(loop); const paint = mat('#f1eee6', 0.7), yellow = mat('#e7b52c', 0.7), rail = mat('#a3a8ab', 0.4, { metalness: 0.6 }), con = mat('#cfc6b6', 0.9), P = (l) => mesh(mergeGeometries(l), paint, loop, false);
    const R = [-PER * 2, -PER, 0, PER, PER * 2]; const all = (f) => { const l = []; for (const o of R) for (let z = 0; z < PER; z += f.step) l.push(...f(z + o)); return l; }, st = (step, f) => Object.assign(f, { step });
    P(all(st(10, (z) => [-1, 1].flatMap((q) => [-2, 2].map((d) => box(0.14, 0.012, 4, q * 9 + d, 0.012, z)))))); P([-1, 1].map((q) => box(0.16, 0.012, PER * 5, q * 14.8, 0.012, PER / 2))); mesh(mergeGeometries([-1, 1].map((q) => box(0.16, 0.012, PER * 5, q * 3.1, 0.012, PER / 2))), yellow, loop, false);
    mesh(mergeGeometries([-1, 1].flatMap((q) => [box(0.3, 0.8, PER * 5, q * 1.6, 0.4, PER / 2)])), con, loop); mesh(mergeGeometries(all(st(4, (z) => [-1, 1].map((q) => box(0.1, 0.75, 0.1, q * 17, 0.37, z)))).concat([-1, 1].map((q) => box(0.06, 0.3, PER * 5, q * 16.95, 0.62, PER / 2)))), rail, loop);
    mesh(mergeGeometries(all(st(40, (z) => [cyl(0.09, 0.16, 11, 8, 0, 0, z), box(5.4, 0.1, 0.1, 0, 11, z), box(0.9, 0.12, 0.3, 2.8, 10.95, z), box(0.9, 0.12, 0.3, -2.8, 10.95, z)]))), rail, loop);
    const bush = [], stone = [], palm = []; for (const o of R) { s = 77; for (let i = 0; i < 26; i++) bush.push([(rnd() - 0.5) * 1.6, o + i * 12.3, 0.55 + rnd() * 0.35, 0.1]); for (let i = 0; i < 46; i++) { const q = rnd() < 0.5 ? -1 : 1; (i % 3 ? stone : bush).push([q * (21 + rnd() * 70), o + rnd() * PER, 0.5 + rnd() * 1.2, -0.1]); } for (let i = 0; i < 8; i++) palm.push([(i % 2 ? -1 : 1) * 20.5, o + i * 40 + 20, 0.9 + rnd() * 0.3, 0]); }
    grow('bush', bush, loop); grow('rock', stone, loop); grow('palm', palm, loop);
    // hills on both sides, slower than the road because they are far
    const hill = mat('#b9946a', 1, { map: tex('hill', 7, 3) }), H = (g, x, z, a, b, c) => { g.scale(a, b, c).translate(x, -b * 0.12, z); return g; }; hills = new T.Group(); way.add(hills); for (const o of [-1800, 0, 1800]) { s = 5; const l = []; for (let i = 0; i < 16; i++) { const q = i % 2 ? 1 : -1; l.push(H(new T.SphereGeometry(1, 24, 12, 0, TAU, 0, Math.PI / 2), q * (380 + rnd() * 700), o + i * 112, 190 + rnd() * 200, 26 + rnd() * 52, 150 + rnd() * 160)); } mesh(mergeGeometries(l), hill, hills, false); }
    // what stands by the road, once: green road signs and big advertisements
    const green = (rows, km) => ({ km, w: 7.2, h: 3, y: 6.2, x: 15.5, draw: (g, W, H) => { g.fillStyle = '#0a6b3d'; g.fillRect(0, 0, W, H); g.strokeStyle = '#fff'; g.lineWidth = 12; g.strokeRect(14, 14, W - 28, H - 28); g.fillStyle = '#fff'; g.textBaseline = 'middle'; rows.forEach(([en, ar, n], i) => { const y = ((i + 0.72) * H) / (rows.length + 0.35); g.font = '800 86px Tajawal, sans-serif'; g.textAlign = 'left'; g.fillText(en, 60, y); g.textAlign = 'right'; g.fillText(ar, W - 60, y); g.textAlign = 'center'; if (n) g.fillText(n, W / 2 + 60, y); }); } });
    const ad = (km, bg, fg, big, small) => ({ km, w: 11, h: 4.6, y: 7.4, x: 25, draw: (g, W, H) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 118px Tajawal, sans-serif'; g.fillText(big, W / 2, H * 0.4, W - 80); g.font = '700 54px Tajawal, sans-serif'; g.fillText(small, W / 2, H * 0.76, W - 80); } });
    for (const q of [green([['Amman', 'عمّان', '32'], ['Dead Sea', 'البحر الميت', '45']], 0.35), ad(0.75, '#f2e3c2', '#7a1f1f', 'جوعان؟ أكيد جوعان', "Hungry? Of course you are. Hajja's Mansaf"), ad(1.25, '#14324a', '#ffd15a', 'أهلاً وسهلاً', 'Welcome home. We missed you. Bring gifts?'), green([['Amman', 'عمّان', '18'], ['Downtown', 'وسط البلد', '24']], 1.75), ad(2.25, '#2d4a2b', '#f4efdc', 'شقق للبيع. إطلالة على شقق', 'Flats for sale. View of other flats'), ad(2.8, '#7c1d3c', '#fff', 'قهوة على كل دوّار', 'Coffee at every circle. All eight of them'), green([['Amman', 'عمّان', '5']], 3.3)]) {
      const g = new T.Group(), t = canvas(1024, Math.round((1024 * q.h) / q.w), q.draw); mesh(new T.BoxGeometry(q.w + 0.3, q.h + 0.3, 0.2).translate(0, q.y, -0.12), rail, g); mesh(new T.PlaneGeometry(q.w, q.h).translate(0, q.y, 0.01), keep(new T.MeshStandardMaterial({ map: t, roughness: 0.7 })), g); mesh(mergeGeometries([-1, 1].map((k) => cyl(0.12, 0.16, q.y - q.h / 2, 8, (k * q.w) / 3, 0, -0.15))), rail, g); g.position.x = q.x + q.w / 2; g.rotation.y = -0.12; way.add(g); moving.push({ g, at: q.km * 1000 });
    }
  }
  let hills, t = 0;
  const show = (g, build) => { hall.visible = way.visible = false; if (g && !g.children.length) build(); if (g) g.visible = true; w.city.changed = true; };
  return {
    Y, get on() { return hall.visible || way.visible; },
    at: (x, z) => [X + x, Z + z],
    outside() { t = 0; show(hall, buildHall); }, road() { gone = 0; show(way, buildWay); }, hide() { show(null); },
    get gone() { return gone; },
    step(dt, v = 0) {
      if (hall.visible && fly) { t += dt; const k = (t % 40) / 16; fly.visible = k < 1; fly.position.set(-420 + 840 * k, 14 + 210 * k * k + 40 * k, -190 + 90 * k); fly.rotation.set(-0.22 - 0.1 * k, Math.PI / 2 - 0.1, 0, 'YXZ'); }
      if (way.visible) { gone += v * dt; loop.position.z = (gone % PER) - PER / 2 + 0; hills.position.z = (gone * 0.55) % 1800; road.m.map.offset.y = road.m.normalMap.offset.y = ((gone / 1920) * 480) % 1; sand.material.map.offset.y = (gone / 40) % 1; for (const m of moving) { m.g.position.z = gone - m.at; m.g.visible = Math.abs(m.g.position.z) < 620; } }
    },
    free() { hall.removeFromParent(); way.removeFromParent(); for (const o of made) o.dispose?.(); geo.raised = old; },
  };
}
