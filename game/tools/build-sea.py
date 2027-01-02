# The land of the Dead Sea, for src/south/sea.js.   python3 tools/build-sea.py
# Made from public/deadsea/height.bin and road.json (Copernicus GLO-30, 5.2 km of the real shore below the Panorama road, see build-deadsea.py).
# North and south of these 5 km the same hills are mirrored, and the far shore is made up: both are far away in the haze. The beach itself is shaped here.
# Writes public/south/rock-sea.webp, sand-sea.webp, sea.bin (heights, gzip), sea.webp (colours), sea-m.webp (red: rock, green: open sky) and sea.json. Heights are lifted by 900 m: the game does not like ground far below zero.
import json, gzip, os, numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter as G, gaussian_filter1d as G1
HERE = os.path.dirname(os.path.abspath(__file__)); PUB = os.path.join(HERE, '../public'); OUT = PUB + '/south'
d = json.load(open(PUB + '/deadsea/road.json'))['grid']; H = np.fromfile(PUB + '/deadsea/height.bin', np.int16).reshape(d['n'], d['n']) / 10.
LIFT, WATER, STEP = 900., -440., 10.; SEA = WATER + LIFT; OX, OZ = -575., 300.   # the zero point: the water's edge below the hotel
x0, x1, z0, z1 = -7600., 3300., -4300., 4300.
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
xs, zs = np.arange(x0, x1 + 1, STEP), np.arange(z0, z1 + 1, STEP); X, Z = np.meshgrid(xs, zs)
u, v = (X + OX - d['x0']) / d['step'], (Z + OZ - d['z0']) / d['step']; n = d['n'] - 1
v = np.abs((v + n * 4) % (2 * n)); v = np.where(v > n, 2 * n - v, v)  # mirrored north and south
h = map_coordinates(H, [v, np.clip(u, 0, n)], order=1)
# the edge of the water for every z, and how far each place is from it
first = np.array([np.argmax((h[j] > -424) & (xs > -1200)) for j in range(len(zs))]); edge = G1(xs[first], 9, mode='nearest')
edge = edge - np.interp(0, zs, edge); D = X - edge[:, None]
land = WATER + .042 * D + .00026 * D ** 2 + .9 * np.sin(Z / 90) * smooth(20, 90, D)
k = smooth(110, 300, D); y = land * (1 - k) + np.maximum(h, WATER + 6) * k
deep = WATER - 2.1 * (1 - np.exp(D / 16)) - 5 * smooth(-30, -130, D) - 34 * smooth(-110, -700, D) - 150 * smooth(-600, -2600, D)
y = np.where(D < 0, deep, y)
# the hills of the other shore, in the haze
rng = np.random.default_rng(4); ns = lambda s: (lambda q: q / q.std())(G(rng.standard_normal(y.shape), s))
far = smooth(-5600, -7300, X); y = y * (1 - far) + (WATER + 20 + (430 + 90 * ns(60) + 45 * ns(22) + 16 * ns(8)) * smooth(-5900, -7400, X)) * far
gz, gx = np.gradient(G(y, .8), STEP); slope = np.hypot(gx, gz); rock = np.clip(smooth(.3, .62, slope), 0, 1) * (D > 60) + far * .8; rock = np.clip(rock, 0, 1)
lo = G(y, 4.2); y = y + .7 * (y - lo) * rock * (D > 150)
sky = np.zeros_like(y)
for a in np.arange(12) * np.pi / 6:
    m = np.zeros_like(y)
    for r in (2, 4, 7, 12, 20, 32):
        q = map_coordinates(y, np.mgrid[0:len(zs), 0:len(xs)] + np.array([np.sin(a) * r, np.cos(a) * r])[:, None, None], order=1, mode='nearest'); m = np.maximum(m, (q - y) / (r * 10))
    sky += 1 - m / np.hypot(1, m)
sky /= 12
# colours: pale marl low down, ochre and red brown higher up, darker gullies
a = np.clip((y - SEA + LIFT) / 420, 0, 1)[..., None]; t = (.5 + .16 * ns(7) + .1 * ns(2.2))[..., None]
c = np.array([.60, .535, .455]) * (1 - a) + np.array([.52, .405, .32]) * a; c = c * (.78 + .44 * t) * (.72 + .28 * sky[..., None])
c = np.clip(c, .02, .95)
Image.fromarray((c * 255).astype('u1')).save(f'{OUT}/sea.webp', quality=82, method=6)
Image.fromarray((np.stack([rock, sky, rock * 0], -1) * 255).clip(0, 255).astype('u1')).save(f'{OUT}/sea-m.webp', quality=78, method=6)
Y = y + LIFT; base = float(np.floor(Y.min())); V = np.round((Y - base) * 20).astype(np.int32); q = np.diff(np.c_[np.zeros((len(V), 1), int), V], axis=1); q[1:] -= q[:-1].copy()
raw = q.astype('<i2').view('u1').reshape(-1, 2); open(f'{OUT}/sea.bin', 'wb').write(gzip.compress(np.r_[raw[:, 0], raw[:, 1]].tobytes(), 9, mtime=0))
json.dump(dict(x0=x0, z0=z0, step=STEP, nx=len(xs), nz=len(zs), base=base, px=len(xs), pz=len(zs), sea=SEA, edge=[round(float(e), 1) for e in edge[::4]], points={}), open(f'{OUT}/sea.json', 'w'), separators=(',', ':'))
print(Y.shape, base, Y.max(), {f: os.path.getsize(f'{OUT}/{f}') // 1024 for f in os.listdir(OUT) if f.startswith('sea')}); j = int((0 - z0) / STEP)
print([round(float(Y[j, int((x - x0) / STEP)] - SEA), 1) for x in (-600, -130, -60, -30, -10, 0, 10, 50, 100, 150, 200, 300, 500, 900, 1500)])
# the surfaces: crusty ground (pebbles, salt grains) and layered rock. red, green: the slope; blue: how bright
def tile(n, *bands):
    o = np.zeros((n, n)); f = np.fft.fftfreq(n) * n; fx, fy = np.meshgrid(f, f)
    for c, w, sx, sy, a in bands:
        r = np.hypot(fx * sx, fy * sy); F = np.exp(-((np.log(r + 1e-6) - np.log(c)) ** 2) / (2 * w * w)); q = np.fft.ifft2(np.fft.fft2(rng.standard_normal((n, n))) * F).real; o += a * q / q.std()
    return o / o.std()
def cells(n, k):
    p = (np.stack(np.meshgrid(np.arange(k), np.arange(k)), -1).reshape(-1, 2) + rng.random((k * k, 2)) * .9) * n / k; g = np.stack(np.meshgrid(np.arange(n), np.arange(n)), -1).astype(float); d = np.full((n, n), 1e9)
    for a in (-n, 0, n):
        for b in (-n, 0, n):
            for q in p + [a, b]:
                if q[0] < -60 or q[1] < -60 or q[0] > n + 60 or q[1] > n + 60: continue
                x0_, x1_, y0_, y1_ = [int(np.clip(t, 0, n)) for t in (q[0] - 60, q[0] + 60, q[1] - 60, q[1] + 60)]
                s = g[y0_:y1_, x0_:x1_]; d[y0_:y1_, x0_:x1_] = np.minimum(d[y0_:y1_, x0_:x1_], np.hypot(s[..., 0] - q[0], s[..., 1] - q[1]))
    return np.sqrt(np.clip(1 - (d / (n / k * .72)) ** 2, 0, 1))
def save(name, hgt, alb, k):
    dx, dy = (np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)) * k, (np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)) * k; l = np.sqrt(dx * dx + dy * dy + 1)
    Image.fromarray((np.stack([.5 - dx / l / 2, .5 + dy / l / 2, np.clip(alb, 0, 1)], -1) * 255).astype('u1')).save(f'{OUT}/{name}.webp', quality=58, method=6)
n = 1024; c1, c2 = cells(n, 26), cells(n, 64); m = tile(n, (6, .7, 1, 1, 1), (40, .6, 1, 1, .5)); hh = c1 * .8 * (m > .1) + c2 * .35 + tile(n, (150, .5, 1, 1, .12)); save('sand-sea', hh, .5 + .12 * m + .16 * (hh - hh.mean()), 2.2)
b = tile(n, (14, .7, .18, 1, 1), (60, .5, .2, 1, .55)); e = tile(n, (20, .8, 1, .6, .8), (120, .6, 1, 1, .35)); hh = np.tanh(b * 1.3) + .5 * e; save('rock-sea', hh, .5 + .11 * b + .13 * e, 1.5)
print({f: os.path.getsize(f'{OUT}/{f}') // 1024 for f in os.listdir(OUT) if 'sea' in f})
