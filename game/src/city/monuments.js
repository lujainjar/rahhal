// The famous places modelled in Blender (tools/landmarks/build_landmarks.py): the Roman Theatre and its square, the Odeon, the Husseini Mosque.
// A light shape of each is always there. The full one is only fetched when somebody comes near, and only drawn close by.
import * as T from 'three';
import { SITES, THEATRE, ODEON, MOSQUE, mosqueY, outside } from './sites.js';
import { N, yOf, DRAPED } from '../landmarks/citadel.js';
import { M, mosqueHeight } from '../landmarks/mosques.js';
import { landmarkWalls } from '../landmarks/walls.js';

// the big blue dome wears a picture (landmarks.js): once round, and from its foot (0) over the windows (0.3) to the top (1)
function domeUV(G, o) {
  const p = G.attributes.position, u = new Float32Array(p.count * 2), i = G.index.array, h = o.top - o.drum - o.band;
  for (let k = 0; k < p.count; k++) { const y = p.getY(k) - o.drum, r = Math.hypot(p.getX(k), p.getZ(k)); const a = (Math.atan2(p.getX(k), p.getZ(k)) - o.yaw) / 6.2831853 + 2; u[k * 2] = a % 1 > 0.9998 ? 0 : a % 1; u[k * 2 + 1] = y < o.band ? (y / o.band) * 0.3 : 0.3 + (0.7 * Math.atan2((y - o.band) / h, r / o.dome)) / 1.5708; }
  for (let k = 0; k < i.length; k += 3) { const q = [i[k], i[k + 1], i[k + 2]], hi = Math.max(...q.map((v) => u[v * 2])); for (const v of q) if (hi - u[v * 2] > 0.5) u[v * 2] = 1; } // the seam: its points are there twice
  G.setAttribute('uv', new T.BufferAttribute(u, 2));
}
const th = { x: THEATRE.x, z: THEATRE.z, yaw: Math.atan2(THEATRE.dx, THEATRE.dz) };
export async function monuments({ root, geo, mats, base, low }) {
  geo.hill(SITES[0].x, SITES[0].z);
  const y0 = SITES[0].y, get = (f) => fetch(base + 'landmarks/' + f).then((r) => r.arrayBuffer()),
    places = { theatre: [th, y0], square: [th, y0], odeon: [ODEON, (ODEON.y ??= geo.ground(ODEON.x, ODEON.z) + 0.1)], husseini: [MOSQUE, mosqueY(geo)],
      // the third number: from how far the full shape is drawn. 'simple': its shadow comes from the light shape, 'none': it stands in the shadow of another one
      temple: [N.temple, yOf(N.temple, geo), 220], hall: [N.hall, yOf(N.hall, geo), 220, 'simple'], halldome: [N.hall, yOf(N.hall, geo), 220], hallin: [N.hall, yOf(N.hall, geo), 48, 'none'], oldmosque: [N.oldmosque, yOf(N.oldmosque, geo), 110],
      hand: [N.hand, geo.ground(N.hand.x, N.hand.z), 45], caps: [N.caps, geo.ground(N.caps.x, N.caps.z) + 0.22, 60],
      church: [N.church, yOf(N.church, geo), 130, 'simple'], cistern: [N.cistern, yOf(N.cistern, geo), 120], museum: [N.museum, yOf(N.museum, geo), 170, 'simple'], palace: [N.palace, yOf(N.palace, geo), 130, 'simple'], souq: [N.souq, yOf(N.souq, geo), 110, 'simple'], hill: [N.hill, yOf(N.hill, geo), 180, 'simple'],
      kamosque: [M.kamosque, mosqueHeight.kamosque(geo), 330, 'simple'], kadome: [M.kamosque, mosqueHeight.kamosque(geo), 400], darwish: [M.darwish, mosqueHeight.darwish(geo), 240, 'simple'] };
  const [list, far] = await Promise.all([fetch(base + 'landmarks/landmarks.json').then((r) => r.json()), get('far.bin')]);
  // the file keeps small whole numbers; here they become metres, already turned the way the place stands (the stone shader needs that)
  // o.drape: what stands on a slope goes up and down with the ground under it, asked once every 2 m
  const lift = (o, x, z) => {
    const m = (o.net ??= new Map()), at = (i, j) => { const k = i * 4096 + j; let v = m.get(k); if (v === undefined) m.set(k, (v = geo.ground(o.x + i * 2, o.z + j * 2) - o.y)); return v; }, i = Math.floor(x / 2), j = Math.floor(z / 2), u = x / 2 - i, w = z / 2 - j;
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - w) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * w;
  };
  for (const k of DRAPED) N[k].drape = true;
  const shape = (e, bin, o) => {
    const g = new T.Group(), s = Math.sin(o.yaw), c = Math.cos(o.yaw);
    for (const [k, p] of Object.entries(e.m)) {
      const q = new Uint16Array(bin, ...p.p), n = new Int8Array(bin, ...p.n), P = new Float32Array((q.length / 4) * 3), N = new Int8Array(n.length), G = new T.BufferGeometry();
      for (let i = 0, j = 0; i < q.length; i += 4, j += 3) {
        const x = e.lo[0] + (q[i] / 65535) * e.size[0], z = e.lo[2] + (q[i + 2] / 65535) * e.size[2];
        P[j] = x * c + z * s; P[j + 1] = e.lo[1] + (q[i + 1] / 65535) * e.size[1]; P[j + 2] = z * c - x * s; if (o.drape) P[j + 1] += lift(o, P[j], P[j + 2]);
        N[i] = n[i] * c + n[i + 2] * s; N[i + 1] = n[i + 1]; N[i + 2] = n[i + 2] * c - n[i] * s;
      }
      G.setAttribute('position', new T.BufferAttribute(P, 3)); G.setAttribute('normal', new T.BufferAttribute(N, 4, true));
      G.setAttribute('color', new T.BufferAttribute(Uint16Array.from(new Uint8Array(bin, ...p.c), (v) => (v / 255) ** 2 * 65535), 4, true)); // square roots in the file, so dark shades stay smooth
      G.setIndex(new T.BufferAttribute(new (p.w ? Uint32Array : Uint16Array)(bin, ...p.i), 1));
      if (k === 'blue') domeUV(G, M.kamosque);
      const m = new T.Mesh(G, mats[k]); m.receiveShadow = true; m.castShadow = !/floor|pebble/.test(k); g.add(m);
    }
    return g;
  };
  const unseen = new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: T.DoubleSide });
  for (const [k, [o, y, near = 330, shade]] of Object.entries(places)) {
    const l = new T.LOD(), D = low ? Math.min(near * 0.8, 170) : near;
    let asked = false;
    l.position.set(o.x, y, o.z); l.addLevel(shape(list[k + '_far'], far, o), 0); root.add(l);
    const was = l.update;
    l.update = function (cam) {
      if (!asked && cam.position.distanceTo(l.position) < D * 2) {
        asked = true;
        get(k + '.bin').then((b) => { const f = l.levels[0]; f.distance = D; f.hysteresis = 0.06; const g = shape(list[k], b, o); if (shade) { g.children.forEach((m) => { m.castShadow = false; }); if (shade === 'simple') for (const m of shape(list[k + '_far'], far, o).children) if (m.material !== mats.dark) { m.material = unseen; m.receiveShadow = false; g.add(m); } } l.addLevel(g, 0); }).catch(() => { setTimeout(() => { asked = false; }, 5000); });
      }
      was.call(l, cam);
    };
  }
}
// what nobody can walk through, as outlines on the map
export function monumentBlocks() {
  const out = [], quad = (o, s0, s1, l0, l1) => out.push([[s0, l0], [s1, l0], [s1, l1], [s0, l1]].flatMap(([s, l]) => outside(o, s, l)));
  for (const [a, b] of [[-24.4, -10.55], [-8.65, -1.3], [1.3, 8.65], [10.55, 24.4]]) quad(th, a, b, -17, -15.75); // the wall behind the stage, with its three doors
  for (const g of [-1, 1]) {
    const s = [g * 12.5, g * 24.4].sort((a, b) => a - b); quad(th, ...s, -8.7, -7.5); quad(th, ...s, -2.4, -1.4); // side entrances
    const e = (r, d) => { const a = g * 1.62, x = Math.sin(a) * r, z = Math.cos(a) * r; return outside(th, x, z - d); }; out.push([...e(8.6, 0), ...e(50, 0), ...e(50, 1.5), ...e(8.6, 1.5)]); // end walls
  }
  for (let k = -7; k <= 7; k++) if (k !== 3) quad(th, k * 4.2 - 0.6, k * 4.2 + 0.6, -22.8, -21.6);
  for (const [a, b] of [[-20, -7.25], [-5.55, -1], [1, 5.55], [7.25, 20]]) quad(ODEON, a, b, -8, -6.6);
  for (let k = 0; k < 12; k++) { const p = (r, a) => outside(ODEON, Math.sin(a) * r, Math.cos(a) * r), a = -1.571 + (3.142 * k) / 12, b = a + 3.142 / 12; out.push([...p(18.5, a), ...p(20, a), ...p(20, b), ...p(18.5, b)]); }
  for (const g of [-1, 1]) quad(ODEON, ...[g * 5.7, g * 20].sort((x, y) => x - y), -0.9, 0.25);
  quad(MOSQUE, -20.75, 20.75, -22.3, 22.6); quad(MOSQUE, -26.3, -25.7, 22, 42.2); quad(MOSQUE, -26, -13, 41.6, 42.2);
  return out.concat(landmarkWalls());
}
