// Tower T2 of Abdali: a straight block of dark glass, 150 m. On the east side two pale stone bands with a dark slit between them, open like a V near the top.
// Contract: notes/parts/CONTRACT.md. x and z are world metres, y is metres above the tower's zero.
import * as T from 'three';
import { canvas, night } from './make.js';

const OUT = [[-2352.3, -1550.3], [-2356.4, -1556.9], [-2353.6, -1584.5], [-2351.2, -1584.8], [-2299.0, -1578.2], [-2305.2, -1530.7]]; // edge 0 cut corner, 1 west, 2 and 3 north, 4 EAST, 5 south
const H = 150, FOOT = 9, FL = 3.65, N = 38, EDGE = 149.35, DECK = 149.5; // 38 glass floors on a foot of two. The deck lies above the underside of the rim, or that would shade it
// the V, metres from the middle of the east side. below: up to VY, top: at the rim.
// As in the photo from the east: the OUTER edges stay upright, only the inner ones open
const PILLAR = 4.4, LINES = 20 /* real frames only up to here: higher up they are thinner than a pixel and flicker, the picture of the glass has them too */, OUT0 = 6.5, OUT1 = 6.5, IN0 = 1.9, IN1 = 5.5, VY = FOOT + 28 * FL, BAND = 0.9, SLIT = -0.5;
const PALE = '#ddd8cd', PALE2 = '#cfcabf' /* without the stone picture */, FRAME = '#6f7d85', RIM = '#c3c8ca', ROOF = '#bdbcb7', STONE = '#b9b3a8', STONE2 = '#aaa59a', GLASS = '#42525d', SLITC = '#27323a';

/* ---------- small helpers ---------- */
const luck = (seed) => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const edge = (i, P = OUT) => { const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [t[1], -t[0]]; return { L, t, n, at: (u, d = 0) => [a[0] + t[0] * u + n[0] * d, a[1] + t[1] * u + n[1] * d] }; };
// outline moved in by d metres (d < 0: out)
const inset = (P, d) => P.map((p, i) => { const A = edge((i + P.length - 1) % P.length, P), B = edge(i, P), c = A.t[0] * B.t[1] - A.t[1] * B.t[0]; if (Math.abs(c) < 0.02) return [p[0] - B.n[0] * d, p[1] - B.n[1] * d]; const q = A.at(0, -d), o = B.at(0, -d), k = ((o[0] - q[0]) * B.t[1] - (o[1] - q[1]) * B.t[0]) / c; return [q[0] + A.t[0] * k, q[1] + A.t[1] * k]; });
const cross = (a, b, c) => { const u = b.map((v, i) => v - a[i]), v = c.map((w, i) => w - a[i]); return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((w) => w / l); };
// four corners in a ring; turned round by itself when it would look away from `to`
const face = (k, m, q, col, to, uv = null, n = null) => { if (dot(cross(q[0], q[1], q[2]), to) + dot(cross(q[0], q[2], q[3]), to) < 0) { q = [...q].reverse(); uv = uv && [...uv].reverse(); n = n && Array.isArray(n[0]) ? [...n].reverse() : n; } k.quad(m, ...q, col, uv, n); };
const lid = (k, m, P, y, col, up = true) => { for (const t of T.ShapeUtils.triangulateShape(P.map((q) => new T.Vector2(...q)), [])) { const q = t.map((i) => [P[i][0], y, P[i][1]]); if (cross(...q)[1] > 0 !== up) q.reverse(); k.tri(m, ...q, col, q.map((c) => [c[0], c[2]]), [0, up ? 1 : -1, 0]); } };
const outer = (y) => mix(OUT0, OUT1, clamp((y - VY) / (EDGE - VY), 0, 1)), inner = (y) => mix(IN0, IN1, clamp((y - VY) / (EDGE - VY), 0, 1));

/* ---------- the glass ---------- */
// uv: 8 panes and 8 floors to one picture. Which pane is lighter, which room is lit and how each pane leans comes from the pane's own number, so nothing repeats
function glassMaterial(low) {
  const map = canvas(low ? 512 : 1024, low ? 512 : 1024, (g, W) => { const r = luck(2207), c = W / 8, e = W / 1024; for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const x = i * c, y = j * c, s = g.createLinearGradient(0, y, 0, y + c), v = Math.floor(r() * 7) - 3, q = (a, b, d) => `rgb(${a + v},${b + v},${d + v})`; s.addColorStop(0, q(74, 92, 104)); s.addColorStop(0.77, q(62, 79, 91)); g.fillStyle = s; g.fillRect(x, y, c, c); g.fillStyle = q(45, 57, 67); g.fillRect(x, y + c * 0.78, c, c * 0.22); g.fillStyle = 'rgba(18,24,29,.35)'; g.fillRect(x, y + 5 * e, c, 6 * e); g.fillStyle = FRAME; g.fillRect(x - 2.5 * e, y, 5 * e, c); g.fillRect(x + c - 2.5 * e, y, 5 * e, c); g.fillRect(x, y, c, 4 * e); g.fillRect(x, y + c - 3 * e, c, 3 * e); } });
  const m = new T.MeshStandardMaterial({ vertexColors: true, map, roughness: 0.12, metalness: 0.45 });
  m.onBeforeCompile = (s) => {
    s.uniforms.nightN = night; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPane;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvPane=uv*8.;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float nightN;varying vec2 vPane;\nfloat paneH(vec2 p){return fract(sin(dot(p,vec2(12.98,78.2)))*43758.5);}\nvoid main() {\nvec2 paneW=fwidth(vPane);float paneF=1.-smoothstep(.35,1.1,max(paneW.x,paneW.y));vec2 paneQ=floor(vPane);')
      .replace('#include <color_fragment>', '#include <color_fragment>\n{float h=paneH(paneQ);diffuseColor.rgb*=1.+paneF*((h-.5)*.16+step(.93,h)*.45);}')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+paneF*.022*(vec3(paneH(paneQ+3.),paneH(paneQ+7.),paneH(paneQ+11.))-.5));')
      .replace('#include <opaque_fragment>', 'if(nightN>0.){vec2 f=fract(vPane),q=vec2(floor(vPane.x*.5),paneQ.y);float h=paneH(q+19.),g=dot(diffuseColor.rgb,vec3(.33)),on=step(.8,h)*(.35+3.*(h-.8))*step(.05,f.x)*step(f.x,.95)*step(.24,f.y)*step(f.y,.95);outgoingLight+=(vec3(g)+.13)*vec3(1.95,1.3,.7)*nightN*mix(.08,on,paneF);}\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 't2glass'; return m;
}

/* ---------- the tower ---------- */
const E = OUT.map((_, i) => edge(i)), EAST = E[4], MID = EAST.L / 2, P3 = (q, y) => [q[0], y, q[1]], out3 = (e, up = 0) => [e.n[0], up, e.n[1]];
const PANES = E.map((e) => Math.max(1, Math.round(e.L / 1.5))), FROM = PANES.map((_, i) => 5 + PANES.slice(0, i).reduce((a, b) => a + b + 3, 0)); // each side has its own pane numbers
const pv = (y) => (y - FOOT) / FL / 8, pu = (i, u) => (FROM[i] + (u / E[i].L) * PANES[i]) / 8;
// how far the round glass stands out at x from the middle
const bulge = (x, y) => { const t = clamp((y - VY) / (EDGE - VY), 0, 1), s = clamp(x / inner(y), -1, 1); return mix(SLIT, 0.2, t) + 2 * t * (1 - s * s); };
// the outline at the roof, with the round part; ARC metres to each side
const ARC = 9, head = (n) => { const o = OUT.slice(0, 5); for (let i = 0; i <= n; i++) { const s = (i / n) * 2 - 1; o.push(EAST.at(MID + s * ARC, 2.3 * (1 - s * s))); } o.push(OUT[5]); return o; };
// the roof: w metres to the west, s metres to the south of the north-east corner
const west = E[3].t.map((v) => -v), south = EAST.t, R = (w, s) => [OUT[4][0] + west[0] * w + south[0] * s, OUT[4][1] + west[1] * w + south[1] * s], RY = Math.atan2(-west[1], west[0]);
const rect = (w0, w1, s0, s1) => [R(w0, s0), R(w0, s1), R(w1, s1), R(w1, s0)], HOUSE = [22, 42, 8, 27], YARD = [10, 21.5, 8, 27], HTOP = 152.6, YTOP = 151.6;

function glassSides(k, m, flat) {
  const strip = (i, l, r, ys, d = 0, col = '#fff', plain = GLASS) => { const e = E[i]; for (let j = 0; j + 1 < ys.length; j++) { const [y0, y1] = [ys[j], ys[j + 1]], c = [[l(y0), y0], [r(y0), y0], [r(y1), y1], [l(y1), y1]]; face(k, m, c.map(([u, y]) => P3(e.at(u, d), y)), flat ? plain : col, out3(e), flat ? null : c.map(([u, y]) => [pu(i, u), pv(y)])); } };
  for (const i of [0, 1, 2, 3, 5]) strip(i, () => 0, () => E[i].L, [FOOT, EDGE + 0.05]);
  const c = (y) => (outer(y) + inner(y)) / 2; // the glass ends behind the bands
  strip(4, () => 0, (y) => MID - c(y), [FOOT, VY, EDGE + 0.05]); strip(4, (y) => MID + c(y), () => EAST.L, [FOOT, VY, EDGE + 0.05]);
  strip(4, () => MID - IN0 - 0.1, () => MID + IN0 + 0.1, [FOOT - 0.6, VY], SLIT, '#8b959c', SLITC);
}
function roundGlass(k, m, n, rows, flat) {
  const nor = (x, y) => { const e = 0.05, dx = (bulge(x + e, y) - bulge(x - e, y)) / (2 * e), dy = (bulge(x, Math.min(EDGE, y + e)) - bulge(x, y - e)) / (2 * e); return unit([EAST.n[0] - EAST.t[0] * dx, -dy, EAST.n[1] - EAST.t[1] * dx]); };
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const y0 = mix(VY, EDGE, j / rows), y1 = mix(VY, EDGE, (j + 1) / rows), X = (g, y) => ((g / n) * 2 - 1) * inner(y), c = [[X(i, y0), y0], [X(i + 1, y0), y0], [X(i + 1, y1), y1], [X(i, y1), y1]]; face(k, m, c.map(([x, y]) => P3(EAST.at(MID + x, bulge(x * 0.9999, y)), y)), flat ? '#4c5e6a' : '#e4eef2', out3(EAST), flat ? null : c.map(([x, y]) => [pu(4, MID + x), pv(y)]), c.map(([x, y]) => nor(x * 0.98, y))); }
  // the last bit above the edge of the round glass is hidden in the rim
}
function bands(k, m, col, sides) {
  const ys = sides === 2 ? [8.4, 12, VY, EDGE + 0.05] : [FOOT, VY, EDGE + 0.05], d = (y) => (sides === 2 ? BAND * clamp((y - 8.4) / 3.6, 0, 1) : BAND);
  for (const s of [-1, 1]) for (let j = 0; j + 1 < ys.length; j++) {
    const [a, b] = [ys[j], ys[j + 1]], Q = (x, y, dd) => P3(EAST.at(MID + s * x, dd), y), n3 = (v) => [EAST.t[0] * v, 0, EAST.t[1] * v];
    face(k, m, [Q(inner(a), a, d(a)), Q(outer(a), a, d(a)), Q(outer(b), b, d(b)), Q(inner(b), b, d(b))], col, out3(EAST), [[inner(a), a], [outer(a), a], [outer(b), b], [inner(b), b]]);
    face(k, m, [Q(inner(a), a, SLIT), Q(inner(a), a, d(a)), Q(inner(b), b, d(b)), Q(inner(b), b, SLIT)], col, n3(-s), [[0, a], [1.4, a], [1.4, b], [0, b]]);
    face(k, m, [Q(outer(a), a, -0.05), Q(outer(a), a, d(a)), Q(outer(b), b, d(b)), Q(outer(b), b, -0.05)], col, n3(s), [[0, a], [0.95, a], [0.95, b], [0, b]]);
  }
  // the thin pale line at the cut corner in the west
  { const e = E[0], c = e.L / 2, w = sides === 2 ? 0.65 : 1.2 /* else thinner than a pixel at 1 km */, D = 0.5, Q = (u, y, dd) => P3(e.at(u, dd), y), a = FOOT, b = EDGE + 0.05; face(k, m, [Q(c - w, a, D), Q(c + w, a, D), Q(c + w, b, D), Q(c - w, b, D)], col, out3(e), [[0, a], [1.3, a], [1.3, b], [0, b]]); for (const s of [-1, 1]) face(k, m, [Q(c + s * w, a, 0), Q(c + s * w, a, D), Q(c + s * w, b, D), Q(c + s * w, b, 0)], col, [e.t[0] * s, 0, e.t[1] * s], [[0, a], [0.5, a], [0.5, b], [0, b]]); if (sides === 2) face(k, m, [Q(c - w, a, 0), Q(c + w, a, 0), Q(c + w, a, D), Q(c - w, a, D)], STONE2, [0, -1, 0]); }
}
// the thin rim: stands half a metre out, its top leans a little outwards so that it does not mirror the sky as a white line
function rim(k, m, n, full) {
  const A = head(n), O = inset(A, -0.5), I = inset(A, 0.5);
  A.forEach((_, i) => { const j = (i + 1) % A.length, e = edge(i, O), o = out3(e), a = O[i], b = O[j]; face(k, m, [P3(a, EDGE), P3(b, EDGE), P3(b, H), P3(a, H)], RIM, o); face(k, m, [P3(a, H), P3(b, H), P3(I[j], H), P3(I[i], H)], RIM, [0, 1, 0], null, unit([o[0] * 0.55, 0.83, o[2] * 0.55])); if (full) face(k, m, [P3(I[i], DECK), P3(I[j], DECK), P3(I[j], H), P3(I[i], H)], '#a9aeb0', o.map((v) => -v)); });
  lid(k, full ? 'tplain' : m, O, EDGE, '#8b9194', false); lid(k, 'tplain', full ? I : A, DECK, ROOF);
}
const block = (k, m, w0, w1, s0, s1, y0, y1, col, top = col) => { const Q = rect(w0, w1, s0, s1), c = R((w0 + w1) / 2, (s0 + s1) / 2); Q.forEach((a, i) => { const b = Q[(i + 1) % 4]; face(k, m, [P3(a, y0), P3(b, y0), P3(b, y1), P3(a, y1)], col, [(a[0] + b[0]) / 2 - c[0], 0, (a[1] + b[1]) / 2 - c[1]]); }); lid(k, m, Q, y1, top); };

/* ---------- only near: frames, floor lines, foot, roof ---------- */
function lines(k, low) {
  // upright frames
  E.forEach((e, i) => { const n = PANES[i]; for (let q = 0; q < n; q++) { const u = (q * e.L) / n, x = i === 4 ? Math.abs(u - MID) : i === 0 ? Math.abs(u - e.L / 2) : 99; let y1 = EDGE; if (i === 0 && x < 0.8) continue; if (i === 4 && x < OUT1 + 0.1) { if (x < OUT0 + 0.1) continue; y1 = EDGE; } y1 = Math.min(y1, LINES); const w = q ? 0.035 : 0.06, d = 0.14, Q = (a, b, y) => P3(e.at(u + a, b), y); face(k, 'tmetal', [Q(-w, d, FOOT), Q(w, d, FOOT), Q(w, d, y1), Q(-w, d, y1)], FRAME, out3(e)); if (!low) for (const s of [-1, 1]) face(k, 'tmetal', [Q(s * w, 0, FOOT), Q(s * w, d, FOOT), Q(s * w, d, y1), Q(s * w, 0, y1)], FRAME, [e.t[0] * s, 0, e.t[1] * s]); } });
  // floor lines: front, a top that leans out, an underside
  const D = 0.1, ring = inset(OUT, -D), bit = (e, a, b, a0, b0, y, col) => { const o = out3(e), h = 0.06; face(k, 'tmetal', [P3(a, y - h), P3(b, y - h), P3(b, y + h), P3(a, y + h)], col, o); if (!low) { face(k, 'tmetal', [P3(a, y + h), P3(b, y + h), P3(b0, y + h), P3(a0, y + h)], col, [0, 1, 0], null, unit([o[0], 0.7, o[2]])); face(k, 'tmetal', [P3(a, y - h), P3(b, y - h), P3(b0, y - h), P3(a0, y - h)], col, [0, -1, 0]); } };
  for (let f = 1; f <= N; f++) { const y = FOOT + f * FL, c = '#7b8890'; if (y > LINES) break;
    for (const i of [0, 1, 2, 3, 5]) bit(E[i], ring[i], ring[(i + 1) % 6], OUT[i], OUT[(i + 1) % 6], y, c);
    bit(EAST, ring[4], EAST.at(MID - outer(y) + 0.1, D), OUT[4], EAST.at(MID - outer(y) + 0.1), y, c); bit(EAST, EAST.at(MID + outer(y) - 0.1, D), ring[5], EAST.at(MID + outer(y) - 0.1), OUT[5], y, c);
    const w = inner(y), n = y > VY + 1 ? (low ? 6 : 12) : 1; for (let q = 0; q < n; q++) { const x0 = -w + (2 * w * q) / n, x1 = -w + (2 * w * (q + 1)) / n, B = (x, d) => EAST.at(MID + x, bulge(x, y) + d); bit(EAST, B(x0, D), B(x1, D), B(x0, -0.05), B(x1, -0.05), y, y > VY + 1 ? '#8b989f' : '#55626a'); }
  }
}
function foot(k, low, ground) {
  const G = (e, u) => { const v = ground(...e.at(u, 0.3)); return Number.isFinite(v) ? v : 0; }, BI = 0.4, B = inset(OUT, BI), S = B.map((_, i) => edge(i, B)), r = luck(515);
  lid(k, 'tplain', OUT, FOOT, '#9a978f', false);
  const HALF = 10, DEEP = 2.6, UP = 8.2; // the entrance: a porch in the middle of the east side
  S.forEach((e, i) => {
    const W = (u, v, y0, y1, d = 0, col = STONE, m = 'tstone') => { if (v - u > 0.01 && y1 - y0 > 0.01) face(k, m, [P3(e.at(u, d), y0), P3(e.at(v, d), y0), P3(e.at(v, d), y1), P3(e.at(u, d), y1)], col, out3(e), [[u, y0], [v, y0], [v, y1], [u, y1]]); };
    const mid = MID - BI, parts = i === 4 ? [[0, mid - HALF], [mid + HALF, e.L]] : [[0, e.L]];
    if (i === 4) W(mid - HALF, mid + HALF, UP, FOOT);
    for (const [p, q] of parts) {
      const n = q - p < 4 ? 0 : Math.round((q - p) / 5.2), c = (q - p) / (n || 1), s = 4.2, t = 7.7, holes = [];
      for (let j = 0; j < n; j++) { const m = p + (j + 0.5) * c; if (G(e, m) < s - 0.6) holes.push([m - 1.3, m + 1.3]); }
      if (!holes.length) W(p, q, -6, FOOT); else { W(p, q, -6, s); W(p, q, t, FOOT); let u = p; for (const [a, b] of [...holes, [q, q]]) { W(u, a, s, t); u = b; } }
      for (const [a, b] of holes) { const z = -0.3, Q = (u, d, y) => P3(e.at(u, d), y), K = 400 + Math.floor(r() * 90), J = Math.floor(r() * 60); for (const [u0, u1, h] of [[a, (a + b) / 2, 0], [(a + b) / 2, b, 1]]) face(k, 't2glass', [Q(u0, z, s), Q(u1, z, s), Q(u1, z, t), Q(u0, z, t)], '#fff', out3(e), [[K + h, J + 0.24], [K + h + 1, J + 0.24], [K + h + 1, J + 1], [K + h, J + 1]].map((v) => v.map((w) => w / 8))); for (const [u, g] of [[a, 1], [b, -1]]) face(k, 'tstone', [Q(u, z, s), Q(u, 0, s), Q(u, 0, t), Q(u, z, t)], STONE2, [e.t[0] * g, 0, e.t[1] * g]); face(k, 'tstone', [Q(a, z, t), Q(b, z, t), Q(b, 0, t), Q(a, 0, t)], STONE2, [0, -1, 0]); face(k, 'tstone', [Q(a, z, s), Q(b, z, s), Q(b, 0.1, s - 0.05), Q(a, 0.1, s - 0.05)], PALE, [0, 1, 0], null, unit([e.n[0], 0.9, e.n[1]])); face(k, 'tstone', [Q(a, 0.1, s - 0.05), Q(b, 0.1, s - 0.05), Q(b, 0.1, s - 0.2), Q(a, 0.1, s - 0.2)], PALE, out3(e)); }
      // a darker course that follows the ground
      const m = Math.max(1, Math.round((q - p) / 4)), w = (q - p) / m; for (let j = 0; j < m; j++) { const u = p + j * w, v = u + w, g0 = Math.min(7.4, G(e, u) + 0.8), g1 = Math.min(7.4, G(e, v) + 0.8), Q = (x, d, y) => P3(e.at(x, d), y); face(k, 'tstone', [Q(u, 0.12, g0 - 2.5), Q(v, 0.12, g1 - 2.5), Q(v, 0.12, g1), Q(u, 0.12, g0)], '#8f8a81', out3(e), [[u, 0], [v, 0], [v, 2.5], [u, 2.5]]); face(k, 'tstone', [Q(u, 0, g0 + 0.04), Q(v, 0, g1 + 0.04), Q(v, 0.12, g1), Q(u, 0.12, g0)], '#a5a096', [0, 1, 0], null, unit([e.n[0] * 0.8, 0.6, e.n[1] * 0.8])); }
    }
  });
  // the porch. x: metres from the middle, d: out of the tower's outline (always below zero)
  const yaw = Math.atan2(-EAST.t[1], EAST.t[0]); let g = -5; for (let x = -HALF; x <= HALF; x += 2) g = Math.max(g, G(EAST, MID + x)); g = clamp(g, -5, 3.6) + 0.12;
  const back = -BI - DEEP, Q = (x, d, y) => P3(EAST.at(MID + x, d), y), box = (m, x, w, y, h, d, dep, col) => { const [X, Z] = EAST.at(MID + x, d); k.box(m, w, h, dep, X, y, Z, col, yaw); }, wall = (m, x0, x1, y0, y1, d, col, uv = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) => face(k, m, [Q(x0, d, y0), Q(x1, d, y0), Q(x1, d, y1), Q(x0, d, y1)], col, out3(EAST), uv);
  face(k, 'tstone', [Q(-HALF, back, g), Q(HALF, back, g), Q(HALF, -BI, g), Q(-HALF, -BI, g)], '#a8a299', [0, 1, 0], [[0, 0], [20, 0], [20, 2.6], [0, 2.6]]); wall('tstone', -HALF, HALF, -6, g, -BI, STONE2);
  face(k, 'tplain', [Q(-HALF, back, UP), Q(HALF, back, UP), Q(HALF, -BI, UP), Q(-HALF, -BI, UP)], '#cfcbc2', [0, -1, 0]);
  for (const s of [-1, 1]) face(k, 'tstone', [Q(s * HALF, back, g), Q(s * HALF, -BI, g), Q(s * HALF, -BI, UP), Q(s * HALF, back, UP)], STONE, [-s * EAST.t[0], 0, -s * EAST.t[1]], [[0, g], [2.6, g], [2.6, UP], [0, UP]]);
  // the stone of the two bands goes down to the ground as pillars
  for (const s of [-1, 1]) { const a = IN0, b = PILLAR, z = -1.3, col = PALE, y1 = 8.45; face(k, 'tstone', [Q(s * a, 0, -6), Q(s * b, 0, -6), Q(s * b, 0, y1), Q(s * a, 0, y1)], col, out3(EAST), [[a, -6], [b, -6], [b, y1], [a, y1]]); for (const [x, t] of [[a, -s], [b, s]]) face(k, 'tstone', [Q(s * x, z, -6), Q(s * x, 0, -6), Q(s * x, 0, y1), Q(s * x, z, y1)], col, [EAST.t[0] * t, 0, EAST.t[1] * t], [[0, -6], [1.3, -6], [1.3, y1], [0, y1]]); face(k, 'tstone', [Q(s * a, z, g), Q(s * b, z, g), Q(s * b, z, y1), Q(s * a, z, y1)], col, out3(EAST).map((v) => -v), [[a, g], [b, g], [b, y1], [a, y1]]); }
  // warm hall behind closed doors, dark glass above
  const DO = 2.7, CA = g + 3.05; for (const [y0, y1, c] of [[0, 0.5, '#5e4830'], [0.5, 1.7, '#8d6d47'], [1.7, DO, '#b08c5e']]) wall('tglow', -HALF, HALF, g + y0, g + y1, back + 0.02, c);
  wall('tdark', -HALF, HALF, g + DO, CA + 0.4, back + 0.03, '#3a4146'); for (let i = 0; i < 12; i++) { const x = -HALF + (i * 20) / 12, K = 600 + i, y0 = CA + 0.35; wall('t2glass', x, x + 20 / 12, y0, UP, back + 0.02, '#fff', [[K, 0.24], [K + 1, 0.24], [K + 1, 1], [K, 1]].map((v) => v.map((w) => w / 8))); box('tdark', x, 0.07, y0, UP - y0, back + 0.06, 0.1, '#3a4146'); }
  const doors = [-7, 0, 7]; for (let x = -HALF + 0.05; x < HALF + 0.1; x += 1.6583) if (!doors.some((q) => Math.abs(x - q) < 1.35)) box('tdark', x, 0.07, g, DO, back + 0.06, 0.1, '#3a4146');
  for (const x of doors) { for (const s of [-1, 1]) { box('tdark', x + s * 1.25, 0.12, g, DO, back + 0.09, 0.16, '#2c3236'); box('tdark', x + s * 0.04, 0.06, g, 2.4, back + 0.08, 0.08, '#2c3236'); box('tmetal', x + s * 0.17, 0.035, g + 0.75, 0.9, back + 0.14, 0.05, '#c9cdce'); box('tdark', x + s * 0.63, 1.18, g, 0.22, back + 0.07, 0.07, '#2c3236'); } box('tdark', x, 2.6, g + 2.38, 0.1, back + 0.09, 0.14, '#2c3236'); box('tdark', x, 2.4, g + 0.005, 0.02, back + 0.8, 1.2, '#4b4a47'); }
  // canopy with lamps under it
  box('tmetal', 0, 19.7, CA, 0.24, back / 2 - 0.3, -back - 0.62, '#9da3a5'); wall('tmetal', -9.85, 9.85, CA - 0.08, CA + 0.34, -0.55, RIM);
  for (let i = 0; i < (low ? 5 : 9); i++) { const n = low ? 5 : 9, x = -8.8 + (17.6 * i) / (n - 1); face(k, 'tglow', [Q(x - 0.5, -1.75, CA - 0.01), Q(x + 0.5, -1.75, CA - 0.01), Q(x + 0.5, -1.6, CA - 0.01), Q(x - 0.5, -1.6, CA - 0.01)], '#ffe0ab', [0, -1, 0]); }
  for (const s of [-1, 1]) box('tglow', s * (HALF - 0.08), 0.1, g + 1.9, 0.5, -1.6, 0.14, '#ffdca2');
}
function roofThings(k, low) {
  const box = (m, w, h, d, a, s, y, col) => { const [x, z] = R(a, s); k.box(m, w, h, d, x, y, z, col, RY); };
  // slats: sheets that lean out, posts between them
  const slats = (P, y0, y1, both) => { const C = P.reduce((a, q) => [a[0] + q[0] / 4, a[1] + q[1] / 4], [0, 0]); P.forEach((a, i) => { const b = P[(i + 1) % 4], L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; let n = [t[1], -t[0]]; if ((a[0] + b[0]) / 2 * n[0] + (a[1] + b[1]) / 2 * n[1] < C[0] * n[0] + C[1] * n[1]) n = n.map((v) => -v); const q = low ? 6 : 11, h = (y1 - y0) / q, S = (p, d) => [p[0] + n[0] * d, p[1] + n[1] * d];
    for (let j = 0; j < q; j++) { const y = y0 + j * h, f = [P3(S(a, 0.16), y), P3(S(b, 0.16), y), P3(S(b, 0), y + h * 0.72), P3(S(a, 0), y + h * 0.72)]; face(k, 'tmetal', f, '#aab0b2', [n[0], 0.3, n[1]]); if (both) face(k, 'tmetal', f, '#8b9193', [-n[0], -0.3, -n[1]]); }
    const m = Math.round(L / 3.2); for (let j = 0; j < m; j++) { const u = (j * L) / m; k.box('tmetal', 0.12, y1 - y0 + 0.05, 0.12, a[0] + t[0] * u + n[0] * 0.05, y0, a[1] + t[1] * u + n[1] * 0.05, '#8d9395', Math.atan2(-t[1], t[0])); } }); };
  const [a0, a1, s0, s1] = HOUSE; block(k, 'tdark', a0 + 0.3, a1 - 0.3, s0 + 0.3, s1 - 0.3, DECK, HTOP - 0.25, '#3b4145'); slats(rect(...HOUSE), DECK + 0.15, HTOP - 0.25, false); block(k, 'tplain', a0 - 0.25, a1 + 0.25, s0 - 0.25, s1 + 0.25, HTOP - 0.25, HTOP, '#b4b8b8', '#c6c5c0'); lid(k, 'tplain', rect(a0 - 0.25, a1 + 0.25, s0 - 0.25, s1 + 0.25), HTOP - 0.25, '#8b9194', false);
  slats(rect(...YARD), DECK + 0.15, YTOP, true);
  for (const s of [11.4, 17.5, 23.6]) for (const a of [13.2, 18.3]) { box('tmetal', 3.6, 1.7, 2.6, a, s, DECK + 0.3, '#c2c6c5'); box('tdark', 3.3, 0.3, 2.3, a, s, DECK, '#4a4f52'); for (const q of [-0.9, 0.9]) { const [x, z] = R(a + q, s); k.geo('tdark', new T.CylinderGeometry(0.72, 0.72, 0.16, low ? 8 : 12), '#363b3e', x, DECK + 2.06, z); } } box('tmetal', 0.6, 0.5, 17, 15.75, 17.5, DECK + 0.4, '#b5babb');
  for (const [a, s] of [[26, 12], [32, 21], [38, 13]]) { box('tplain', 1.5, 0.9, 1.5, a, s, HTOP, '#b9bcba'); box('tdark', 1.2, 0.08, 1.2, a, s, HTOP + 0.9, '#4a4f52'); }
  // rail for window cleaning, a stair door
  box('tdark', 0.95, 2.1, 0.08, 40, s1 + 0.2, DECK, '#596165'); for (const s of [4.4, 31]) box('tmetal', 30, 0.14, 0.14, 26, s, DECK + 0.22, '#9aa0a2');
}
const mast = (k) => { const [x, z] = R(23.5, 17.5); k.box('tplain', 0.14, 2, 0.14, x, HTOP, z, '#9aa0a2', RY); k.box('beacon', 0.42, 0.42, 0.42, x, HTOP + 2, z, '#ff3a2a', RY); };

function build({ k, level, low = false, ground = () => 0 }) {
  if (level === 'near') { glassSides(k, 't2glass', false); roundGlass(k, 't2glass', low ? 8 : 14, 5, false); bands(k, 'tstone', PALE, 2); rim(k, 'tmetal', low ? 8 : 14, true); lines(k, low); foot(k, low, ground); roofThings(k, low); mast(k); return; }
  const mid = level === 'mid', m = mid ? 't2glass' : 'tplain', B = inset(OUT, 0.4);
  glassSides(k, m, !mid); roundGlass(k, m, mid ? 8 : 6, mid ? 3 : 1, !mid); bands(k, 'tplain', PALE2, 1); rim(k, 'tplain', mid ? 8 : 6, mid);
  // foot: stone, with its windows and the porch as flat dark pieces
  B.forEach((a, i) => { const e = edge(i, B), W = (u, v, y0, y1, d, col) => face(k, 'tplain', [P3(e.at(u, d), y0), P3(e.at(v, d), y0), P3(e.at(v, d), y1), P3(e.at(u, d), y1)], col, out3(e)); W(0, e.L, -6, FOOT, 0, STONE2); if (mid && i !== 4 && e.L > 4) { const n = Math.round(e.L / 5.2); for (let j = 0; j < n; j++) W((j + 0.5) * e.L / n - 1.3, (j + 0.5) * e.L / n + 1.3, 4.2, 7.7, 0.05, GLASS); } if (i === 4) { const c = MID - 0.4; W(c - 10, c + 10, -6, 8.2, 0.05, '#4a4a46'); for (const s of [-1, 1]) W(c + Math.min(s * IN0, s * PILLAR), c + Math.max(s * IN0, s * PILLAR), -6, 9.05, 0.38, PALE2); } });
  if (mid) lid(k, 'tplain', OUT, FOOT, '#9a978f', false);
  block(k, 'tplain', ...HOUSE, DECK, HTOP, '#858c8f', '#c6c5c0'); block(k, 'tplain', ...YARD, DECK, YTOP, '#858c8f', '#80868a'); if (mid) mast(k);
}

export const TOWERS_T2 = [{
  id: '-1815694196', name: 'T2', h: H, outline: OUT,
  tops: [{ p: rect(...HOUSE).flat(), top: HTOP }, { p: rect(...YARD).flat(), top: YTOP }, { p: OUT.flat(), top: DECK }],
  materials: (low) => ({ t2glass: glassMaterial(low) }), build,
}];
