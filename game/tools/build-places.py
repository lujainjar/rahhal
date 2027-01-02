# The land of Aqaba, Jerash and Ajloun, for src/south/.   python3 tools/build-places.py <folder> [aqaba jerash ajloun]
# The folder holds the Copernicus GLO-30 heights N29_00_E034_00.tif, N29_00_E035_00.tif, N32_00_E035_00.tif. The colours are made here, from height, slope and noise.
# Writes public/south/<place>.bin (heights, gzip), <place>.webp (colours), <place>-m.webp (red: rock, green: open sky, blue: how green), <place>.json, rock-<place>.webp and sand-<place>.webp.
import sys, os, json, gzip, numpy as np, tifffile
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter as G, distance_transform_edt as far_, label
SRC = sys.argv[1]; HERE = os.path.dirname(os.path.abspath(__file__)); OUT = HERE + '/../public/south'
AREA = {  # the zero point (latitude, longitude), x0 x1 z0 z1 in metres, metres between heights, how much everything is lifted
    'aqaba': (29.5208, 35.0005, -7000, 4200, -4600, 4800, 10., 100),   # the plaza of the big flag
    'jerash': (32.2765, 35.8908, -2600, 2600, -2600, 2600, 8., 0),     # the Oval Plaza
    'ajloun': (32.3252, 35.7273, -3200, 3200, -3200, 3200, 8., 0),     # the castle
}
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
tif = lambda n: tifffile.imread(f'{SRC}/{n}.tif').astype(float)
def tile(rng, n, *bands):
    o = np.zeros((n, n)); f = np.fft.fftfreq(n) * n; fx, fy = np.meshgrid(f, f)
    for c, w, sx, sy, a in bands:
        r = np.hypot(fx * sx, fy * sy); F = np.exp(-((np.log(r + 1e-6) - np.log(c)) ** 2) / (2 * w * w)); q = np.fft.ifft2(np.fft.fft2(rng.standard_normal((n, n))) * F).real; o += a * q / q.std()
    return o / o.std()
def surface(name, hgt, alb, k):
    dx, dy = (np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)) * k, (np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)) * k; l = np.sqrt(dx * dx + dy * dy + 1)
    Image.fromarray((np.stack([.5 - dx / l / 2, .5 + dy / l / 2, np.clip(alb, 0, 1)], -1) * 255).astype('u1')).save(f'{OUT}/{name}.webp', quality=56, method=6)
for name in sys.argv[2:] or AREA:
    lat, lon, x0, x1, z0, z1, st, lift = AREA[name]; rng = np.random.default_rng(len(name) * 7); KX = 111320 * np.cos(np.radians(lat))
    X, Z = np.meshgrid(np.arange(x0, x1 + 1, st), np.arange(z0, z1 + 1, st)); la, lo = lat - Z / 110860, lon + X / KX
    if name == 'aqaba': y = map_coordinates(np.hstack([tif('N29_00_E034_00'), tif('N29_00_E035_00')]), [(30 - la) * 3600, (lo - 34) * 3600], order=3, mode='nearest')
    else: y = map_coordinates(tif('N32_00_E035_00'), [(33 - la) * 3600, (lo - 35) * 3600], order=3, mode='nearest')
    ns = lambda s: (lambda q: q / q.std())(G(rng.standard_normal(y.shape), s / st)); extra = {}
    if name == 'aqaba':
        wet = G((y < .7).astype(float), 1.2) > .5; lab, n = label(wet); big = lab == np.bincount(lab[lab > 0]).argmax(); l2, n2 = label(~big); size = np.bincount(l2.ravel()); big = big | (size[l2] < 400) & ~big  # only the gulf itself is water, and no specks of land in it
        y = G(y, .9) * (1 - .5 * smooth(40, 5, y)) + .5 * smooth(40, 5, y) * G(y, 3.5); D = far_(~big) * st - far_(big) * st   # metres from the edge of the water, plus: land
        D = G(D, 1.6); shore = np.clip(D, 0, None); y = np.where(D > 0, np.minimum(np.maximum(y, .5), .034 * shore + .6 + np.maximum(0, shore - 60) * .25) , 0)
        reef = smooth(-700, -610, Z) * (1 - smooth(-330, -250, Z)) * (X > -1200); d = -np.minimum(D, 0)
        plain = .042 * d + 55 * smooth(90, 900, d) + 90 * smooth(700, 2600, d); shelf = .9 + 3.2 * smooth(8, 70, d) + 62 * smooth(105, 520, d) + 80 * smooth(700, 2600, d)
        y = np.where(D > 0, y, -(plain * (1 - reef) + np.minimum(shelf, .07 * d) * (d < 20) * reef + shelf * (d >= 20) * reef)); extra = dict(sea=lift)
    else: y = G(y, 1.3)
    gz, gx = np.gradient(G(y, .8), st); slope = np.hypot(gx, gz)
    rock = smooth(.3, .62, slope) if name == 'aqaba' else smooth(.42, .8, slope) * .8
    if name == 'aqaba': rock = rock * (y > 3); y = y + (1.0 * (y - G(y, 5)) + .5 * (y - G(y, 2))) * rock
    sky = np.zeros_like(y)
    for a in np.arange(12) * np.pi / 6:
        m = np.zeros_like(y)
        for r in (2, 4, 7, 12, 20, 32):
            q = map_coordinates(y, np.mgrid[0:y.shape[0], 0:y.shape[1]] + np.array([np.sin(a) * r, np.cos(a) * r])[:, None, None], order=1, mode='nearest'); m = np.maximum(m, (q - y) / (r * st))
        sky += (1 - m / np.hypot(1, m)) / 12
    t = (.5 + .17 * ns(70) + .1 * ns(22))[..., None]; mix = lambda a, b, k: np.array(a) * (1 - k) + np.array(b) * k; s_ = smooth(.15, .5, slope)[..., None]
    if name == 'aqaba': c = mix([.66, .60, .51], [.47, .385, .33], s_); c = c * (.78 + .44 * t); green = np.zeros_like(y)
    elif name == 'jerash': green = np.clip(.62 + .22 * ns(110) + .14 * ns(30) - .5 * smooth(.3, .7, slope), 0, 1); c = mix([.60, .52, .37], [.33, .40, .17], green[..., None]) * (.78 + .44 * t)
    else: green = np.clip(.8 + .2 * ns(130) + .12 * ns(34) - .35 * smooth(.45, .9, slope), 0, 1); c = mix([.50, .33, .22], [.24, .35, .12], green[..., None]) * (.74 + .5 * t)
    c = np.clip(c * (.7 + .3 * sky[..., None]), .02, .95)
    Image.fromarray((c * 255).astype('u1')).save(f'{OUT}/{name}.webp', quality=80, method=6); Image.fromarray((np.stack([rock, sky, green], -1) * 255).clip(0, 255).astype('u1')).save(f'{OUT}/{name}-m.webp', quality=78, method=6)
    Y = y + lift; base = float(np.floor(Y.min())); V = np.round((Y - base) * 20).astype(np.int32); q = np.diff(np.c_[np.zeros((len(V), 1), int), V], axis=1); q[1:] -= q[:-1].copy()
    raw = q.astype('<i2').view('u1').reshape(-1, 2); open(f'{OUT}/{name}.bin', 'wb').write(gzip.compress(np.r_[raw[:, 0], raw[:, 1]].tobytes(), 9, mtime=0))
    json.dump(dict(x0=x0, z0=z0, step=st, nx=Y.shape[1], nz=Y.shape[0], base=base, px=Y.shape[1] * st / 10, pz=Y.shape[0] * st / 10, points={}, **extra), open(f'{OUT}/{name}.json', 'w'), separators=(',', ':'))
    n = 1024
    if name == 'aqaba':
        hh = tile(rng, n, (30, .6, 1, 1, .5), (110, .6, 1, 1, .8), (9, .5, .5, 1.2, .5)); surface('sand-aqaba', hh * .5, .5 + .1 * hh, 1.1); e = np.tanh(1.4 * tile(rng, n, (9, .7, 1, .35, 1), (34, .6, 1, .6, .7))) + .3 * tile(rng, n, (100, .6, 1, 1, 1)); surface('rock-aqaba', e, .5 + .17 * e, 1.5)
    elif name == 'jerash':
        hh = tile(rng, n, (70, .6, 1, 1, .7), (170, .5, 1, 1, .8), (10, .6, 1, 1, .5)); surface('sand-jerash', hh * .6, .5 + .14 * hh, 1.2); e = np.tanh(1.5 * tile(rng, n, (12, .6, 1, 1, 1), (50, .6, 1, 1, .6))); surface('rock-jerash', e, .5 + .15 * e, 1.4)
    else:
        hh = tile(rng, n, (120, .5, 1, 1, 1), (26, .6, 1, 1, .6), (240, .4, 1, 1, .6)); surface('sand-ajloun', hh * .7, .5 + .16 * hh, 1.3); e = np.abs(tile(rng, n, (10, .6, 1, 1, 1), (40, .6, 1, .7, .7))); surface('rock-ajloun', -e, .78 - .22 * e, 1.6)
    print(name, Y.shape, base, Y.max().round(), {f: os.path.getsize(f'{OUT}/{f}') // 1024 for f in os.listdir(OUT) if name in f})
