// The people of the missions: each one is a full model of its own, not part of the crowd in src/city/life.js.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { blows } from './blows.js';
import { mover } from '../moves/layer.js';
import { top } from '../moves/ground.js';
import { oldLook } from '../city/oldlook.js';

const turn = (a, b) => ((((b - a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
// Who has a second model for close by (<name>-near.glb, made by tools/people/near.py): real cloth and buttons, twice the triangles. The crowd keeps the small one
const NEAR = new Set(['um-khaled', 'abu-laith', 'rima-baker', 'yazan-coffee-seller', 'abu-mahmoud-vegetables', 'hamzeh', 'faris-cashier', 'salem', 'dana', 'abu-samer-bus-driver']);
export const closeUp = (m) => (NEAR.has(m) ? `${m}-near` : m);

export function makePeople(w) {
  const { geo, city, scene } = w, models = new Map(), list = [];
  const load = (m) => models.get(m) ?? models.set(m, new GLTFLoader().loadAsync(`${w.base}people/${m}.glb`).then((g) => { models.get(m).ok = true; return g; }).catch((e) => { models.delete(m); throw e; })).get(m);
  // tree: a model that hangs on the hand or stands on the ground
  const thing = (m) => load(`../props/${m}`).then((g) => { const o = g.scene.clone(); o.traverse((q) => { if (q.isMesh) q.castShadow = q.receiveShadow = true; }); return o; });
  async function add(model, x, z, yaw = 0, { near = false, ...more } = {}) { // near: somebody you stand in front of and talk to
    const g = await (near ? load(closeUp(model)).catch(() => load(model)) : load(model)), root = clone(g.scene), mixer = new T.AnimationMixer(root), acts = {};
    root.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
    for (const a of g.animations) acts[a.name.toLowerCase()] = mixer.clipAction(a);
    const p = { model, name: model, x, z, y: geo.foot(x, z), yaw, root, mixer, acts, hp: 60, max: 60, foe: false, v: 0, to: null, fast: false, fall: 0, down: false, clip: null, base: 'idle', ...more };
    p.moves = blows(root, mixer, acts.idle?.getClip());
    p.m = mover(root, mixer, { ground: (x, z, y) => geo.foot(x, z, y), push: (x, z, r) => city.push(x, z, r), feet: () => !(p.held || p.down || p.ko || p.fall > 0 || p.far) }); p.m?.after.push(() => p.swing?.pose()); // recorded moves and the body that falls: src/moves
    p.play = (c) => { if (!acts[c]) c = 'idle'; if (p.clip === c || !acts[c]) return; const old = acts[p.clip]; p.clip = c; const a = acts[c]; a.reset().setEffectiveWeight(1).fadeIn(0.22).play(); a.time = Math.random() * a.getClip().duration * 0.5; old?.fadeOut(0.22); };
    p.look = (x, z) => { p.want = Math.atan2(x - p.x, z - p.z); };
    p.go = (to, fast = false) => { if (!to || !p.to || Math.hypot(to[0] - p.to[0], to[1] - p.to[1]) > 2) { p.least = 1e9; p.slow = 0; } p.to = to; p.fast = fast; }; // to: [x, z], or null to stay
    p.remove = () => { const i = list.indexOf(p); if (i < 0) return; list.splice(i, 1); scene.remove(root); mixer.stopAllAction(); root.traverse((o) => { if (o.isSkinnedMesh) o.skeleton.dispose(); }); w.renderer.shadowMap.needsUpdate = true; };
    p.want = yaw; p.play(p.base); root.rotation.order = 'YXZ'; scene.add(root); list.push(p); set(p); return p;
  }
  const set = (p) => { if (p.m?.falling) return; p.root.position.set(p.x, p.y + 0.13 * p.fall + (p.far && !p.held && !p.down ? Math.max(0, Math.min(0.3, top(p.x, p.z, p.y) - p.y)) : 0), p.z); p.root.rotation.set(-1.5 * p.fall, p.yaw, 0); };
  function walk(p, dt) {
    // somebody who falls: the body does it by itself. The one who still has strength gets up again after a while
    if ((p.down || p.ko) && p.m && !p.held) {
      const f = p.m.falling ?? p.m.fall(p.push ?? p.yaw + Math.PI, p.v0 ?? 2.4, p.v1 ?? 0.6); p.swing = null; p.to = null; p.v = 0; [p.x, , p.z] = f.hips(HIP).toArray();
      if (!p.down && f.t > 1.1 && (f.still || f.t > 2.6)) { const r = p.m.rise(); p.ko = false; if (r) { p.x = r.x; p.z = r.z; p.yaw = p.want = r.yaw; p.y = p.root.position.y; p.up = r.len; } }
      return;
    }
    if (p.up > 0) { p.up -= dt; p.v = 0; return; }
    if (p.down) { p.fall = Math.min(1, p.fall + dt * 3.2); p.v *= Math.exp(-dt * 5); if (Math.abs(p.v) > 0.1) [p.x, p.z] = city.push(p.x + Math.sin(p.push) * p.v * dt, p.z + Math.cos(p.push) * p.v * dt, 0.3); p.y = geo.foot(p.x, p.z); return; }
    if (p.daze > 0) { p.daze -= dt; [p.x, p.z] = city.push(p.x + Math.sin(p.push) * dt * 1.3, p.z + Math.cos(p.push) * dt * 1.5 * Math.min(1, p.daze * 4), 0.3); p.play(p.daze > 0.1 ? 'walk' : p.base); const a = acts_(p); if (a && p.daze > 0.1) a.timeScale = (Math.cos(p.push - p.yaw) < 0 ? -1 : 1) * 1.5; }
    else if (p.to) {
      const dx = p.to[0] - p.x, dz = p.to[1] - p.z, d = Math.hypot(dx, dz);
      if (d < p.least - 0.25) { p.least = d; p.slow = 0; } else p.slow += dt; // no way to get there: give up that point
      if (d < (p.near ?? 0.4) || p.slow > 2.5) { p.to = null; p.v = 0; p.side = 0; } else {
        p.want = Math.atan2(dx, dz) + (p.side ?? 0); const v = p.fast ? p.speed ?? 4.4 : 1.4; p.v += (v - p.v) * Math.min(1, dt * 6);
        const x = p.x + Math.sin(p.yaw) * p.v * dt, z = p.z + Math.cos(p.yaw) * p.v * dt; const q = w.life.push(...city.push(x, z, 0.3), 0.3); if (geo.foot(...q) - p.y < 0.6) [p.x, p.z] = q; // not up a terrace wall
        // round a corner: turn a little until the way is free
        if (Math.hypot(p.x - x, p.z - z) > p.v * dt * 0.5) p.side = (p.side ?? 0) + (p.way ??= Math.random() < 0.5 ? 1 : -1) * dt * 5; else if (p.side) p.side *= Math.exp(-dt * 1.2); if (Math.abs(p.side ?? 0) > 3) { p.side = 0; p.way *= -1; }
        p.play(p.fast ? 'run' : 'walk'); const a = acts_(p); if (a) a.timeScale = p.fast ? Math.max(0.8, p.v / 3.4) : 1.05;
      }
    } else { p.v = 0; p.play(p.base); }
    for (const q of list) if (q !== p && !q.down) { const ex = p.x - q.x, ez = p.z - q.z, l = Math.hypot(ex, ez); if (l < 0.7 && l > 0.01) { p.x += (ex / l) * (0.7 - l) * 0.5; p.z += (ez / l) * (0.7 - l) * 0.5; } }
    p.yaw += turn(p.yaw, p.want) * Math.min(1, dt * 8); p.y += (geo.foot(p.x, p.z) - p.y) * Math.min(1, dt * 14);
  }
  const HIP = new T.Vector3();
  const acts_ = (p) => p.acts[p.clip];
  return {
    list, add, load, thing, ready: (m) => models.has(m) && models.get(m).ok, // ready: this one can stand there at once
    update(dt) {
      const c = w.cam.position;
      for (const p of [...list]) { if (!p.held) walk(p, dt); const d = Math.hypot(p.x - c.x, p.z - c.z); p.far = d >= 50; /* far away the legs are not worked out one by one: the body stands on top of the step */ set(p); p.root.visible = d < 170 && !p.hide; if (p.root.visible && (d < 50 || (p.n = (p.n ?? 0) + 1) % 3 === 0)) { p.mixer.update(d < 50 ? dt : dt * 3); p.after?.(p); } }
      if (list.length && (oldLook || w.alt >= 60)) w.renderer.shadowMap.needsUpdate = true; // near the ground main.js already redraws the shadows every second or third picture
    },
    // do not walk through them
    push(x, z, r) { for (const p of list) if (!p.down && !p.ko && !p.held && !p.hide) { const dx = x - p.x, dz = z - p.z, l = Math.hypot(dx, dz); if (l < 0.34 + r && l > 0.001) { x = p.x + (dx / l) * (0.34 + r); z = p.z + (dz / l) * (0.34 + r); } } return [x, z]; },
  };
}
