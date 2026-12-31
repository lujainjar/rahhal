// The stone steps between two houses, from the street down to the Boulevard: how they look. Where every step lies: steps-plan.js
import * as T from 'three';
import { Make, canvas, night } from './make.js';
import { TREAD } from './steps-plan.js';

const luck = (s) => () => { s = (s * 16807 + 11) % 2147483647; return s / 2147483647; }, tone = (c, f) => '#' + new T.Color(c).multiplyScalar(f).getHexString();
const STONE = '#d9cbb2', EDGE = '#b9a88d', RISE = '#c4b498', WALL = '#d2c3a8', CAP = '#e2d6c0', SOIL = '#4b3a2c', STEEL = '#50555a';

// light sand stone, brushed: fine grain, small holes, a joint every 1.25 m; slabs: laid in rows with a shift
function stones(slabs) {
  return canvas(1024, 1024, (g, W) => {
    const r = luck(slabs ? 77 : 41); g.fillStyle = '#efe9df'; g.fillRect(0, 0, W, W);
    if (slabs) { const h = W / 4; for (let j = 0; j < 4; j++) for (let i = -1; i < 3; i++) { const w = W / 2.5, x = i * w + (j % 2) * w * 0.5 + (j > 1 ? 40 : 0), v = 222 + r() * 30; g.fillStyle = `rgb(${v},${v * 0.975},${v * 0.93})`; g.fillRect(x, j * h, w, h); } }
    for (let i = 0; i < 26000; i++) { const v = r(); g.fillStyle = v < 0.5 ? `rgba(96,80,58,${0.05 + r() * 0.1})` : `rgba(255,252,244,${0.06 + r() * 0.12})`; g.fillRect(r() * W, r() * W, 1 + r() * 2.4, 1 + r() * 1.6); }
    for (let i = 0; i < 90; i++) { const x = r() * W, y = r() * W, q = 30 + r() * 110, s = g.createRadialGradient(x, y, 0, x, y, q); s.addColorStop(0, `rgba(128,104,72,${0.02 + r() * 0.03})`); s.addColorStop(1, 'rgba(128,104,72,0)'); g.fillStyle = s; g.fillRect(x - q, y - q, q * 2, q * 2); }
    g.fillStyle = 'rgba(74,62,48,.62)'; if (slabs) { const h = W / 4; for (let j = 0; j < 4; j++) { g.fillRect(0, j * h, W, 3); for (let i = -1; i < 4; i++) g.fillRect(i * (W / 2.5) + (j % 2) * (W / 5) + (j > 1 ? 40 : 0), j * h, 3, h); } }
  });
}
const N = 12, spots = { value: Array.from({ length: N }, () => new T.Vector3(0, -999, 0)) };
export function passageMaterials() {
  // at night the lamps of the steps light the stone round them
  const lit = (m, key) => { m.onBeforeCompile = (s) => { s.uniforms.nightN = night; s.uniforms.spots = spots; s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vAt; varying vec3 vUp;\nvoid main() {\nvAt=position; vUp=normal;'); s.fragmentShader = s.fragmentShader.replace('void main() {', `varying vec3 vAt; varying vec3 vUp; uniform float nightN; uniform vec3 spots[${N}];\nvoid main() {`).replace('#include <opaque_fragment>', `if(nightN>.01){ float g=.09; vec3 n=normalize(vUp); for(int i=0;i<${N};i++){ vec3 d=spots[i]-vAt; float l=dot(d,d); if(l<120.) g+=(.35+.65*max(dot(n,d)/sqrt(l),0.))*1.9/(1.+l*.09)*(1.-l/120.); } outgoingLight+=diffuseColor.rgb*vec3(1.,.74,.44)*g*nightN; }\n#include <opaque_fragment>`); }; m.customProgramCacheKey = () => 'passage' + key; return m; };
  const S = (o) => new T.MeshStandardMaterial({ vertexColors: true, ...o }), a = stones(false), b = stones(true); b.repeat.set(1 / 2.5, 1 / 2.4); a.repeat.set(1 / 2.5, 1 / 2.5);
  return { stairstone: lit(S({ map: a, roughness: 0.86 }), 'a'), stairslab: lit(S({ map: b, roughness: 0.8 }), 'b'), stairleaf: lit(S({ roughness: 0.9, side: T.DoubleSide }), 'c') };
}

export function passage({ st, mats, city, low }) {
  const k = new Make(), r = luck(5), g = new T.Group(), P = (u, s, y) => { const [x, z] = st.at(u, s); return [x, y, z]; }, D = (a, b, c) => { const n = [st.ex * a - st.ez * c, b, st.ez * a + st.ex * c]; return n; };
  // a flat piece, a face that looks down the steps, a face that looks to the side
  const flat = (m, u0, u1, s0, s1, y0, y1, c) => k.quad(m, P(u0, s1, y1), P(u1, s1, y1), P(u1, s0, y0), P(u0, s0, y0), c, [[u0, s1], [u1, s1], [u1, s0], [u0, s0]]);
  const face = (m, u0, u1, s0, s1, y0, y1, c) => k.quad(m, P(u0, s0, y0), P(u1, s0, y0), P(u1, s1, y1), P(u0, s1, y1), c, [[u0, y0], [u1, y0], [u1, y1], [u0, y1]]);
  const cut = (f) => { const n = 8, w = (st.half * 2) / n; for (let i = 0; i < n; i++) f(-st.half + i * w, -st.half + (i + 1) * w); };
  // the two ends: paving that follows the street above and the Boulevard below
  const sheet = (s0, s1, n) => { const M = 14, W = st.out; for (let j = 0; j < n; j++) for (let i = 0; i < M; i++) { const u0 = -W + (2 * W * i) / M, u1 = -W + (2 * W * (i + 1)) / M, a = s0 + ((s1 - s0) * j) / n, b = s0 + ((s1 - s0) * (j + 1)) / n, y = (u, s) => st.y(u, s); k.quad('stairslab', P(u0, b, y(u0, b)), P(u1, b, y(u1, b)), P(u1, a, y(u1, a)), P(u0, a, y(u0, a)), STONE, [[u0, b], [u1, b], [u1, a], [u0, a]]); }
    for (const e of [-1, 1]) for (let j = 0; j < n; j++) { const a = s0 + ((s1 - s0) * j) / n, b = s0 + ((s1 - s0) * (j + 1)) / n, A = P(e * W, a, st.y(e * W, a)), B = P(e * W, b, st.y(e * W, b)), q = [[B[0], B[1] - 1, B[2]], [A[0], A[1] - 1, A[2]], A, B]; k.quad('stairstone', ...(e > 0 ? q : [q[1], q[0], q[3], q[2]]), EDGE, [[b, 0], [a, 0], [a, 1], [b, 1]]); } };
  sheet(st.from + 0.01, st.first - 0.001, 8); sheet(st.last + 0.401, st.to - 0.01, 6);
  { const y0 = (u) => st.y(u, st.from + 0.01), M = 10; for (let i = 0; i < M; i++) { const u0 = st.out * (-1 + (2 * i) / M), u1 = st.out * (-1 + (2 * (i + 1)) / M), y1 = (u) => st.y(u, st.to - 0.01); k.quad('stairstone', P(u0, st.to - 0.01, y1(u0) - 0.4), P(u1, st.to - 0.01, y1(u1) - 0.4), P(u1, st.to - 0.01, y1(u1)), P(u0, st.to - 0.01, y1(u0)), EDGE); k.quad('stairstone', P(u1, st.from + 0.01, y0(u1) - 0.3), P(u0, st.from + 0.01, y0(u0) - 0.3), P(u0, st.from + 0.01, y0(u0)), P(u1, st.from + 0.01, y0(u1)), EDGE); } }
  // steps: a slab that stands out a little over the stone under it, with a rough darker band at its edge
  const lip = 0.018, thick = 0.05, floorTo = (a, b, y, slab) => {
    flat('stairstone', -st.half, st.half, a - 0.01, b + 0.01, y - 0.006, y - 0.006, EDGE); // under the joints, so that no light comes through
    if (slab) { const e = Math.min(0.42, (b - a) / 4); flat('stairstone', -st.half, st.half, a, a + e, y, y, EDGE); flat('stairslab', -st.half, st.half, a + e, b - e, y, y, STONE); flat('stairstone', -st.half, st.half, b - e, b - 0.06, y, y, EDGE); }
    else cut((u0, u1) => flat('stairstone', u0, u1, a, b - 0.06, y, y, tone(STONE, 0.9 + r() * 0.14)));
  };
  let y = st.top, was = st.first - 0.001; floorTo(was, st.r[0], y, st.r[0] - was > 1);
  st.r.forEach((s, i) => { flat('stairstone', -st.half, st.half, s - 0.06, s + lip - 0.008, y, y, '#8f7f68'); face('stairstone', -st.half, st.half, s + lip, s + lip - 0.008, y - 0.008, y, '#cdbfa6'); face('stairstone', -st.half, st.half, s + lip, s + lip, y - thick, y - 0.008, CAP); const l = y - st.h; cut((u0, u1) => face('stairstone', u0, u1, s - 0.004, s + lip, l - 0.03, y - thick, tone(RISE, 0.88 + r() * 0.12))); const next = st.r[i + 1] ?? st.last + 0.401; floorTo(s, next, l, next - s > 1); y = l; });
  // a long piece that follows the steps: walls, copings, earth
  const run = (m, u0, u1, y0, y1, c, l = st.line, ends = true) => { for (let i = 0; i + 1 < l.length; i++) { const [a, p] = l[i], [b, q] = l[i + 1]; if (b - a < 1e-4) continue; k.quad(m, P(u0, b, q + y1), P(u1, b, q + y1), P(u1, a, p + y1), P(u0, a, p + y1), c, [[u0, b], [u1, b], [u1, a], [u0, a]]); k.quad(m, P(u1, b, q + y0), P(u1, a, p + y0), P(u1, a, p + y1), P(u1, b, q + y1), c, [[b, q + y0], [a, p + y0], [a, p + y1], [b, q + y1]]); k.quad(m, P(u0, a, p + y0), P(u0, b, q + y0), P(u0, b, q + y1), P(u0, a, p + y1), c, [[a, p + y0], [b, q + y0], [b, q + y1], [a, p + y1]]); k.quad(m, P(u0, a, p + y0), P(u1, a, p + y0), P(u1, b, q + y0), P(u0, b, q + y0), c); }
    if (ends) { const [a, p] = l[0], [b, q] = l.at(-1); face(m, u0, u1, b, b, q + y0, q + y1, c); k.quad(m, P(u1, a, p + y0), P(u0, a, p + y0), P(u0, a, p + y1), P(u1, a, p + y1), c); } };
  const H = 0.46, lamps = [], green = [], tall = [], [b0, b1] = st.bed;
  for (const e of [-1, 1]) {
    const U = (a, b) => (e > 0 ? [a, b] : [-b, -a]), i = st.half, o = st.out;
    run('stairstone', ...U(i, i + 0.26), -0.9, H, WALL); run('stairstone', ...U(i - 0.035, i + 0.3), H, H + 0.07, CAP); run('stairstone', ...U(o - 0.26, o), -2.6, H, WALL); run('stairstone', ...U(o - 0.3, o + 0.03), H, H + 0.07, CAP); run('stairleaf', ...U(i + 0.26, o - 0.26), H - 0.3, H - 0.1, SOIL);
    // a square pillar at both ends
    for (const [s, h] of [[b0, st.top], [b1, st.low]]) { const mid = e * (i + o) / 2, [x, z] = st.at(mid, s); k.box('stairstone', o - i + 0.08, H + 2.2, 0.5, x, h - 1.9, z, WALL, -st.dir); k.box('stairstone', o - i + 0.2, 0.09, 0.62, x, h + H + 0.3, z, CAP, -st.dir); }
    // hand rail on the wall: two steel tubes on posts, level again at both ends of every flight
    const l = st.line, uR = e * (i + 0.1), hi = 0.95, mid = 0.74; for (let q = 0; q + 1 < l.length; q++) { const [a, p] = l[q], [b, w] = l[q + 1]; for (const h of [hi, mid]) k.bar('metal', P(uR, a, p + h), P(uR, b, w + h), h === hi ? 0.024 : 0.016, STEEL, low ? 5 : 8); const n = Math.max(1, Math.round((b - a) / 1.5)); for (let j = q ? 1 : 0; j <= n; j++) { const s = a + ((b - a) * j) / n, y = p + ((w - p) * j) / n; k.bar('metal', P(uR, s, y + H + 0.05), P(uR, s, y + hi), 0.018, STEEL, 6); } }
    // small lamps let into the wall beside the steps
    for (const f of st.flights) for (let s = f.a + 0.5; s < f.b; s += 1.6) { const Y = st.over(s) + 0.1, q = e * (i - 0.006); for (const [w, h, c, m, d] of [[0.13, 0.052, '#5a5d5f', 'metal', 0], [0.105, 0.03, '#ffe2ae', 'glow', 0.004]]) { const u = q - e * d, A = P(u, s - e * w, Y - h), B = P(u, s + e * w, Y - h), C = P(u, s + e * w, Y + h), E = P(u, s - e * w, Y + h); k.quad(m, A, B, C, E, c); } }
    // plants in the earth, closer together and higher on the landings
    for (let s = b0 + 0.75; s < b1 - 0.7; s += (low ? 0.95 : 0.62) * (0.8 + r() * 0.4)) { const on = st.flights.some((f) => s > f.a - 0.2 && s < f.b + 0.5); green.push([...P(e * ((i + o) / 2 + (r() - 0.5) * 0.24), s, st.over(s) + H - 0.14), (on ? 0.5 : 0.72) + r() * 0.24, r() * 6.3, r()]); }
  }
  // flowers on every third plant: small petals in one colour
  const PET = ['#b8326e', '#e9e2d4', '#c4527f', '#d9a441']; green.forEach(([x, y, z, s], i) => { if (i % 3 !== 1) return; const c = PET[Math.floor(r() * 4)], h = s * 0.62; for (let q = 0; q < (low ? 14 : 30); q++) { const a = r() * 6.3, v = 0.15 + r() * 0.85, w = Math.sqrt(1 - v * v * 0.8) * s * 0.53, X = x + Math.cos(a) * w, Z = z + Math.sin(a) * w, Y = y + v * h + 0.06, e = 0.022 + r() * 0.018, b = r() * 6.3, p = Math.cos(b) * e, d = Math.sin(b) * e; k.quad('stairleaf', [X - p, Y - e * 0.6, Z - d], [X + d, Y - e * 0.2, Z - p], [X + p, Y + e * 0.8, Z + d], [X - d, Y + e * 0.4, Z + p], tone(c, 0.8 + r() * 0.35), null, [Math.cos(a) * 0.6, 0.8, Math.sin(a) * 0.6]); } });
  // rail in the middle of each flight, bent down at both ends
  for (const f of st.flights) { const a = f.a - 0.3, A = f.a, B = f.b + TREAD, b = B + 0.3, yA = st.over(A), yB = st.over(B), pts = [[a, yA], [A, yA], [B, yB], [b, yB]]; for (const h of [0.95, 0.62]) for (let i = 0; i < 3; i++) k.bar('metal', P(0, pts[i][0], pts[i][1] + h), P(0, pts[i + 1][0], pts[i + 1][1] + h), h > 0.9 ? 0.024 : 0.016, STEEL, low ? 5 : 8);
    const n = Math.round((b - a) / 1.3); for (let i = 0; i <= n; i++) { const s = a + ((b - a) * i) / n, y = st.y(0, s); k.bar('metal', P(0, s, y), P(0, s, st.over(s) + 0.95), 0.02, STEEL, 6); k.geo('metal', new T.CylinderGeometry(0.05, 0.05, 0.012, 10), STEEL, ...P(0, s, y + 0.006)); } }
  // lamp posts: one on every landing, left and right in turn, and one at the foot
  const L = [[st.first - 0.05, 1], ...st.flights.slice(0, -1).map((f, i) => [(f.b + TREAD + st.flights[i + 1].a) / 2, i % 2 ? 1 : -1]), [st.last + 0.1, 1]];
  for (const [s, e] of L) tall.push(P(e * (st.half + st.out) / 2, s, st.over(s) + H - 0.16)); tall.forEach((p, i) => spots.value[i].set(p[0], p[1] + 3.6, p[2]));
  const o = k.out(mats, /stair|metal/); g.add(o); const O = new T.Object3D(), copies = (parts, l, f, cast) => { for (const [q, m] of parts) { const n = new T.InstancedMesh(q, m, l.length); l.forEach((p, i) => { f(p); O.updateMatrix(); n.setMatrixAt(i, O.matrix); }); n.castShadow = cast; n.receiveShadow = true; n.computeBoundingSphere(); g.add(n); } };
  { const q = city.K.bush.parts, B = new T.Box3(); for (const [e] of q) { e.computeBoundingBox(); B.union(e.boundingBox); } const w = Math.max(B.max.x - B.min.x, B.max.z - B.min.z); copies(q, green, ([x, y, z, s, a]) => { O.position.set(x, y - (B.min.y * s) / w, z); O.rotation.set(0, a, 0); O.scale.set(s / w, (s / w) * (0.9 + (a % 1) * 0.4), s / w); }, true); }
  copies(city.K.lamp.parts, tall, ([x, y, z]) => { O.position.set(x, y, z); O.rotation.set(0, 0, 0); O.scale.setScalar(1); }, true);
  return g;
}
