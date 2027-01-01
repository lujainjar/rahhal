// The land round you: square rings of points, close together at your feet and wider apart further out. They follow you in steps, so no point ever slides.
import * as T from 'three';
import { BACK } from './gorge.js';

export function makeGround({ land, gorge, mat, low }) {
  const N = low ? 64 : 96, H2 = N / 2, n = N + 1, base = low ? 2 : 1.5, K = 8, g = new T.Group(), rings = []; land.cell = base;
  for (let k = 0; k < K; k++) {
    const b = new T.BufferGeometry(), step = base * 2 ** k; b.setAttribute('position', new T.BufferAttribute(new Float32Array(n * n * 3), 3).setUsage(T.DynamicDrawUsage)); b.setAttribute('normal', new T.BufferAttribute(new Float32Array(n * n * 3), 3).setUsage(T.DynamicDrawUsage)); b.setAttribute('deep', new T.BufferAttribute(new Float32Array(n * n), 1).setUsage(T.DynamicDrawUsage)); b.setIndex(new T.BufferAttribute(new Uint16Array(N * N * 6), 1).setUsage(T.DynamicDrawUsage));
    const m = new T.Mesh(b, mat); m.frustumCulled = false; m.receiveShadow = k < 4; m.castShadow = k < 3; g.add(m); rings.push({ m, step, cx: NaN, cz: NaN, h: new Float32Array((n + 2) * (n + 2)), c: new Float32Array((n + 2) * (n + 2)) });
  }
  function points(r, k) {
    const { step, h } = r, w = n + 2, p = r.m.geometry.attributes.position, q = r.m.geometry.attributes.normal, P = p.array, Q = q.array, C = r.m.geometry.attributes.deep.array, x0 = r.cx - H2 * step, z0 = r.cz - H2 * step, edge = (i) => i <= 1 || i >= n;
    const get = k === 0 ? (x, z) => land.node(Math.round(x / base), Math.round(z / base)) : (x, z) => land.height(x, z, step);
    for (let j = 0, a = 0; j < w; j++) for (let i = 0; i < w; i++, a++) { const x = x0 + (i - 1) * step, z = z0 + (j - 1) * step; h[a] = (edge(i) || edge(j)) && k < K - 1 ? land.height(x, z, step * 2) : get(x, z); r.c[a] = k ? land.deep : 0; }
    if (k < K - 1) for (let i = 2; i < n; i += 2) { for (const [a, b] of [[w + i, 1], [w * n + i, 1], [w * i + 1, w], [w * i + n, w]]) h[a] = (h[a - b] + h[a + b]) / 2; } // the seam to the next ring
    for (let j = 0, a = 0; j < n; j++) for (let i = 0; i < n; i++, a += 3) { const c = (j + 1) * w + i + 1, dx = h[c - 1] - h[c + 1], dz = h[c - w] - h[c + w], l = Math.hypot(dx, 2 * step, dz); P[a] = x0 + i * step; P[a + 1] = h[c]; P[a + 2] = z0 + j * step; Q[a] = dx / l; Q[a + 1] = (2 * step) / l; Q[a + 2] = dz / l; C[a / 3] = r.c[c]; }
    p.needsUpdate = q.needsUpdate = r.m.geometry.attributes.deep.needsUpdate = true;
  }
  function faces(r, k) {
    const I = r.m.geometry.index, A = I.array, { step } = r, x0 = r.cx - H2 * step, z0 = r.cz - H2 * step, s = rings[k - 1], hx0 = s ? s.cx - H2 * s.step : 0, hx1 = s ? s.cx + H2 * s.step : 0, hz0 = s ? s.cz - H2 * s.step : 0, hz1 = s ? s.cz + H2 * s.step : 0; let c = 0;
    const B = gorge?.box, cuts = B && step < 7 && x0 < B[2] && x0 + N * step > B[0] && z0 < B[3] && z0 + N * step > B[1];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = x0 + (i + 0.5) * step, z = z0 + (j + 0.5) * step; if (s && x > hx0 && x < hx1 && z > hz0 && z < hz1) continue; if (cuts) { const o = gorge.near(x, z); if (o && o.d > 1.5 - BACK + step * 0.5 && !(gorge.own && o.p.s < 7)) continue; }
      const a = j * n + i; A[c++] = a; A[c++] = a + n; A[c++] = a + 1; A[c++] = a + 1; A[c++] = a + n; A[c++] = a + n + 1;
    }
    I.needsUpdate = true; r.m.geometry.setDrawRange(0, c);
  }
  return {
    group: g,
    // at most a few rings in one picture, the small ones first
    update(x, z, all) {
      let left = all ? 99 : 2; const moved = new Set();
      for (let k = 0; k < K && left > 0; k++) { const r = rings[k], q = r.step * 2, cx = Math.round(x / q) * q, cz = Math.round(z / q) * q; if (Math.abs(cx - r.cx) < q * 3 && Math.abs(cz - r.cz) < q * 3) continue; r.cx = cx; r.cz = cz; points(r, k); moved.add(k).add(k + 1); left--; }
      for (const k of moved) if (k < K && Number.isFinite(rings[k].cx)) faces(rings[k], k);
    },
    free() { for (const r of rings) r.m.geometry.dispose(); },
  };
}
// the slope of the land as a picture, for what is too far away for points
export function slopes(land) {
  const { nx, nz, step } = land.D, H = land.H, a = new Uint8Array(nx * nz * 4);
  for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k++) { const dx = H[j * nx + Math.max(0, i - 1)] - H[j * nx + Math.min(nx - 1, i + 1)], dz = H[Math.max(0, j - 1) * nx + i] - H[Math.min(nz - 1, j + 1) * nx + i], l = Math.hypot(dx, 2 * step, dz); a[k * 4] = ((dx / l) * 0.5 + 0.5) * 255; a[k * 4 + 1] = ((2 * step) / l * 0.5 + 0.5) * 255; a[k * 4 + 2] = ((dz / l) * 0.5 + 0.5) * 255; a[k * 4 + 3] = 255; }
  const t = new T.DataTexture(a, nx, nz); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
