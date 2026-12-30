# The Dead Sea hill climb: the real road up to the Panorama complex and the ground round it, for src/deadsea/.
# python3 tools/build-deadsea.py [folder]   folder holds segment.parquet and water.parquet (Overture) and cop.tif (Copernicus GLO-30, tile N31 E035)
# Heights: Copernicus GLO-30. Roads: (c) OpenStreetMap contributors via Overture Maps.
import sys, json, os, numpy as np, shapely, tifffile, pyarrow.parquet as pq
from scipy.ndimage import map_coordinates, gaussian_filter1d
D = sys.argv[1] if len(sys.argv) > 1 else '/tmp/ds'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../public/deadsea')
KX, KZ = 94720., 110860.
H = tifffile.imread(f'{D}/cop.tif').astype(float)
def dem(ll): return map_coordinates(H, [(32 - ll[:, 1]) * 3600, (ll[:, 0] - 35) * 3600], order=1)

T = pq.read_table(f'{D}/segment.parquet')
geoms = shapely.from_wkb(T['geometry'].to_pylist()); classes = T['class'].to_pylist()
# the race road: the long tertiary line from the shore (271 points) and the short piece that goes on from its top
main = next(i for i, (g, c) in enumerate(zip(geoms, classes)) if c == 'tertiary' and len(g.coords) == 271)
ext = next(i for i, (g, c) in enumerate(zip(geoms, classes)) if c == 'tertiary' and len(g.coords) == 9 and abs(max(p[0] for p in g.coords) - 35.5957) < .001)
P = np.array(geoms[main].coords)[::-1]
P = np.r_[P, np.array(geoms[ext].coords)[::-1][1:]]
m = P * [KX, KZ]
d = np.r_[0, np.cumsum(np.hypot(*np.diff(m, axis=0).T))]

# the line every 2 m, rounded off a little (the real bends stay), and its height, with no bumps and no slope over 14 %
s = np.arange(0, d[-1], 2.0)
ll = np.c_[np.interp(s, d, P[:, 0]), np.interp(s, d, P[:, 1])]
line = gaussian_filter1d(ll, 3.0, axis=0, mode='nearest')
h = gaussian_filter1d(dem(line), 22, mode='nearest')
for _ in range(4):
    for i in range(1, len(h)): h[i] = np.clip(h[i], h[i - 1] - .28, h[i - 1] + .28)
    for i in range(len(h) - 2, -1, -1): h[i] = np.clip(h[i], h[i + 1] - .28, h[i + 1] + .28)
    h = gaussian_filter1d(h, 6, mode='nearest')
start = int(np.argmax(h > -272)); finish = int(np.argmax(h > 135))
O = line[start]
def xz(ll): return np.c_[(ll[:, 0] - O[0]) * KX, (O[1] - ll[:, 1]) * KZ]
a = xz(line)
al = np.r_[0, np.cumsum(np.hypot(*np.diff(a, axis=0).T))]
t = np.arange(0, al[-1], 8.0)
road = np.c_[np.interp(t, al, a[:, 0]), np.interp(t, al, a[:, 1]), np.interp(t, al, h)]

# the Dead Sea
W = pq.read_table(f'{D}/water.parquet')
sea = max((g for g, k in zip(shapely.from_wkb(W['geometry'].to_pylist()), W['subtype'].to_pylist()) if g.geom_type.endswith('Polygon') and k == 'lake'), key=lambda g: g.area) # not the Mediterranean, which is far bigger

# the ground: a grid every 26 m, 5.2 x 5.2 km
STEP, N, X0, Z0 = 26.0, 201, -2300.0, -1400.0
gx, gz = np.meshgrid(X0 + np.arange(N) * STEP, Z0 + np.arange(N) * STEP)
gll = np.c_[O[0] + gx.ravel() / KX, O[1] - gz.ravel() / KZ]
gh = dem(gll)
wet = shapely.contains_xy(sea, gll[:, 0], gll[:, 1])
assert wet.any()
level = float(np.median(gh[wet]))
gh = np.where(wet, level - 3, np.maximum(gh, level + .6))
np.round(gh * 10).astype('<i2').tofile(f'{OUT}/height.bin')

# the drift lot: the flattest 130 x 90 m near the shore
G = gh.reshape(N, N); best = None
for j in range(4, N - 8):
    for i in range(4, N - 10):
        cut = G[j:j + 5, i:i + 7]
        if cut.min() < level + 1.5 or cut.max() > level + 45: continue
        cx, cz = X0 + (i + 3) * STEP, Z0 + (j + 2) * STEP
        near = np.min(np.hypot(road[:, 0] - cx, road[:, 1] - cz))
        if near < 160: continue
        cost = (cut.max() - cut.min()) + np.hypot(cx, cz) / 400 + (np.median(cut) - level) / 4 # flat, low by the water, not far
        if best is None or cost < best[0]: best = (cost, cx, cz, float(np.median(cut)))
lot = [round(v, 1) for v in best[1:]]

# the other real roads in the box, as simple lines
others = []
box = shapely.box(O[0] + X0 / KX, O[1] - (Z0 + (N - 1) * STEP) / KZ, O[0] + (X0 + (N - 1) * STEP) / KX, O[1] - Z0 / KZ)
KIND = {'trunk': 0, 'primary': 0, 'secondary': 1, 'tertiary': 1, 'unclassified': 2, 'residential': 2, 'service': 3, 'track': 4}
for i, (g, c) in enumerate(zip(geoms, classes)):
    if i in (main, ext) or c not in KIND: continue
    cut = g.intersection(box)
    for part in getattr(cut, 'geoms', [cut]):
        if part.geom_type != 'LineString' or part.is_empty: continue
        q = xz(np.array(part.simplify(2.5 / KX).coords))
        if np.hypot(*np.diff(q, axis=0).T).sum() > 25: others.append([KIND[c], [int(round(v)) for v in q.ravel()]])
data = {'grid': {'x0': X0, 'z0': Z0, 'step': STEP, 'n': N}, 'sea': round(level, 1), 'start': int(round(al[start] / 8)), 'finish': int(round(al[finish] / 8)),
        'lot': lot, 'road': [round(float(v), 1) for v in road.ravel()], 'others': others,
        'source': 'Heights: Copernicus GLO-30. Roads: (c) OpenStreetMap contributors via Overture Maps.'}
json.dump(data, open(f'{OUT}/road.json', 'w'), separators=(',', ':'))
r = road[data['start']:data['finish'] + 1]
k = np.abs(np.diff(np.unwrap(np.arctan2(*np.diff(road[:, :2], axis=0).T)))) / 8
print('race', round((data['finish'] - data['start']) * 8), 'm, from', r[0, 2].round(1), 'to', r[-1, 2].round(1), 'sea', level, 'lot', lot, 'points', len(road), 'tightest radius', round(1 / k.max(), 1),
      'max slope', round(float(np.abs(np.diff(road[:, 2])).max() / 8), 3))
