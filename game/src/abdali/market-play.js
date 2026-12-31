// The sellers of the winter market: one grown-up in each open stall near the player. They look at you and work with their hands.
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { bones, reach } from '../shops/body.js';
import { MARKET } from './market.js';
import { lampy } from './make.js';

const WHO = ['yazan-coffee-seller', 'um-khaled', 'rima-baker', 'dana', 'abu-mahmoud-vegetables', 'faris-cashier', 'leen-student', 'hamzeh'], turn = (d) => ((d + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
export const whoFor = (i) => WHO[(i * 3) % WHO.length];
export function startMarket({ w, food }) {
  const { pos } = w, ab = w.abdali, low = w.low, MAX = low ? 2 : 5, FAR = low ? 14 : 30, loader = new GLTFLoader(), all = new Map(), V = new T.Vector3(), A = new T.Vector3(), B = new T.Vector3(), Q = new T.Quaternion(), Q2 = new T.Quaternion(), UP = new T.Vector3(0, 1, 0); let t = 0, wait = 0;
  // where the hands go, for each kind of stall: u to the seller's left, y over the counter, v towards the customer
  const HANDS = { hot: (k) => ({ R: [-0.12 + Math.cos(k * 1.6) * 0.07, 0.2, 0.42 + Math.sin(k * 1.6) * 0.07], L: [0.34, 0.12, 0.36] }), corn: (k) => ({ R: [-0.1 + Math.sin(k * 1.1) * 0.2, 0.24 + Math.abs(Math.sin(k * 2.2)) * 0.07, 0.42], L: [0.3, 0.12, 0.34] }), sweets: (k) => ({ R: [-0.22 + Math.max(0, Math.sin(k)) * 0.36, 0.26 + Math.sin(k * 2) ** 2 * 0.1, 0.4], L: [0.26, 0.14, 0.36] }), candles: (k) => ({ R: [-0.2 + Math.sin(k * 0.7) * 0.14, 0.24 + Math.cos(k * 1.4) * 0.05, 0.42], L: [0.22 + Math.sin(k * 0.7) * 0.1, 0.22, 0.42] }), scarves: (k) => { const e = Math.sin(k * 1.2) * 0.5 + 0.5; return { R: [-0.12 - e * 0.18, 0.2 + e * 0.08, 0.42], L: [0.12 + e * 0.18, 0.2 + e * 0.08, 0.42] }; } };
  function add(h) { const p = { h, root: null, mix: null, face: h.yaw, k: h.i * 1.7 }; all.set(h.i, p); loader.loadAsync(`${w.base}people/${whoFor(h.i)}.glb`).then((g) => { const root = g.scene; p.mix = new T.AnimationMixer(root); const c = g.animations.find((q) => /idle/i.test(q.name)) ?? g.animations[0]; if (c) p.mix.clipAction(c).play(); root.traverse((q) => { if (q.isMesh) { q.frustumCulled = false; lampy(q.material, 0.9, 'p'); /* the lamps of the stall */ } }); root.position.set(h.mid[0], h.floor, h.mid[1] + h.f * 0.12); root.rotation.y = h.yaw; ab.group.add(root); p.b = bones(root); p.root = root; }).catch(() => (wait = 9)); }
  return {
    get sellers() { return [...all.values()].filter((p) => p.root); }, max: MAX,
    button() { for (const q of ab.street.huts) if (Math.hypot(q.x - pos.x, q.z - pos.z) < 1.7) { const K = MARKET.kinds[q.kind]; return { label: `${q.en}: buy`, hut: q, press: () => food(q.en, K.hello.ar, K.hello.en, K.items.map((i) => [i.en, i.carry ?? null, i.color, i.jd])) }; } return null; },
    update(dt) { if (!ab.ready || !ab.street) return; t += dt; wait -= dt; const l = ab.street.huts.map((h) => [Math.hypot(h.mid[0] - pos.x, h.mid[1] - pos.z), h]).filter((q) => q[0] < FAR).sort((a, b) => a[0] - b[0]).slice(0, MAX), on = new Set(l.map((q) => q[1].i));
      if (wait < 0) for (const [, h] of l) if (!all.has(h.i) && [...all.values()].filter((p) => !p.root).length < 2) add(h);
      for (const [i, p] of all) { if (!p.root) continue; p.root.visible = on.has(i) && !w.geo.mall?.me; if (!p.root.visible) { if (all.size > MAX * 2) { ab.group.remove(p.root); p.root.traverse((q) => { if (q.isMesh) { q.geometry.dispose(); q.material.map?.dispose(); q.material.dispose(); } }); all.delete(i); } continue; } const h = p.h, dx = pos.x - p.root.position.x, dz = pos.z - p.root.position.z, d = Math.hypot(dx, dz), off = turn(Math.atan2(dx, dz) - h.yaw), sees = d < 9 && Math.abs(off) < 1.5; p.mix.update(dt); p.face += turn(h.yaw + (sees ? Math.max(-0.5, Math.min(0.5, off * 0.5)) : 0) - p.face) * Math.min(1, dt * 4); p.root.rotation.y = p.face;
        const b = p.b; if (!b) continue; p.k += dt * (0.8 + 0.4 * Math.sin(t * 0.3 + i)); const s = HANDS[h.kind](p.k), a = d < 16 ? 1 : 0; if (a) for (const k of ['L', 'R']) { const [u, y, v] = s[k], c = Math.cos(h.yaw), n = Math.sin(h.yaw); reach(b, k, V.set(p.root.position.x + c * u + n * v, h.top + y - 0.09, p.root.position.z - n * u + c * v), p.face, 1); }
        if (b.Head) { p.look = (p.look ?? 0) + ((sees ? Math.max(-0.9, Math.min(0.9, turn(Math.atan2(dx, dz) - p.face))) : Math.sin(t * 0.5 + i) * 0.35) - (p.look ?? 0)) * Math.min(1, dt * 5); b.Head.getWorldQuaternion(Q); Q.premultiply(Q2.setFromAxisAngle(UP, p.look)); b.Head.parent.getWorldQuaternion(Q2).invert(); b.Head.quaternion.copy(Q2.multiply(Q)); } } },
  };
}
