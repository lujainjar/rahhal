# The land of Petra and Wadi Rum, for src/south/.   python3 tools/build-south.py [folder]
# The folder holds N30.tif and N29.tif (Copernicus GLO-30 heights, tiles E035) and petraC.npy, rumC.npy (Sentinel-2 L2A red, green, blue at 10 m, 29 May 2026).
# The line of the Siq and the points of the landmarks: (c) OpenStreetMap contributors (tools/south-map.json).
# Writes public/south/<place>.bin (heights, gzip), <place>.webp (colours), <place>-m.webp (red: rock, green: open sky, blue: shrubs) and <place>.json.
import sys, os, json, gzip, numpy as np, tifffile
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter as G, maximum_filter, minimum_filter, zoom, gaussian_filter1d
D = sys.argv[1] if len(sys.argv) > 1 and sys.argv[1] != 'petra' else '/tmp/so'
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '../public/south'); os.makedirs(OUT, exist_ok=True)
MAP = json.load(open(os.path.join(HERE, 'south-map.json')))
KZ = 110860.
AREAS = {  # north edge of the tile, borders, the zero point, metres between heights
    'petra': ('N30.tif', 31, (30.305, 30.345, 35.42, 35.475), (35.4515868, 30.3220852), 10.),
    'rum': ('N29.tif', 30, (29.45, 29.655, 35.37, 35.51), (35.4218341, 29.5747766), 20.),
}
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def land(name):
    tif, top, (s, n, w, e), O, step = AREAS[name]
    KX = 111320 * np.cos(np.radians(O[1]))
    x0, x1, z0, z1 = (w - O[0]) * KX, (e - O[0]) * KX, (O[1] - n) * KZ, (O[1] - s) * KZ
    H = tifffile.imread(f'{D}/{tif}').astype(float)
    nx, nz = int((x1 - x0) / 10) + 1, int((z1 - z0) / 10) + 1
    X, Z = np.meshgrid(x0 + np.arange(nx) * 10., z0 + np.arange(nz) * 10.)
    h = map_coordinates(H, [(top - (O[1] - Z / KZ)) * 3600, (O[0] + X / KX - 35) * 3600], order=3)
    C = np.load(f'{D}/{name}C.npy'); ch, cw = C.shape[:2]
    c = np.stack([map_coordinates(C[..., i], [(Z - z0) / (z1 - z0) * (ch - 1), (X - x0) / (x1 - x0) * (cw - 1)], order=1, mode='nearest') for i in range(3)], -1)
    gz, gx = np.gradient(G(h, 1), 10.); slope = np.hypot(gx, gz)
    lum = c.mean(-1); rough = np.sqrt(G((lum - G(lum, 3)) ** 2, 2)) / G(lum, 6)
    rock = np.clip(smooth(.16, .42, G(slope, .8)) + smooth(.06, .12, rough) * smooth(.05, .16, slope), 0, 1)
    if name == 'rum':  # the sand of Rum is redder than its rock
        red = c[..., 0] / c[..., 2]; rock = np.clip(rock * 1.1 - .55 * smooth(2.5, 2.9, red) * (1 - smooth(.3, .6, slope)), 0, 1)
    # 30 m heights round every cliff off. Make them steep again, never beyond the heights round them
    lo, hi = minimum_filter(h, 9), maximum_filter(h, 9)
    k = 1.5 if name == 'rum' else 1.1
    sharp = np.clip(h + k * (h - G(h, 4.2)) * G(rock, 1), lo, hi)
    # cracks: what is dark in the picture lies deeper
    crack = np.clip((lum - G(lum, 3.2)) / G(lum, 6), -.35, .18)
    sharp = sharp + crack * (34 if name == 'rum' else 26) * G(rock, .7)
    flat = 1 - G(rock, 2); sharp = sharp * (1 - flat) + G(h, 2) * flat
    # how much of the sky each place sees
    sky = np.zeros_like(h)
    for a in np.arange(12) * np.pi / 6:
        m = np.zeros_like(h)
        for r in (2, 4, 7, 12, 20, 32):
            q = map_coordinates(sharp, np.mgrid[0:nz, 0:nx] + np.array([np.sin(a) * r, np.cos(a) * r])[:, None, None], order=1, mode='nearest')
            m = np.maximum(m, (q - sharp) / (r * 10))
        sky += 1 - m / np.hypot(1, m)
    sky = np.clip(sky / 12, 0, 1)
    # colours: as light as the ground really is. The shade of that morning is taken out, or it would stay there all day
    lin = np.clip(c, 1, None) / 10000
    gz, gx = np.gradient(G(h, .8), 10.); nl = 1 / np.sqrt(1 + gx * gx + gz * gz); el, az = np.radians(68), np.radians(110)
    light = np.clip((np.sin(el) - (gx * np.sin(az) - gz * np.cos(az)) * np.cos(el)) * nl, .25, 1.4) / np.sin(el)
    lin = lin / (light ** .7)[..., None]
    m = lin.mean(-1, keepdims=True); sat = 1.42 if name == 'rum' else 1.5
    lin = np.clip(m + (lin - m) * sat, .01, .9) * (.86 if name == 'rum' else .9)
    srgb = np.where(lin < .0031308, lin * 12.92, 1.055 * lin ** (1 / 2.4) - .055)
    Image.fromarray((np.clip(srgb, 0, 1) * 255).astype('u1')).save(f'{OUT}/{name}.webp', quality=90, method=6)
    green = smooth(-.02, .05, (c[..., 1] - c[..., 0] * .86) / lum)
    Image.fromarray((np.stack([rock, sky, green * (1 - rock)], -1) * 255).clip(0, 255).astype('u1')).save(f'{OUT}/{name}-m.webp', quality=82, method=6)
    return dict(h=sharp, X=X, Z=Z, x0=x0, z0=z0, nx=nx, nz=nz, KX=KX, O=O, step=step)

def write(name, L, more):
    q = int(L['step'] / 10); h = L['h'] if q == 1 else G(L['h'], .55)
    h = h[::q, ::q]; base = float(np.floor(h.min())); v = np.round((h - base) * 20).astype(np.int32)
    d = np.diff(np.c_[np.zeros((len(v), 1), int), v], axis=1); d[1:] -= d[:-1].copy()  # small numbers pack better
    raw = d.astype('<i2'); data = np.r_[(raw.view('u1').reshape(-1, 2)[:, 0]), (raw.view('u1').reshape(-1, 2)[:, 1])].tobytes()
    open(f'{OUT}/{name}.bin', 'wb').write(gzip.compress(data, 9, mtime=0))
    json.dump(dict(x0=round(L['x0'], 2), z0=round(L['z0'], 2), step=L['step'], nx=h.shape[1], nz=h.shape[0], base=base, px=L['nx'], pz=L['nz'], **more), open(f'{OUT}/{name}.json', 'w'), separators=(',', ':'))
    print(name, h.shape, base, h.max(), {f: os.path.getsize(f'{OUT}/{f}') // 1024 for f in os.listdir(OUT) if f.startswith(name)})

# the way up to the Monastery: no map data at hand, so it is the easiest way through the real heights. It follows Wadi ed-Deir, as the real steps do
def climb(L, a, b, hard=.28, every=2):
    from skimage.graph import route_through_array
    h = G(L['h'], .8); gz, gx = np.gradient(h, 10.); cost = 1 + (np.hypot(gx, gz) / hard) ** 2.2; ij = lambda p: (round((p[1] - L['z0']) / 10), round((p[0] - L['x0']) / 10))
    P = np.array([[L['x0'] + j * 10, L['z0'] + i * 10] for i, j in route_through_array(cost, ij(a), ij(b), fully_connected=True, geometric=True)[0]], float)
    P = np.c_[gaussian_filter1d(P[:, 0], 1.3, mode='nearest'), gaussian_filter1d(P[:, 1], 1.3, mode='nearest')][::every]; return [[round(float(x), 1), round(float(z), 1)] for x, z in P]

def points(name, L): return {k: [round((a - L['O'][0]) * L['KX'], 1), round((L['O'][1] - b) * KZ, 1)] for k, (a, b) in MAP[name]['points'].items()}

def petra():
    L = land('petra'); xz = lambda P: np.c_[(P[:, 0] - L['O'][0]) * L['KX'], (L['O'][1] - P[:, 1]) * KZ]
    P = xz(np.array(MAP['petra']['siq'])); d = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
    s = np.arange(0, d[-1], 2.); line = np.c_[np.interp(s, d, P[:, 0]), np.interp(s, d, P[:, 1])]
    line = gaussian_filter1d(line, 1.6, axis=0, mode='nearest')
    at = lambda f, p: map_coordinates(f, [(p[:, 1] - L['z0']) / 10, (p[:, 0] - L['x0']) / 10], order=1)
    # the height data cannot see a gap of 3 m: it only sags there. Lift the rock again, the game cuts the gap itself (src/south/gorge.js)
    from scipy.spatial import cKDTree
    dist, near = cKDTree(line).query(np.c_[L['X'].ravel(), L['Z'].ravel()], distance_upper_bound=90); dist = dist.reshape(L['X'].shape); near = near.reshape(dist.shape)
    ends = smooth(2, 30, np.minimum(near, 9999).astype(float)) * smooth(0, 60, len(line) - near.astype(float)); w = (1 - smooth(22, 62, np.where(np.isfinite(dist), dist, 999))) * ends
    L['h'] = L['h'] + w * np.maximum(0, G(maximum_filter(L['h'], 11), 1.5) - L['h'])
    low = minimum_filter(L['h'], 7); print('floor', np.round(at(low, line)[::40]), 'top', np.round(at(maximum_filter(L['h'], 13), line)[::40]), 'length', d[-1])
    paths = {k: [[round(a, 1), round(b, 1)] for a, b in xz(np.array(v))] for k, v in MAP['petra']['paths'].items()}
    paths['climb'] = climb(L, (-1101, -880), (-1997, -1758))
    write('petra', L, dict(points=points('petra', L), paths=paths, siq=[[round(a, 2), round(b, 2)] for a, b in line]))

# where the jeeps drive: the flattest way between the places
def write_rum(L):
    way = lambda *p: [q for a, b in zip(p, p[1:]) for q in climb(L, a, b, .1, 4)]
    T = dict(south=way((0, 300), (150, 1500), (300, 4300), (150, 5905)), spring=way((110, 1300), (-1028, 1684)), dune=way((150, 1500), (2000, 1330)), little=way((300, 4800), (1980, 5980)), fruth=way((1980, 5980), (2560, 11650)), burdah=way((2560, 11650), (6480, 11290)), north=way((0, 220), (1150, -7050)))
    write('rum', L, dict(points=points('rum', L), tracks=T, climb=climb(L, (6500, 11300), (7080, 12010))))

if __name__ == '__main__':
    petra()
    if 'petra' in sys.argv: sys.exit()
    L = land('rum'); write_rum(L)
