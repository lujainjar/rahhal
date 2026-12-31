// The skirt of a thobe: 16 threads of five knots hang from the hips, and the legs, the ground and the chair push them.
// The bones sk_<row>_<column> carry the cloth; see characters/main-two/source/thobe.py.
import * as T from 'three';
const R = 5, C = 16, V = new T.Vector3(), W = new T.Vector3(), D = new T.Vector3(), Q = new T.Quaternion(), Q2 = new T.Quaternion(), PQ = new T.Quaternion();
export function skirt(root, b, env) {
  const o = []; for (let r = 1; r <= R; r++) for (let c = 0; c < C; c++) { const q = b[`sk_${r}_${c}`]; if (!q) return null; o.push(q); }
  // the shape at rest, from the skin: it does not depend on the clip that is playing
  let sk = null; root.traverse((m) => { if (m.isSkinnedMesh && m.skeleton.bones.includes(o[0])) sk ??= m.skeleton; }); if (!sk) return null;
  const ip = new T.Matrix4().copy(sk.boneInverses[sk.bones.indexOf(b.Pelvis)]), rp = [], rq = [], S = new T.Vector3(); for (const q of o) { const m = new T.Matrix4().copy(sk.boneInverses[sk.bones.indexOf(q)]).invert().premultiply(ip), p = new T.Vector3(), k = new T.Quaternion(); m.decompose(p, k, S); rp.push(p); rq.push(k); }
  const n = R * C, P = new Float32Array(n * 3), O = new Float32Array(n * 3), dn = rp.map((p, i) => (i < C ? rp[i + C] : p).clone().sub(i < C ? p : rp[i - C]).normalize());
  let last = null, side = null; const FW = new T.Vector3(); let len = null, on = false, k = 0; const saveP = o.map(() => new T.Vector3()), saveQ = o.map(() => new T.Quaternion());
  const caps = [['LThigh', 'LCalf', 0.088, 0.062], ['RThigh', 'RCalf', 0.088, 0.062], ['LCalf', 'LFoot', 0.064, 0.05], ['RCalf', 'RFoot', 0.064, 0.05]], A = caps.map(() => [new T.Vector3(), new T.Vector3()]);
  const stick = (i, j, l, soft, only) => { const a = i * 3, c = j * 3; let x = P[c] - P[a], y = P[c + 1] - P[a + 1], z = P[c + 2] - P[a + 2]; const d = Math.hypot(x, y, z) || 1e-6; if (only && d < l) soft *= 0.12; const f = ((d - l) / d) * soft, u = i < C ? 0 : j < C ? 1 : 0.5, w = 1 - u; x *= f; y *= f; z *= f; if (i >= C) { P[a] += x * u; P[a + 1] += y * u; P[a + 2] += z * u; } if (j >= C) { P[c] -= x * w; P[c + 1] -= y * w; P[c + 2] -= z * w; } };
  return {
    step(dt, want, seat, lying, walk) {
      k = Math.max(0, Math.min(1, k + (want ? dt * (walk ? 22 : 9) : -dt * 4))); if (k <= 0 || dt <= 0) { on = on && k > 0; last = null; return; } root.updateWorldMatrix(true, true);
      const pel = b.Pelvis, sc = pel.getWorldScale(V).x; if (!len) { const d = (i, j) => rp[i].distanceTo(rp[j]) * sc; len = { v: [], h: [], v2: [] }; for (let i = 0; i < n; i++) { len.v[i] = i >= C ? d(i, i - C) : 0; len.h[i] = d(i, i - (i % C) + ((i + 1) % C)); len.v2[i] = i >= 2 * C ? d(i, i - 2 * C) : 0; } }
      if (!on) { on = true; for (let i = 0; i < n; i++) { o[i].getWorldPosition(V); V.toArray(P, i * 3); V.toArray(O, i * 3); } }
      if (Math.hypot(pel.getWorldPosition(V).x - P[0], V.z - P[2]) > 2) for (let i = 0; i < n; i++) { V.copy(rp[i]); pel.localToWorld(V); V.toArray(P, i * 3); V.toArray(O, i * 3); }
      // the cloth goes along with a body that is moved quickly, and only feels the slow part of it
      pel.getWorldPosition(V); if (last) { const dx = V.x - last[0], dz = V.z - last[1], d = Math.hypot(dx, dz); if (d > 1e-5 && d < 2) { const f = walk ? 0.94 : Math.max(0.5, 1 - 1.2 * dt / d); for (let i = C * 3; i < n * 3; i += 3) { P[i] += dx * f; O[i] += dx * f; P[i + 2] += dz * f; O[i + 2] += dz * f; } } } last = [V.x, V.z];
      if (seat && Math.hypot(V.x - seat.x, V.z - seat.z) > 0.5) seat = null;
      if (seat) for (const [k, n] of [[4, 0], [5, 2]]) { A[k] ??= [new T.Vector3(), new T.Vector3()]; caps[k] ??= n ? [0, 0, 0.055, 0.03] : [0, 0, 0.08, 0.066]; }
      caps.forEach(([a, c], i) => { if (i > 3) { const n = i > 4 ? 2 : 0; for (const e of [0, 1]) A[i][e].copy(A[n][e]).add(A[n + 1][e]).multiplyScalar(0.5); return; } b[a].getWorldPosition(A[i][0]); b[c].getWorldPosition(A[i][1]); });
      const N = Math.min(4, Math.max(1, Math.round(dt / 0.012))), h = Math.min(dt, 0.06) / N, damp = Math.exp(-h * 5), g = 9.8 * h * h, floor = (env.ground?.(root.position.x, root.position.z, root.position.y) ?? root.position.y) + 0.012;
      const pins = []; for (let i = 0; i < C; i++) { V.copy(rp[i]); pel.localToWorld(V); pins.push(V.x, V.y, V.z); }
      // walking and climbing: the front of the skirt stays before both legs and the back behind them, however far a leg goes
      if (walk) { root.getWorldDirection(FW); if (!side) { side = []; for (let i = 0; i < C; i++) { V.copy(rp[i]); pel.localToWorld(V).sub(pel.getWorldPosition(W)); const l = Math.hypot(V.x, V.z) || 1, q = (V.x * FW.x + V.z * FW.z) / l; side.push(Math.abs(q) > 0.35 ? Math.sign(q) : 0); } } }
      for (let s = 0; s < N; s++) {
        for (let i = 0; i < C * 3; i++) { O[i] = P[i]; P[i] += (pins[i] - P[i]) / (N - s); }
        for (let i = C * 3; i < n * 3; i++) { const p = P[i]; P[i] += Math.max(-0.12, Math.min(0.12, (p - O[i]) * damp)) - (i % 3 === 1 ? g : 0); O[i] = p; }
        for (let q = 0; q < 7; q++) {
          for (let i = C; i < n; i++) { stick(i - C, i, len.v[i], 1); if (i >= 2 * C) stick(i - 2 * C, i, len.v2[i], 0.12); } for (let i = C; i < n; i++) stick(i, i - (i % C) + ((i + 1) % C), len.h[i], 0.8, true);
          for (let i = C; i < n; i++) { const a = i * 3; for (let j = 0; j < (seat ? 6 : 4); j++) { const [p0, p1] = A[j], ra = caps[j][2], rb = caps[j][3], dx = p1.x - p0.x, dy = p1.y - p0.y, dz = p1.z - p0.z, l = dx * dx + dy * dy + dz * dz, t = Math.max(0, Math.min(1, ((P[a] - p0.x) * dx + (P[a + 1] - p0.y) * dy + (P[a + 2] - p0.z) * dz) / l)), x = P[a] - p0.x - dx * t, y = P[a + 1] - p0.y - dy * t, z = P[a + 2] - p0.z - dz * t, r = ra + (rb - ra) * t + 0.022, d = Math.hypot(x, y, z) || 1e-6; if (d < r) { const f = (r - d) / d; P[a] += x * f; P[a + 1] += y * f; P[a + 2] += z * f; } }
            if (walk && side[i % C]) { const sg = side[i % C]; let m = -1e9; for (let j = 0; j < 4; j++) { const [p0, p1] = A[j], hi = Math.max(p0.y, p1.y), lo = Math.min(p0.y, p1.y); if (P[a + 1] > hi + 0.02 || P[a + 1] < lo - (j > 1 ? 0.1 : 0.02)) continue; const t = Math.max(0, Math.min(1, (P[a + 1] - p0.y) / (p1.y - p0.y || 1e-6))), f = ((p0.x + (p1.x - p0.x) * t) * FW.x + (p0.z + (p1.z - p0.z) * t) * FW.z) * sg + caps[j][2] + (caps[j][3] - caps[j][2]) * t; m = Math.max(m, f); } const f = (P[a] * FW.x + P[a + 2] * FW.z) * sg; if (m > -1e8 && f < m) { const g = Math.min(0.08, m - f) * sg; P[a] += FW.x * g; P[a + 2] += FW.z * g; } }
            if (seat) { const sx = Math.sin(seat.face), sz = Math.cos(seat.face), f = (P[a] - seat.x) * sx + (P[a + 2] - seat.z) * sz, u = seat.arms ? (P[a] - seat.x) * sz - (P[a + 2] - seat.z) * sx : 0, uu = Math.max(-seat.arms, Math.min(seat.arms, u)) - u; if (seat.arms && f < 0.2 && uu) { P[a] += sz * uu; P[a + 2] -= sx * uu; } const deep = seat.y - P[a + 1]; if (deep > 0 && f < seat.front && f > -0.6) { if (deep < 0.07 || i < 2 * C) { P[a + 1] = seat.y; O[a] += (P[a] - O[a]) * 0.5; O[a + 2] += (P[a + 2] - O[a + 2]) * 0.5; } else { const g = Math.min(0.03, seat.front - f); P[a] += sx * g; P[a + 2] += sz * g; } } } // the chair: lie on it, or hang down in front of it
            if (P[a + 1] < floor) { P[a + 1] = floor; O[a] += (P[a] - O[a]) * 0.6; O[a + 2] += (P[a + 2] - O[a + 2]) * 0.6; } }
        }
      }
      // back on the bones. Each knot turns with its thread
      pel.getWorldQuaternion(PQ).invert(); const e = k * k * (3 - 2 * k);
      for (let i = 0; i < n; i++) {
        const a = i < C ? i : i - C, c = i < C ? i + C : i; V.fromArray(P, i * 3); pel.worldToLocal(V); W.fromArray(P, c * 3); D.fromArray(P, a * 3); W.sub(D).normalize().applyQuaternion(PQ);
        Q.setFromUnitVectors(dn[i], W).multiply(rq[i]); if (e < 1) { o[i].position.lerp(V, e); o[i].quaternion.slerp(Q, e); } else { o[i].position.copy(V); o[i].quaternion.copy(Q); }
      }
    },
  };
}
