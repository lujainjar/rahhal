// The boot of a car that opens. The lid is cut out of the full model (src/drive/hero.js) along its seams, once, and gets a hinge, an inside and a floor.
//   const b = bootOf(hero.model)    b.open(k) 0 shut, 1 up    b.edge(v) the place on the lid where a hand lies    b.floor: height of the floor, b.mid: the middle, in the car's own space    b.free()
import * as T from 'three';

const LID = { x: 0.602, y: 0.592, z: -1.655 }; // the lid of the taxi: so wide to each side, down to here, forward to here
// cut a shape in two with a plane: what lies inside goes on, what lies outside is kept in `rest`
function split(tris, dist, rest) {
  const inn = []; for (const t of tris) {
    const d = t.map(dist), n = d.filter((x) => x >= 0).length; if (n === 3) { inn.push(t); continue; } if (n === 0) { rest.push(t); continue; }
    const a = [], b = []; for (let i = 0; i < 3; i++) { const j = (i + 1) % 3, p = t[i], q = t[j]; (d[i] >= 0 ? a : b).push(p); if ((d[i] >= 0) !== (d[j] >= 0)) { const k = d[i] / (d[i] - d[j]), m = p.map((x, u) => x + (q[u] - x) * k); a.push(m); b.push(m); } }
    for (const [l, to] of [[a, inn], [b, rest]]) for (let i = 1; i + 1 < l.length; i++) to.push([l[0], l[i], l[i + 1]]);
  } return inn;
}
export function bootOf(model) {
  const shell = model.shell, was = shell.geometry, g = was.index ? was.toNonIndexed() : was, names = Object.keys(g.attributes).filter((n) => !g.attributes[n].isInstancedBufferAttribute), sizes = names.map((n) => g.attributes[n].itemSize), P = names.indexOf('position'), at = sizes.slice(0, P).reduce((a, b) => a + b, 0), n = g.attributes.position.count, tris = [], rest = [];
  const read = (i) => names.flatMap((k, j) => { const a = g.attributes[k], o = []; for (let u = 0; u < sizes[j]; u++) o.push(a.getComponent(i, u)); return o; });
  for (let i = 0; i < n; i += 3) { const t = [read(i), read(i + 1), read(i + 2)]; (t.every((q) => q[at + 2] > LID.z) || t.every((q) => q[at + 1] < LID.y) ? rest : tris).push(t); }
  const parts = [(q) => LID.z - q[at + 2], (q) => q[at + 1] - LID.y, (q) => LID.x - q[at], (q) => LID.x + q[at]].reduce((l, f) => split(l, f, rest), tris);
  const make = (l) => { const o = new T.BufferGeometry(), v = l.flat(); let c = 0; names.forEach((k, j) => { const s = sizes[j], src = g.attributes[k], A = src.normalized || !(src.array instanceof Float32Array) ? new Float32Array(v.length * s) : new Float32Array(v.length * s); v.forEach((q, i) => { for (let u = 0; u < s; u++) A[i * s + u] = q[c + u]; }); c += s; o.setAttribute(k, new T.BufferAttribute(A, s)); }); return o; };
  let top = 0; for (const t of parts) for (const q of t) if (q[at + 2] > LID.z - 0.03) top = Math.max(top, q[at + 1]);
  const hinge = new T.Vector3(0, top, LID.z), skin = make(parts); skin.translate(-hinge.x, -hinge.y, -hinge.z); const hole = make(rest);
  const lid = new T.Group(); lid.position.copy(hinge); const paint = new T.InstancedMesh(skin, shell.material, 1); paint.setMatrixAt(0, new T.Matrix4()); const col = new T.Color(1, 1, 1); if (shell.instanceColor) shell.getColorAt(0, col); paint.setColorAt(0, col); paint.castShadow = true; paint.frustumCulled = false;
  const dark = new T.MeshStandardMaterial({ color: '#2a2b2d', roughness: 0.95, side: T.BackSide }), felt = new T.MeshStandardMaterial({ color: '#34353a', roughness: 1, side: T.DoubleSide }), back = new T.Mesh(skin, dark); back.frustumCulled = false; lid.add(paint, back);
  const floor = 0.44, box = new T.Group(), wall = (w, h, x, y, z, rx, ry) => { const m = new T.Mesh(new T.PlaneGeometry(w, h).rotateX(rx).rotateY(ry).translate(x, y, z), felt); m.receiveShadow = true; box.add(m); }, R = -2.13, F = -1.22, X = 0.66, D = F - R, M = (F + R) / 2; // a tub: floor, two sides, the back of the seats, the rear edge
  wall(X * 2, D, 0, floor, M, -Math.PI / 2, 0); for (const s of [-1, 1]) wall(D, 0.5, s * X, floor + 0.25, M, 0, Math.PI / 2); wall(X * 2, 0.5, 0, floor + 0.25, F, 0, 0); wall(X * 2, LID.y - floor, 0, (floor + LID.y) / 2, R, 0, 0);
  shell.geometry = hole; model.body.add(lid, box); lid.rotation.order = 'YXZ';
  const low = new T.Vector3(0, LID.y + 0.03, 0); { let z = 0; for (const t of parts) for (const q of t) if (q[at + 1] < LID.y + 0.05) z = Math.min(z, q[at + 2]); low.z = z; }
  return {
    floor, mid: new T.Vector3(0, floor, M), lip: new T.Vector3(0, LID.y, low.z), lid, k: 0,
    open(k) { this.k = k; lid.rotation.x = 1.32 * k; }, edge(v, x = 0) { v.set(x, low.y - hinge.y, low.z - hinge.z); return lid.localToWorld(v); },
    free() { shell.geometry = was; lid.removeFromParent(); box.removeFromParent(); skin.dispose(); hole.dispose(); dark.dispose(); felt.dispose(); box.children.forEach((m) => m.geometry.dispose()); paint.dispose(); },
  };
}
