// The car park on basement two: how it looks, the parked cars, the bank machine. Where things stand: carpark-plan.js. The words: content/abdali.json, "carpark".
// Like the arcade it has its own light: every corner is lit once by the long lamps you can see, so it costs a phone nothing. The shine of the lamps on cars and floor is made in the shader.
import * as T from 'three';
import { Make, canvas } from './make.js';
import { tint } from '../city/cars.js';
import content from '../../content/abdali.json';
import { BOX, HIGH, ROWS, BAY, LANES, ZEBRA, ZONES, COLUMN, COLUMNS, LOBBY, RAMP, MACHINE, BIN, LIFT2, LIFT_R, CARS, B2 } from './carpark-plan.js';

const WORDS = content.carpark, GREY = '#a3a5a4', PALE = '#c6c5c0', DARK = '#2a2d30', WHITE = '#e9e7e0', STEEL = '#9aa0a3', TUBE = 2.72, STEP = 7.5, FIRST = 23.25; // the lamps hang every 7.5 m, in the middle between two columns
let seed = 41; const luck = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const lin = (c) => { const q = new T.Color(c); return [q.r, q.g, q.b]; };

/* ---------- writing: one picture ---------- */
const CELL = { b2: [0, 480, 256, 256], lifts: [256, 480, 512, 96], closed: [256, 576, 512, 96], bank: [256, 672, 256, 64], screen: [512, 672, 256, 192], slow: [768, 480, 192, 192] };
COLUMNS.forEach((c, i) => (CELL[c.name] = [(i % 8) * 128, Math.floor(i / 8) * 96, 128, 96]));
function atlas() {
  const t = canvas(1024, 1024, (g, W) => {
    const at = (k, back, f) => { const [x, y, w, h] = CELL[k]; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); g.fillStyle = back; g.fillRect(0, 0, w, h); f(w, h); g.restore(); };
    const say = (s, x, y, size, c = '#fff', max = 400) => { g.fillStyle = c; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${size}px Tajawal, sans-serif`; g.fillText(s, x, y, max); };
    g.fillStyle = '#888'; g.fillRect(0, 0, W, W);
    for (const c of COLUMNS) at(c.name, ZONES[c.zone].color, (w, h) => say(c.name, w / 2, h / 2 + 5, 74, '#f6f3ea', 118));
    at('b2', '#22353b', (w, h) => { say('B2', w / 2, 112, 150, '#f6f3ea', 230); say(WORDS.name.ar, w / 2, 214, 40, '#e0b65c', 230); });
    at('lifts', '#1f5f5d', (w, h) => { say(WORDS.lifts.ar, 330, h / 2 + 4, 52, '#fff', 200); say(WORDS.lifts.en, 150, h / 2 + 4, 40, '#fff', 180); g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(446, 18, 44, 60); g.fillStyle = '#fff'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(468, 48 + s * 22); g.lineTo(456, 48 + s * 6); g.lineTo(480, 48 + s * 6); g.fill(); } });
    at('closed', '#8e2f27', (w, h) => { say(WORDS.closed.ar, 380, h / 2 + 4, 46, '#fff', 230); say(WORDS.closed.en, 135, h / 2 + 4, 34, '#fff', 230); });
    at('bank', '#27466b', (w, h) => { say(WORDS.bank.ar, 184, h / 2 + 3, 34, '#fff', 130); say(WORDS.bank.en, 66, h / 2 + 3, 19, '#e8dcc0', 116); });
    at('screen', '#123a52', (w, h) => { say(WORDS.hello.ar, w / 2, 64, 46, '#fff', 220); say(WORDS.hello.en, w / 2, 112, 26, '#bfe3ea', 220); g.fillStyle = '#e0b65c'; g.fillRect(48, 144, 160, 26); say(WORDS.touch.en, w / 2, 158, 17, '#123a52', 150); });
    at('slow', '#888', (w) => { g.fillStyle = '#c23a2c'; g.beginPath(); g.arc(w / 2, w / 2, 92, 0, 7); g.fill(); g.fillStyle = '#f4f2ea'; g.beginPath(); g.arc(w / 2, w / 2, 70, 0, 7); g.fill(); say('10', w / 2, w / 2 + 8, 92, '#22262a', 120); });
  }); t.wrapS = t.wrapT = T.ClampToEdgeWrapping; return t;
}
// grey painted concrete with stains, thin cracks and tyre marks along the lanes
const concrete = () => canvas(1024, 1024, (g, W) => {
  g.fillStyle = '#b9bab7'; g.fillRect(0, 0, W, W);
  for (let i = 0; i < 90; i++) { const x = luck() * W, y = luck() * W, r = 30 + luck() * 130, d = luck() < 0.6; for (const [p, q] of [[0, 0], [W, 0], [-W, 0], [0, W], [0, -W]]) { const s = g.createRadialGradient(x + p, y + q, 2, x + p, y + q, r); s.addColorStop(0, d ? 'rgba(52,52,50,.1)' : 'rgba(236,236,230,.12)'); s.addColorStop(1, 'rgba(120,120,118,0)'); g.fillStyle = s; g.fillRect(x + p - r, y + q - r, r * 2, r * 2); } }
  for (let i = 0; i < 14000; i++) { g.fillStyle = luck() < 0.55 ? 'rgba(40,40,40,.09)' : 'rgba(255,255,255,.08)'; g.fillRect(luck() * W, luck() * W, 1 + luck() * 3, 1 + luck() * 2); }
  for (let i = 0; i < 9; i++) { const x = luck() * W, y = luck() * W, r = 5 + luck() * 16; g.fillStyle = 'rgba(28,26,24,.22)'; g.beginPath(); g.ellipse(x, y, r, r * 0.7, luck() * 3, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(50,50,50,.28)'; g.lineWidth = 1.4; for (let i = 0; i < 4; i++) { let x = luck() * W, y = luck() * W; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) g.lineTo((x += luck() * 46 - 12), (y += luck() * 40 - 14)); g.stroke(); }
});

/* ---------- light ---------- */
const ground = { value: 0 }; // the height of this floor, for the shaders
// how much of a long lamp you see in the direction r from the point p. soft: how rough the surface is
const SHINE = `uniform float pkY;varying vec3 vPk,vPkCam;
float pkLamps(vec3 p,vec3 r,float soft){if(r.y<.03)return 0.;float t=(pkY+${TUBE.toFixed(2)}-p.y)/r.y;if(t<0.||t>40.)return 0.;vec2 q=p.xz+r.xz*t;float w=soft*t,s=0.;
${LANES.map((b) => `s=max(s,1.-smoothstep(.07,.11+w,abs(q.y-${b.toFixed(2)})));`).join('')}
float u=abs(fract((q.x-${FIRST.toFixed(2)})/${STEP.toFixed(1)}+.5)-.5)*${STEP.toFixed(1)};s*=1.-smoothstep(1.2,1.35+w,u);return s/(1.+w*3.)*exp(-t*.05);}
`;
const CAM = '{mat3 pkR=mat3(modelMatrix);vPkCam=(cameraPosition-modelMatrix[3].xyz)*pkR;}';
// a surface with its own light. gloss: how much of the lamps it mirrors
function own(m, gloss = 0, soft = 0.2) {
  m.onBeforeCompile = (s) => { s.uniforms.pkY = ground;
    s.vertexShader = 'attribute vec3 lit;varying vec3 vLit,vPk,vPkCam;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvLit=lit;vPk=position;${CAM}`);
    s.fragmentShader = 'varying vec3 vLit;\n' + SHINE + s.fragmentShader.replace('#include <opaque_fragment>', `outgoingLight=diffuseColor.rgb*vLit;\n${gloss ? `{vec3 v=normalize(vPk-vPkCam),r=vec3(v.x,abs(v.y),v.z);outgoingLight+=vec3(1.,.95,.86)*pkLamps(vPk,r,${soft.toFixed(2)})*(${gloss.toFixed(2)}+.5*pow(1.-abs(v.y),5.));}` : ''}\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'carpark' + gloss; return m;
}
function carPaint(carM) { // the car material of the city, with the light of this place in the place of sun and sky
  const m = carM.clone(); m.onBeforeCompile = (s, r) => { carM.onBeforeCompile.call(m, s, r); s.uniforms.pkY = ground;
    s.vertexShader = 'varying vec3 vPk,vPkCam,vPkN;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>\nvPk=(instanceMatrix*vec4(transformed,1.)).xyz;vPkN=mat3(instanceMatrix)*normal;${CAM}`);
    s.fragmentShader = 'varying vec3 vPkN;\n' + SHINE + s.fragmentShader.replace('#include <opaque_fragment>', `{vec3 n=normalize(vPkN),v=normalize(vPk-vPkCam),r=reflect(v,n);float up=.5+.5*n.y,fr=.05+.95*pow(1.-max(dot(-v,n),0.),5.),h=clamp((vPk.y-pkY)/1.1,0.,1.);
outgoingLight=diffuseColor.rgb*mix(vec3(.15,.155,.17),vec3(.74,.71,.65),up*up)*mix(.4,1.,h);if(vPart>1.5&&vPart<2.5)outgoingLight=vec3(.016,.02,.023);
if(vPart>.5&&!(vPart>8.5&&vPart<9.5))outgoingLight+=vec3(1.,.95,.86)*pkLamps(vPk,r,.04)*(.22+fr)+vec3(.12,.125,.13)*max(r.y,0.)*(.2+fr);}\n#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'carparkcar'; return m;
}
function* bake(geo, lamps, base, shade) {
  const P = geo.attributes.position.array, N = geo.attributes.normal.array, o = new Float32Array(P.length);
  for (let i = 0; i < P.length; i += 3) { if (i % 18000 === 0 && i) yield; const up = 0.78 + 0.22 * N[i + 1]; let r = base[0] * up, g = base[1] * up, b = base[2] * up;
    for (const l of lamps) { const x = l.p[0] - P[i], y = l.p[1] - P[i + 1], z = l.p[2] - P[i + 2], x1 = l.long ? Math.max(0, Math.abs(x) - 1.2) * Math.sign(x) : x, d2 = x1 * x1 + y * y + z * z; if (d2 > 130) continue; const d = Math.sqrt(d2) || 1e-3, w = Math.max(0, ((x1 * N[i] + y * N[i + 1] + z * N[i + 2]) / d + 0.22) / 1.22) * (y > 0 ? 1 : 0.3), k = (l.k * w) / (d2 + 1.2); r += l.c[0] * k; g += l.c[1] * k; b += l.c[2] * k; }
    const s = shade ? shade(P[i], P[i + 2]) : 1; o[i] = r * s; o[i + 1] = g * s; o[i + 2] = b * s; }
  geo.setAttribute('lit', new T.BufferAttribute(o, 3));
}

/* ---------- building ---------- */
// a generator: yields between pieces. Gives { group, update(a, b), near(a, b, { hud, wallet }) }. Everything stands in metres of the mall, so put the group into `hall`
export function* carpark({ mall, city, low }) {
  const y = mall.Y[0] - B2.drop, k = new Make(), group = new T.Group(), { a0, a1, b0, b1 } = BOX, L = LOBBY; group.name = 'carpark'; group.visible = false; ground.value = y;
  const box = (m, w, h, d, a, yy, b, c, yaw = 0) => k.box(m, w, h, d, a, y + yy, b, c, yaw), geo = (m, g, c, a, yy, b, yaw = 0) => k.geo(m, g, c, a, y + yy, b, yaw);
  // a flat piece cut into squares, so that pools of light show on it. o: one corner, p and q: its two sides, n: the way it looks
  const grid = (m, o, p, q, step, c, n, uv = 0) => { const W = Math.hypot(...p), H = Math.hypot(...q), I = Math.max(1, Math.round(W / step)), J = Math.max(1, Math.round(H / step)), at = (s, t) => [o[0] + p[0] * s + q[0] * t, y + o[1] + p[1] * s + q[1] * t, o[2] + p[2] * s + q[2] * t], flip = (p[1] * q[2] - p[2] * q[1]) * n[0] + (p[2] * q[0] - p[0] * q[2]) * n[1] + (p[0] * q[1] - p[1] * q[0]) * n[2] < 0;
    for (let i = 0; i < I; i++) for (let j = 0; j < J; j++) { const l = [at(i / I, j / J), at((i + 1) / I, j / J), at((i + 1) / I, (j + 1) / J), at(i / I, (j + 1) / J)]; if (flip) l.reverse(); k.quad(m, ...l, c, uv ? l.map((e) => [e[0] / uv, e[2] / uv]) : null, n); } };
  const flat = (p, q, s, t, c, m = 'mark') => k.quad(m, [p, y + 0.012, t], [s, y + 0.012, t], [s, y + 0.012, q], [p, y + 0.012, q], c, null, [0, 1, 0]);
  // a picture from the sheet. a, yy, b: middle of its foot. yaw 0 looks south
  const uvOf = (cell) => { const [x, v, w, h] = CELL[cell]; return [(x + 1) / 1024, 1 - (v + h - 1) / 1024, (x + w - 1) / 1024, 1 - (v + 1) / 1024]; };
  const pic = (cell, w, h, a, yy, b, yaw, m = 'sign') => { const [u0, v0, u1, v1] = uvOf(cell), c = (Math.cos(yaw) * w) / 2, s = (Math.sin(yaw) * w) / 2; k.quad(m, [a - c, y + yy, b + s], [a + c, y + yy, b - s], [a + c, y + yy + h, b - s], [a - c, y + yy + h, b + s], '#ffffff', [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], [Math.sin(yaw), 0, Math.cos(yaw)]); };

  /* floor, ceiling with beams, walls */
  grid('floor', [a0, 0, b0], [a1 - a0, 0, 0], [0, 0, b1 - b0], 1.5, '#9b9d9c', [0, 1, 0], 8); yield;
  for (const [p, q, s, t] of [[a0, b0, a1, L.b0], [a0, L.b1, a1, b1], [a0, L.b0, L.a0, L.b1], [L.a1, L.b0, a1, L.b1]]) grid('solid', [p, HIGH, q], [s - p, 0, 0], [0, 0, t - q], 2.5, '#8f9190', [0, -1, 0]);
  for (let i = 0; i < 9; i++) { const a = BAY.a0 + i * STEP, parts = a > L.a0 - 0.3 && a < L.a1 + 0.3 ? [[b0, L.b0], [L.b1, b1]] : [[b0, b1]]; for (const [p, q] of parts) { const l = q - p; grid('solid', [a - 0.25, 2.92, p], [0.5, 0, 0], [0, 0, l], 2.5, '#9a9c9a', [0, -1, 0]); for (const s of [-1, 1]) grid('solid', [a + s * 0.25, 2.92, p], [0, 0, l], [0, HIGH - 2.92, 0], 2.5, '#969896', [s, 0, 0]); } }
  yield;
  // a wall in three bands: dark foot, a line in the colour of the zone, pale above
  const wall = (p, q, n, color, y1 = HIGH, y0 = 0) => { for (const [s, t, c] of [[0, 0.95, '#6d7274'], [0.95, 1.1, color], [1.1, HIGH, PALE]]) { const lo = Math.max(s, y0), hi = Math.min(t, y1); if (hi - lo > 0.01) grid('solid', [p[0], lo, p[1]], [q[0] - p[0], 0, q[1] - p[1]], [0, hi - lo, 0], 1.25, c, n); } };
  const [ZA, ZB, ZC, ZD] = ZONES.map((z) => z.color); wall([a0, b0], [a1, b0], [0, 0, 1], ZA); wall([a0, b1], [a1, b1], [0, 0, -1], ZD); wall([a0, b0], [a0, 107], [1, 0, 0], ZB); wall([a0, 107], [a0, b1], [1, 0, 0], ZC); wall([a1, b0], [a1, RAMP.b0], [-1, 0, 0], ZB); wall([a1, RAMP.b1], [a1, b1], [-1, 0, 0], ZC); wall([a1, RAMP.b0], [a1, RAMP.b1], [-1, 0, 0], PALE, HIGH, RAMP.high);

  /* the closed ramp: it goes up to a roller door, with a bar across */
  { const r = RAMP, w = r.b1 - r.b0, m = (r.b0 + r.b1) / 2, top = r.high; grid('solid', [r.a0, 0.002, r.b0], [r.a1 - r.a0, r.up, 0], [0, 0, w], 1.25, '#8a8c8a', [-0.18, 0.98, 0]); grid('solid', [r.a0, top, r.b0], [r.a1 - r.a0, 0.9, 0], [0, 0, w], 1.25, '#7f8280', [0, -1, 0]); for (const [b, n] of [[r.b0, 1], [r.b1, -1]]) grid('solid', [r.a0, 0, b], [r.a1 - r.a0, 0, 0], [0, top + 0.9, 0], 1.25, '#a9aaa6', [0, 0, n]);
    for (let i = 0; i < 30; i++) { const h0 = r.up + (i * (top + 0.9 - r.up)) / 30, h1 = r.up + ((i + 1) * (top + 0.9 - r.up)) / 30; grid('solid', [r.a1 - (i % 2 ? 0.03 : 0), h0, r.b0], [0, 0, w], [i % 2 ? 0.03 : -0.03, h1 - h0, 0], 1.75, i % 2 ? '#7d8386' : '#9aa0a2', [-0.9, i % 2 ? 0.43 : -0.43, 0]); }
    for (const b of [r.b0 + 0.09, r.b1 - 0.09]) box('solid', 0.2, top, 0.18, r.a0 + 0.1, 0, b, '#d1a03a'); box('solid', 0.24, 0.24, w, r.a0 + 0.12, top - 0.24, m, '#d1a03a');
    box('solid', 0.34, 1.05, 0.34, r.a0 + 0.35, 0, r.b0 + 0.5, '#d1a03a'); box('solid', 0.2, 0.9, 0.12, r.a0 + 0.35, 0.02, r.b1 - 0.35, STEEL); const n = 9, l = w - 0.85; for (let i = 0; i < n; i++) box('solid', 0.05, 0.11, l / n, r.a0 + 0.35, 0.92, r.b0 + 0.5 + ((i + 0.5) * l) / n, i % 2 ? '#e8e5dc' : '#b2372b');
    pic('closed', 3.2, 0.42, r.a0 - 0.02, top + 0.03, m, -Math.PI / 2, 'light'); pic('slow', 0.6, 0.6, r.a0 - 0.02, 1.75, r.b0 - 0.8, -Math.PI / 2); }
  yield;

  /* columns with a coloured foot and their number to both sides, wheel stops */
  for (const c of COLUMNS) { const col = ZONES[c.zone].color; for (const [h0, h1, r, q] of [[0, 0.1, COLUMN + 0.01, DARK], [0.1, 1.15, COLUMN + 0.006, col], [1.15, 2.92, COLUMN, PALE]]) geo('solid', new T.CylinderGeometry(r, r, h1 - h0, 12, 1, true), q, c.a, (h0 + h1) / 2, c.b); box('solid', 0.72, 0.1, 0.72, c.a, 2.83, c.b, '#a5a7a4');
    const [u0, v0, u1, v1] = uvOf(c.name); for (const s of [0, Math.PI]) { const R = COLUMN + 0.012, n = 5, P = (i, h) => { const t = s + ((i / n) * 2 - 1) * 1.02; return [c.a + Math.sin(t) * R, y + h, c.b + Math.cos(t) * R]; }, U = (i) => u0 + ((u1 - u0) * i) / n; for (let i = 0; i < n; i++) { const e = s + (((i + 0.5) / n) * 2 - 1) * 1.02; k.quad('sign', P(i, 1.5), P(i + 1, 1.5), P(i + 1, 1.9), P(i, 1.9), '#ffffff', [[U(i), v0], [U(i + 1), v0], [U(i + 1), v1], [U(i), v1]], [Math.sin(e), 0, Math.cos(e)]); } } }
  yield;
  const has = (r, i) => i >= 0 && i < BAY.n && !r.skip.includes(i);
  for (const r of ROWS) { for (let i = 0; i <= BAY.n; i++) if (has(r, i) || has(r, i - 1)) { const a = BAY.a0 + i * BAY.w; flat(a - 0.05, r.b0 + 0.1, a + 0.05, r.b1 - 0.1, WHITE); } if (r.wall) for (let i = 0; i < BAY.n; i++) box('solid', 1.7, 0.11, 0.16, BAY.a0 + (i + 0.5) * BAY.w, 0, r.open > 0 ? r.b0 + 0.45 : r.b1 - 0.45, '#b6b5ae'); }
  // the way for walkers: white bars over the lanes, a green path to the door of the lobby
  for (const b of [LANES[0], LANES[2]]) for (let i = 0; i < 6; i++) { const m = b - 2.75 + i * 1.1; flat(ZEBRA.a0 + 0.1, m - 0.27, ZEBRA.a1 - 0.1, m + 0.27, WHITE); }
  for (const [p, q] of [[93.7, 104.9], [108.9, 120.3]]) for (let b = p; b < q - 0.1; b += 1.4) flat(ZEBRA.a0 + 0.45, b, ZEBRA.a1 - 0.45 - (b > L.b0 - 1.5 && b < L.b1 ? 0.35 : 0), Math.min(q, b + 1.4), '#4f8069'); for (const a of [ZEBRA.a0 + 0.3, ZEBRA.a1 - 0.2]) for (const [p, q] of [[93.7, 100.9], [112.9, 120.3]]) flat(a - 0.05, p, a + 0.05, q, WHITE);
  // arrows: the lanes go round one way
  const arrow = (a, b, da, db) => { const P = (f, s) => [a + da * f - db * s, y + 0.012, b + db * f + da * s], tri = (p, q, r) => { const c = (q[0] - p[0]) * (r[2] - p[2]) - (q[2] - p[2]) * (r[0] - p[0]); k.tri('mark', p, ...(c > 0 ? [r, q] : [q, r]), WHITE, null, [0, 1, 0]); }; tri(P(-1.3, -0.09), P(0.3, -0.09), P(0.3, 0.09)); tri(P(-1.3, -0.09), P(0.3, 0.09), P(-1.3, 0.09)); tri(P(0.3, -0.42), P(1.4, 0), P(0.3, 0.42)); };
  for (const a of [35, 60, 79]) arrow(a, LANES[0], 1, 0); for (const a of [33, 42, 72, 82]) arrow(a, LANES[1], -1, 0); for (const a of [35, 60, 79]) arrow(a, LANES[2], 1, 0); for (const b of [98.5, 115.5]) { arrow(24.5, b, 0, b < 107 ? -1 : 1); arrow(89.5, b, 0, b < 107 ? 1 : -1); }
  yield;

  /* under the ceiling: long lamps, two ducts, pipes */
  const lamps = [], warm = lin('#fff0d6'), weak = [4, 13, 21, 28]; let n = 0;
  for (const b of LANES) for (let i = 0; i < 10; i++, n++) { const a = FIRST + i * STEP; if (b === LANES[1] && a > L.a0 - 1 && a < L.a1 + 1) continue; const dim = weak.includes(n); box('solid', 2.6, 0.07, 0.2, a, TUBE + 0.03, b, '#d9d9d4'); for (const s of [-1, 1]) { k.bar(dim ? 'solid' : 'glow', [a - 1.22, y + TUBE, b + s * 0.05], [a + 1.22, y + TUBE, b + s * 0.05], 0.02, dim ? '#b9b8b0' : '#fff3da', 6); k.bar('solid', [a + s, y + TUBE + 0.1, b], [a + s, y + HIGH, b], 0.008, STEEL, 4); } lamps.push({ p: [a, y + TUBE - 0.03, b], c: warm, k: dim ? 1 : 5.6, long: true }); }
  for (const b of [94.6, 119.4]) { for (const [o, q, nn] of [[[a0, 2.48, b - 0.4], [0, 0, 0.8], [0, -1, 0]], [[a0, 2.48, b - 0.4], [0, 0.36, 0], [0, 0, -1]], [[a0, 2.48, b + 0.4], [0, 0.36, 0], [0, 0, 1]], [[a0, 2.84, b - 0.4], [0, 0, 0.8], [0, 1, 0]]]) grid('solid', o, [a1 - a0, 0, 0], q, 2.5, '#a4a9aa', nn); for (let a = a0 + 2.5; a < a1; a += 2.5) box('solid', 0.05, 0.4, 0.86, a, 2.46, b, '#8d9395'); for (let a = a0 + 6; a < a1; a += 12.5) { box('solid', 0.7, 0.3, 0.03, a, 2.5, b + (b < 107 ? -0.41 : 0.41), '#c9cbc9'); for (let i = 0; i < 4; i++) box('solid', 0.62, 0.02, 0.035, a, 2.55 + i * 0.06, b + (b < 107 ? -0.415 : 0.415), DARK); } }
  for (const [b, h, r, c] of [[92.4, 2.72, 0.045, '#a5392e'], [121.6, 2.72, 0.045, '#a5392e'], [104.2 - 6.4, 2.78, 0.06, '#8d9395'], [116.2, 2.78, 0.06, '#8d9395'], [84.2, 2.76, 0.055, '#5d7f8c']]) for (let a = a0; a < a1 - 0.1; a += 5) k.bar('solid', [a, y + h, b], [a + 5, y + h, b], r, c, 6);
  for (const b of [92.4, 121.6]) for (let a = 26; a < a1; a += STEP) { k.bar('solid', [a, y + 2.72, b], [a, y + 2.6, b], 0.014, '#a5392e', 5); geo('solid', new T.CylinderGeometry(0.045, 0.045, 0.012, 7), STEEL, a, 2.595, b); }
  yield;

  /* the lobby: glass, warm light, the two lifts */
  { const mid = (L.b0 + L.b1) / 2, floorH = 0.015; grid('solid', [L.a0, floorH, L.b0], [L.core - L.a0 + 1.6, 0, 0], [0, 0, L.b1 - L.b0], 0.9, '#c9c1b2', [0, 1, 0]);
    // its ceiling has two round holes for the lifts
    { const s = new T.Shape([[L.a0, L.b0], [L.a1, L.b0], [L.a1, L.b1], [L.a0, L.b1]].map(([p, q]) => new T.Vector2(p, q))); for (const l of LIFT2) { const h = new T.Path(); h.absarc(l.a, l.b, LIFT_R + 0.03, 0, Math.PI * 2, true); s.holes.push(h); } const g = new T.ShapeGeometry(s, 10).rotateX(Math.PI / 2); geo('solid', g, '#e2dfd6', 0, L.high, 0); }
    // panes with thin dark frames, the door stands open
    const pane = (p, q) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), m = Math.max(1, Math.round(l / 1.6)), yaw = Math.atan2(-(q[1] - p[1]), q[0] - p[0]); k.wall('glass', p, q, y + 0.1, y + L.high - 0.12, '#cfe0dd'); for (const [h, t] of [[0, 0.1], [L.high - 0.14, 0.14]]) box('solid', l, t, 0.1, (p[0] + q[0]) / 2, h, (p[1] + q[1]) / 2, DARK, yaw); for (let i = 0; i <= m; i++) box('solid', 0.05, L.high, 0.09, p[0] + ((q[0] - p[0]) * i) / m, 0, p[1] + ((q[1] - p[1]) * i) / m, DARK, yaw); };
    pane([L.a0, L.b0], [L.core, L.b0]); pane([L.a0, L.b1], [L.core, L.b1]); pane([L.a0, L.b0], [L.a0, L.door[0]]); pane([L.a0, L.door[1]], [L.a0, L.b1]); box('solid', 0.1, 0.5, L.door[1] - L.door[0], L.a0, L.high - 0.5, (L.door[0] + L.door[1]) / 2, DARK); pic('lifts', 2.2, 0.41, L.a0 - 0.06, L.high - 0.455, (L.door[0] + L.door[1]) / 2, -Math.PI / 2, 'light'); box('solid', 1.1, 0.02, 2, L.a0 + 0.75, 0.012, (L.door[0] + L.door[1]) / 2, '#33373a');
    // the roof of the lobby, seen from outside, up to the ceiling
    for (const [p, q, nn] of [[[L.a0, L.b0], [L.a1, L.b0], [0, 0, -1]], [[L.a0, L.b1], [L.a1, L.b1], [0, 0, 1]], [[L.a0, L.b0], [L.a0, L.b1], [-1, 0, 0]], [[L.a1, L.b0], [L.a1, L.b1], [1, 0, 0]]]) grid('solid', [p[0], L.high, p[1]], [q[0] - p[0], 0, q[1] - p[1]], [0, HIGH - L.high, 0], 1.25, '#7f8482', nn);
    // the core: coloured walls outside with a big B2, pale ones inside between the lifts
    for (const [b, nn] of [[L.b0, -1], [L.b1, 1]]) { grid('solid', [L.core, 0, b], [L.a1 - L.core, 0, 0], [0, L.high, 0], 1, '#33686a', [0, 0, nn]); pic('b2', 1.9, 1.9, (L.core + L.a1) / 2, 0.62, b + nn * 0.012, nn > 0 ? 0 : Math.PI); } grid('solid', [L.a1, 0, L.b0], [0, 0, L.b1 - L.b0], [0, L.high, 0], 1, '#33686a', [1, 0, 0]); pic('b2', 2.3, 2.3, L.a1 + 0.012, 0.35, mid, Math.PI / 2);
    const half = LIFT2.map((l) => Math.sqrt(LIFT_R ** 2 - (L.core - l.a) ** 2)); for (const [p, q] of [[L.b0, LIFT2[0].b - half[0]], [LIFT2[0].b + half[0], LIFT2[1].b - half[1]], [LIFT2[1].b + half[1], L.b1]]) grid('solid', [L.core, 0, p], [0, 0, q - p], [0, L.high, 0], 0.7, '#ddd8cc', [-1, 0, 0]);
    for (const l of LIFT2) { const m = 24, P = (i, r) => { const t = (i / m) * Math.PI * 2; return [l.a + Math.cos(t) * r, l.b + Math.sin(t) * r]; }; for (let i = 0; i < m; i++) { const p = P(i, LIFT_R), q = P(i + 1, LIFT_R), front = (p[0] + q[0]) / 2 < L.core, c = Math.cos(((i + 0.5) / m) * Math.PI * 2), nn = [-c, 0, -Math.sin(((i + 0.5) / m) * Math.PI * 2)]; if (!front) k.quad('solid', [p[0], y, p[1]], [q[0], y, q[1]], [q[0], y + L.high, q[1]], [p[0], y + L.high, p[1]], '#c4beb0', null, nn); else if (c > -0.75) k.wall('glass', p, q, y, y + L.high, '#d9f0d0');
        k.quad('solid', [p[0], y + L.high, p[1]], [q[0], y + L.high, q[1]], [q[0], y + 4.2, q[1]], [p[0], y + 4.2, p[1]], '#8f918d', null, nn); // the shaft, up to basement one
        if (front) for (const h of [0.05, L.high - 0.06]) k.bar('solid', [p[0], y + h, p[1]], [q[0], y + h, q[1]], 0.07, '#a8324c', 6); if (i % 2 === 0 && p[0] < L.core) box('solid', 0.06, L.high, 0.06, p[0], 0, p[1], '#d9dccf'); } }
    for (const [a, b] of [[53.6, 103.6], [53.6, 107], [53.6, 110.2], [56.6, 107]]) { box('solid', 1.24, 0.05, 0.64, a, L.high - 0.05, b, '#c9c6bd'); box('glow', 1.14, 0.02, 0.54, a, L.high - 0.065, b, '#fff1d6'); lamps.push({ p: [a, y + L.high - 0.2, b], c: warm, k: 2.9 }); } for (const l of LIFT2) lamps.push({ p: [l.a - 0.6, y + 2.3, l.b], c: warm, k: 0.5 });
  }
  yield;

  /* the bank machine, a bin, two fire extinguishers */
  { const { a, b } = MACHINE, f = b - 0.36; box('solid', 0.86, 1.92, 0.62, a, 0.02, f + 0.33, '#2b4a70'); box('solid', 0.8, 0.05, 0.64, a, 0, f + 0.33, DARK); box('solid', 0.9, 0.05, 0.68, a, 1.94, f + 0.33, '#203a5a'); const z = f + 0.645; pic('bank', 0.78, 0.195, a, 1.68, z + 0.004, 0, 'light'); box('solid', 0.6, 0.5, 0.03, a, 1.12, z, DARK); pic('screen', 0.48, 0.36, a - 0.02, 1.2, z + 0.018, 0, 'light'); box('solid', 0.7, 0.04, 0.24, a, 0.98, z + 0.06, STEEL); for (let i = 0; i < 12; i++) box('solid', 0.038, 0.012, 0.03, a - 0.13 + (i % 3) * 0.05, 1.02, z + 0.02 + Math.floor(i / 3) * 0.04, i === 11 ? '#3f8a5a' : i === 9 ? '#a5392e' : '#e2e0d8'); box('solid', 0.13, 0.03, 0.03, a + 0.2, 1.05, z + 0.03, '#56b07a'); box('solid', 0.36, 0.05, 0.03, a, 0.82, z, '#15181b'); }
  { const { a, b } = BIN; geo('solid', new T.CylinderGeometry(0.2, 0.18, 0.7, 22), '#4a4f53', a, 0.37, b); geo('solid', new T.TorusGeometry(0.19, 0.02, 7, 22).rotateX(Math.PI / 2), STEEL, a, 0.73, b); geo('solid', new T.CircleGeometry(0.175, 22).rotateX(-Math.PI / 2), '#0b0c0d', a, 0.728, b); }
  const red = (a, b, s) => { geo('solid', new T.CylinderGeometry(0.07, 0.07, 0.4, 16), '#b3261e', a, 0.95, b); geo('solid', new T.SphereGeometry(0.07, 14, 7), '#b3261e', a, 1.15, b); geo('solid', new T.CylinderGeometry(0.02, 0.02, 0.1, 8), DARK, a, 1.25, b); box('solid', 0.03, 0.03, 0.14, a, 1.29, b + s * 0.03, DARK); box('solid', 0.05, 0.05, 0.1, a, 1.0, b - s * 0.09, DARK); }; { const c = COLUMNS.find((q) => q.name === 'B4'), d = COLUMNS.find((q) => q.name === 'C4'); red(c.a, c.b + COLUMN + 0.09, 1); red(d.a, d.b - COLUMN - 0.09, -1); }
  yield;

  /* paint and light */
  const S = (o) => new T.MeshStandardMaterial({ vertexColors: true, ...o }), sheet = atlas(), M = { floor: own(S({ map: concrete(), roughness: 0.6 }), 0.07, 0.11), solid: own(S({ roughness: 0.7 })), mark: own(S({ roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })), sign: own(S({ map: sheet, roughness: 0.6 })), light: new T.MeshBasicMaterial({ map: sheet }), glow: new T.MeshBasicMaterial({ vertexColors: true }), glass: new T.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.13, roughness: 0.3, metalness: 0, envMapIntensity: 0.15, depthWrite: false, side: T.DoubleSide }) };
  // darker under and round the cars, at the foot of columns and in the corners
  const dark = (a, b) => { let s = 1; for (const c of CARS) { const d = Math.hypot(Math.max(0, Math.abs(a - c.a) - 0.75), Math.max(0, Math.abs(b - c.b) - 2.1)); if (d < 0.9) s = Math.min(s, 0.2 + 0.8 * (d / 0.9)); } for (const c of COLUMNS) { const d = Math.hypot(a - c.a, b - c.b) - COLUMN; if (d < 0.6) s = Math.min(s, 0.62 + 0.38 * Math.max(0, d / 0.6)); } return s * (0.7 + 0.3 * Math.min(1, Math.min(a - a0, a1 - a, b - b0, b1 - b) / 1.5)); };
  const g = k.out(M, /^$/); for (const m of g.children) { m.receiveShadow = false; if (m.material.customProgramCacheKey().startsWith('carpark')) yield* bake(m.geometry, lamps, [0.25, 0.26, 0.285], /floor|mark/.test(m.name) ? dark : null); m.geometry.computeBoundingSphere(); } group.add(g);

  /* the cars: the models the city already has in memory. All are the light version; the nearest two (one on a phone) change to the fine one */
  let fleet = null; const X = new T.Matrix4(), tone = new T.Color();
  function park() {
    const paint = carPaint(city.carM), kinds = [...new Set(CARS.map((c) => c.kind))], put = (g, max, i0) => { const o = new T.InstancedMesh(g, paint, max); o.castShadow = o.receiveShadow = false; o.frustumCulled = i0; group.add(o); return o; };
    fleet = {}; for (const kind of kinds) { const q = city.K[kind], l = CARS.filter((c) => c.kind === kind), far = put(q.lod[0], l.length, true), near = put(q.parts[0][0], 2, false); near.count = 0; near.visible = false; l.forEach((c, i) => { c.plate = (CARS.indexOf(c) * 37 + 11) % 240; far.setMatrixAt(i, X.makeRotationY(c.yaw).setPosition(c.a, y, c.b)); far.setColorAt(i, tint(tone, c)); }); near.setColorAt(0, tone); far.computeBoundingSphere(); fleet[kind] = { far, near, l }; }
    group.updateMatrixWorld(true);
  }
  let last = null;
  return {
    group,
    // the player is on this level, at a, b
    update(a, b) {
      if (!fleet) park(); const best = CARS.map((c) => [Math.hypot(c.a - a, c.b - b), c]).filter((q) => q[0] < 16).sort((p, q) => p[0] - q[0]).slice(0, low ? 1 : 2).map((q) => q[1]), key = best.map((c) => CARS.indexOf(c)).sort().join(); if (key === last) return; last = key;
      for (const kind in fleet) { const f = fleet[kind], fine = best.filter((c) => c.kind === kind), n = [0, 0]; for (const c of f.l) { const i = fine.includes(c) ? 1 : 0, o = i ? f.near : f.far, at = n[i]++; o.setMatrixAt(at, X.makeRotationY(c.yaw).setPosition(c.a, y, c.b)); o.setColorAt(at, tint(tone, c)); } f.far.count = n[0]; f.near.count = n[1]; f.near.visible = n[1] > 0; for (const o of [f.far, f.near]) o.instanceMatrix.needsUpdate = o.instanceColor.needsUpdate = true; }
    },
    // the button when you stand here
    near(a, b, { hud, wallet }) { if (Math.hypot(a - MACHINE.a, b - MACHINE.b - 1) > 1.1) return null; return { label: WORDS.look, press: () => hud.say({ name: WORDS.bank.name, ar: WORDS.empty.ar, text: `You have ${Number.isInteger(wallet.jd) ? wallet.jd : wallet.jd.toFixed(2)} JD. ${WORDS.empty.en}`, answers: [['Thank you', () => hud.quiet()]] }) }; },
  };
}
