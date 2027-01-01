# Sculpts the animals of Petra and Wadi Rum: camels (standing, lying), a donkey and goats. Every shape is our own: soft bodies made of round limbs, melted together.
#   pip install numpy scikit-image scipy fast-simplification ; python3 tools/build-animals.py   -> public/south/animals.bin and animals.json
# x forward, y up, z to the side, in metres. Each corner: place (int16, mm), normal (int8), colour (uint8), how much it moves with the head (uint8)
import json, os, numpy as np, fast_simplification as fs
from skimage.measure import marching_cubes
from scipy.ndimage import map_coordinates
HERE = os.path.dirname(os.path.abspath(__file__)); rng = np.random.default_rng(4)

def smin(a, b, k): h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def limb(P, a, b, r0, r1): a, b = np.array(a, float), np.array(b, float); d = b - a; t = np.clip(((P - a) @ d) / (d @ d), 0, 1); return np.linalg.norm(P - a - t[..., None] * d, axis=-1) - (r0 + (r1 - r0) * t)
def egg(P, c, r): r = np.array(r, float); q = (P - np.array(c, float)) / r; n = np.linalg.norm(q, axis=-1); return (n - 1) * r.min() * (0.5 + 0.5 * n / np.maximum(n, 1))
def chain(P, pts, k=0.05):
    d = None
    for (a, ra), (b, rb) in zip(pts, pts[1:]): e = limb(P, a, b, ra, rb); d = e if d is None else smin(d, e, k)
    return d
def sides(f): return lambda P: np.minimum(f(P, 1), f(P, -1))

def camel(lying):
    dy = -0.98 if lying else 0
    Y = lambda x, y, z=0: (x, y + dy, z)
    def body(P):
        d = chain(P, [(Y(0.62, 1.4), 0.33), (Y(0.25, 1.36), 0.4), (Y(-0.25, 1.4), 0.39), (Y(-0.68, 1.46), 0.27)], 0.12)
        d = smin(d, egg(P, Y(-0.08, 1.76), (0.46, 0.38, 0.23)), 0.14); d = smin(d, egg(P, Y(0.62, 1.1), (0.17, 0.16, 0.13)), 0.08) # hump, pad of the chest
        d = smin(d, chain(P, [(Y(0.78, 1.4), 0.25), (Y(1.12, 1.27), 0.175), (Y(1.38, 1.36), 0.14), (Y(1.56, 1.68), 0.115), (Y(1.64, 2.02), 0.1), (Y(1.68, 2.16), 0.1)], 0.09), 0.13)
        d = smin(d, chain(P, [(Y(1.66, 2.2), 0.115), (Y(1.84, 2.17), 0.095), (Y(2.02, 2.1), 0.072), (Y(2.1, 2.07), 0.068)], 0.04), 0.05); d = smin(d, limb(P, Y(1.76, 2.1), Y(2.05, 2.01), 0.065, 0.045), 0.03)
        d = np.maximum(d, -limb(P, Y(2.2, 2.045, 0), Y(1.96, 2.045, 0), 0.008, 0.004) + 0.0)
        for s in (1, -1):
            d = smin(d, chain(P, [(Y(1.63, 2.27, 0.08 * s), 0.03), (Y(1.58, 2.35, 0.12 * s), 0.022)], 0.02), 0.03); d = smin(d, egg(P, Y(1.80, 2.235, 0.075 * s), (0.055, 0.03, 0.035)), 0.03) # ears, brow
            d = smin(d, -egg(P, Y(2.12, 2.1, 0.035 * s), (0.022, 0.01, 0.012)) * -1, 0.01)
        d = smin(d, chain(P, [(Y(-0.9, 1.56), 0.05), (Y(-1.02, 1.35), 0.028), (Y(-1.03, 1.08), 0.022), (Y(-1.02, 0.96), 0.04)], 0.03), 0.05)
        for s in (1, -1):
            if not lying:
                f = 0.06 * s; d = smin(d, chain(P, [(Y(0.52, 1.35, 0.19 * s), 0.19), (Y(0.5, 1.0, 0.2 * s), 0.115), (Y(0.53 + f, 0.6, 0.18 * s), 0.075), (Y(0.51 + f, 0.5, 0.18 * s), 0.055), (Y(0.5 + f, 0.16, 0.17 * s), 0.046), (Y(0.53 + f, 0.08, 0.17 * s), 0.06)], 0.05), 0.07); d = smin(d, egg(P, (0.57 + f, 0.045, 0.17 * s), (0.14, 0.055, 0.115)), 0.04)
                d = smin(d, chain(P, [(Y(-0.58, 1.4, 0.16 * s), 0.25), (Y(-0.5, 1.06, 0.2 * s), 0.155), (Y(-0.66 - f, 0.8, 0.18 * s), 0.085), (Y(-0.78 - f, 0.62, 0.17 * s), 0.066), (Y(-0.72 - f, 0.17, 0.17 * s), 0.045), (Y(-0.69 - f, 0.08, 0.17 * s), 0.056)], 0.05), 0.08); d = smin(d, egg(P, (-0.65 - f, 0.045, 0.17 * s), (0.13, 0.052, 0.105)), 0.04)
            else:
                d = smin(d, chain(P, [((0.5, 0.36, 0.24 * s), 0.18), ((0.8, 0.13, 0.25 * s), 0.095), ((0.84, 0.1, 0.25 * s), 0.085), ((0.45, 0.07, 0.3 * s), 0.055), ((0.3, 0.06, 0.3 * s), 0.07)], 0.04), 0.06)
                d = smin(d, chain(P, [((-0.55, 0.42, 0.22 * s), 0.25), ((-0.22, 0.2, 0.38 * s), 0.14), ((-0.2, 0.15, 0.4 * s), 0.11), ((-0.7, 0.08, 0.36 * s), 0.06), ((-0.3, 0.06, 0.45 * s), 0.05), ((-0.16, 0.05, 0.46 * s), 0.065)], 0.04), 0.06)
        return d
    def paint(V, N):
        y = V[:, 1] - dy; c = np.tile([196, 158, 112], (len(V), 1)).astype(float); hump = np.clip((y - 1.62) / 0.4, 0, 1) * (V[:, 0] < 0.5); c += hump[:, None] * (np.array([142, 102, 64]) - c) * 0.75
        neck = np.clip((V[:, 0] - 0.95) / 0.3, 0, 1); under = np.clip(-N[:, 1], 0, 1); c += (neck * (0.35 + 0.5 * (N[:, 0] > 0.2)))[:, None] * (np.array([160, 118, 76]) - c) * 0.6; c *= (1 - 0.18 * under)[:, None]
        low = np.clip((0.55 - V[:, 1]) / 0.5, 0, 1) if not lying else np.zeros(len(V)); c += low[:, None] * (np.array([206, 178, 138]) - c) * 0.6
        d = lambda p, r: np.linalg.norm(V - np.array(p), axis=1) < r
        for s in (1, -1): c[d(Y(1.845, 2.205, 0.088 * s), 0.024)] = [18, 12, 9]
        c[np.linalg.norm((V - np.array(Y(2.17, 2.06, 0))) / [1, 1, 1.2], axis=1) < 0.055] = [120, 88, 68]; c[(V[:, 0] < -0.98) & (y < 1.06) & (y > 0.85)] = [70, 46, 30]; return c
    extra = []
    # the woven blanket over the back, and the wooden saddle
    def blanket(P): return np.maximum(np.maximum(np.abs(body(P) - 0.03) - 0.014, np.maximum(np.abs(P[..., 0] + 0.08) - 0.56, Y(0, 1.22)[1] - P[..., 1])), -P[..., 1])
    def cloth(V, N): return np.tile([255, 0, 255], (len(V), 1)) # this colour means: woven, the stripes are drawn by src/south/animals.js
    def saddle(P):
        d = None
        for x in (0.42, -0.58):
            for s in (1, -1): e = limb(P, Y(x, 2.2, 0), Y(x * 1.02, 1.62, 0.34 * s), 0.028, 0.024); d = e if d is None else np.minimum(d, e)
            d = np.minimum(d, limb(P, Y(x, 2.16, 0), Y(x, 2.36, 0), 0.026, 0.036))
        for s in (1, -1): d = np.minimum(d, limb(P, Y(0.44, 1.72, 0.3 * s), Y(-0.6, 1.72, 0.3 * s), 0.024, 0.024))
        return d
    extra = [(blanket, cloth, 2600), (saddle, lambda V, N: np.tile([92, 62, 40], (len(V), 1)), 500)]
    def rope(P):
        d = None
        for a, b in [(Y(1.99, 2.17, 0), Y(1.99, 2.09, 0.085)), (Y(1.99, 2.17, 0), Y(1.99, 2.09, -0.085)), (Y(1.99, 2.09, 0.085), Y(1.7, 2.12, 0.125)), (Y(1.99, 2.09, -0.085), Y(1.7, 2.12, -0.125)), (Y(1.7, 2.12, 0.125), Y(1.63, 2.3, 0.05)), (Y(1.7, 2.12, -0.125), Y(1.63, 2.3, -0.05)), (Y(1.63, 2.3, 0.05), Y(1.63, 2.3, -0.05))]: e = limb(P, a, b, 0.013, 0.013); d = e if d is None else np.minimum(d, e)
        return d
    extra.append((rope, lambda V, N: np.where((np.floor(V[:, 0] * 30) % 2 == 0)[:, None], [150, 30, 32], [30, 24, 22]), 420))
    head = (0.8, 1.35 + dy, 1.9)
    return body, paint, extra, ((-1.25, 0 if lying else -0.01, -0.62), (2.3, 2.55 + dy, 0.62)), head, 5200

def donkey():
    def body(P):
        d = chain(P, [((0.36, 0.86, 0), 0.2), ((0, 0.84, 0), 0.235), ((-0.38, 0.9, 0), 0.19)], 0.08); d = smin(d, chain(P, [((0.42, 0.92, 0), 0.17), ((0.62, 1.1, 0), 0.115), ((0.76, 1.27, 0), 0.09)], 0.06), 0.09); d = smin(d, egg(P, (0.56, 1.16, 0), (0.24, 0.1, 0.02)), 0.03) if False else smin(d, limb(P, (0.42, 1.1, 0), (0.72, 1.38, 0), 0.02, 0.03), 0.04)
        d = smin(d, chain(P, [((0.78, 1.3, 0), 0.095), ((0.92, 1.18, 0), 0.08), ((1.06, 1.02, 0), 0.058), ((1.1, 0.97, 0), 0.06)], 0.03), 0.05)
        for s in (1, -1):
            d = smin(d, chain(P, [((0.74, 1.36, 0.05 * s), 0.025), ((0.7, 1.5, 0.085 * s), 0.036), ((0.67, 1.62, 0.1 * s), 0.01)], 0.02), 0.02); d = smin(d, egg(P, (0.855, 1.27, 0.065 * s), (0.04, 0.025, 0.02)), 0.02)
            f = 0.04 * s; d = smin(d, chain(P, [((0.34, 0.82, 0.1 * s), 0.12), ((0.33, 0.56, 0.11 * s), 0.065), ((0.35 + f, 0.36, 0.1 * s), 0.046), ((0.34 + f, 0.12, 0.1 * s), 0.03), ((0.36 + f, 0.035, 0.1 * s), 0.045)], 0.03), 0.05)
            d = smin(d, chain(P, [((-0.37, 0.86, 0.1 * s), 0.15), ((-0.34, 0.62, 0.11 * s), 0.09), ((-0.47 - f, 0.42, 0.1 * s), 0.048), ((-0.44 - f, 0.12, 0.1 * s), 0.03), ((-0.42 - f, 0.035, 0.1 * s), 0.045)], 0.03), 0.05)
        return smin(d, chain(P, [((-0.55, 0.98, 0), 0.035), ((-0.63, 0.8, 0), 0.018), ((-0.64, 0.52, 0), 0.035)], 0.02), 0.03)
    def paint(V, N):
        c = np.tile([128, 116, 106], (len(V), 1)).astype(float); c += (np.clip(-N[:, 1], 0, 1) * (V[:, 1] > 0.4))[:, None] * (np.array([205, 196, 184]) - c) * 0.8; m = np.clip((V[:, 0] - 0.97) / 0.05, 0, 1); c += m[:, None] * (np.array([214, 206, 196]) - c); c[(np.abs(V[:, 2]) < 0.025) & (N[:, 1] > 0.3) & (V[:, 0] < 0.8)] = [62, 52, 46]; c[(np.abs(V[:, 0] - 0.3) < 0.025) & (V[:, 1] > 0.85)] = [74, 62, 55]; c[V[:, 1] < 0.045] = [42, 34, 30]; c[(V[:, 0] < -0.55) & (V[:, 1] < 0.62)] = [50, 42, 38]; c[(V[:, 0] > 1.1) & (V[:, 1] < 1.0)] = [90, 78, 72]
        for s in (1, -1): c[np.linalg.norm(V - np.array((0.875, 1.25, 0.073 * s)), axis=1) < 0.02] = [14, 10, 8]; c[np.linalg.norm(V - np.array((0.875, 1.25, 0.073 * s)), axis=1).clip(0.02, 0.045) < 0.034] *= 1.0
        return c
    def blanket(P): return np.maximum(np.abs(body(P) - 0.022) - 0.01, np.maximum(np.abs(P[..., 0] + 0.02) - 0.26, 0.78 - P[..., 1]))
    def cloth(V, N): return np.tile([255, 0, 255], (len(V), 1))
    return body, paint, [(blanket, cloth, 900)], ((-0.75, -0.01, -0.3), (1.25, 1.7, 0.3)), (0.5, 1.0, 1.0), 3400

def goat(graze):
    def body(P):
        d = chain(P, [((0.24, 0.53, 0), 0.135), ((0, 0.5, 0), 0.16), ((-0.25, 0.54, 0), 0.13)], 0.05); d = smin(d, chain(P, [((0.28, 0.58, 0), 0.1), ((0.42, 0.5 if graze else 0.72, 0), 0.07), ((0.53, 0.28 if graze else 0.84, 0), 0.055)], 0.04), 0.05)
        h = (0.55, 0.22) if graze else (0.55, 0.87); m = (0.6, 0.05) if graze else (0.7, 0.8); d = smin(d, chain(P, [((h[0], h[1], 0), 0.06), ((m[0], m[1], 0), 0.034)], 0.02), 0.03); up = (-0.05, 0.13) if not graze else (-0.13, 0.05)
        for s in (1, -1):
            d = smin(d, limb(P, (h[0] - 0.02, h[1] + 0.02, 0.05 * s), (h[0] - 0.01, h[1] - 0.06, 0.115 * s), 0.018, 0.016), 0.02); d = smin(d, chain(P, [((h[0] - 0.01, h[1] + 0.04, 0.025 * s), 0.016), ((h[0] + up[0], h[1] + up[1], 0.05 * s), 0.011), ((h[0] + up[0] * 2.2, h[1] + up[1] * 1.15, 0.09 * s), 0.005)], 0.01), 0.012)
            f = 0.03 * s; d = smin(d, chain(P, [((0.22, 0.48, 0.07 * s), 0.075), ((0.22, 0.3, 0.075 * s), 0.036), ((0.22 + f, 0.1, 0.07 * s), 0.02), ((0.23 + f, 0.025, 0.07 * s), 0.026)], 0.02), 0.03); d = smin(d, chain(P, [((-0.24, 0.5, 0.07 * s), 0.095), ((-0.22, 0.34, 0.075 * s), 0.05), ((-0.3 - f, 0.23, 0.07 * s), 0.028), ((-0.28 - f, 0.1, 0.07 * s), 0.02), ((-0.27 - f, 0.025, 0.07 * s), 0.026)], 0.02), 0.03)
        ny = np.sin(P[..., 0] * 95) * np.sin(P[..., 2] * 80 + 2) * 0.006; d = d + ny * (P[..., 1] > 0.3); return smin(d, limb(P, (-0.37, 0.62, 0), (-0.43, 0.66, 0), 0.025, 0.02), 0.02)
    def paint(V, N):
        c = np.tile([34, 27, 24], (len(V), 1)).astype(float); c += (V[:, 1] < 0.14)[:, None] * (np.array([70, 58, 50]) - c); h = (0.55, 0.22) if graze else (0.55, 0.87)
        horn = (np.linalg.norm(V[:, :2] - np.array([h[0] + (-0.11 if graze else -0.07), h[1] + (0.05 if graze else 0.11)]), axis=1) < 0.075) & (np.abs(V[:, 2]) > 0.02); c[horn] = [122, 108, 92]; return c
    return body, paint, [], ((-0.5, -0.01, -0.2), (0.8, 1.12, 0.2)), ((0.3, 0.55, 0.5)), 1500

def mesh(f, lo, hi, step, want):
    ax = [np.arange(a - step * 2, b + step * 3, step) for a, b in zip(lo, hi)]; G = np.stack(np.meshgrid(*ax, indexing='ij'), -1); D = np.concatenate([f(G[i:i + 12]) for i in range(0, len(G), 12)])
    V, F, _, _ = marching_cubes(D, 0); F = F[:, ::-1]; V = V * step + np.array([a[0] for a in ax])
    if len(F) > want: V, F = fs.simplify(V.astype(np.float32), F.astype(np.int32), target_reduction=1 - want / len(F), agg=4)
    e = step * 0.6; N = np.stack([f(V + np.eye(3)[i] * e) - f(V - np.eye(3)[i] * e) for i in range(3)], -1); N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
    a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]
    if (np.einsum('ij,ij->i', np.cross(b - a, c - a), N[F[:, 0]]) > 0).mean() < 0.5: F = F[:, ::-1]
    return V, N, F

out, head, pos = [], {}, 0
for name, (body, paint, extra, (lo, hi), neck, want), step in [('camel', camel(False), 0.022), ('camel-lying', camel(True), 0.022), ('donkey', donkey(), 0.014), ('goat', goat(False), 0.009), ('goat-grazing', goat(True), 0.009)]:
    Vs, Ns, Cs, Fs, n = [], [], [], [], 0
    for k, (f, col, w) in enumerate([(body, paint, want), *extra]):
        V, N, F = mesh(f, lo, hi, step if k == 0 else step * 0.62, w); c = np.asarray(col(V, N), float); c = np.clip(c if c[0][1] == 0 else c * (1 + (rng.random(len(V))[:, None] - 0.5) * (0.1 if k == 0 else 0.03)), 0, 255); Vs.append(V); Ns.append(N); Cs.append(c); Fs.append(F + n); n += len(V)
    V, N, C, F = (np.concatenate(q) for q in (Vs, Ns, Cs, Fs)); move = np.clip((V[:, 0] - neck[0]) / (0.35 * (hi[0] - neck[0]) + 0.2), 0, 1) ** 1.5
    V[:, 1] = np.maximum(V[:, 1], -0.01); assert n < 65536; blob = np.round(V * 1000).astype('<i2').tobytes(); q = [blob]; q.append(b'\0' * (-len(blob) % 4)); q.append(np.concatenate([np.round(N * 127).astype(np.int8), np.zeros((n, 1), np.int8)], 1).tobytes()); q.append(np.concatenate([C, move[:, None] * 255], 1).round().astype(np.uint8).tobytes()); ix = F.astype('<u2').tobytes(); q += [ix, b'\0' * (-len(ix) % 4)]
    b = b''.join(q); head[name] = dict(at=pos, n=n, tris=len(F), neck=[float(neck[0]), float(neck[1])]); out.append(b); pos += len(b); print(name, n, 'corners', len(F), 'triangles')
o = os.path.join(HERE, '..', 'public', 'south'); open(os.path.join(o, 'animals.bin'), 'wb').write(b''.join(out)); json.dump(head, open(os.path.join(o, 'animals.json'), 'w')); print(pos // 1024, 'KB')
