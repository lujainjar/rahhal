// The rock face round a front that was cut into the mountain. The land is a net of points and cannot stand upright, so the face is a wall of its own in front of it.
import * as T from 'three';
import { noise } from './plan.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export function makeCliff({ c, land, mat, low, quiet = [] }) { // quiet: [a0, a1] where a front stands: no bulges there
  const q = low ? 2.6 : 1.6, W = c.half + c.side * 0.8, n = Math.ceil((2 * W) / q), R = low ? 22 : 36, P = [], C = [], I = [], at = (a, b) => [c.x + c.nz * a + c.nx * b, c.z - c.nx * a + c.nz * b];
  for (let i = 0; i <= n; i++) {
    const a = -W + (2 * W * i) / n, y0 = Math.min(land.height(...at(a, 2 - c.back), 1), land.height(...at(a, -c.back), 1)) - 1.2, top = land.height(...at(a, -c.back - 16), 2), H = Math.max(0.5, top - y0), still = quiet.some(([p, r]) => a > p - 1 && a < r + 1) ? 0 : quiet.length ? 1 : Math.abs(a) < c.half - 2 ? 0 : 1;
    for (let j = 0; j <= R + 4; j++) {
      const t = Math.min(1, j / R), back = j > R ? (j - R) / 4 : 0; let y = y0 + H * t, b = -c.back; b += still * (noise(a / 9 + c.x, y / 6) * 1.1 + noise(a / 3.4, y / 2.6 + c.z) * 0.4 + 0.5 * Math.abs(noise(a / 14, 3)) * 2) - t * t * 2.5; if (back) { b -= back * (16 - 2.5); y = Math.max(y, land.height(...at(a, b), 2)) + 0.05; }
      const [x, z] = at(a, b); P.push(x, y, z); C.push(0.72 + 0.28 * t, 1, 0);
    }
  }
  const h = R + 5; for (let i = 0; i < n; i++) for (let j = 0; j < h - 1; j++) { const k = i * h + j; I.push(k, k + h, k + 1, k + 1, k + h, k + h + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); const o = new T.Mesh(g, mat); o.castShadow = o.receiveShadow = true; return o;
}
