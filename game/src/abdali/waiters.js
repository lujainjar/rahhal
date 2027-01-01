// Waiters for the café terraces on the Boulevard: out of the door with a tray, to a table, a few words, and back in.
// Only the terraces near the player have one. They belong to nobody's mission and nobody can be hurt: people of the street are src/street.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { bones, reach } from '../shops/body.js';

const WHO = ['yazan-coffee-seller', 'dana', 'hamzeh'], NEAR = 42, GONE = 60;
export function startWaiters(w) {
  const { geo, pos, scene, low } = w, ab = w.abdali, MAX = low ? 2 : 3, loader = new GLTFLoader(), list = [], V = new T.Vector3(); let load = 0, next = 0, t = 0, tray = null;
  const wrap = (a) => ((((a + Math.PI) % 6.28319) + 6.28319) % 6.28319) - Math.PI;
  // one round steel tray with two glasses
  const makeTray = () => { const g = new T.Group(), m = new T.MeshStandardMaterial({ color: '#c9cdd0', roughness: 0.35, metalness: 0.8 }), a = new T.Mesh(new T.CylinderGeometry(0.17, 0.16, 0.018, 20), m), tea = new T.MeshStandardMaterial({ color: '#8a3d16', roughness: 0.15 }); g.add(a); for (const [x, z] of [[-0.06, 0.03], [0.06, -0.03]]) { const q = new T.Mesh(new T.CylinderGeometry(0.03, 0.025, 0.09, 10), tea); q.position.set(x, 0.055, z); g.add(q); } return g; };
  function hire(s) {
    const who = WHO[next++ % WHO.length]; load++; s.busy = true;
    loader.loadAsync(`${w.base}people/${who}.glb`).then((g) => {
      load--; const root = g.scene, mix = new T.AnimationMixer(root), c = Object.fromEntries(g.animations.map((q) => [q.name.toLowerCase(), mix.clipAction(q)])); root.traverse((q) => { if (q.isMesh) { q.frustumCulled = false; q.castShadow = true; } });
      tray ??= makeTray(); const hold = tray.clone(); scene.add(root, hold); const [x, z] = s.door; list.push({ s, root, mix, c, b: bones(root), hold, x, z, y: geo.foot(x, z), yaw: 0, want: 0, to: null, full: true, wait: 0.5 + Math.random() * 2, at: 'door', n: Math.floor(Math.random() * 3) });
    }).catch(() => { load--; s.busy = false; });
  }
  const leave = (p) => { list.splice(list.indexOf(p), 1); p.s.busy = false; p.mix.stopAllAction(); scene.remove(p.root, p.hold); p.root.traverse((o) => { if (o.isSkinnedMesh) o.skeleton.dispose(); }); };
  w.tick.push((dt) => {
    const all = ab.ready && ab.street?.terraces; if (!all) return; dt = Math.min(dt, 0.1);
    if ((t -= dt) < 0) {
      t = 0.7; const away = w.alt > 120 || geo.mall?.me || window.indoors, far = (s) => Math.hypot(s.door[0] - pos.x, s.door[1] - pos.z); for (const p of [...list]) if (away || far(p.s) > GONE) leave(p);
      if (!away && list.length + load < MAX) { const s = all.filter((q) => !q.busy && far(q) < NEAR).sort((a, b) => far(a) - far(b))[0]; if (s) hire(s); }
    }
    for (const p of list) {
      let v = 0;
      if (p.to) {
        const dx = p.to[0] - p.x, dz = p.to[1] - p.z, d = Math.hypot(dx, dz);
        if (d < 0.12) { p.to = null; if (p.at === 'table') { p.wait = 3 + Math.random() * 3; p.want = Math.atan2(p.table[0] - p.x, p.table[1] - p.z); } else p.wait = 3 + Math.random() * 6; }
        else if (Math.hypot(p.x + (dx / d) * 0.6 - pos.x, p.z + (dz / d) * 0.6 - pos.z) > 0.6 || w.drive?.car) { v = Math.min(1.25, d * 3 + 0.3); p.x += (dx / d) * v * dt; p.z += (dz / d) * v * dt; p.want = Math.atan2(dx, dz); } // you stand in the way: he waits
      } else if ((p.wait -= dt) < 0) {
        if (p.at === 'table') { p.at = 'door'; p.to = p.s.door; p.full = false; } else { p.table = p.s.tables[p.n++ % p.s.tables.length]; p.at = 'table'; p.full = true; const [a, b] = p.s.door, l = Math.hypot(a - p.table[0], b - p.table[1]) || 1; p.to = [p.table[0] + ((a - p.table[0]) / l) * 0.95, p.table[1] + ((b - p.table[1]) / l) * 0.95]; }
      }
      p.yaw += wrap(p.want - p.yaw) * Math.min(1, dt * 7); p.y += (geo.foot(p.x, p.z) - p.y) * Math.min(1, dt * 12);
      const n = v ? 'walk' : p.at === 'table' && p.c.talk ? 'talk' : 'idle'; if (p.is !== n && p.c[n]) { p.c[p.is]?.fadeOut(0.25); p.c[n].reset().setEffectiveWeight(1).fadeIn(p.is ? 0.25 : 0).play(); p.is = n; }
      p.mix.update(dt); p.root.position.set(p.x, p.y, p.z); p.root.rotation.y = p.yaw;
      const s = Math.sin(p.yaw), c = Math.cos(p.yaw); p.hold.visible = p.full; p.hold.position.set(p.x + s * 0.36 - c * 0.16, p.y + 1.08, p.z + c * 0.36 + s * 0.16); p.hold.rotation.y = p.yaw;
      if (p.full && p.b) { p.root.updateMatrixWorld(true); V.copy(p.hold.position); V.y -= 0.03; V.x -= s * 0.06; V.z -= c * 0.06; reach(p.b, 'R', V, p.yaw, 1); }
    }
  });
  return { list };
}
