// A quick drawing of the ground of a few squares, without the game: node tools/slope-picture.mjs <src/city> <public> <out.png> x z yaw height back pitch
import fs from 'node:fs'; import zlib from 'node:zlib'; import { openWorker, openGeo } from './slopes-lib.mjs';
const [src, pub, out, ...n] = process.argv.slice(2), [x, z, yaw, up, back, pitch] = n.map(Number), W = 1100, H = 700;
const geo = await openGeo(src, pub), S = geo.meta.cell; await geo.need(x - 100, z - 100, x + 100, z + 100);
const f = [Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)], r = [-Math.cos(yaw), 0, Math.sin(yaw)], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
const eye = [x - Math.sin(yaw) * back, geo.floor(x, z) + up, z - Math.cos(yaw) * back], F = W / 1.2, col = new Uint8Array(W * H * 3).fill(200), dep = new Float32Array(W * H).fill(1e9), sun = [0.48, 0.72, -0.5];
const build = await openWorker(src, pub), C = new Map();
for (const [a, b] of [[0, 0], [70, 0], [-70, 0], [0, 70], [0, -70], [70, 70], [-70, -70], [70, -70], [-70, 70]]) { const px = x + Math.sin(yaw) * 30 + a, pz = z + Math.cos(yaw) * 30 + b, i = Math.floor(px / S), j = Math.floor(pz / S); C.set(i + ',' + j, [i, j]); }
const tri = (P, c) => {
  const e1 = P[1].map((v, k) => v - P[0][k]), e2 = P[2].map((v, k) => v - P[0][k]), nn = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], l = Math.hypot(...nn) || 1; let li = (nn[0] * sun[0] + nn[1] * sun[1] + nn[2] * sun[2]) / l; li = 0.45 + 0.6 * Math.max(0, nn[1] < 0 ? -li : li);
  const s = P.map((p) => { const d = p.map((v, k) => v - eye[k]), w = d[0] * f[0] + d[1] * f[1] + d[2] * f[2]; return [W / 2 + (F * (d[0] * r[0] + d[2] * r[2])) / w, H / 2 - (F * (d[0] * u[0] + d[1] * u[1] + d[2] * u[2])) / w, w]; }); if (s.some((q) => q[2] < 0.5 || q[2] > 260)) return;
  const D = (s[1][0] - s[0][0]) * (s[2][1] - s[0][1]) - (s[2][0] - s[0][0]) * (s[1][1] - s[0][1]); if (Math.abs(D) < 1e-6) return;
  for (let py = Math.max(0, Math.ceil(Math.min(s[0][1], s[1][1], s[2][1]))); py <= Math.min(H - 1, Math.max(s[0][1], s[1][1], s[2][1])); py++) for (let px = Math.max(0, Math.ceil(Math.min(s[0][0], s[1][0], s[2][0]))); px <= Math.min(W - 1, Math.max(s[0][0], s[1][0], s[2][0])); px++) {
    const a = ((px - s[0][0]) * (s[2][1] - s[0][1]) - (s[2][0] - s[0][0]) * (py - s[0][1])) / D, b = ((s[1][0] - s[0][0]) * (py - s[0][1]) - (px - s[0][0]) * (s[1][1] - s[0][1])) / D; if (a < 0 || b < 0 || a + b > 1) continue;
    const w = 1 / ((1 - a - b) / s[0][2] + a / s[1][2] + b / s[2][2]), k = py * W + px; if (w >= dep[k]) continue; dep[k] = w; for (let q = 0; q < 3; q++) col[k * 3 + q] = Math.min(255, c[q] * li);
  } };
const half = (h) => { const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, m = h & 1023; return s * (e ? 2 ** (e - 15) * (1 + m / 1024) : 2 ** -14 * (m / 1024)); };
for (const [i, j] of C.values()) { const o = await build(i, j), X = i * S, Z = j * S;
  for (const [k, c] of [['ground', 0], ['road', [90, 85, 82]], ['pave', [190, 180, 175]], ['wall', [215, 190, 150]], ['extra', [170, 165, 160]], ['roof', [200, 195, 185]]]) { const b = o[k], P = b.position, I = b.index, bx = b.box; if (!P) continue; const st = P.length / b.n;
    const at = (q) => [0, 1, 2].map((a) => (bx ? bx[a] + (P[q * st + a] / 65535) * bx[a + 3] : P[q * st + a]) + [X, 0, Z][a]);
    for (let q = 0; q < I.length; q += 3) { let cc = c; if (!c) { const K = b.kind, v = [0, 0, 0, 0]; for (let e = 0; e < 3; e++) for (let g = 0; g < 4; g++) v[g] += half(K[I[q + e] * 4 + g]); cc = v[3] > 0 ? [120, 115, 125] : v[0] > 0 ? [110, 160, 80] : v[1] > 0 ? [200, 185, 170] : [190, 160, 115]; } tri([at(I[q]), at(I[q + 1]), at(I[q + 2])], cc); } } }
const raw = Buffer.alloc(H * (W * 3 + 1)); for (let y = 0; y < H; y++) Buffer.from(col.buffer, y * W * 3, W * 3).copy(raw, y * (W * 3 + 1) + 1);
const T = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }), crc = (b) => { let c = ~0; for (const v of b) c = T[(c ^ v) & 255] ^ (c >>> 8); return ~c >>> 0; }, ch = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), h = Buffer.alloc(4), e = Buffer.alloc(4); h.writeUInt32BE(d.length); e.writeUInt32BE(crc(b)); return Buffer.concat([h, b, e]); };
const hd = Buffer.alloc(13); hd.writeUInt32BE(W); hd.writeUInt32BE(H, 4); hd[8] = 8; hd[9] = 2; fs.writeFileSync(out, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch('IHDR', hd), ch('IDAT', zlib.deflateSync(raw)), ch('IEND', Buffer.alloc(0))]));
