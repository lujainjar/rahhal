// The tired taxi: thick smoke out of the bonnet.
//   const S = makeSmoke(w, car)    S.step(dt, wind) in every picture; wind: metres a second it is blown back    S.free()
import * as T from 'three';
export function makeSmoke(w, car, n = w.low ? 16 : 26) {
  // a soft puff, made from numbers: the same drawn on a canvas came out nearly empty
  const N = 64, px = new Uint8Array(N * N * 4); for (let i = 0; i < N * N; i++) { const u = (i % N - 31.5) / 31.5, v = ((i / N | 0) - 31.5) / 31.5, a = Math.atan2(v, u), r = Math.hypot(u, v) * (1 + 0.09 * Math.sin(a * 3) + 0.06 * Math.sin(a * 7 + 1)), q = Math.max(0, 1 - r); px.set([255, 255, 255, 250 * Math.min(1, q * 1.5) ** 1.5], i * 4); }
  const map = new T.DataTexture(px, N, N), group = new T.Group(), LIFE = 2.6, all = Array.from({ length: n }, (_, i) => { const m = new T.SpriteMaterial({ map, color: '#d3d5d8', transparent: true, depthWrite: false, opacity: 0, rotation: i * 2.4 }), s = new T.Sprite(m); s.renderOrder = 20; group.add(s); return { s, t: (-i / n) * LIFE, x: 0, y: 0, z: 0, a: i * 1.7 }; }); map.magFilter = map.minFilter = T.LinearFilter; map.needsUpdate = true; w.scene.add(group);
  return {
    step(dt, wind = 0) {
      const si = Math.sin(car.yaw), co = Math.cos(car.yaw);
      for (const p of all) {
        p.t += dt; if (p.t < 0) { p.s.visible = false; continue; } if (p.t >= LIFE || !p.on) { p.t %= LIFE; p.on = 1; const e = 0.45 * Math.sin(p.a += 2.1), f = 1.45 + 0.25 * Math.cos(p.a); p.x = car.x + si * f + co * e; p.z = car.z + co * f - si * e; p.y = car.y + 0.92; }
        const q = p.t / LIFE; p.y += (1.25 - 0.5 * q) * dt; p.x -= si * wind * q * dt; p.z -= co * wind * q * dt; p.s.visible = true; p.s.position.set(p.x + 0.12 * Math.sin(p.a + p.t * 2), p.y, p.z); p.s.scale.setScalar(0.45 + 1.7 * q); p.s.material.opacity = 0.85 * Math.min(1, q * 7) * (1 - q); p.s.material.rotation += dt * 0.4;
      }
    },
    free() { group.removeFromParent(); map.dispose(); for (const p of all) p.s.material.dispose(); },
  };
}
