// The mall from outside: dark stone with pale bands, the silver drum with its big screen, glass gates, the planted roof and the light tent.
import * as T from 'three';
import { WALLS, GATES, HOLES, inPoly, nearest, toWorld } from './plan.js';
import { rnd } from './make.js';

const push = (p, d) => p.map((q, i) => { const a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length], x = b[1] - a[1], z = -(b[0] - a[0]), l = Math.hypot(x, z) || 1; return [q[0] + (x / l) * d, q[1] + (z / l) * d]; });
export const SKY = push(HOLES[3][0], 3.4).map(([a, b]) => [Math.max(4, a), Math.max(6, b)]); // the opening in the roof
export const MASTS = [[67, 100], [100, 47]];
export function skyHeight(a, b, d = nearest(SKY, a, b)[0]) { return 0.9 + 5.2 * (1 - (1 - Math.min(1, d / 15)) ** 2); }
// a flat shape with openings at one height. up: seen from above
export function sheet(k, m, poly, holes, y, up, color) {
  const V = (l) => l.map(([a, b]) => new T.Vector2(a, b)), all = [poly, ...holes].flat(), f = T.ShapeUtils.triangulateShape(V(poly), holes.map(V));
  for (const t of f) { const q = t.map((i) => [all[i][0], y, all[i][1]]), c = (q[1][0] - q[0][0]) * (q[2][2] - q[0][2]) - (q[1][2] - q[0][2]) * (q[2][0] - q[0][0]); if (c > 0 === up) q.reverse(); k.tri(m, ...q, color, q.map((p) => [p[0], p[2]]), [0, up ? 1 : -1, 0]); }
}
export function front({ geo, mall, k }) {
  const low = Math.min(...WALLS.map(([a, b]) => geo.ground(...toWorld(a, b)))) - 4, top = mall.roof + 1.4, solid = [], put = (a, b, r) => { const [x, z] = toWorld(a, b); solid.push({ x, z, r }); };
  WALLS.forEach((p, i) => {
    const q = WALLS[(i + 1) % WALLS.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]), ta = (q[0] - p[0]) / L, tb = (q[1] - p[1]) / L, at = (u, d = 0) => [p[0] + ta * u + tb * d, p[1] + tb * u - ta * d], yaw = Math.atan2(tb, -ta), W = (m, u, v, y0, y1, c, d = 0, uv) => k.wall(m, at(u, d), at(v, d), y0, y1, c, uv), box = (m, u, w, y, h, d, dep, c) => { const [a, b] = at(u, d); k.box(m, w, h, dep, a, y, b, c, yaw); };
    const gates = GATES.filter((g) => nearest(WALLS, g.a, g.b)[3] === i).map((g) => ({ g, u: (g.a - p[0]) * ta + (g.b - p[1]) * tb })).sort((a, b) => a.u - b.u); let u0 = 0;
    const plain = (u, v) => { if (v - u < 0.05) return; W('stoneA', u, v, low, top, '#a89886'); for (let y = Math.floor(low / 2.4) * 2.4; y < top - 0.6; y += 2.4) if (y > low) box('stoneA', (u + v) / 2, v - u, y, 0.55, 0.05, 0.16, '#fff1d6'); };
    for (const { g, u } of gates) {
      const w = g.w / 2; plain(u0, u - w); u0 = u + w; const y = g.y, h = 5.2;
      W('stoneA', u - w, u + w, low, y, '#8a7f74'); W('stoneA', u - w, u + w, y + h, top, '#a89886'); for (let yy = Math.floor(low / 2.4) * 2.4; yy < top - 0.6; yy += 2.4) if (yy > y + h + 2.4) box('stoneA', u, g.w, yy, 0.55, 0.05, 0.16, '#fff1d6');
      // a pale stone portal, glass doors that stand open in the middle, a glass roof over them
      for (const s of [-1, 1]) { box('stoneA', u + s * (w - 0.35), 0.9, y - 1.5, h + 2.6, 0.35, 1.3, '#fff0d8'); const [a, b] = at(u + s * (w - 0.35), 0.35); put(a, b, 0.6);
        W('clear', ...(s < 0 ? [u - w + 0.8, u - 1.7] : [u + 1.7, u + w - 0.8]), y, y + 3, '#cfe8e2', -0.05); for (const v of [1.7, w - 0.8]) box('metal', u + s * v, 0.09, y, 3, -0.05, 0.12, '#c9cfd1'); }
      W('clear', u - w + 0.8, u + w - 0.8, y + 3.1, y + h, '#cfe8e2', -0.05); box('metal', u, g.w - 1.4, y + 3, 0.16, -0.05, 0.16, '#c9cfd1'); box('stoneA', u, g.w + 0.4, y + h, 1.1, 0.35, 1.4, '#fff0d8');
      { const [a, b] = at(u, 2.1); k.box('glass', g.w + 2, 0.08, 3.6, a, y + 4.1, b, '#cdeee6', yaw, -0.06); for (const s of [-1, 1]) { const A = at(u + s * w * 0.8, 0.9), B = at(u + s * w * 0.8, 3.8); k.bar('metal', [A[0], y + 4.05, A[1]], [B[0], y + 4.25, B[1]], 0.07, '#dfe3e3', 6); k.bar('metal', [A[0], y + 6.2, A[1]], [B[0], y + 4.25, B[1]], 0.03, '#dfe3e3', 4); } }
      const [a, b] = at(u, 1.08), [ar, en] = [['بوابة ' + '١٢٣٤٥'[g.n - 1], 'GATE ' + g.n]][0]; g.board = { a, b, y: y + h + 0.12, yaw, words: [ar, en] };
      for (const s of [-1, 1]) { const [c, d] = at(u + s * (w + 1.4), 1.6), gy = geo.ground(...toWorld(c, d)); k.box('stoneB', 1.5, 0.75, 1.5, c, gy - 0.1, d, '#9c968d', yaw); k.geo('leaf', new T.IcosahedronGeometry(0.85, 1), '#d5e8bd', c, gy + 1.2, d); put(c, d, 0.85); }
    }
    plain(u0, L);
    // high windows and coloured banners
    if (L > 40) for (let u = 8; u < L - 8; u += 12) { if (gates.some((g) => Math.abs(g.u - u) < 8)) continue; const y = mall.Y[1] + 2.6; if ((u / 12) % 3 < 1) { box('metal', u, 3.4, y + 1, 9.4, 0.18, 0.1, '#dfe2e2'); box('cloth', u, 3.2, y + 1.1, 9.2, 0.26, 0.04, ['#b03a48', '#23727a', '#c98a2b', '#4a4a86'][Math.floor(u / 12) % 4]); } else { box('metal', u, 8.4, y + 1.6, 7.4, 0.1, 0.2, '#d6dadb'); W('curtain', u - 4, u + 4, y + 1.8, y + 8.8, '#eef6f6', 0.24, [[1.08, 0], [0, 0], [0, 0.5], [1.08, 0.5]]); } }
    box('stoneA', L / 2, L, top - 0.1, 0.4, -0.2, 0.7, '#fff1d6'); if (L > 30) for (let u = 3; u < L - 3; u += 2.4) box('leaf', u, 2.3, top + 0.2, 0.6 + rnd() * 0.9, -1.6, 1.4, '#cfe0b8');
  });
  /* the silver drum between the two gates that look at the Boulevard */
  { const b0 = 47, b1 = 99, n = 60, y0 = mall.Y[1] + 5.6, y1 = top + 3.4, D = 5.2, at = (t, e = 0) => { const s = Math.sin(Math.PI * t), b = b0 + (b1 - b0) * t; return [0.95 - (b - 38) * 0.0072 - s ** 0.7 * D - e, b]; };
    for (let i = 0; i < n; i++) { const A = at(i / n), B = at((i + 1) / n); k.wall('metal', B, A, y0, y1, i % 2 ? '#c9ced1' : '#e6e9ea'); const [a, b] = at((i + 0.5) / n, 0.06); k.box('metal', 0.14, y1 - y0, 0.2, a, y0, b, '#f2f4f4', Math.PI / 2); if (i % 8 === 4) { const [c, d] = at((i + 0.5) / n, -0.9), gy = geo.ground(...toWorld(c, d)); k.geo('white', new T.CylinderGeometry(0.42, 0.42, y0 - gy + 2, 14), '#e9e5dc', c, (y0 + gy) / 2 - 1, d); put(c, d, 0.45); }
      const E = at(i / n, -14), F = at((i + 1) / n, -14); k.quad('white', [A[0], y0, A[1]], [B[0], y0, B[1]], [2, y0, B[1]], [2, y0, A[1]], '#efece4'); k.quad('metal', [B[0], y1, B[1]], [A[0], y1, A[1]], [3, y1, A[1]], [3, y1, B[1]], '#b9bfc2', null, [0, 1, 0]); }
    for (const y of [y0, y1 - 0.5]) for (let i = 0; i < n; i++) { const A = at(i / n, 0.22), B = at((i + 1) / n, 0.22); k.wall('metal', B, A, y, y + 0.5, '#8f979c'); }
    mall.screen = { at: (t) => at(t, 0.34), t0: 0.25, t1: 0.75, y0: y0 + 2, y1: y1 - 1.6 }; }
  /* roof and tent */
  sheet(k, 'stoneB', WALLS, [SKY], mall.roof + 0.7, true, '#c9c2b6'); const n = SKY.length;
  SKY.forEach((p, i) => { const q = SKY[(i + 1) % n]; k.wall('white', q, p, mall.roof - 0.4, mall.roof + 1, '#f3f1ec'); k.wall('white', p, q, mall.roof + 0.7, mall.roof + 1, '#f3f1ec'); });
  const G = 3, A = SKY.map((p) => p[0]), B = SKY.map((p) => p[1]), a0 = Math.min(...A), b0 = Math.min(...B), NA = Math.ceil((Math.max(...A) - a0) / G), NB = Math.ceil((Math.max(...B) - b0) / G), pt = [], R = 9.5;
  for (let i = 0; i <= NA; i++) { pt.push([]); for (let j = 0; j <= NB; j++) { let a = a0 + i * G, b = b0 + j * G; const inn = inPoly(SKY, a, b), [d, qa, qb] = nearest(SKY, a, b); if (!inn && d < G * 0.75) { a = qa; b = qb; } pt[i].push({ on: inn || d < G * 0.75, inn, v: [a, mall.roof + (inn ? skyHeight(a, b, d) : 0.9), b] }); } }
  const free = (v) => !MASTS.some(([a, b]) => Math.hypot(v[0] - a, v[2] - b) < R - 0.4);
  for (let i = 0; i < NA; i++) for (let j = 0; j < NB; j++) { const c = [pt[i][j], pt[i][j + 1], pt[i + 1][j + 1], pt[i + 1][j]].filter((p) => p.on); if (c.length < 3 || !c.some((p) => p.inn) || !c.some((p) => free(p.v))) continue; for (let t = 1; t + 1 < c.length; t++) k.tri('tent', c[0].v, c[t].v, c[t + 1].v, '#ffffff');
    if (i % 2 === 0 && pt[i][j].on && pt[i][j + 1].on && free(pt[i][j].v)) k.bar('white', pt[i][j].v, pt[i][j + 1].v, 0.09, '#f5f4f0', 4); if (j % 2 === 0 && pt[i][j].on && pt[i + 1][j].on && free(pt[i][j].v)) k.bar('white', pt[i][j].v, pt[i + 1][j].v, 0.09, '#f5f4f0', 4); }
  // the round glass funnels on their masts
  for (const [a, b] of MASTS) { const y1 = mall.roof + skyHeight(a, b) + 0.2, y0 = y1 - 5.4, ring = (r, y, w) => { for (let i = 0; i < 32; i++) { const s = (i / 32) * Math.PI * 2, t = ((i + 1) / 32) * Math.PI * 2; k.bar('white', [a + Math.cos(s) * r, y, b + Math.sin(s) * r], [a + Math.cos(t) * r, y, b + Math.sin(t) * r], w, '#f5f4f0', 5); } }, H = (r) => y0 + (y1 - y0) * ((r - 0.6) / (R - 0.6)) ** 0.75;
    ring(R, y1, 0.16); ring(R * 0.7, H(R * 0.7), 0.11); ring(R * 0.4, H(R * 0.4), 0.09); const st = [0.6, R * 0.2, R * 0.4, R * 0.7, R];
    for (let i = 0; i < 16; i++) { const s = (i / 16) * Math.PI * 2, t = ((i + 1) / 16) * Math.PI * 2, P = (r, w) => [a + Math.cos(w) * r, H(r), b + Math.sin(w) * r]; for (let q = 0; q < 4; q++) { k.quad('clear', P(st[q], s), P(st[q], t), P(st[q + 1], t), P(st[q + 1], s), '#cfe4f2'); k.bar('white', P(st[q], s), P(st[q + 1], s), 0.08, '#f5f4f0', 4); } }
    const f0 = mall.Y[0], N = 3; for (let i = 0; i < N; i++) { const s = (i / N) * Math.PI * 2, X = a + Math.cos(s) * 0.4, Z = b + Math.sin(s) * 0.4; k.bar('white', [X, f0, Z], [X, y0 + 0.3, Z], 0.11, '#f5f4f0', 8); } for (let y = f0 + 0.5; y < y0; y += 1.55) k.geo('white', new T.CylinderGeometry(0.62, 0.62, 0.14, 14), '#f5f4f0', a, y, b); k.bar('white', [a, y0 - 0.2, b], [a, y1 + 7, b], 0.34, '#f5f4f0', 10, 0.05); k.geo('white', new T.CylinderGeometry(1, 0.5, 0.7, 16), '#e5e4e0', a, y0 - 0.1, b);
    for (let i = 0; i < 8; i++) { const s = (i / 8) * Math.PI * 2 + 0.2; k.bar('dark', [a + Math.cos(s) * 0.6, f0 + 9, b + Math.sin(s) * 0.6], [a + Math.cos(s) * R, y1, b + Math.sin(s) * R], 0.018, '#6a6e70', 3); } }
  return { solid };
}
// the big black screen: moving pictures made here, no real shop's advert
export function screen(mall) {
  const { at, t0, t1, y0, y1 } = mall.screen, n = 20, P = [], U = [], I = []; for (let i = 0; i <= n; i++) { const [a, b] = at(t0 + ((t1 - t0) * i) / n); P.push(a, y0, b, a, y1, b); U.push(i / n, 0, i / n, 1); if (i) { const q = i * 2; I.push(q - 2, q, q - 1, q, q + 1, q - 1); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  const ads = [['العبدلي', 'ABDALI', '#0c1418', '#e9c46a'], ['سينما القمر', 'QAMAR CINEMA', '#2a0f24', '#ff9f6b'], ['سوق الشتاء', 'WINTER MARKET', '#10283a', '#9fe0ff'], ['قهوة على البوليفارد', 'COFFEE ON THE BOULEVARD', '#2a1a10', '#ffdca8']];
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const x = c.getContext('2d'), t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; let now = -1;
  const draw = (s) => { const i = Math.floor(s / 6) % ads.length; if (i === now) return; now = i; const [ar, en, bg, ink] = ads[i], q = x.createLinearGradient(0, 0, 1024, 512); q.addColorStop(0, bg); q.addColorStop(1, '#000'); x.fillStyle = q; x.fillRect(0, 0, 1024, 512); for (let j = 0; j < 40; j++) { x.fillStyle = ink + '22'; x.beginPath(); x.arc(((j * 197) % 1024), (j * 131) % 512, 10 + ((j * 37) % 70), 0, 7); x.fill(); } x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '800 150px Tajawal, sans-serif'; x.fillText(ar, 512, 215, 940); x.font = '700 64px Tajawal, sans-serif'; x.fillText(en, 512, 375, 940); t.needsUpdate = true; };
  draw(0); const m = new T.Mesh(g, new T.MeshBasicMaterial({ map: t, side: T.DoubleSide })); m.userData.draw = draw; return m;
}
