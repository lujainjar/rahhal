// The First Circle close up: the stone disc with its rings, the white stone balls, crossings, give-way lines and signs.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { inPoly } from './geo.js';
import { lampLight } from './facade.js';
import { C1, ARMS, ballsAt } from './firstcircle.js';

// at night: the light of the street lamps round it
const lit = (m) => { m.onBeforeCompile = (s) => { s.uniforms.lampN = lampLight; s.fragmentShader = 'uniform float lampN;\n' + s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * vec3(1.,.66,.36) * .34 * lampN;\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'circle-lit'; return m; };
const paper = (w, h, f) => { const k = document.createElement('canvas'); k.width = w; k.height = h; f(k.getContext('2d')); const t = new T.CanvasTexture(k); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
// courses of small stones laid in rings: dark basalt with light bands, as on the real island
function discPaint(n) {
  return paper(n, n, (g) => {
    let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, M = n / 2, u = M / C1.in;
    g.fillStyle = '#57544f'; g.fillRect(0, 0, n, n); g.translate(M, M);
    const W = 0.215; // width of a course in metres
    for (let k = Math.floor(C1.in / W); k >= 0; k--) {
      const a = k * W, b = a + W, light = a > C1.in - 0.45 || (a > 1.2 && k % 6 < 2) || a < 0.6, m = Math.max(6, Math.round(((a + b) * Math.PI) / (light ? 0.42 : 0.24))), t0 = r() * 6;
      for (let i = 0; i < m; i++) {
        const A = t0 + (i / m) * 6.2832, B = t0 + ((i + 1) / m) * 6.2832 - 0.018 / Math.max(b, 0.3), v = r();
        g.fillStyle = light ? `hsl(${38 + v * 8},${14 + v * 10}%,${56 + r() * 14}%)` : `hsl(${28 + v * 14},${4 + v * 5}%,${30 + r() * 13}%)`;
        g.beginPath(); g.arc(0, 0, (b - 0.012) * u, A, B); g.arc(0, 0, a * u, B, A, true); g.fill();
      }
    }
    // tyre dust and rain marks, so that it does not look new
    for (let i = 0; i < 260; i++) { const q = r() * 6.3, d = Math.sqrt(r()) * M, z = 14 + r() * 80, c = g.createRadialGradient(Math.cos(q) * d, Math.sin(q) * d, 0, Math.cos(q) * d, Math.sin(q) * d, z); c.addColorStop(0, `rgba(${r() < 0.6 ? '40,34,28' : '225,215,195'},${0.05 + r() * 0.06})`); c.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = c; g.fillRect(-M, -M, n, n); }
  });
}
const signs = () => paper(512, 256, (g) => {
  // give way: white triangle, red edge. Beside it: blue with three white arrows going round
  g.lineJoin = 'round'; g.fillStyle = '#c8161d'; g.strokeStyle = '#c8161d'; g.lineWidth = 26; g.beginPath(); g.moveTo(26, 34); g.lineTo(230, 34); g.lineTo(128, 214); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#f6f6f2'; g.beginPath(); g.moveTo(66, 54); g.lineTo(190, 54); g.lineTo(128, 164); g.closePath(); g.fill();
  g.fillStyle = '#1557a5'; g.beginPath(); g.arc(384, 128, 122, 0, 7); g.fill(); g.strokeStyle = '#f6f6f2'; g.lineWidth = 9; g.beginPath(); g.arc(384, 128, 114, 0, 7); g.stroke();
  for (let k = 0; k < 3; k++) { g.save(); g.translate(384, 128); g.rotate((k * 2 * Math.PI) / 3); g.lineWidth = 21; g.beginPath(); g.arc(0, 0, 62, 0.35, 1.85); g.stroke(); g.fillStyle = '#f6f6f2'; g.translate(62 * Math.cos(0.35), 62 * Math.sin(0.35)); g.rotate(0.35); g.beginPath(); g.moveTo(-31, 6); g.lineTo(31, 6); g.lineTo(0, -36); g.fill(); g.restore(); }
});
export function firstCircle({ scene, geo, tex, low }) {
  const root = new T.Group(); root.name = 'firstCircle'; scene.add(root);
  const put = (g, m, shade = true) => { const o = new T.Mesh(g, m); o.castShadow = shade; o.receiveShadow = true; root.add(o); return o; };
  // the island lies on the street, a little domed
  const top = (x, z) => geo.ground(C1.x + x, C1.z + z) + 0.19 + 0.14 * (1 - (x * x + z * z) / C1.in ** 2);
  C1.top = (x, z) => { const X = x - C1.x, Z = z - C1.z; return Math.hypot(X, Z) < C1.in ? top(X, Z) : null; };
  const disc = new T.RingGeometry(0.001, C1.in, 56, 9).rotateX(-Math.PI / 2), dp = disc.attributes.position, uv = disc.attributes.uv;
  for (let i = 0; i < dp.count; i++) { const x = dp.getX(i), z = dp.getZ(i); dp.setY(i, top(x, z)); uv.setXY(i, 0.5 + x / C1.in / 2, 0.5 - z / C1.in / 2); } disc.computeVertexNormals();
  put(disc.translate(C1.x, 0, C1.z), lit(new T.MeshStandardMaterial({ map: discPaint(low ? 1024 : 2048), roughness: 0.82 })), false);
  // kerb: a smooth ring of cut stone
  const stone = lit(new T.MeshStandardMaterial({ color: '#b5ad9d', roughness: 0.85 })), kv = [], ki = [], N = 72;
  for (let k = 0; k <= N; k++) { const a = (k / N) * 6.2832; for (const [r, d] of [[C1.in - 0.02, 0.012], [C1.in + 0.2, 0.012], [C1.in + 0.25, -0.03], [C1.in + 0.27, -0.75]]) { const x = Math.cos(a) * r, z = Math.sin(a) * r, q = Math.min(1, C1.in / r); kv.push(C1.x + x, top(x * q, z * q) + d, C1.z + z); } if (k < N) for (let j = 0; j < 3; j++) { const i = k * 4 + j; ki.push(i, i + 1, i + 4, i + 1, i + 5, i + 4); } }
  const kerb = new T.BufferGeometry(); kerb.setAttribute('position', new T.Float32BufferAttribute(kv, 3)); kerb.setIndex(ki); kerb.computeVertexNormals(); if (kerb.attributes.normal.getY(0) < 0) { kerb.setIndex(ki.map((_, i) => ki[i - (i % 3) + 2 - (i % 3)])); kerb.computeVertexNormals(); } put(kerb, stone);
  // white stone balls: round the island, and on the edge of the pavements
  const ball = mergeGeometries([new T.SphereGeometry(0.25, low ? 12 : 20, low ? 8 : 14).translate(0, 0.25, 0), new T.CylinderGeometry(0.17, 0.21, 0.09, low ? 10 : 18).translate(0, 0.04, 0)]), at = [];
  for (const [x, z, on] of ballsAt(geo)) at.push([x, on ? top(x - C1.x, z - C1.z) : geo.ground(x, z) + 0.13, z]);
  const balls = new T.InstancedMesh(ball, lit(new T.MeshStandardMaterial({ color: '#d9d3c4', roughness: 0.75 })), at.length), m = new T.Matrix4(); at.forEach((p, i) => { balls.setMatrixAt(i, m.makeTranslation(...p)); }); balls.castShadow = balls.receiveShadow = true; balls.computeBoundingSphere(); root.add(balls);
  // lines on the street, laid on the ground in short pieces
  const lv = [], li = [], strip = (x, z, dx, dz, L, w) => { const n = Math.max(1, Math.round(L / 0.8)); for (let i = 0; i <= n; i++) for (const s of [-1, 1]) { const u = (i / n - 0.5) * L, X = x + dx * u - dz * s * w / 2, Z = z + dz * u + dx * s * w / 2; lv.push(X, geo.ground(X, Z) + 0.032, Z); if (i < n && s < 0) { const q = lv.length / 3 - 1; li.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } } };
  const poles = [], faces = [];
  for (const A of ARMS) {
    const cx = C1.x + Math.cos(A.a) * A.r, cz = C1.z + Math.sin(A.a) * A.r, near = geo.roadsAt(cx, cz).filter((q) => q.r.drive).sort((a, b) => a.e - b.e)[0]; if (!near) continue;
    const s = near.s, l = Math.hypot(s.bx - s.ax, s.bz - s.az) || 1; let tx = (s.bx - s.ax) / l, tz = (s.bz - s.az) / l; if (tx * Math.cos(A.a) + tz * Math.sin(A.a) < 0) { tx = -tx; tz = -tz; }
    const X = near.x, Z = near.z; let w = [0, 0]; for (const k of [0, 1]) for (let d = 0; d < 9; d += 0.2) { const e = k ? d : -d; if (geo.street(X - tz * e, Z + tx * e).d > -0.25) break; w[k] = d; }
    for (let e = -w[0] + 0.35; e < w[1] - 0.2; e += 1.05) strip(X - tz * e, Z + tx * e, tx, tz, 2.7, 0.5);
    // the broken give-way line before the ring
    const q = 2.9; for (let e = -w[0] + 0.3; e < w[1] - 0.2; e += 0.8) if (geo.street(X - tx * q - tz * e, Z - tz * q + tx * e).d < -0.2) strip(X - tx * q - tz * e, Z - tz * q + tx * e, -tz, tx, 0.45, 0.28);
    if (!near.r.one && w[0] + w[1] > 6) { const e = (w[1] - w[0]) / 2; for (let q = 3.4; q < 12; q += 1.7) if (geo.street(X + tx * q - tz * e, Z + tz * q + tx * e).d < -2) strip(X + tx * q - tz * e, Z + tz * q + tx * e, tx, tz, 1.72, 0.14); }
    for (const [k, face] of [[0, 1], [1, 0]]) { const e = (k ? 1 : -1) * (w[k] + 0.85), px = X + tx * 1.9 - tz * e, pz = Z + tz * 1.9 + tx * e; if (face && geo.street(px, pz).d > 0.2 && !geo.inside(px, pz)) { poles.push([px, geo.ground(px, pz) + 0.12, pz]); faces.push([px, pz, Math.atan2(tx, tz)]); } }
  }
  // on the ring: a line along the island and arrows the way the cars go round
  const quad = (a, b, c, d) => { const q = lv.length / 3; for (const [X, Z] of [a, b, c, d]) lv.push(X, geo.ground(X, Z) + 0.032, Z); const up = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0; up ? li.push(q, q + 1, q + 2, q, q + 2, q + 3) : li.push(q, q + 2, q + 1, q, q + 3, q + 2); }, on = (a, r) => [C1.x + Math.cos(a) * r, C1.z + Math.sin(a) * r];
  for (let k = 0; k < 96; k++) { const a = (k / 96) * 6.28319, b = ((k + 1) / 96) * 6.28319; quad(on(a, 9.3), on(b, 9.3), on(b, 9.45), on(a, 9.45)); }
  for (const a of [0.95, 2.6, 3.95, 5.2]) {
    const r = 13.5, u = 1 / r; for (let k = 0; k < 4; k++) quad(on(a - k * 0.55 * u, r - 0.09), on(a - (k + 1) * 0.55 * u, r - 0.09), on(a - (k + 1) * 0.55 * u, r + 0.09), on(a - k * 0.55 * u, r + 0.09));
    const t = a - 2.2 * u, tip = on(t - 1.25 * u, r); quad(on(t, r - 0.42), tip, tip, on(t, r + 0.42));
  }
  const lines = new T.BufferGeometry(); lines.setAttribute('position', new T.Float32BufferAttribute(lv, 3)); lines.setIndex(li); lines.computeVertexNormals(); for (let i = 0; i < lines.attributes.normal.count; i++) lines.attributes.normal.setXYZ(i, 0, 1, 0);
  put(lines, lit(new T.MeshStandardMaterial({ color: '#d8d4c8', roughness: 0.75, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })), false);
  const G = [], F = [], cut = (g, u) => { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setX(i, a.getX(i) / 2 + u); return g; };
  poles.forEach(([x, y, z], i) => { const t = faces[i][2]; G.push(new T.CylinderGeometry(0.03, 0.03, 2.7, 8).translate(x, y + 1.35, z)); const f = new T.Matrix4().makeRotationY(t).setPosition(x, y, z); F.push(cut(new T.PlaneGeometry(0.72, 0.72).translate(0, 2.42, 0.045), 0).applyMatrix4(f), cut(new T.PlaneGeometry(0.62, 0.62).translate(0, 1.74, 0.045), 0.5).applyMatrix4(f)); });
  if (G.length) { put(mergeGeometries(G), new T.MeshStandardMaterial({ color: '#8c9196', roughness: 0.45, metalness: 0.5 })); put(mergeGeometries(F), new T.MeshStandardMaterial({ map: signs(), alphaTest: 0.5, transparent: false, side: T.DoubleSide, roughness: 0.5 })); }
  return root;
}

// Two houses the circle is known by. Their ground floors, with the shops you can enter, are the city's own houses; only what stands above is made here.
// The insurance tower: a slab of nine floors over a low base, dark stone bands and window rows. No name of the real company.
export function circleHouses({ scene, geo, low }) {
  const find = (x, z) => (geo.bh.get((Math.floor(x / 32) + 4096) * 8192 + Math.floor(z / 32) + 4096) ?? []).find((b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && inPoly(b.p, x, z));
  const root = new T.Group(); scene.add(root);
  const pale = [], dark = [], glass = [], lit = [], white = [], rail = [];
  const box = (L, x0, x1, y0, y1, z0, z1) => { if (x1 - x0 > 0.01 && y1 - y0 > 0.01 && z1 - z0 > 0.01) L.push(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)); };
  let base = find(C1.x + 58, C1.z + 4);
  if (base) {
    geo.floorOf(base);
    const X0 = C1.x + 50.5, X1 = C1.x + 65.5, Z0 = C1.z - 7.6, Z1 = C1.z + 15.6, FL = 3.3, N = 8, y = base.top - 0.15, H = N * FL + 1.2;
    let k = 7; const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647;
    box(dark, X0 + 0.35, X1 - 0.35, y - 0.6, y + H - 0.4, Z0 + 0.35, Z1 - 0.35); // the body behind the glass
    box(pale, X0 - 0.05, X1 + 0.05, y + H - 0.55, y + H + 0.5, Z0 - 0.05, Z1 + 0.05);
    box(pale, X0 + 0.02, X1 - 0.02, y - 0.6, y + 0.55, Z0 + 0.02, Z1 - 0.02);
    for (const z of [[Z0, Z0 + 1.1], [Z1 - 1.1, Z1]]) for (const x of [[X0, X0 + 1.1], [X1 - 1.1, X1]]) box(pale, x[0], x[1], y, y + H, z[0], z[1]); // corner piers
    for (let f = 0; f < N; f++) {
      const a = y + 0.55 + f * FL; if (f) box(dark, X0 + 0.06, X1 - 0.06, a - 0.02, a + 1.05, Z0 + 0.06, Z1 - 0.06);
      box(pale, X0 - 0.04, X1 + 0.04, a + 1.05, a + 1.15, Z0 - 0.04, Z1 + 0.04); // sill course
      for (const [len, put, turn] of [[Z1 - Z0 - 2.2, (u) => [X0 + 0.24, Z0 + 1.1 + u], -Math.PI / 2], [Z1 - Z0 - 2.2, (u) => [X1 - 0.24, Z0 + 1.1 + u], Math.PI / 2], [X1 - X0 - 2.2, (u) => [X0 + 1.1 + u, Z0 + 0.24], Math.PI], [X1 - X0 - 2.2, (u) => [X0 + 1.1 + u, Z1 - 0.24], 0]]) {
        const n = Math.round(len / 1.62), w = len / n;
        for (let i = 0; i < n; i++) { const [x, z] = put((i + 0.5) * w); (rnd() < 0.24 ? lit : glass).push(new T.PlaneGeometry(w, 2.2).rotateY(turn).translate(x, a + 2.2, z)); }
        for (let i = 1; i < n; i++) { const [x, z] = put(i * w), s = Math.abs(Math.sin(turn)) > 0.5; box(pale, x - (s ? 0.18 : 0.07), x + (s ? 0.18 : 0.07), a + 1.1, a + FL + 0.02, z - (s ? 0.07 : 0.18), z + (s ? 0.07 : 0.18)); }
      }
    }
    // on the roof: the lift house, a water tank and a mast
    const r = y + H; box(pale, X0 + 5, X0 + 10.5, r - 0.4, r + 3, Z0 + 8, Z0 + 14); box(dark, X0 + 4.8, X0 + 10.7, r + 3, r + 3.2, Z0 + 7.8, Z0 + 14.2);
    for (const z of [3, 5.4]) white.push(new T.CylinderGeometry(0.9, 0.9, 1.9, low ? 10 : 18).translate(X0 + 8, r + 0.95, Z0 + z));
    rail.push(new T.CylinderGeometry(0.05, 0.09, 7, 6).translate(X0 + 7.6, r + 6.5, Z0 + 11));
  }
  // the white corner house in the north-west: round balconies, one over the other
  const corner = find(C1.x - 27, C1.z - 28);
  if (corner) {
    geo.floorOf(corner);
    const x = C1.x - 24.9, z = C1.z - 25.9, seg = low ? 20 : 36, R = 3.5, arc = [-1.4, 4.3], half = (r, h) => new T.CylinderGeometry(r, r, h, seg, 1, false, arc[0], arc[1]);
    for (let f = 1; f * 3.4 < corner.top - corner.y - 1; f++) {
      const y = corner.y + f * 3.4 - 0.02;
      white.push(half(R, 0.3).translate(x, y - 0.15, z), half(R - 0.02, 0.04).translate(x, y + 0.02, z));
      for (const [r, s] of [[R, T.FrontSide], [R - 0.14, T.BackSide]]) { const g = new T.CylinderGeometry(r, r, 0.62, seg, 1, true, arc[0], arc[1]).translate(x, y + 0.31, z); if (s === T.BackSide) { const q = g.index.array; for (let i = 0; i < q.length; i += 3) { const t = q[i]; q[i] = q[i + 1]; q[i + 1] = t; } const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), n.getY(i), -n.getZ(i)); } white.push(g); }
      white.push(new T.RingGeometry(R - 0.14, R, seg, 1, arc[0] - Math.PI / 2, arc[1]).rotateX(-Math.PI / 2).translate(x, y + 0.62, z));
      for (const h of [0.82, 1.02]) rail.push(new T.TorusGeometry(R - 0.07, 0.022, 5, seg, arc[1]).rotateX(-Math.PI / 2).rotateY(arc[0] - Math.PI / 2).translate(x, y + h, z));
    }
  }
  const add = (L, m, shade = true) => { if (!L.length) return; const o = new T.Mesh(mergeGeometries(L.map((g) => (g.index ? g.toNonIndexed() : g))), m); o.castShadow = o.receiveShadow = shade; root.add(o); L.forEach((g) => g.dispose()); return o; };
  const std = (o) => new T.MeshStandardMaterial(o);
  add(pale, std({ color: '#d8cdb6', roughness: 0.85 })); add(dark, std({ color: '#4b463f', roughness: 0.7 })); add(white, std({ color: '#ece7db', roughness: 0.8 })); add(rail, std({ color: '#2b2d2f', roughness: 0.4, metalness: 0.6 }));
  add(glass, std({ color: '#6d8796', roughness: 0.07, metalness: 0.9, envMapIntensity: 1.2 }), false);
  const m = std({ color: '#647b88', roughness: 0.1, metalness: 0.85, envMapIntensity: 1.1, emissive: '#ffc87a', emissiveIntensity: 0 }), l = add(lit, m, false); if (l) l.onBeforeRender = () => { m.emissiveIntensity = lampLight.value * 0.9; };
  return root;
}
