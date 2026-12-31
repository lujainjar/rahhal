// Surfaces drawn in code, one metre for one picture: brick, terrazzo, boards, wallpaper... No photos.
// Used as a material name: k.box('p:brick #a4553a #d8cbb6', ...) or as the floor of a room: 'terrazzo #e9e0d2 #b5613c #3c6b5a'.
import * as T from 'three';
let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, N = 512;
const C = new T.Color(), shade = (c, v) => { C.set(c); return `rgb(${[C.r, C.g, C.b].map((q) => Math.round(255 * Math.min(1, Math.pow(q, 1 / 2.2) * v))).join()})`; };
const dust = (g, n = 2500, a = 0.05) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${a})`; g.fillRect(rnd() * N, rnd() * N, 2, 2); } };
// draw something again on the other side, so that the picture repeats without a seam
const round = (g, x, y, r, f) => { for (const a of [0, N, -N]) for (const b of [0, N, -N]) if (x + a > -r && x + a < N + r && y + b > -r && y + b < N + r) { g.save(); g.translate(x + a, y + b); f(); g.restore(); } };
const wall = (g, cols, rows, color, joint, gap, vary, face) => { g.fillStyle = joint; g.fillRect(0, 0, N, N); const w = N / cols, h = N / rows; for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const v = 1 - vary / 2 + rnd() * vary, x = (i + (j % 2) * 0.5) * w, y = j * h; for (const o of [0, -N]) { g.fillStyle = shade(color, v); g.fillRect(x + o + gap / 2, y + gap / 2, w - gap, h - gap); face?.(g, x + o + gap / 2, y + gap / 2, w - gap, h - gap); } } };
const edge = (g, x, y, w, h) => { g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(x, y, w, 2); g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(x, y + h - 2, w, 2); };
const grain = (g, x, y, w, h, n) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rnd() < 0.7 ? '50,28,12' : '255,240,215'},${0.05 + rnd() * 0.1})`; if (w > h) g.fillRect(x, y + rnd() * h, w, 1 + rnd()); else g.fillRect(x + rnd() * w, y, 1 + rnd(), h); } };
const P = {
  brick: (g, [a, j]) => { wall(g, 4, 14, a, j, 5, 0.34, edge); dust(g); },
  stones: (g, [a, j]) => { wall(g, 3, 5, a, j, 5, 0.2, (g, x, y, w, h) => { edge(g, x, y, w, h); for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '90,70,45' : '255,250,235'},.1)`; g.beginPath(); g.ellipse(x + rnd() * w, y + rnd() * h, 3 + rnd() * 12, 2 + rnd() * 5, rnd() * 3, 0, 7); g.fill(); } }); dust(g, 5000, 0.06); },
  block: (g, [a, j]) => { wall(g, 2, 5, a, j, 5, 0.08, edge); dust(g, 9000, 0.07); },
  zellige: (g, [a, j]) => { wall(g, 10, 10, a, j, 3, 0.42, (g, x, y, w, h) => { g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x + 4, y + 4, w * 0.5, 4); }); },
  terrazzo: (g, [bg, ...c]) => { g.fillStyle = bg; g.fillRect(0, 0, N, N); for (let i = 0; i < 420; i++) { const r = 2 + rnd() * rnd() * 15, col = c[Math.floor(rnd() * c.length)], n = 4 + Math.floor(rnd() * 3), q = Array.from({ length: n }, (_, k) => [(k / n) * 6.28 + rnd() * 0.7, r * (0.6 + rnd() * 0.5)]); round(g, rnd() * N, rnd() * N, r + 3, () => { g.fillStyle = col; g.beginPath(); for (const [t, e] of q) g.lineTo(Math.sin(t) * e, Math.cos(t) * e); g.fill(); }); } },
  boards: (g, [a]) => { for (let i = 0; i < 6; i++) { const y = (i * N) / 6, h = N / 6; g.fillStyle = shade(a, 0.88 + rnd() * 0.22); g.fillRect(0, y, N, h); grain(g, 0, y, N, h, 26); g.fillStyle = 'rgba(20,10,4,.5)'; g.fillRect(0, y, N, 2); g.fillRect(((i * 0.37) % 1) * N, y, 2, h); } },
  check: (g, [a, b]) => { const w = N / 4; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = shade((i + j) % 2 ? a : b, 0.95 + rnd() * 0.08); g.fillRect(i * w, j * w, w, w); } g.fillStyle = 'rgba(30,24,18,.35)'; for (let i = 0; i < 4; i++) { g.fillRect(i * w, 0, 2, N); g.fillRect(0, i * w, N, 2); } dust(g); },
  slats: (g, [a, b]) => { g.fillStyle = b; g.fillRect(0, 0, N, N); for (let i = 0; i < 16; i++) { const w = N / 16; g.fillStyle = shade(a, 0.93 + rnd() * 0.14); g.fillRect(i * w, 0, w * 0.66, N); grain(g, i * w, 0, w * 0.66, N, 5); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(i * w, 0, 2, N); } },
  cement: (g, [a]) => { g.fillStyle = a; g.fillRect(0, 0, N, N); for (let i = 0; i < 260; i++) { const r = 14 + rnd() * 60, d = rnd() < 0.5; round(g, rnd() * N, rnd() * N, r, () => { const q = g.createRadialGradient(0, 0, 0, 0, 0, r), c = d ? '30,30,34' : '255,255,250'; q.addColorStop(0, `rgba(${c},.028)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(-r, -r, 2 * r, 2 * r); }); } dust(g, 4000, 0.05); },
  // woven like a bedouin rug
  sadu: (g, [a, b, c]) => { g.fillStyle = a; g.fillRect(0, 0, N, N); const q = N / 32, band = (y, h, f) => { for (let j = 0; j < h; j++) for (let i = 0; i < 32; i++) { const v = f(i, j); if (v) { g.fillStyle = v; g.fillRect(i * q, (y + j) * q, q, q); } } }; for (const o of [0, 16]) { band(o, 1, () => c); band(o + 1, 7, (i, j) => (Math.abs((i % 8) - 3.5) + Math.abs(j - 3) < 3.6 ? (Math.abs((i % 8) - 3.5) + Math.abs(j - 3) < 1.6 ? c : b) : 0)); band(o + 8, 1, () => c); band(o + 10, 2, (i, j) => ((i + j) % 4 < 2 ? c : 0)); band(o + 13, 1, (i) => (i % 2 ? b : 0)); } for (let y = 0; y < N; y += 4) { g.fillStyle = 'rgba(0,0,0,.09)'; g.fillRect(0, y, N, 1.5); } dust(g); },
  // big round flowers as on the wallpaper of the sixties
  flowers: (g, [bg, a, b, c]) => { g.fillStyle = bg; g.fillRect(0, 0, N, N); const M = N / 2; for (const [x, y, k] of [[0, 0, 0], [M, M, 1], [M, 0, 2], [0, M, 2]]) round(g, x, y, 130, () => { const [p, q, o] = k === 0 ? [a, b, c] : k === 1 ? [b, a, c] : [c, bg, a], R = k === 2 ? 44 : 118; for (let i = 0; i < 8; i++) { g.save(); g.rotate((i * Math.PI) / 4); g.fillStyle = p; g.beginPath(); g.ellipse(0, R * 0.62, R * 0.25, R * 0.4, 0, 0, 7); g.fill(); g.fillStyle = q; g.beginPath(); g.ellipse(0, R * 0.62, R * 0.12, R * 0.25, 0, 0, 7); g.fill(); g.restore(); } g.fillStyle = o; g.beginPath(); g.arc(0, 0, R * 0.26, 0, 7); g.fill(); g.fillStyle = p; g.beginPath(); g.arc(0, 0, R * 0.13, 0, 7); g.fill(); }); },
};
const memo = {};
export const isPattern = (t) => P[t.split(' ')[0]] !== undefined;
export function pattern(t) {
  if (memo[t]) return memo[t]; const c = document.createElement('canvas'); c.width = c.height = N; const [n, ...a] = t.split(' '); s = 11; P[n](c.getContext('2d'), a);
  const x = new T.CanvasTexture(c); x.wrapS = x.wrapT = T.RepeatWrapping; x.anisotropy = 8; x.colorSpace = T.SRGBColorSpace; return (memo[t] = x);
}
