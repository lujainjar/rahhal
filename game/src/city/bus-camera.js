// The camera inside a bus, for talks: near the faces of the two who sit (or stand) together, never through a wall, a seat or another passenger.
//   const C = busCamera(w)      C.shot('him' | 'me') cuts, C.show('two' | 'side' | 'window' | 'chase' | 'front') takes one picture and keeps it, C.step() in every picture while C.on, C.end() gives the camera back
// The places are metres in the bus itself: x to the left, y up, z ahead. The seats before the two are always free (busshape.js: `before`), so this is open space.
import * as T from 'three';

const E = new T.Vector3(), L = new T.Vector3();
// me, him: where their heads are
export function busShots(me, him, stand) {
  if (stand) { const dx = him[0] - me[0], dz = him[2] - me[2], l = Math.hypot(dx, dz) || 1, x = dx / l, z = dz / l; // over the shoulder of the one who listens
    const over = (a, b, e) => [[a[0] - x * e * 0.42 - z * e * 0.24, a[1] + 0.12, a[2] - z * e * 0.42 + x * e * 0.24], [b[0], b[1] - 0.03, b[2]], 46];
    return { him: over(me, him, 1), me: over(him, me, -1), window: null, two: [[0, 2.08, Math.max(me[2], him[2]) + 1.15], [(me[0] + him[0]) / 2, me[1] - 0.16, (me[2] + him[2]) / 2], 52], side: null }; }
  const z = Math.min(me[2], him[2]);
  return {
    him: [[him[0] + 0.3, him[1] + 0.05, z + 1.0], [him[0] + 0.01, him[1] - 0.05, him[2]], 43], // he looks at you: the door and the street on the other side behind him
    me: [[me[0] - 0.6, me[1] + 0.16, z + 0.94], [me[0] - 0.02, me[1] - 0.05, me[2]], 41], // you, with your window
    two: [[0.42, Math.max(me[1], him[1]) + 0.17, z + 1.2], [(me[0] + him[0]) / 2 + 0.02, (me[1] + him[1]) / 2 - 0.15, z - 0.05], 46], // both, and the window behind you
    window: [[me[0] - 0.12, me[1] + 0.02, z + 0.5], [me[0] + 3, me[1] - 0.1, z + 3.4], 54], // what you see through your window: the city goes by
    side: [[-0.62, him[1] + 0.02, z + 0.62], [him[0] + 0.2, him[1] - 0.06, z], 44], // him from the side, the city goes by behind you
  };
}
// from the street: behind the bus, and ahead of it on its left. The street itself is always open there
const STREET = { chase: (H) => [[1.6, 4.1, -H - 9], [0.2, 1.7, 8], 50, 0.5], front: (H) => [[3.1, 1.5, H + 10], [-0.1, 1.55, H - 3], 38, -0.55] };
export function busCamera(w) {
  const B = w.buses; let view = 'him', n = 0, since = 0, t = 0, fov = 0; const heads = [[0.96, 1.7, 0], [0.5, 1.7, 0]];
  const lens = (g) => { if (Math.abs(w.cam.fov - g) > 0.01) { w.cam.fov = g; w.cam.updateProjectionMatrix(); } };
  return {
    on: false, get view() { return view; },
    shot(who) { const now = who === 'me' ? 'me' : ['him', 'two', 'him', 'side'][n++ % 4]; if (now !== view) since = t; view = now; if (!this.on) { this.on = true; since = t; fov = w.cam.fov; w.fly(true); } },
    show(name) { this.shot('him'); n--; if (view !== name) since = t; view = name; },
    end() { if (!this.on) return; this.on = false; w.fly(false); w.cam.fov = fov; w.cam.updateProjectionMatrix(); },
    step(dt, me, him) {
      const c = B.riding; if (!this.on || !c) return; t += dt; me.visible = true;
      // the heads move a little with the talk: the camera follows them slowly
      [w.move?.b?.Head, him?.m?.b?.Head].forEach((o, i) => { if (!o) return; const p = B.inside(c, o.getWorldPosition(E)), k = heads[i].seen === c ? Math.min(1, dt * 2.5) : 1; heads[i].seen = c; for (const a of [0, 1, 2]) heads[i][a] += (p.getComponent(a) + (a === 1 ? 0.075 : 0) - heads[i][a]) * k; });
      if (STREET[view]) { const [a, b, f, v] = STREET[view](c.hl ?? 6), y = c.y + 0.5; B.outside(c, E.set(a[0], a[1], a[2] + v * (t - since))); B.outside(c, L.set(...b)); E.y = Math.max(E.y, w.geo.foot(E.x, E.z, y) + 0.7); w.cam.position.copy(E); w.cam.up.set(0, 1, 0); w.cam.lookAt(L); lens(w.cam.aspect < 1 ? f * 1.3 : f); B.carry(w.cam); return; }
      const S = busShots(heads[0], heads[1], B.stands(c)), [a, b, f] = S[view] ?? S.two, q = Math.min(0.09, (t - since) * 0.008); B.outside(c, E.set(a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q)); B.outside(c, L.set(...b));
      w.cam.position.copy(E); w.cam.up.set(0, 1, 0); w.cam.lookAt(L); lens(w.cam.aspect < 1 ? Math.min(74, f * 1.38) : f); B.carry(w.cam);
    },
  };
}
