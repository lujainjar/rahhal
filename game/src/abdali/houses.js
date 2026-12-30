// The Boulevard's houses above and behind the shops: sides and backs with real windows, terraces, the glass floor on top and what stands on the roofs.
// street.js builds the row with the shops and calls side() and crown() from here.
import * as T from 'three';
import { canvas, night } from './make.js';

// the colours of the stone, for street.js too: SAND the walls, PALE sills and edges, SHADE the inside of holes, UNDER what looks down
export const SAND = '#d0c8bb', PALE = '#e2ddd3', SHADE = '#b9b1a4', UNDER = '#989085';
const STEEL = '#aeb5b8', DARK = '#4a5054';
// what makes each house different. corner: metres of glass at the start and end of a wall. odd: [every so many bays, which one] is glass on a stone house, stone on a glass house.
// win: pair, trio or wide windows. pane: width of a sheet of glass. slats: thin (three) or deep (one). gate: [every so many, which one] is a door. parts: where the glass floor on top stands, 0 to 1 along the house.
// arbour: where the pergola stands. kinds: machines on the roof in their order. green: metres between the plants. What is not given comes from the house's own luck
const STYLE = {
  '-1857640456': {}, '-1833865609': {},
  '-1907613018': { corner: [0, 8.5], odd: [7, 2], win: 'trio', gate: [7, 4], parts: [[0, 0.6], [0.7, 1]], arbour: 0.65, kinds: ['solar', 'solar', 'cool', 'stairs', 'small', 'cool'], green: 8 },
  '-1881814862': { corner: [0, 0], odd: [4, 0], pane: 2.3, slats: 'deep', gate: [5, 1], parts: [[0, 0.24], [0.34, 1]], arbour: 0.29, kinds: ['cool', 'small', 'stairs', 'solar', 'cool', 'solar'], green: 4 },
  '-1808130805': { corner: [7, 2.4], odd: [9, 4], pane: 1.35, gate: [8, 5], parts: [[0.2, 1]], arbour: 0.1, kinds: ['small', 'stairs', 'cool', 'cool', 'solar', 'solar'], green: 6 },
  '-1855688463': { corner: [2.4, 5], odd: [3, 1], win: 'wide', pane: 2, slats: 'deep', gate: [4, 2], parts: [[0, 0.7]], arbour: 0.85, kinds: ['solar', 'stairs', 'small', 'cool'], green: 3.5 },
};
const luck = (seed) => { let s = (Math.abs(seed) % 2147483646) + 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }; // its own luck: rnd() of make.js would change the whole street

/* ---------- materials ---------- */
export function houseMaterials() {
  const r = luck(4711), S = (o) => new T.MeshStandardMaterial({ vertexColors: true, ...o }), flat = (t, m) => { t.repeat.set(m, m); return t; };
  // pale roof sheets with seams, dust and a few old puddles
  const roof = canvas(1024, 1024, (g, W) => { g.fillStyle = '#c3c2bd'; g.fillRect(0, 0, W, W); for (let i = 0; i < 26; i++) { const x = r() * W, y = r() * W, R = 40 + r() * 130, s = g.createRadialGradient(x, y, 4, x, y, R), c = r() < 0.55 ? '120,114,104' : '232,230,224'; s.addColorStop(0, `rgba(${c},.22)`); s.addColorStop(0.8, `rgba(${c},.12)`); s.addColorStop(1, `rgba(${c},0)`); g.fillStyle = s; for (const a of [-W, 0, W]) for (const b of [-W, 0, W]) { g.setTransform(1, 0, 0, 1, a, b); g.fillRect(x - R, y - R, 2 * R, 2 * R); } g.setTransform(1, 0, 0, 1, 0, 0); } for (let i = 0; i < 26000; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '70,66,60' : '255,255,250'},.10)`; g.fillRect(r() * W, r() * W, 2, 2); } for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(80,78,74,.4)'; g.fillRect(0, i * 256, W, 3); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, i * 256 + 3, W, 3); } });
  // eight windows: dark frames, sky in the glass, blinds and curtains behind some
  const pane = canvas(1024, 1024, (g, W) => { for (let i = 0; i < 8; i++) { const w = W / 4, h = W / 2, x = (i % 4) * w, y = Math.floor(i / 4) * h, s = g.createLinearGradient(0, y, 0, y + h), a = i % 3; s.addColorStop(0, ['#506a70', '#5c767c', '#455c62'][a]); s.addColorStop(0.55, ['#7b9598', '#8ba3a4', '#698286'][a]); s.addColorStop(1, ['#45575b', '#4f6367', '#3b4c50'][a]); g.fillStyle = s; g.fillRect(x, y, w, h);
    if (i % 4 === 1) { const d = h * (0.25 + 0.12 * i); g.fillStyle = 'rgba(214,208,194,.8)'; g.fillRect(x, y, w, d); g.fillStyle = 'rgba(120,112,100,.35)'; for (let k = 8; k < d; k += 9) g.fillRect(x, y + k, w, 2); } if (i === 3 || i === 6) for (const c of [0, 1]) { g.fillStyle = 'rgba(206,196,178,.62)'; g.fillRect(x + (c ? w * 0.74 : 0), y, w * 0.26, h); g.fillStyle = 'rgba(90,80,66,.3)'; for (let k = 0; k < 5; k++) g.fillRect(x + (c ? w * 0.74 : 0) + k * 13, y, 4, h); }
    g.fillStyle = 'rgba(20,26,30,.45)'; g.fillRect(x, y, w, 30); g.fillStyle = '#2a2e31'; g.fillRect(x, y, w, 14); g.fillRect(x, y + h - 16, w, 16); g.fillRect(x, y, 13, h); g.fillRect(x + w - 13, y, 13, h); g.fillRect(x, y + h * 0.7, w, 9); } });
  const solar = canvas(256, 256, (g, W) => { g.fillStyle = '#16243d'; g.fillRect(0, 0, W, W); g.fillStyle = 'rgba(150,175,205,.5)'; for (let i = 0; i <= 6; i++) { g.fillRect((i * W) / 6 - 1, 0, 2, W); g.fillRect(0, (i * W) / 6 - 1, W, 2); } g.strokeStyle = '#c9ced1'; g.lineWidth = 12; g.strokeRect(0, 0, W, W); });
  const slats = canvas(64, 256, (g, W, H) => { for (let i = 0; i < 16; i++) { g.fillStyle = '#c9cdce'; g.fillRect(0, i * 16, W, 10); g.fillStyle = '#4d5457'; g.fillRect(0, i * 16 + 10, W, 6); } });
  const P = S({ map: pane, roughness: 0.1, metalness: 0.42 });
  P.onBeforeCompile = (s) => { s.uniforms.nightN = night; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPane;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvPane=uv*vec2(4.,2.);'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float nightN;varying vec2 vPane;\nvoid main() {').replace('#include <opaque_fragment>', 'if(nightN>0.){vec2 q=floor(vPane);float h=fract(sin(dot(q,vec2(12.98,78.2)))*43758.5);outgoingLight+=(mix(vec3(dot(diffuseColor.rgb,vec3(.33))),diffuseColor.rgb,.25)+.06)*vec3(1.95,1.3,.7)*nightN*step(.68,h)*(.4+h);}\n#include <opaque_fragment>'); };
  P.customProgramCacheKey = () => 'abpane';
  return { casing: S({ roughness: 0.6 }), roofing: S({ map: flat(roof, 1 / 9), roughness: 0.92 }), pane: P, solar: S({ map: solar, roughness: 0.16, metalness: 0.5, side: T.DoubleSide }), slats: S({ map: slats, roughness: 0.5, metalness: 0.4 }) };
}

/* ---------- outlines ---------- */
// moved in by d metres (d < 0: out). Goes round like the outlines of the map
const inset = (P, d) => P.map((_, i) => { const n = P.length, L = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; return { t, o: [a[0] - t[1] * d, a[1] + t[0] * d] }; }, A = L(P[(i + n - 1) % n], P[i]), B = L(P[i], P[(i + 1) % n]), c = A.t[0] * B.t[1] - A.t[1] * B.t[0]; if (Math.abs(c) < 0.03) return B.o; const k = ((B.o[0] - A.o[0]) * B.t[1] - (B.o[1] - A.o[1]) * B.t[0]) / c; return [A.o[0] + A.t[0] * k, A.o[1] + A.t[1] * k]; });
const cut = (P, f) => { const o = []; P.forEach((a, i) => { const b = P[(i + 1) % P.length], u = f(a), v = f(b); if (u >= 0) o.push(a); if (u >= 0 !== v >= 0) { const t = u / (u - v); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }); return o; };
const lid = (k, m, P, y, col, up = true) => { for (const t of T.ShapeUtils.triangulateShape(P.map((q) => new T.Vector2(...q)), [])) { const q = t.map((i) => [P[i][0], y, P[i][1]]); if ((q[1][0] - q[0][0]) * (q[2][2] - q[0][2]) - (q[1][2] - q[0][2]) * (q[2][0] - q[0][0]) > 0 === up) q.reverse(); k.tri(m, ...q, col, q.map((c) => [c[0], c[2]]), [0, up ? 1 : -1, 0]); } };
const round = (P, f) => P.forEach((a, i) => { const b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > 0.05) f(a, b, L, (b[0] - a[0]) / L, (b[1] - a[1]) / L); });
// one window of the eight, with a number of its own for the lamps at night
const look = (r) => { const i = Math.floor(r() * 8), K = Math.floor(r() * 60), u = (i % 4) / 4 + K, v = Math.floor(i / 4) / 2 + Math.floor(r() * 40); return [[u + 0.25, v], [u, v], [u, v + 0.5], [u + 0.25, v + 0.5]]; };

// The top of the last box: its light comes from in front, not from straight above. Flat, it mirrored the sky at a low angle and looked like a white dashed line from the street
const tilt = (k, m, yaw) => { const n = k.part(m).n, e = n.length - 36, s = Math.sin(yaw) * 0.8, c = Math.cos(yaw) * 0.8; for (let i = 0; i < 6; i++) { n[e + i * 3] = s; n[e + i * 3 + 1] = 0.6; n[e + i * 3 + 2] = c; } };

/* ---------- a side or back ---------- */
// at(u, d): u metres along the wall, d metres out of it. open: is the corner at its start and end free for glass?
export function side({ geo, k, id, type, at, L, yaw, base, top, under, low, open, seed }) {
  const st = STYLE[id] ?? {}, tiny = L < 6, r = luck(seed), stone = type === 'stone', H = stone ? 3.486 : 3.58, N = stone ? 7 : 5, foot = top - 0.6 - N * H, G = (u) => geo.ground(...at(Math.max(0, Math.min(L, u)), 0.6));
  const W = (m, u, v, y0, y1, d, col) => k.wall(m, at(u, d), at(v, d), y0, y1, col, [[v, y0], [u, y0], [u, y1], [v, y1]]), box = (m, u, w, y, h, d, dep, col) => { const [x, z] = at(u, d); k.box(m, w, h, dep, x, y, z, col, yaw); tilt(k, m, yaw); };
  const glass = (u, v, y0, y1, d, col = '#fff') => k.wall('pane', at(u, d), at(v, d), y0, y1, col, look(r));
  // one floor of stone from u0 to u1 with holes, the glass 20 cm inside
  const floor = (u0, u1, y0, y1, holes, s, t, d = 0) => {
    if (!holes.length) return W('stoneA', u0, u1, y0, y1, d, SAND); W('stoneA', u0, u1, y0, s, d, SAND); W('stoneA', u0, u1, t, y1, d, SAND); let u = u0;
    for (const [a, b] of [...holes, [u1, u1]]) { if (a > u) W('stoneA', u, a, s, t, d, SAND); u = b; }
    for (const [a, b] of holes) { const D = d - 0.2, e = SHADE; k.wall('stoneA', at(a, d), at(a, D), s, t, e); k.wall('stoneA', at(b, D), at(b, d), s, t, e); const P = (q, w, y) => { const c = at(q, w); return [c[0], y, c[1]]; }; k.quad('stoneA', P(b, D, t), P(a, D, t), P(a, d, t), P(b, d, t), UNDER, null, [0, -1, 0]); glass(a, b, s, t, D); box('stoneA', (a + b) / 2, b - a + 0.24, s - 0.1, 0.12, d - 0.03, 0.42, PALE); if (!low && b - a > 1.5) box('dark', (a + b) / 2, 0.06, s, t - s, D + 0.03, 0.06, '#2c3033'); }
  };
  // a piece all in glass from y0 up, grey sun slats between the floors
  const glazed = (u0, u1, y0, d = -0.2) => {
    const w = u1 - u0, n = Math.max(1, Math.round(w / (st.pane ?? 1.75))), c = w / n; for (let j = 0; j < N; j++) { const y = foot + j * H; if (y < y0 - 0.1) continue; W('dark', u0, u1, y, y + 0.62, d + 0.02, DARK); for (let i = 0; i < n; i++) glass(u0 + i * c, u0 + (i + 1) * c, y + 0.62, y + H + 0.08, d); /* a little behind the band above, or the sky shows in the gap */ if (st.slats === 'deep') box('metal', (u0 + u1) / 2, w, y + 0.5, 0.12, d + 0.45, 0.7, STEEL); else for (let q = 0; q < (low ? 1 : 3); q++) box('metal', (u0 + u1) / 2, w, y + 0.06 + q * 0.24, low ? 0.36 : 0.11, d + 0.3, 0.32, STEEL); }
    for (let i = 0; i <= n; i++) box('casing', u0 + i * c, 0.08, y0, top - 0.6 - y0, d + 0.05, 0.12, '#7f878b');
    k.wall('stoneA', at(u0, 0), at(u0, d), y0, top - 0.6, SHADE); k.wall('stoneA', at(u1, d), at(u1, 0), y0, top - 0.6, SHADE);
  };
  // what is where along the wall
  const cor = (i) => (open[i] && !tiny ? Math.min(st.corner?.[i] ?? 4.6, L * 0.24) : 0), a = cor(0), b = L - cor(1), odd = st.odd ?? (stone ? [6, (4 + 12 - (seed % 3)) % 6] : [7, (5 + 14 - (seed % 4)) % 7]), m = Math.max(1, Math.round((b - a) / (stone ? 5.2 : 6.6))), c = (b - a) / m, kind = (i) => (stone ? (m > 5 && i % odd[0] === odd[1] ? 'glass' : 'stone') : m < 3 || i % odd[0] === odd[1] ? 'stone' : 'glass');
  for (const [on, u, v] of [[a > 0, 0, a], [b < L, b, L]]) if (on) glazed(u, v, foot);
  for (let i = 0; i < m; ) { // neighbours of one kind go together
    const t = kind(i); let j = i + 1; while (j < m && kind(j) === t) j++; const u0 = a + i * c, u1 = a + j * c;
    if (t === 'glass') glazed(u0, u1, foot); else for (let f = 0; f < N; f++) { const y = foot + f * H, holes = []; for (let q = i; q < j && !tiny; q++) { const mid = a + (q + 0.5) * c; if (st.win === 'trio') holes.push([mid - 1.75, mid - 0.75], [mid - 0.5, mid + 0.5], [mid + 0.75, mid + 1.75]); else if (st.win === 'wide') holes.push([mid - 1.5, mid + 1.5]); else if (stone && (q * 5 + f * 3 + seed) % 11 === 0) holes.push([mid - 1.35, mid + 1.35]); else holes.push([mid - 1.5, mid - 0.3], [mid + 0.3, mid + 1.5]); } floor(u0, u1, y, y + H, holes, y + 0.85, y + 2.95); }
    i = j;
  }
  // below: floors down to the ground, as far as the hill leaves room, a foot of grey stone, doors and vents
  const M = tiny ? 1 : Math.max(2, Math.round(L / 5.2)), way = st.gate ?? [6, (2 + 6 - (seed % 3)) % 6], C = L / M, HL = 3.7, F = Math.ceil((foot - under) / HL); let doors = 0; const gate = new Map(); for (let i = 1; i < M - 1; i++) if (i % way[0] === way[1] && Math.abs(G((i + 0.15) * C) - G((i + 0.85) * C)) < 0.6 && foot - G((i + 0.5) * C) > 3.6) gate.set(i, doors++ % 3);
  for (let f = 1; f <= F; f++) { const y = foot - f * HL, holes = []; for (let i = 0; i < M && !tiny; i++) { const g = Math.max(G(i * C), G((i + 1) * C)), mid = (i + 0.5) * C; if (gate.has(i) && y < g + 3.4) continue; if (y + 0.9 > g + 1.3) holes.push([mid - 1.5, mid - 0.3], [mid + 0.3, mid + 1.5]); else if (y + 2.3 > g + 2.2 && y + 2.3 > g + 1) box('slats', mid, 2.2, y + 2.35, 0.7, 0.03, 0.08, '#b9b2a6'); } floor(0, L, Math.max(under, y), y + HL, y > under ? holes : [], y + 0.9, y + 2.9); if (y <= under) break; }
  box('stoneA', L / 2, L, foot - 0.16, 0.3, 0.06, 0.3, PALE);
  for (let i = 0; i < M; i++) { const u = i * C, v = u + C, A = at(u, 0.07), B = at(v, 0.07), g0 = G(u), g1 = G(v), y = 0.75; k.quad('stoneB', [B[0], g1 - 1, B[1]], [A[0], g0 - 1, A[1]], [A[0], g0 + y, A[1]], [B[0], g1 + y, B[1]], '#a39c90', [[v / 2.6, 0], [u / 2.6, 0], [u / 2.6, 0.67], [v / 2.6, 0.67]]); const E = at(u, -0.02), Q = at(v, -0.02); k.quad('stoneB', [B[0], g1 + y, B[1]], [A[0], g0 + y, A[1]], [E[0], g0 + y, E[1]], [Q[0], g1 + y, Q[1]], '#a39c90', null, [Math.sin(yaw) * 0.8, 0.6, Math.cos(yaw) * 0.8]); }
  for (const [i, t] of gate) { const u = (i + 0.5) * C, g = G(u) + 0.12, w = t === 1 ? 3.6 : 2.2, h = t === 1 ? 3 : 2.5; for (const s of [-1, 1]) box('stoneA', u + s * (w / 2 + 0.2), 0.4, g - 0.8, h + 0.8, 0.16, 0.42, PALE); box('stoneA', u, w + 0.8, g + h, 0.4, 0.16, 0.42, PALE); box('stoneB', u, w, g - 0.8, 0.82, 0.12, 0.34, '#8d877d');
    if (t === 1) box('slats', u, w, g, h, 0.1, 0.06, '#c4c8c8'); else { box('dark', u, w, g, h, 0.08, 0.06, '#2d3235'); for (const s of [-1, 1]) { k.wall('pane', at(u + s * w / 4 - w / 4 + 0.07, 0.125), at(u + s * w / 4 + w / 4 - 0.07, 0.125), g + 0.12, g + h - 0.1, '#fff', look(r)); box('metal', u + s * 0.12, 0.03, g + 0.9, 0.5, 0.17, 0.04, '#d5d9da'); } box('metal', u, w + 1.2, g + h + 0.42, 0.1, 0.8, 1.5, STEEL); }
    box('glow', u + (w / 2 + 0.75), 0.16, g + 2.1, 0.26, 0.12, 0.1, '#ffe2ae'); }
  // the edge of the roof
  box(stone ? 'stoneA' : 'metal', L / 2, L + 0.1, top - 0.6, 0.7, 0.02, 0.5, stone ? PALE : '#cfd4d5');
}

/* ---------- the roof ---------- */
// terrace, glass floor set back from the edge with a thin roof over it, machines. Tells the game about the second height
export function crown({ geo, k, o, type, top, low, seed }) {
  const st = STYLE[o.id] ?? {}, r = luck(seed + 77), ring = [], p = o.p; for (let a = 0; a < p.length; a += 2) ring.push([p[a], p[a + 1]]);
  const far = (i) => { const a = ring[(i + ring.length) % ring.length], b = ring[(i + 1 + ring.length) % ring.length]; return Math.hypot(b[0] - a[0], b[1] - a[1]); }, out = ring.filter((_, i) => !(far(i - 1) < 6 && far(i) < 12) && !(far(i) < 6 && far(i - 1) < 12)) /* without small stair towers that stick out */, deck = top - 0.5, y1 = deck + 3.5, up = y1 + 0.3;
  lid(k, 'roofing', ring, deck, '#d9d6cf');
  // u along the longest wall, v into the house
  let e = [0]; round(out, (a, b, L, tx, tz) => { if (L > e[0]) e = [L, a, tx, tz]; }); const [, O, tx, tz] = e, yaw = Math.atan2(-tz, tx), P = (u, v) => [O[0] + tx * u - tz * v, O[1] + tz * u + tx * v], U = (q) => (q[0] - O[0]) * tx + (q[1] - O[1]) * tz, V = (q) => (q[1] - O[1]) * tx - (q[0] - O[0]) * tz;
  const box = (m, w, h, d, u, v, y, col, tilt = 0) => { const [x, z] = P(u, v); k.box(m, w, h, d, x, y, z, col, yaw, tilt); }, bar = (m, a, b, R, col, n = 5) => { const A = P(a[0], a[1]), B = P(b[0], b[1]); k.bar(m, [A[0], a[2], A[1]], [B[0], b[2], B[1]], R, col, n); }, geo_ = (m, g, u, v, y, col) => { const [x, z] = P(u, v); k.geo(m, g, col, x, y, z, yaw); };
  const wide = (Q, u) => { let lo = 1e9, hi = -1e9; Q.forEach((a, i) => { const b = Q[(i + 1) % Q.length], s = U(a), t = U(b); if ((s - u) * (t - u) <= 0 && Math.abs(s - t) > 1e-6) { const v = V(a) + ((V(b) - V(a)) * (u - s)) / (t - s); lo = Math.min(lo, v); hi = Math.max(hi, v); } }); return [lo, hi]; };
  // a rail above the low wall
  round(inset(ring, 0.12), (a, b, L, x, z) => { k.bar('metal', [a[0], top + 0.62, a[1]], [b[0], top + 0.62, b[1]], 0.035, '#c3c9cb', 5); if (!low) for (let u = 0; u < L; u += 2.4) k.box('metal', 0.05, 0.55, 0.05, a[0] + x * u, top + 0.08, a[1] + z * u, '#c3c9cb', Math.atan2(-z, x)); });
  const inn = inset(out, 3.5), us = inn.map(U), a0 = Math.min(...us), a1 = Math.max(...us), len = a1 - a0, mid = a0 + len * (0.4 + r() * 0.2), gap = 4.5, parts = st.parts ? st.parts.map(([s, t]) => [a0 + s * len, a0 + t * len]) : len > 45 ? [[a0, mid - gap], [mid + gap, a1]] : [[a0, a1]];
  const plant = (u, v, w = 1.6, d = 0.8) => { box('stoneB', w, 0.55, d, u, v, deck, '#a7a197'); box('leaf', w - 0.14, 0.35 + r() * 0.5, d - 0.14, u, v, deck + 0.5, '#cfe0b8'); };
  for (const [s, t] of parts) {
    const Q = cut(cut(inn, (q) => U(q) - s), (q) => t - U(q)), roof = inset(Q, -1.25); let c = 0;
    round(Q, (a, b, L, x, z) => { const n = Math.max(1, Math.round(L / 2.1)), w = L / n, at = (u) => [a[0] + x * u, a[1] + z * u], q = Math.atan2(-z, x); k.wall('white', a, b, y1 - 0.35, y1, '#d9dcda'); k.wall('dark', a, b, deck, deck + 0.18, DARK); for (let i = 0; i < n; i++, c++) { if (c % 9 === 6 || (n > 3 && (i === 0 || i === n - 1) && c % 2)) k.wall('stoneA', at(i * w), at((i + 1) * w), deck + 0.18, y1 - 0.35, PALE); else k.wall('pane', at(i * w), at((i + 1) * w), deck + 0.18, y1 - 0.35, '#fff', look(r)); const m = at(i * w); k.box('casing', 0.09, 3.3, 0.14, m[0], deck, m[1], '#7f878b', q); } });
    lid(k, 'roofing', roof, up, '#efeeea'); lid(k, 'white', roof, y1, '#d4d2cb', false); lid(k, 'white', roof, up - 0.03, '#d4d2cb', false); /* hidden inside the roof: with the underside alone a strip of sun got in where the glass ends */ round(roof, (a, b) => { k.wall('metal', a, b, y1, up + 0.16, '#d3d7d7'); }); round([...inset(roof, 0.16)].reverse(), (a, b) => k.wall('metal', a, b, up, up + 0.16, '#b9bebf')); { const I = inset(roof, 0.16); roof.forEach((a, i) => { const j = (i + 1) % roof.length, b = roof[j]; k.quad('metal', [a[0], up + 0.16, a[1]], [I[i][0], up + 0.16, I[i][1]], [I[j][0], up + 0.16, I[j][1]], [b[0], up + 0.16, b[1]], '#d3d7d7', null, [0, 1, 0]); }); }
    // the second height: geo.inside() answers with the first outline it finds, so this one goes in front of the house
    const f = geo.block(roof.flat()); Object.assign(f, { id: `${o.id}-top-${Math.round(s)}`, y: o.y, top: up, floors: 1 }); for (const l of geo.bh.values()) { const i = l.indexOf(f); if (i > 0) { l.splice(i, 1); l.unshift(f); } }
    // machines, from one end to the other
    let u = s + 3 + r() * 2; const kinds = ['stairs', 'cool', 'solar', 'small', 'solar', 'cool', 'small'], j0 = Math.floor(r() * 7);
    for (let j = 0; u < t - 5 && j < 12; j++) {
      const kind = st.kinds ? st.kinds[(j + parts.findIndex((q) => q[0] === s) * 2) % st.kinds.length] : j === 0 ? 'stairs' : kinds[(j + j0) % 7], [lo, hi] = wide(Q, u + 3), v0 = (lo + hi) / 2, dep = hi - lo; if (!(dep > 6)) { u += 4; continue; }
      if (kind === 'stairs') { const v = v0 + (r() - 0.5) * 3; box('roofing', 4.6, 2.7, 3, u + 2.3, v, up, '#f3eee2'); box('metal', 0.06, 2.2, 1.15, u + 4.6, v, up, '#aeb5b8'); box('metal', 0.14, 0.04, 0.14, u + 4.68, v + 0.32, up + 1.05, '#d9dcdc'); box('metal', 4.9, 0.14, 3.3, u + 2.3, v, up + 2.7, '#c9cdcd'); box('dark', 0.08, 2.05, 0.95, u + 4.61, v, up + 0.05, '#5b6468'); box('glow', 0.1, 0.12, 0.3, u + 4.66, v, up + 2.25, '#ffe2ae'); u += 7 + r() * 2; }
      else if (kind === 'cool') { const w = 8.4, d = Math.min(5.2, dep - 3), v = v0 + (r() - 0.5) * (dep - d - 1.5), h = 1.9; for (const g of [-1, 1]) { box('slats', w, h, 0.08, u + w / 2, v + (g * d) / 2, up + 0.15, '#dfe2e1'); box('slats', 0.08, h, d, u + w / 2 + (g * w) / 2, v, up + 0.15, '#dfe2e1'); for (const q of [-1, 1]) box('metal', 0.1, h + 0.2, 0.1, u + w / 2 + (g * w) / 2, v + (q * d) / 2, up, '#9aa1a4'); }
        for (const g of [0, 1]) { const x = u + 2.3 + g * 3.8; box('casing', 3, 1.35, 1.9, x, v, up + 0.25, '#d6d8d4'); box('dark', 2.8, 0.25, 1.7, x, v, up, '#4a4f52'); for (const q of [-0.7, 0.7]) { geo_('dark', new T.CylinderGeometry(0.56, 0.56, 0.12, low ? 8 : 14), x + q, v, up + 1.66, '#353a3d'); geo_('metal', new T.CylinderGeometry(0.14, 0.14, 0.16, 6), x + q, v, up + 1.67, '#9aa1a4'); } } u += w + 1.6 + r() * 2; }
      else if (kind === 'solar') { const n = Math.min(7, Math.floor((t - u - 3) / 1.2)), sgn = tx > 0 ? 1 : -1, rows_ = Math.floor((dep - 1) / 2.7); if (n < 3) { u += 3; continue; } for (let R = 0; R < rows_; R++) { const v = v0 + (R - (rows_ - 1) / 2) * 2.7; for (let i = 0; i < n; i++) { const x0 = u + i * 1.18, c4 = [[x0, v + sgn * 0.8, 0.28], [x0 + 1.12, v + sgn * 0.8, 0.28], [x0 + 1.12, v - sgn * 0.8, 1.05], [x0, v - sgn * 0.8, 1.05]].map(([q, w, y]) => { const [X, Z] = P(q, w); return [X, up + y, Z]; }); if (sgn < 0) c4.reverse(); k.quad('solar', ...c4, '#fff', [[0, 0], [1, 0], [1, 1], [0, 1]]); } for (const q of [0.1, n * 1.18 - 0.16]) { bar('metal', [u + q, v - sgn * 0.75, up], [u + q, v - sgn * 0.75, up + 1], 0.03, '#a7adaf', 4); bar('metal', [u + q, v + sgn * 0.75, up], [u + q, v + sgn * 0.75, up + 0.27], 0.03, '#a7adaf', 4); } } u += n * 1.18 + 1.8 + r(); }
      else { const v = v0 + (r() < 0.5 ? -1 : 1) * dep * 0.24, n = low ? 2 : 4; for (let i = 0; i < n; i++) { const x = u + i * 1.35; box('casing', 0.95, 0.78, 0.36, x, v, up + 0.22, '#e4e5e0'); box('dark', 0.62, 0.62, 0.03, x - 0.1, v + 0.19, up + 0.3, '#3a3f42'); box('dark', 0.8, 0.22, 0.3, x, v, up, '#6a6f71'); } const w = 2 * v0 - v; box('metal', 5.4, 0.5, 0.55, u + 2.2, w, up + 0.35, '#bfc4c5'); box('metal', 0.55, 0.85, 0.55, u + 4.9, w, up, '#bfc4c5'); for (const q of [0.4, 2.8]) box('dark', 0.1, 0.35, 0.7, u + q, w, up, '#6a6f71'); if (!low) for (const q of [0, 1.1]) { geo_('metal', new T.CylinderGeometry(0.13, 0.13, 0.9, 7), u + q, v0, up + 0.45, '#b4b9ba'); geo_('metal', new T.ConeGeometry(0.26, 0.2, 7), u + q, v0, up + 1.0, '#9da3a5'); } u += 6.8 + r() * 2; }
    }
    if (!low) for (const q of [0.55, 0.85]) { const n = Math.floor((t - s) / 12); for (let i = 0; i < n; i++) { const A = s + 2 + i * 12, B = Math.min(t - 2, A + 12), va = wide(Q, A)[1] - q, vb = wide(Q, B)[1] - q; if (Number.isFinite(va + vb) && Math.abs(va) < 1e3 && Math.abs(vb) < 1e3) { bar('metal', [A, va, up + 0.22], [B, vb, up + 0.22], 0.06, q > 0.7 ? '#8f8a82' : '#c9cdcd'); box('stoneB', 0.2, 0.18, 0.7, A + 0.4, va, up, '#8d877d'); } } }
  }
  // between the two glass parts: a pergola with benches and green
  if (parts.length > 1 || st.arbour) { const mid_ = mid; { const mid = st.arbour ? a0 + st.arbour * len : mid_, [lo, hi] = wide(inn, mid), v = (lo + hi) / 2, w = 5.4, d = Math.min(8, hi - lo - 1); for (const g of [-1, 1]) for (const q of [-1, 1]) box('metal', 0.14, 2.7, 0.14, mid + (g * w) / 2, v + (q * d) / 2, deck, '#d3d7d7'); for (const g of [-1, 1]) box('metal', 0.14, 0.2, d + 0.6, mid + (g * w) / 2, v, deck + 2.7, '#d3d7d7'); const n = low ? 8 : 16; for (let i = 0; i <= n; i++) box('wood', w + 0.8, 0.1, 0.12, mid, v - d / 2 + (i * d) / n, deck + 2.9, '#a9825a'); for (const q of [-1, 1]) { box('wood', 2.4, 0.08, 0.5, mid, v + q * 1.6, deck + 0.42, '#8a5d38'); box('stoneB', 2, 0.42, 0.36, mid, v + q * 1.6, deck, '#8e8a84'); plant(mid - 1.9, v + q * (d / 2 - 0.6), 1.3, 0.9); plant(mid + 1.9, v + q * (d / 2 - 0.6), 1.3, 0.9); } } }
  // boxes with green along the back of the terrace, not in an even row
  for (let u = a0 + 4; u < a1 - 4; u += st.green ? st.green * (0.7 + r() * 0.9) : 5 + r() * 9) plant(u, wide(out, u)[0] + 1.15 + 0.0, 1.8 + r() * 1.6, 0.8);
  return up;
}
