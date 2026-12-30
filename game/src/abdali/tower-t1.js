// Tower T1 of Abdali: round, with a sail-shaped top (high in the east, low in the west), pale upright fins and a deep groove that looks west.
// It draws itself in three versions. The outline, the top and the main colours are the same in all of them.
import * as T from 'three';
import { canvas, night } from './make.js';

const X = -2314.5, Z = -1665.5, H = 188, TAU = Math.PI * 2;
const GLASS = 19.3, FIN = 20, EDGE = 19.75; // metres from the middle: the glass, the front of the fins, and the one smooth wall that stands for both from far away
const FOOT = 12, BODY = 20, FLOOR = 3.6, CORE = 12.6, BASE = 18.75; // top of the stone base, where the glass body starts, one storey, the dark glass between the columns, the stone base
const LIP = 6.25, END = 2.2, DEEP = 9, BAYS = 53, DOOR = 0.5; // groove: half its width outside and at the end, its depth. DOOR: the entrance looks to the start of the Boulevard (angle from the east to the south)
const PALE = '#cdc8bd', JOINT = '#b9b4a9', BRONZE = '#6b625a', STONE = '#d6cfc3', SILL = '#e2ddd3', LINE = '#2b3337';
const LAMPS = 1024; // the glass columns with a number above this one show fins in the picture (middle version)

// height of the top at x metres east of the middle: a sail
const rim = (x) => H - 24 * ((1 - Math.max(-1, Math.min(1, x / 19.8))) / 2) ** 1.6;
const at = (R, a) => [Math.cos(a) * R, Math.sin(a) * R]; // a goes from east over south, west and north, like the outlines of the map
const luck = (seed) => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

/* ---------- the shape ---------- */
// the outline of the body around the middle, with the groove cut in. Each piece: from, to, normal at both ends, kind (body, wall, end) and how far into the groove (0 to 1)
function ring(R, bays, steps) {
  const o = [], a = Math.asin(LIP / R), a0 = Math.PI + a, da = (TAU - 2 * a) / bays, lip = -Math.cos(a) * R;
  // the walls of the groove: first they look west, then they turn round towards the groove
  const G = (t, s) => { const f = (t * Math.PI) / 2, n = [-Math.cos(f) / DEEP, (-s * Math.sin(f)) / (LIP - END)], l = Math.hypot(...n); return { p: [lip + DEEP * (1 - Math.cos(f)), s * (END + (LIP - END) * (1 - Math.sin(f)))], n: [n[0] / l, n[1] / l] }; };
  const wall = (i, s) => { const p = G(i / steps, s), q = G((i + 1) / steps, s); return s > 0 ? { p: p.p, q: q.p, n: p.n, m: q.n, kind: 'wall', t: (i + 0.5) / steps } : { p: q.p, q: p.p, n: q.n, m: p.n, kind: 'wall', t: (i + 0.5) / steps }; };
  for (let i = 0; i < bays; i++) { const u = a0 + i * da, v = u + da; o.push({ p: at(R, u), q: at(R, v), n: at(1, u), m: at(1, v), kind: 'body', t: 0 }); }
  for (let i = 0; i < steps; i++) o.push(wall(i, 1));
  o.push({ p: [lip + DEEP, END], q: [lip + DEEP, -END], n: [-1, 0], m: [-1, 0], kind: 'end', t: 1 });
  for (let i = steps - 1; i >= 0; i--) o.push(wall(i, -1));
  return o;
}
// a flat or sloping sheet over the inside of the ring, in strips from west to east. Only x decides the height, so the strips fit the ring exactly
function sheet(k, m, P, y, col, up, cuts = []) {
  const xs = [...new Set([...P.map((q) => q[0]), ...cuts].map((x) => Math.round(x * 1000) / 1000))].sort((a, b) => a - b), n = P.length;
  for (let i = 0; i + 1 < xs.length; i++) {
    const a = xs[i], b = xs[i + 1], c = (a + b) / 2; if (b - a < 0.004) continue; const hit = [];
    for (let j = 0; j < n; j++) { const p = P[j], q = P[(j + 1) % n]; if ((p[0] - c) * (q[0] - c) < 0) { const z = (x) => p[1] + ((q[1] - p[1]) * (Math.max(Math.min(p[0], q[0]), Math.min(Math.max(p[0], q[0]), x)) - p[0])) / (q[0] - p[0]); hit.push([z(c), z(a), z(b)]); } }
    hit.sort((u, v) => u[0] - v[0]);
    for (let j = 0; j + 1 < hit.length; j += 2) { const [, a0, b0] = hit[j], [, a1, b1] = hit[j + 1], q = [[X + a, y(a), Z + a1], [X + b, y(b), Z + b1], [X + b, y(b), Z + b0], [X + a, y(a), Z + a0]], s = (y(b) - y(a)) / (b - a), l = Math.hypot(s, 1); if (!up) q.reverse(); k.quad(m, ...q, col(c), q.map((w) => [w[0], w[2]]), up ? [-s / l, 1 / l, 0] : [s / l, -1 / l, 0]); }
  }
}
// an upright piece of wall whose top may slope. uv: [left, right, metres of zero]
const pane = (k, m, e, y0, y1, col, uv, out = 0) => {
  const p = [X + e.p[0] + e.n[0] * out, Z + e.p[1] + e.n[1] * out], q = [X + e.q[0] + e.m[0] * out, Z + e.q[1] + e.m[1] * out], f = (y, w) => (typeof y === 'function' ? y(w[0]) : y), a = f(y0, e.p), b = f(y0, e.q), c = f(y1, e.p), d = f(y1, e.q), V = uv && uv[2] !== undefined ? (y) => (y - uv[2]) / FLOOR / 8 : (y) => y, L = Math.hypot(e.q[0] - e.p[0], e.q[1] - e.p[1]), [u, v] = uv ?? [0, L];
  k.quad(m, [q[0], b, q[1]], [p[0], a, p[1]], [p[0], c, p[1]], [q[0], d, q[1]], col, [[v, V(b)], [u, V(a)], [u, V(c)], [v, V(d)]], [[e.m[0], 0, e.m[1]], [e.n[0], 0, e.n[1]], [e.n[0], 0, e.n[1]], [e.m[0], 0, e.m[1]]]);
};
const circle = (R, n, turn = 0) => Array.from({ length: n }, (_, i) => { const u = turn + (i / n) * TAU, v = turn + ((i + 1) / n) * TAU; return { p: at(R, u), q: at(R, v), n: at(1, u), m: at(1, v), a: (u + v) / 2 }; });

/* ---------- the glass ---------- */
// one picture: 8 columns of 2.1 m and 8 floors. The last column is the light glass at the end of the groove, with its dark bars
function glass() {
  const r = luck(1880);
  const map = canvas(1024, 1024, (g, W) => {
    const c = W / 8; for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
      const x = i * c, y = j * c, v = r(), s = g.createLinearGradient(0, y, 0, y + c);
      if (i === 7) { s.addColorStop(0, '#8fb0b8'); s.addColorStop(1, '#a9c3c6'); g.fillStyle = s; g.fillRect(x, y, c, c); g.fillStyle = '#262d31'; g.fillRect(x, y + c * 0.66, c, c * 0.34); g.fillRect(x, y, 3, c); g.fillRect(x + c - 3, y, 3, c); continue; }
      s.addColorStop(0, v > 0.6 ? '#3f6d7b' : '#365f6e'); s.addColorStop(0.6, v > 0.6 ? '#6795a0' : '#547f8c'); s.addColorStop(1, '#446f7c'); g.fillStyle = s; g.fillRect(x, y, c, c);
      const w = r(); if (w < 0.5) for (const [a, b] of w < 0.18 ? [[0, 1]] : w < 0.34 ? [[0, 0.3], [0.7, 1]] : [[0.52, 1]]) { g.fillStyle = 'rgba(178,200,196,.42)'; g.fillRect(x + a * c, y + 8, (b - a) * c, c - 18); g.fillStyle = 'rgba(70,96,100,.22)'; for (let q = a * c + 4; q < b * c - 2; q += 9) g.fillRect(x + q, y + 8, 3, c - 18); } // curtains
      g.fillStyle = 'rgba(16,26,32,.4)'; g.fillRect(x, y, c, 7); g.fillStyle = 'rgba(28,38,43,.75)'; g.fillRect(x + c / 2 - 1.5, y, 3, c); g.fillStyle = LINE; g.fillRect(x, y + c - 12, c, 12);
    }
  });
  const m = new T.MeshStandardMaterial({ vertexColors: true, map, roughness: 0.12, metalness: 0.42 });
  m.onBeforeCompile = (s) => {
    s.uniforms.nightN = night;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vT1;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvT1=uv*8.;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float nightN;varying vec2 vT1;\nvoid main() {')
      // the fins in the picture: the more you look along the wall, the more of the glass they hide
      .replace('#include <color_fragment>', `#include <color_fragment>
float fin=0.;if(vT1.x>${LAMPS}.){vec3 U=(viewMatrix*vec4(0.,1.,0.,0.)).xyz,E=normalize(vViewPosition);E=normalize(E-U*dot(E,U)+1e-5);float c=max(abs(dot(normalize(vNormal),E)),.05),w=clamp((.22+.7*sqrt(1.-c*c)/c)/2.1,0.,.92),x=abs(fract(vT1.x)-.5)*2.,f=fwidth(vT1.x)*2.;fin=mix(smoothstep(1.-w-f,1.-w+f,x),w,smoothstep(.35,1.,f));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.61,.578,.509),fin);}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.55,fin);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,.35,fin);')
      .replace('#include <opaque_fragment>', `if(nightN>0.){vec2 q=floor(vec2(mod(vT1.x,${LAMPS}.),vT1.y));float h=fract(sin(dot(q,vec2(12.98,78.2)))*43758.5);outgoingLight+=(mix(vec3(dot(diffuseColor.rgb,vec3(.33))),diffuseColor.rgb,.25)+.04)*vec3(1.95,1.3,.7)*nightN*step(.72,h)*(.35+h)*(1.-fin);}\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'abt1glass';
  return m;
}

/* ---------- building ---------- */
function build({ k, level, low, ground }) {
  const near = level === 'near', far = level === 'far', r = luck(2314), R = near ? GLASS : EDGE;
  const body = ring(R, far ? 24 : BAYS, far ? 3 : near && !low ? 10 : 5), P = body.map((e) => e.p), roof = (x) => rim(x) - 1;
  // which column of the picture each piece shows. The same in near and middle, so the same rooms are lit
  const cols = body.map((e) => (e.kind === 'end' ? 7 + 8 * Math.floor(r() * 30) : Math.floor(r() * 30) * 8 + Math.floor(r() * 7)));
  const dim = (t) => (t < 0.25 ? '#e6eeee' : t < 0.45 ? '#8f9a9e' : '#4b5459'); // the groove gets darker further in
  body.forEach((e, i) => {
    if (far) return pane(k, 'tplain', e, BODY, rim, e.kind === 'body' ? '#6f8185' : e.kind === 'end' ? '#74898e' : e.t < 0.34 ? '#4b6169' : '#252d31');
    const c = cols[i] + (near || e.kind !== 'body' ? 0 : LAMPS);
    pane(k, 't1glass', e, BODY, near ? (x) => rim(x) - 0.5 : rim, e.kind === 'wall' ? dim(e.t) : '#fff', [c / 8, (c + 1) / 8, BODY]);
  });
  // the roof: a slope under the edge, light sheets with dark slots between them
  const cuts = []; if (!far) for (let x = -18; x < 19; x += 3) cuts.push(x, x + 0.7);
  sheet(k, far ? 'tplain' : 'tmetal', P, roof, (x) => (far ? '#7f8583' : ((x + 18) % 3 + 3) % 3 < 0.7 ? '#4a5255' : '#969c9a'), true, cuts);
  sheet(k, far ? 'tplain' : 'tdark', P, () => BODY, () => '#565c5d', false); // what you see from below, between the columns
  // under the body: dark glass, columns, stone
  for (const e of circle(CORE, far ? 12 : 24)) { if (far) pane(k, 'tplain', e, FOOT, BODY + 0.05, '#394347'); else { const c = Math.floor(r() * 30) * 8 + Math.floor(r() * 7); pane(k, 't1glass', e, FOOT, BODY + 0.05, '#7d888b', [c / 8, (c + 1) / 8, BODY]); } }
  const top = circle(CORE, 12).map((e) => e.p); sheet(k, far ? 'tplain' : 'tdark', top, () => BODY + 0.05, () => '#4a5051', true); // closes the core where the groove is open
  if (!far) { const n = 18, a = Math.asin(LIP / GLASS) + 0.06; for (let i = 0; i < n; i++) { const [x, z] = at(18.2, Math.PI + a + ((TAU - 2 * a) * i) / (n - 1)); k.bar('tmetal', [X + x, FOOT - 0.1, Z + z], [X + x, BODY + 0.1, Z + z], 0.55, '#bdb9b0', near ? (low ? 8 : 12) : 4); } }
  foot(k, level, low, ground, r);
  if (far) return;
  const s = 18.4, y = rim(s); // the red lamp on the high side
  k.box('beacon', near ? 0.5 : 0.9, near ? 0.6 : 0.9, near ? 0.5 : 0.9, X + s, y + 1.5, Z, '#ff2a1c');
  if (!near) return;
  k.bar('tmetal', [X + s, y - 1.1, Z], [X + s, y + 1.5, Z], 0.07, '#8b9092', 6);
  // the edge of the top: a bronze band, a cap and the inside down to the roof
  body.forEach((e) => {
    pane(k, 'tmetal', e, (x) => rim(x) - 0.56, rim, BRONZE, null, 0.05);
    const w = (q, n, d) => [X + q[0] + n[0] * d, rim(q[0]), Z + q[1] + n[1] * d], t = (n) => [n[0] * 0.6, 0.8, n[1] * 0.6];
    k.quad('tmetal', w(e.q, e.m, 0.05), w(e.p, e.n, 0.05), w(e.p, e.n, -0.3), w(e.q, e.m, -0.3), '#857b71', null, [t(e.m), t(e.n), t(e.n), t(e.m)]);
    const back = (n) => [-n[0], -n[1]], i = { p: [e.q[0] - e.m[0] * 0.3, e.q[1] - e.m[1] * 0.3], q: [e.p[0] - e.n[0] * 0.3, e.p[1] - e.n[1] * 0.3], n: back(e.m), m: back(e.n) };
    pane(k, 'tmetal', i, (x) => rim(x) - 1.35, rim, '#8d918f');
  });
  fins(k, body, low); if (!low) lines(k, body);
  // slats across the roof, one long bar for each side of the groove, and the two small cranes that hold the window cleaners
  for (let x = -16.5; x < 18.6; x += low ? 3 : 1.5) { const half = Math.sqrt((GLASS - 0.5) ** 2 - x * x), c = 1 - (x - body[BAYS].p[0]) / DEEP, g = c > -0.05 ? END + (LIP - END) * (1 - Math.sqrt(1 - Math.min(1, Math.max(0, c)) ** 2)) + 0.4 : 0, y = roof(x); for (const [a, b] of g ? [[-half, -g], [g, half]] : [[-half, half]]) if (b - a > 1) k.box('tmetal', 0.16, 0.34, b - a, X + x, y - 0.1, Z + (a + b) / 2, '#c4c8c5'); }
  for (const s of [-1, 1]) { const x = -10, z = s * 11, y = roof(x), B = (a, b, w) => k.bar('tmetal', [X + a[0], y + a[1], Z + a[2]], [X + b[0], y + b[1], Z + b[2]], w, BRONZE, 6); B([x, -0.6, z], [x, 2.4, z], 0.28); B([x, 2.3, z + s * 2.6], [x - 1.2, 3.3, z - s * 8.5], 0.17); k.box('tmetal', 1.1, 1.3, 1, X + x, y + 1.7, Z + z + s * 2.6, BRONZE); }
}
// pale upright fins. Their joints show as slightly darker pieces
function fins(k, body, low) {
  const face = (a, b, c, d, col, n) => k.quad('tmetal', d, c, b, a, col, null, n);
  const list = body.filter((e) => e.kind === 'body').map((e) => [e.p, e.n]), last = body[BAYS - 1]; list.push([last.q, last.m]);
  list.forEach(([p, n], i) => {
    const x = X + p[0], z = Z + p[1], t = [-n[1], n[0]], w = 0.2, d = FIN - GLASS, Y = rim(p[0]) + 0.35, V = (s, o, y) => [x + t[0] * w * s + n[0] * o, y, z + t[1] * w * s + n[1] * o], N = [n[0], 0, n[1]], step = low ? 1e3 : 4 * FLOOR;
    for (let a = BODY - 0.3, j = i % 2; a < Y - 0.01; j++) { let b = Math.min(Y, (j === i % 2 ? BODY + (i % 2 ? step / 2 : 0) : a) + step); if (Y - b < 3) b = Y; const c = !low && j % 2 ? JOINT : PALE;
      face(V(1, d, a), V(1, -0.05, a), V(1, -0.05, b), V(1, d, b), c, [t[0], 0, t[1]]); face(V(-1, -0.05, a), V(-1, d, a), V(-1, d, b), V(-1, -0.05, b), c, [-t[0], 0, -t[1]]);
      face(V(-1, d, a), V(1, d, a), V(1, d, b), V(-1, d, b), c, N); a = b; }
    face(V(-1, -0.05, BODY - 0.3), V(1, -0.05, BODY - 0.3), V(1, d, BODY - 0.3), V(-1, d, BODY - 0.3), JOINT, [0, -1, 0]);
    face(V(-1, d, Y), V(1, d, Y), V(1, -0.35, Y), V(-1, -0.35, Y), PALE, [n[0] * 0.6, 0.8, n[1] * 0.6]);
    face(V(1, -0.35, Y - 0.9), V(-1, -0.35, Y - 0.9), V(-1, -0.35, Y), V(1, -0.35, Y), PALE, [-n[0], 0, -n[1]]);
  });
}
// thin dark floor lines: a small ledge with a sloping top and an underside. In the groove only the bars of the ladder
function lines(k, body) {
  for (const e of body) {
    if (e.kind === 'wall') continue; const bar = e.kind === 'end', h = bar ? FLOOR * 0.34 : 0.32, d = bar ? 0.18 : 0.13, low_ = Math.min(rim(e.p[0]), rim(e.q[0])) - 0.6;
    for (let y = BODY; y + h < low_; y += FLOOR) {
      const v = (q, n, o, t) => [X + q[0] + n[0] * o, y + t, Z + q[1] + n[1] * o], c = bar ? '#2f373b' : LINE;
      if (bar) { k.quad('tdark', v(e.q, e.m, d, 0), v(e.p, e.n, d, 0), v(e.p, e.n, d, h), v(e.q, e.m, d, h), c); k.quad('tdark', v(e.q, e.m, d, h), v(e.p, e.n, d, h), v(e.p, e.n, 0, h), v(e.q, e.m, 0, h), c, null, [e.n[0] * 0.7, 0.7, e.n[1] * 0.7]); }
      else k.quad('tdark', v(e.q, e.m, d, 0), v(e.p, e.n, d, 0), v(e.p, e.n, 0, h), v(e.q, e.m, 0, h), c, null, [[e.m[0] * 0.93, 0.37, e.m[1] * 0.93], [e.n[0] * 0.93, 0.37, e.n[1] * 0.93], [e.n[0] * 0.93, 0.37, e.n[1] * 0.93], [e.m[0] * 0.93, 0.37, e.m[1] * 0.93]]);
      k.quad('tdark', v(e.p, e.n, d, 0), v(e.q, e.m, d, 0), v(e.q, e.m, -0.02, 0), v(e.p, e.n, -0.02, 0), c, null, [0, -1, 0]);
    }
  }
}
// the round stone base with tall windows, a terrace on it and the entrance
function foot(k, level, low, ground, r) {
  const near = level === 'near', far = level === 'far', deck = FOOT;
  if (far) { const C = circle(BASE, 16); for (const e of C) pane(k, 'tplain', e, -6, deck + 0.6, '#aaa398'); sheet(k, 'tplain', C.map((e) => e.p), () => deck + 0.6, () => '#a9a59c', true); return; }
  const n = 40, C = circle(BASE, n, DOOR - TAU / n / 2), gate = (i) => i <= 1 || i === n - 1, arc = (TAU * BASE) / n; // the entrance takes three pieces around the angle DOOR
  sheet(k, 'tstone', C.map((e) => e.p), () => deck, () => '#c6c0b5', true);
  const rows = [[2, 5.2], [6.6, 10.4]];
  if (!near) { C.forEach((e, i) => { let y = -6; const S = (a, b) => pane(k, 'tstone', e, a, b, STONE, [i * arc, (i + 1) * arc]); for (const [a, b] of rows) { S(y, a); const mid = (s) => [e.p[0] + (e.q[0] - e.p[0]) * s, e.p[1] + (e.q[1] - e.p[1]) * s], N = at(1, e.a), cut = (s, t) => ({ p: mid(s), q: mid(t), n: N, m: N }); pane(k, 'tstone', cut(0, 0.2), a, b, STONE); pane(k, 'tstone', cut(0.8, 1), a, b, STONE); pane(k, 'tdark', cut(0.2, 0.8), a, b, '#33434a'); y = b; } S(y, deck + 0.6); }); return; }
  // a point in the plan of the entrance or of one piece of wall: u metres to the side, d metres out from the wall
  const spot = (e) => { const N = at(1, e.a), t = [-N[1], N[0]], M = [(e.p[0] + e.q[0]) / 2, (e.p[1] + e.q[1]) / 2]; return { N, yaw: Math.atan2(N[0], N[1]), W: (u, d) => [X + M[0] + t[0] * u + N[0] * d, Z + M[1] + t[1] * u + N[1] * d] }; };
  const half = Math.hypot(C[0].q[0] - C[0].p[0], C[0].q[1] - C[0].p[1]) / 2, door = spot(C[0]);
  let g = -9; for (const u of [-4, -2, 0, 2, 4]) g = Math.max(g, ground(...door.W(u, 0.6)), ground(...door.W(u, -3))); g = Math.max(-5, Math.min(6, g)) + 0.12; const lid = g + 4.6; // the floor inside the entrance, and its ceiling
  C.forEach((e, i) => {
    const { W, yaw } = spot(e), u0 = i * arc, S = (a, b, y0, y1) => { if (y1 - y0 > 0.01) k.wall('tstone', W(a, 0), W(b, 0), y0, y1, STONE, [[u0 + b, y0], [u0 + a, y0], [u0 + a, y1], [u0 + b, y1]]); };
    const h = half, land = Math.max(ground(...W(-h, 0.4)), ground(...W(h, 0.4)));
    let y = gate(i) ? lid : -6;
    for (const [a, b] of rows) {
      if (a < y + 0.3 || a < land + 0.9) continue; S(-h, h, y, a); S(-h, -0.95, a, b); S(0.95, h, a, b); y = b; const D = -0.45, c = Math.floor(r() * 30) * 8 + Math.floor(r() * 7);
      k.wall('tstone', W(-0.95, 0), W(-0.95, D), a, b, '#b9b1a4'); k.wall('tstone', W(0.95, D), W(0.95, 0), a, b, '#b9b1a4'); const q = (u, d, y) => { const p = W(u, d); return [p[0], y, p[1]]; };
      k.quad('tstone', q(0.95, D, b), q(-0.95, D, b), q(-0.95, 0, b), q(0.95, 0, b), '#989085', null, [0, -1, 0]); k.wall('t1glass', W(-0.95, D), W(0.95, D), a, b, '#b9c4c6', [[(c + 1) / 8, a / 28.8], [c / 8, a / 28.8], [c / 8, b / 28.8], [(c + 1) / 8, b / 28.8]]);
      const o = W(0, -0.13); k.box('tstone', 2.1, 0.14, 0.66, o[0], a - 0.1, o[1], SILL, yaw);
    }
    S(-h, h, y, deck + 0.6);
    // the edge of the terrace
    const q = (w, d) => { const p = at(1, Math.atan2(w[1], w[0])); return [X + w[0] + p[0] * d, Z + w[1] + p[1] * d]; }, v = (p, y) => [p[0], y, p[1]], o = [q(e.p, 0.22), q(e.q, 0.22), q(e.p, -0.4), q(e.q, -0.4)], A = at(0.6, e.a);
    k.wall('tstone', o[0], o[1], deck + 0.2, deck + 0.65, SILL); k.quad('tstone', v(o[1], deck + 0.65), v(o[0], deck + 0.65), v(o[2], deck + 0.65), v(o[3], deck + 0.65), SILL, null, [A[0], 0.8, A[1]]); k.wall('tstone', o[3], o[2], deck, deck + 0.65, STONE);
    k.quad('tstone', v(o[0], deck + 0.2), v(o[1], deck + 0.2), v(q(e.q, 0), deck + 0.2), v(q(e.p, 0), deck + 0.2), '#989085', null, [0, -1, 0]);
    if (!low) { const a = q(e.p, -0.1), b = q(e.q, -0.1); k.bar('tmetal', v(a, deck + 1.25), v(b, deck + 1.25), 0.035, '#a9afb0', 5); k.box('tmetal', 0.05, 0.6, 0.05, a[0], deck + 0.65, a[1], '#a9afb0', yaw); }
  });
  /* the entrance: a room cut into the base, closed glass doors at its back, a thin roof over it */
  const { W, yaw } = door, a = C[n - 1].p, b = C[1].q, U = (w) => { const N = door.N, t = [-N[1], N[0]]; return w[0] * t[0] + w[1] * t[1]; }, w = U(b), D = -3.2, A = [X + a[0], Z + a[1]], B = [X + b[0], Z + b[1]], box = (m, ww, h, d, u, out, y, col) => { const p = W(u, out); k.box(m, ww, h, d, p[0], y, p[1], col, yaw); }, v = (p, y) => [p[0], y, p[1]], E = [a, C[0].p, C[0].q, b].map((p) => [X + p[0], Z + p[1]]);
  k.wall('tstone', A, W(-w, D), g - 0.1, lid, '#c4bcaf'); k.wall('tstone', W(w, D), B, g - 0.1, lid, '#c4bcaf');
  for (let i = 0; i < 3; i++) { const p = E[i], q = E[i + 1], s = -w + (i * 2 * w) / 3, t = s + (2 * w) / 3, y0 = W(s, D), y1 = W(t, D); k.quad('tstone', v(q, g), v(p, g), v(y0, g), v(y1, g), '#a8a297', null, [0, 1, 0]); k.quad('tplain', v(p, lid), v(q, lid), v(y1, lid), v(y0, lid), '#cfcac0', null, [0, -1, 0]); k.wall('tstone', p, q, -6, g, '#9b958a'); }
  const bays = 6, c = (2 * w) / bays; for (let i = 0; i < bays; i++) { const u = -w + i * c, two = i === 2 || i === 3, K = Math.floor(r() * 30) * 8 + Math.floor(r() * 7); k.wall('t1glass', W(u, D), W(u + c, D), g, lid, two ? '#d3dcdc' : '#a9b6b8', [[(K + 0.94) / 8, 0.012], [(K + 0.56) / 8, 0.012], [(K + 0.56) / 8, 0.12], [(K + 0.94) / 8, 0.12]]); box('tmetal', 0.09, lid - g, 0.14, u, D + 0.06, g, BRONZE); if (two) { box('tmetal', 0.05, 1.3, 0.06, i === 2 ? u + c - 0.16 : u + 0.16, D + 0.16, g + 0.55, '#d5d2c8'); box('tdark', c - 0.1, 0.2, 0.05, u + c / 2, D + 0.05, g, '#3a3f41'); } }
  box('tmetal', 2 * w, 0.14, 0.16, 0, D + 0.07, g + 2.6, BRONZE); box('tglow', 2 * c - 0.2, 0.08, 0.06, 0, D + 0.17, g + 2.5, '#ffdfae'); box('tdark', 2 * c + 0.2, 0.03, 1.5, 0, D + 1.1, g, '#4a4742');
  for (const s of [-1, 1]) { box('tglow', 1.6, 0.03, 0.16, s * w * 0.45, D + 1.7, lid - 0.03, '#ffe6bd'); box('tstone', 0.9, 0.6, 0.9, s * (w - 0.95), D + 1, g, '#b7b0a4'); }
  box('tmetal', 2 * w - 0.5, 0.2, 2.1, 0, -0.75, lid - 0.95, '#8d8378'); box('tplain', 2 * w - 0.8, 0.03, 1.8, 0, -0.75, lid - 0.98, '#dedad0'); // the canopy: it ends 30 cm outside the wall, still inside the outline
}

/* ---------- what the joiner reads ---------- */
const outline = [[-2294.8, -1662.4], [-2296.9, -1656.2], [-2300.9, -1651], [-2306.4, -1647.4], [-2312.9, -1645.8], [-2319.4, -1646.4], [-2325.3, -1649], [-2330, -1653.4], [-2333.1, -1659], [-2334.2, -1665.3], [-2333.2, -1671.7], [-2330.1, -1677.3], [-2325.5, -1681.8], [-2319.6, -1684.4], [-2313.2, -1685.1], [-2306.9, -1683.7], [-2301.3, -1680.3], [-2297.1, -1675.2], [-2294.9, -1669]];
// strips of the outline, cut where the roof has come down by another 2.4 m. The high one in the east first
const tops = (() => {
  const half = (P, x, s) => { const o = []; P.forEach((a, i) => { const b = P[(i + 1) % P.length], u = (a[0] - x) * s, v = (b[0] - x) * s; if (u >= 0) o.push(a); if (u >= 0 !== v >= 0) { const t = u / (u - v); o.push([x, a[1] + (b[1] - a[1]) * t]); } }); return o; };
  const n = 10, cut = Array.from({ length: n + 1 }, (_, i) => X + 19.8 * (1 - 2 * (i / n) ** (1 / 1.6))); cut[0] += 1; cut[n] -= 1;
  return Array.from({ length: n }, (_, i) => ({ p: half(half(outline, cut[i], -1), cut[i + 1], 1).flat(), top: Math.round((rim(cut[i] - X) - 0.8) * 100) / 100 })); // 20 cm over the roof sheet: the slats
})();

export const TOWERS_T1 = [{ id: '-1927442021', name: 'T1', h: H, outline, tops, materials: () => ({ t1glass: glass() }), build }];
