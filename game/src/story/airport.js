// The airport and the desert highway. The real airport is about 30 km south of the centre, outside our map, so this is a small world of its own
// in the empty land south of the map: same sky, same sun, same walking. The shapes are made up (no real name or logo).
//   air.outside()  the kerb in front of the arrivals hall         air.road()  the highway: the car stands still and the land runs past
// Local metres: x along the building, z away from it. The highway goes along z, forward is -z.
// The numbers (walls, desks, people): airport-plan.js. Inside the hall: airport-hall.js. Road, cars, car park, land: airport-out.js. Suitcases: airport-case.js. Who waits and walks: airport-folk.js
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as P from './airport-plan.js';
import { X, Z, ZR } from './airport-plan.js';
import { buildHall } from './airport-hall.js';
import { buildOutside } from './airport-out.js';
import { makeDesert } from './desert.js';

export { X, Z, ZR, P as plan };
const TAU = Math.PI * 2;

export function makeAirport(w) {
  const { scene, city, geo, low } = w, Y = geo.hill(X, 11900) + 2, hall = new T.Group(), way = new T.Group(), made = [], moving = [], movers = [], near = (x, z) => x > X - 1800 && x < X + 1800 && z > Z - 700 && z < ZR + 1800;
  hall.position.set(X, Y, Z); way.position.set(X, Y, ZR); hall.visible = way.visible = false; scene.add(hall, way);
  const old = geo.raised; geo.raised = (x, z) => (z < 13000 ? old?.(x, z) ?? null : near(x, z) ? Y + (z < Z + 900 ? P.foot(x - X, z - Z) : 0) : null);
  // walls, desks, belts, seats and cars are solid for you and for everybody; the camera stops at the walls
  const own = { push: Object.hasOwn(geo, 'push'), inside: Object.hasOwn(geo, 'inside') }, push = geo.push, inside = geo.inside, WALL = { h: 9, floors: 2, p: [] };
  geo.push = function (x, z, r, solid) { [x, z] = push.call(geo, x, z, r, solid); if (!hall.visible || z < 13000) return [x, z]; const [a, b] = P.push(x - X, z - Z, r, movers); return [a + X, b + Z]; };
  geo.inside = function (x, z, skip) { return hall.visible && z > 13000 && P.wall(x - X, z - Z) ? WALL : inside.call(geo, x, z, skip); };
  // The name under the round map is the nearest part of the city. Out here that was a village 6 km away, so the airport and its road are named too
  const names = [[X, Z, 'Airport', ''], [X, ZR, 'Airport road', '']]; geo.meta.hoods.push(...names); window.lang?.learn('Airport', 'المطار'); window.lang?.learn('Airport road', 'طريق المطار');
  // and the round map draws the building, the road and the car park
  { const box = (x0, x1, z0, z1) => { const p = [x0 + X, z0 + Z, x1 + X, z0 + Z, x1 + X, z1 + Z, x0 + X, z1 + Z]; return { p, x0: x0 + X, x1: x1 + X, z0: z0 + Z, z1: z1 + Z }; }, road = (p, wide, c = 'primary') => ({ p, w: wide, c, n: -1 });
    const all = { roads: [road([X - 700, Z + 22.5, X + 700, Z + 22.5], 15), road([X + 68, Z + 30, X + 68, Z + 46], 8, 'residential'), ...[-9, 9].map((d) => road([X + d, ZR - 2400, X + d, ZR + 2400], 12.6))], buildings: [box(-P.HALL.x, P.HALL.x, P.HALL.back, P.HALL.front)], areas: [{ ...box(-P.LOT.x, 76, P.LOT.z0, P.LOT.z1), c: 7 }, { ...box(-700, 700, -60, 15), c: 4 }], trees: [], walls: [] };
    for (const i of [0, 1]) for (const j of [7, 8, 9, 10]) geo.regions.set(`${i},${j}`, Promise.resolve(all)); }
  const keep = (o) => { made.push(o); return o; };
  const mat = (color, roughness = 0.85, more = {}) => keep(new T.MeshStandardMaterial({ color, roughness, ...more }));
  const tex = (f, rx, ry, srgb = true) => { const t = keep(new T.TextureLoader().load(`${w.base}tex/${f}.webp`)); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = low ? 4 : 12; t.repeat.set(rx, ry); if (srgb) t.colorSpace = T.SRGBColorSpace; return t; };
  const mesh = (g, m, to, sh = true) => { const o = new T.Mesh(keep(g), m); o.castShadow = sh; o.receiveShadow = true; to.add(o); return o; };
  const box = (a, b, c, x, y, z, r = 0) => new T.BoxGeometry(a, b, c).rotateY(r).translate(x, y, z), cyl = (a, b, h, n, x, y, z) => new T.CylinderGeometry(a, b, h, n).translate(x, y + h / 2, z);
  const canvas = (W, H, draw) => { const c = document.createElement('canvas'); c.width = W; c.height = H; draw(c.getContext('2d'), W, H); const t = keep(new T.CanvasTexture(c)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
  // many of one thing the city already has: palms, bushes, rocks
  const grow = (kind, list, to, shade = true) => { for (const [g, m] of city.K[kind].parts) { const o = new T.InstancedMesh(g, m, list.length), M = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0); list.forEach(([x, z, s = 1, y = 0], i) => { o.setMatrixAt(i, M.compose(new T.Vector3(x, y, z), q.setFromAxisAngle(up, i * 2.4), new T.Vector3(s, s, s))); o.setColorAt(i, new T.Color(1, 1, 1)); }); o.castShadow = shade; o.receiveShadow = true; to.add(o); } };
  let s = 11; const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

  /* ---------- the hall ---------- */
  let folk = []; // people of the story who stand here: cars stop for them too
  function build() {
    const stone = mat('#d9cdb8', 0.8), con = mat('#e6dccb', 0.88, { side: T.DoubleSide });
    // the roof: a row of shallow concrete domes on columns that open like palm trees
    const D = P.D, N = low ? 8 : 12, shell = [], ribs = [], legs = [], kerbside = []; // only the columns at the kerb stand in the sun
    for (let i = -4; i <= 4; i++) for (let j = 0; j < 3; j++) {
      const cx = i * D, cz = 6 - j * D, g = new T.PlaneGeometry(D, D, N, N).rotateX(-Math.PI / 2), p = g.attributes.position, up = (x, z) => P.roofY(cx + x * 0.9999, cz + z * 0.9999);
      for (let k = 0; k < p.count; k++) p.setY(k, up(p.getX(k), p.getZ(k))); g.computeVertexNormals(); shell.push(g.translate(cx, 0, cz));
      for (let a = 0; a < 12; a++) { const f = (a / 12) * TAU, pts = []; for (let q = 0; q <= 6; q++) { const e = (q / 6) * (D / 2) / Math.max(Math.abs(Math.sin(f)), Math.abs(Math.cos(f))), x = Math.sin(f) * e, z = Math.cos(f) * e; pts.push(new T.Vector3(cx + x, up(x, z) - 0.12, cz + z)); } ribs.push(new T.TubeGeometry(new T.CatmullRomCurve3(pts), low ? 5 : 6, 0.11, 3)); }
    }
    for (const [x, z] of P.COLUMNS) { const legs_ = z > 10 ? kerbside : legs; legs_.push(cyl(0.34, 0.46, 5.4, 14, x, 0, z)); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const c = new T.CatmullRomCurve3([new T.Vector3(x, 5.1, z), new T.Vector3(x + a * 0.75, 6.9, z + b * 0.75), new T.Vector3(x + a * 2.7, 9.4, z + b * 2.7), new T.Vector3(x + a * 5.2, P.roofY(x + a * 5.2, z + b * 5.2) - 0.02, z + b * 5.2)]); legs_.push(new T.TubeGeometry(c, 7, 0.17, 5)); } }
    mesh(mergeGeometries(shell), con, hall); mesh(mergeGeometries([...ribs, box(162, 0.9, 0.7, 0, 8, 15.2)]), stone, hall, false); mesh(mergeGeometries(legs), con, hall, false); mesh(mergeGeometries(kerbside), con, hall);
    const glass = keep(new T.MeshStandardMaterial({ color: '#8fa9b0', roughness: 0.05, metalness: 0.5, transparent: true, opacity: 0.3, depthWrite: false, side: T.DoubleSide, forceSinglePass: true }));
    const { metal, rear } = buildHall({ hall, keep, low, con, glass, canvas, moving });
    back = rear; across = buildOutside({ hall, keep, low, mat, tex, canvas, city, grow, moving, metal, movers, people: () => [[w.pos.x - X, w.pos.z - Z], ...folk.filter((p) => p.z > Z + 13).map((p) => [p.x - X, p.z - Z])] });
    const taxi = canvas(256, 256, (g) => { g.fillStyle = '#f0c22e'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#17181a'; g.textAlign = 'center'; g.font = '800 72px Tajawal, sans-serif'; g.fillText('TAXI', 128, 105); g.fillText('تكسي', 128, 195); }); mesh(cyl(0.05, 0.05, 2.9, 8, 9, 0.1, 13.6), mat('#8e9499', 0.35, { metalness: 0.7 }), hall); mesh(new T.BoxGeometry(0.9, 0.9, 0.06).translate(9, 3.2, 13.6), keep(new T.MeshStandardMaterial({ map: taxi, roughness: 0.6 })), hall);

    // far away: the tower and two parked planes
    mesh(mergeGeometries([cyl(2.6, 3.4, 34, 16, -150, 0, -90), cyl(5.6, 3.4, 4, 16, -150, 34, -90), cyl(6, 6, 0.8, 16, -150, 42, -90)]), con, hall); mesh(cyl(5.2, 5.6, 4, 16, -150, 38, -90), glass, hall, false);
    const [a] = plane(), [b] = plane(); a.position.set(128, 0.15, -60); a.rotation.y = 0.5; b.position.set(190, 0.15, -40); b.rotation.y = 0.6; hall.add(a, b);
    [fly] = plane(); fly.scale.setScalar(1.1); fly.visible = false; hall.add(fly);
  }
  let fly = null, across = null, back = null; const ray = new T.Vector3();
  // what stands over the road is not drawn while you look the other way: no corner of the picture points there. The same with the baggage belts while you look at the road
  const turned = () => { const c = w.cam; if (!across || !c) return; const z = c.position.z - Z; let out = z > 12, into = z < -8; for (let i = 0; i < 4; i++) { const d = ray.set(i & 1 ? 1 : -1, i & 2 ? 1 : -1, 0.5).unproject(c).sub(c.position).z; if (d > 0) out = true; else into = true; } across.visible = out; back.visible = into; };
  function plane() {
    const g = new T.Group(), white = (plane.m ??= [mat('#f3f3f0', 0.35, { metalness: 0.1 }), mat('#9b1c2c', 0.4), mat('#2b3338', 0.3)]), [body, red, dark] = white, L = 17;
    const hull = new T.LatheGeometry([[0, -L], [0.7, -L + 1.2], [1.5, -L + 4], [1.95, -L + 8], [1.95, L - 4.5], [1.6, L - 2.2], [0.9, L - 0.6], [0, L]].map(([r, y]) => new T.Vector2(r, y)), 20).rotateX(Math.PI / 2).translate(0, 3.6, 0);
    const wing = (x0, x1, z0, z1, c0, c1, y, y1, t = 0.22) => { const p = new T.BoxGeometry(1, t, 1, 1, 1, 1), a = p.attributes.position; for (let i = 0; i < a.count; i++) { const k = a.getX(i) + 0.5, q = a.getZ(i); a.setXYZ(i, x0 + (x1 - x0) * k, y + (y1 - y) * k + a.getY(i) * (1 - k * 0.6), z0 + (z1 - z0) * k + q * (c0 + (c1 - c0) * k)); } p.computeVertexNormals(); return p; };
    const tail = new T.BoxGeometry(0.25, 1, 1), ta = tail.attributes.position; for (let i = 0; i < ta.count; i++) { const k = ta.getY(i) + 0.5, q = ta.getZ(i); ta.setXYZ(i, ta.getX(i), 5 + k * 6, -13 - k * 2.6 + q * (4.6 - k * 2.4)); } tail.computeVertexNormals();
    mesh(mergeGeometries([hull, wing(1.5, 16, 1, -5, 6, 1.6, 2.9, 4.1), wing(-1.5, -16, 1, -5, 6, 1.6, 2.9, 4.1), wing(0.8, 6, -14.2, -16, 3, 1.3, 4.4, 4.7), wing(-0.8, -6, -14.2, -16, 3, 1.3, 4.4, 4.7)].map((q) => { q.deleteAttribute('uv'); return q.index ? q.toNonIndexed() : q; })), body, g); body.side = T.DoubleSide;
    mesh(tail, red, g); mesh(mergeGeometries([-5.6, 5.6].map((x) => new T.CylinderGeometry(0.95, 0.75, 3.4, 16).rotateX(Math.PI / 2).translate(x, 2, 2.2))), dark, g); mesh(mergeGeometries([-1, 1].flatMap((q) => [...Array(18)].map((_, i) => box(0.05, 0.34, 0.24, q * 1.93, 4, -8 + i * 1.15)))), dark, g, false);
    return [g];
  }

  /* ---------- the highway: src/story/desert.js ---------- */
  let desert = null; const buildWay = () => { desert = makeDesert({ way, keep, canvas, tex, city, low }); if (window.world) window.world.desert = desert; };
  // The ground of the city goes on out here too: its bushes and stones shone through the floor of the hall. It is taken out of the scene, not only hidden, because src/abdali shows it again in every picture
  const ground = (on) => { if (on) { if (!city.root.parent) scene.add(city.root); } else city.root.removeFromParent(); };
  let t = 0;
  const show = (g, build) => { hall.visible = way.visible = false; if (g && !g.children.length) build(); if (g) g.visible = true; ground(!g); city.changed = true; if (w.sound && !g && w.sound.place === 'airport') w.sound.place = null; };
  return {
    Y, get on() { return hall.visible || way.visible; },
    at: (x, z) => [X + x, Z + z],
    outside() { t = 0; show(hall, build); }, road() { show(way, buildWay); desert.start(); }, set near(v) { if (desert) desert.near = v; }, hide() { show(null); },
    get gone() { return desert?.gone ?? 0; }, set folk(l) { folk = l; },
    // is there room for a camera at this place?
    clear: (x, z) => P.clear(x - X, z - Z), foot: (x, z) => geo.foot(x, z),
    step(dt, v = 0) {
      if (hall.visible) { turned(); for (const f of moving) f(dt, t); if (w.sound) { const at = P.inHall(w.pos.x - X, w.pos.z - Z) ? 'airport' : null; if (at || w.sound.place === 'airport') w.sound.place = at; } }
      if (hall.visible && fly) { t += dt; const k = (t % 40) / 16; fly.visible = k < 1; fly.position.set(-420 + 840 * k, 14 + 210 * k * k + 40 * k, -190 + 90 * k); fly.rotation.set(-0.22 - 0.1 * k, Math.PI / 2 - 0.1, 0, 'YXZ'); }
      if (way.visible) { desert.step(dt, v); city.changed = true; } // the shadows of the posts run with the land
    },
    free() { for (const g of [hall, way]) g.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); hall.removeFromParent(); way.removeFromParent(); for (const o of made) o.dispose?.(); geo.raised = old; for (const k of ['push', 'inside']) if (own[k]) geo[k] = k === 'push' ? push : inside; else delete geo[k]; for (const n of names) { const i = geo.meta.hoods.indexOf(n); if (i >= 0) geo.meta.hoods.splice(i, 1); } ground(true); city.changed = true; if (w.sound?.place === 'airport') w.sound.place = null; },
  };
}
