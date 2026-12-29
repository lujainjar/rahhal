// A car body drawn as smooth cross-sections from the back bumper to the front, like bread slices.
// The front looks along +z. Light parts take the car's colour (see city.js), the rest is painted here.
import * as T from 'three';

const lerp = (a, b, t) => a + (b - a) * t,
  line = (pts, z) => {
    if (z <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++)
      if (z <= pts[i][0]) {
        const t = (z - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]), a = pts[i - 1][1], b = pts[i][1];
        return lerp(a, b, t);
      }
    return pts[pts.length - 1][1];
  };
// belt: top of the doors, bonnet and boot. roof: top of the cabin. wide: half width
const SHAPES = {
  saloon: {
    belt: [[-2.25, 0.66], [-2.2, 0.9], [-2.05, 1.0], [-1.4, 1.03], [0.9, 0.95], [1.5, 0.87], [2.0, 0.76], [2.18, 0.66], [2.25, 0.5]],
    roof: [[-1.75, 1.02], [-1.0, 1.4], [-0.5, 1.47], [0.05, 1.45], [0.95, 0.95]],
    wide: [[-2.25, 0.66], [-2.12, 0.8], [-1.7, 0.88], [1.4, 0.88], [1.95, 0.82], [2.15, 0.7], [2.25, 0.55]], wheels: [-1.38, 1.36], pillars: [-0.38], glass: [-1.7, 0.95],
  },
  hatch: {
    belt: [[-1.95, 0.68], [-1.9, 0.95], [-1.7, 1.03], [0.85, 0.97], [1.4, 0.89], [1.8, 0.77], [1.93, 0.66], [2.0, 0.5]],
    roof: [[-1.92, 1.0], [-1.55, 1.42], [-0.9, 1.52], [0.0, 1.5], [0.92, 0.97]],
    wide: [[-1.95, 0.7], [-1.8, 0.82], [-1.4, 0.86], [1.25, 0.86], [1.75, 0.79], [1.92, 0.68], [2.0, 0.55]], wheels: [-1.25, 1.22], pillars: [-0.45], glass: [-1.9, 0.92],
  },
  van: {
    belt: [[-2.3, 0.75], [-2.24, 1.05], [-2.1, 1.14], [0.95, 1.12], [1.6, 1.05], [2.1, 0.94], [2.24, 0.8], [2.3, 0.6]],
    roof: [[-2.24, 1.14], [-2.02, 1.68], [-1.4, 1.8], [0.0, 1.78], [0.95, 1.12]],
    wide: [[-2.3, 0.78], [-2.15, 0.88], [-1.7, 0.93], [1.5, 0.93], [2.05, 0.87], [2.22, 0.76], [2.3, 0.65]], wheels: [-1.4, 1.42], pillars: [-0.4, -1.35], glass: [-2.2, 0.95],
  },
};
export function carShape(kind, { taxi = false, low = false } = {}) {
  const S = SHAPES[kind], z0 = S.belt[0][0], z1 = S.belt[S.belt.length - 1][0], van = kind === 'van',
    R = van ? 0.36 : 0.32, arch = R + 0.06, pos = [], nor = [], colr = [], part = []; // part: 1 takes the car's colour, 2 glass, 0 rubber, 3 lamps and chrome
  const col = (h) => { const c = new T.Color(h); return [c.r, c.g, c.b]; };
  const PAINT = col('#ffffff'), GLASS = col('#0b1013'), DARK = col('#0d0e0f'), TRIM = col('#1b1c1e'), GREEN = [0.012, 0.15, 0.045];
  const kindOf = (c) => (c === PAINT || c === GREEN ? 1 : c === GLASS ? 2 : 0);
  // slices: more of them around the wheels, where the arches are round
  let zs = [];
  const N = low ? 8 : 34;
  for (let i = 0; i <= N; i++) zs.push(lerp(z0, z1, i / N));
  for (const w of S.wheels) for (const k of low ? [-1, 0, 1] : [-1, -0.92, -0.75, -0.5, -0.2, 0.2, 0.5, 0.75, 0.92, 1]) zs.push(w + arch * k);
  if (!low) for (const l of [S.belt, S.roof, S.wide]) for (const p of l) zs.push(p[0]);
  for (const p of S.pillars) zs.push(p - 0.05, p + 0.05);
  zs = [...new Set(zs.map((z) => +z.toFixed(3)))].sort((a, b) => a - b).filter((z, i, a) => !i || z - a[i - 1] > 0.018);
  const slice = (z) => {
    const b = line(S.belt, z), W = line(S.wide, z), r = z > S.roof[0][0] && z < S.roof[S.roof.length - 1][0] ? Math.max(b, line(S.roof, z)) : b,
      cab = r - b, t = Math.min(1, cab / 0.42), rw = lerp(W * 0.8, W * 0.71, t), end = Math.min(z - z0, z1 - z),
      yb = lerp(0.36, 0.2, Math.min(1, end / 0.35));
    let up = 0;
    for (const w of S.wheels) if (Math.abs(z - w) < arch) up = R + Math.sqrt(arch * arch - (z - w) ** 2);
    const lo = (y) => Math.max(y, up);
    const p = [[0, yb + 0.02], [W * 0.86, yb], [W * 0.965, lo(yb + 0.08)], [W, lo(0.5)], [W * 0.995, Math.max(lo(0.66), b - 0.2)], [W * 0.955, b - 0.03], [W * 0.9, b + 0.004]];
    // the cabin leans in towards the roof
    p.push([lerp(W * 0.88, rw, 0.5), b + cab * 0.5 + 0.01], [rw + 0.02, b + cab * 0.88 + 0.016], [rw * 0.9, b + cab * 0.985 + 0.024], [rw * 0.5, b + cab + 0.035], [0, b + cab + 0.042]);
    return { z, p, cab, b };
  };
  const sl = zs.map(slice), M = sl[0].p.length;
  // smooth normals from the neighbours
  const nrm = (i, j) => {
    const a = sl[Math.max(0, i - 1)], c = sl[Math.min(sl.length - 1, i + 1)], s = sl[i], u = s.p[Math.max(0, j - 1)], v = s.p[Math.min(M - 1, j + 1)];
    const tx = v[0] - u[0], ty = v[1] - u[1], dx = c.p[j][0] - a.p[j][0], dy = c.p[j][1] - a.p[j][1], dz = c.z - a.z;
    const n = [ty * dz, -tx * dz, tx * dy - ty * dx], l = Math.hypot(...n) || 1;
    return n.map((q) => q / l);
  };
  const N_ = sl.map((_, i) => sl[i].p.map((_, j) => nrm(i, j)));
  const put = (i, j, s, c) => { const q = sl[i].p[j], n = N_[i][j]; pos.push(q[0] * s, q[1], sl[i].z); nor.push(n[0] * s, n[1], n[2]); colr.push(...c); part.push(c === GREEN ? 4 : kindOf(c)); };
  const J = low ? [1, 3, 5, 6, 8, 11] : [...Array(M).keys()]; // the far version uses fewer points
  const pillar = (z) => S.pillars.some((p) => Math.abs(z - p) < 0.052);
  for (let i = 0; i + 1 < sl.length; i++) {
    const zm = (sl[i].z + sl[i + 1].z) / 2, cab = Math.min(sl[i].cab, sl[i + 1].cab), rise = Math.abs(sl[i + 1].p[M - 1][1] - sl[i].p[M - 1][1]) / (sl[i + 1].z - sl[i].z), screen = rise > 0.3 && zm > S.glass[0] && zm < S.glass[1];
    for (let k = 0; k + 1 < J.length; k++) {
      const j = J[k], j2 = J[k + 1];
      let c = PAINT;
      if (j < 1) c = DARK;
      else if (j < 2) c = TRIM;
      else if (taxi && j < 4) c = GREEN;
      const side = j === 6 || j === 7;
      if (side && cab > 0.2 && !pillar(zm) && !screen) c = GLASS;
      if (screen && j >= 8 && Math.max(sl[i].cab, sl[i + 1].cab) > 0.06) c = GLASS;
      for (const s of [1, -1]) {
        const o = s > 0 ? [[i, j], [i, j2], [i + 1, j2], [i, j], [i + 1, j2], [i + 1, j]] : [[i, j], [i + 1, j2], [i, j2], [i, j], [i + 1, j], [i + 1, j2]];
        for (const [a, b] of o) put(a, b, s, c);
      }
    }
  }
  // flat ends
  for (const [i, d] of [[0, -1], [sl.length - 1, 1]]) for (let k = 0; k + 1 < J.length; k++) for (const s of [1, -1]) {
    const j = J[k], a = sl[i].p[j], b = sl[i].p[J[k + 1]], f = s * d > 0, t = [[0, a[1]], a, b, [0, a[1]], b, [0, b[1]]];
    for (const q of f ? t : [t[0], t[2], t[1], t[3], t[5], t[4]]) { pos.push(q[0] * s, q[1], sl[i].z); nor.push(0, 0, d); colr.push(...(j < 3 ? TRIM : PAINT)); part.push(j < 3 ? 0 : 1); }
  }
  const add = (g, hex, x = 0, y = 0, z = 0, k = 0) => {
    const q = g.index ? g.toNonIndexed() : g, c = col(hex), P = q.attributes.position, n = q.attributes.normal;
    for (let i = 0; i < P.count; i++) { pos.push(P.getX(i) + x, P.getY(i) + y, P.getZ(i) + z); nor.push(n.getX(i), n.getY(i), n.getZ(i)); colr.push(...c); part.push(k); }
  };
  const seg = low ? 7 : 22;
  for (const z of S.wheels) for (const s of [-1, 1]) {
    const x = s * (line(S.wide, z) - 0.1);
    add(new T.CylinderGeometry(R, R, 0.2, seg).rotateZ(Math.PI / 2), '#101011', x, R, z);
    if (!low) {
      add(new T.CylinderGeometry(R * 0.66, R * 0.66, 0.205, seg).rotateZ(Math.PI / 2), '#8f9396', x, R, z, 3);
      add(new T.CylinderGeometry(R * 0.2, R * 0.2, 0.215, 10).rotateZ(Math.PI / 2), '#3a3c3e', x, R, z);
      for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.283; add(new T.BoxGeometry(0.21, 0.07, 0.075).rotateX(-a), '#1c1d1f', x, R + Math.cos(a) * R * 0.45, z + Math.sin(a) * R * 0.45); }
    }
  }
  const fw = line(S.wide, z1 - 0.14), bw = line(S.wide, z0 + 0.1), fy = line(S.belt, z1 - 0.14), by = line(S.belt, z0 + 0.1);
  const egg = (x, y, z) => new T.SphereGeometry(1, low ? 6 : 16, low ? 4 : 10).scale(x, y, z);
  for (const s of [-1, 1]) {
    // lamps are smooth shells sunk into the body, with a smaller bright one inside
    add(egg(0.2, 0.085, 0.17).rotateY(s * 0.42), '#2b3034', s * (fw - 0.14), fy - 0.085, z1 - 0.15, 3);
    add(egg(0.13, 0.058, 0.1).rotateY(s * 0.42), '#f2f6f8', s * (fw - 0.13), fy - 0.085, z1 - 0.075, 3);
    if (van) add(egg(0.09, 0.24, 0.09), '#8a0c10', s * (bw - 0.03), by - 0.12, z0 + 0.07, 3);
    else { add(egg(0.19, 0.085, 0.12).rotateY(-s * 0.35), '#8a0c10', s * (bw - 0.13), by - 0.12, z0 + 0.09, 3); add(egg(0.06, 0.05, 0.05), '#e9d9c8', s * (bw - 0.26), by - 0.12, z0 + 0.015, 3); }
  }
  // grille with bars, a chrome line, the lower air intake, number plates
  add(new T.BoxGeometry(fw * 0.92, 0.12, 0.05), '#0b0c0d', 0, fy - 0.1, z1 - 0.055);
  if (!low) for (const y of [-0.135, -0.1, -0.065]) add(new T.BoxGeometry(fw * 0.9, 0.012, 0.06), '#7d8184', 0, fy + y, z1 - 0.052, 3);
  add(new T.BoxGeometry(fw * 1.05, 0.12, 0.05), '#0b0c0d', 0, 0.32, z1 - 0.005);
  add(new T.BoxGeometry(0.5, 0.11, 0.02), '#e8e8e2', 0, 0.44, z1 + 0.02);
  add(new T.BoxGeometry(0.5, 0.11, 0.02), '#e8e8e2', 0, van ? 0.8 : 0.7, z0 - 0.01);
  add(new T.BoxGeometry(bw * 1.7, 0.035, 0.03), '#101112', 0, 0.56, z0 - 0.002);
  if (!low) {
    for (const s of [-1, 1]) {
      add(egg(0.11, 0.075, 0.065), '#ffffff', s * (line(S.wide, 0.6) + 0.07), line(S.belt, 0.6) + 0.09, 0.64, 1);
      add(new T.BoxGeometry(0.14, 0.1, 0.01), '#0c1013', s * (line(S.wide, 0.6) + 0.075), line(S.belt, 0.6) + 0.09, 0.585, 2);
      for (const z of [-0.95, 0.05]) add(new T.BoxGeometry(0.03, 0.025, 0.15), '#2a2b2d', s * line(S.wide, z), line(S.belt, z) - 0.13, z);
      for (const z of [-1.0, S.pillars[0], 0.72]) add(new T.BoxGeometry(0.008, 0.4, 0.012), '#1a1a1b', s * (line(S.wide, z) - 0.001), 0.66, z);
    }
  }
  if (taxi) add(new T.BoxGeometry(0.42, 0.14, 0.18), '#f4e9a8', 0, 1.56, -0.3, 3);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colr, 3));
  g.setAttribute('part', new T.Float32BufferAttribute(part, 1));
  return g;
}
