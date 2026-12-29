"""Turns open map data into the city files the game loads (public/city/).
Input: Overture Maps parquet files (tools/get-city-data.py) and Copernicus GLO-30 heights.
Units in the files: decimetres, x = east, z = south, measured from each region's corner. Origin 31.95N 35.9275E."""
import pyarrow.parquet as pq, shapely, numpy as np, json, os, sys, math, collections, struct, zlib
from shapely import STRtree
RAW, OUT = sys.argv[1], sys.argv[2]
KX, KZ, LON, LAT = 94460.0, 110868.0, 35.9275, 31.95
REG, CELL = 2000, 400
W, S, E, N = 35.80, 31.865, 36.02, 32.055
X0 = math.floor((W - LON) * KX / REG); X1 = math.ceil((E - LON) * KX / REG)
Z0 = math.floor((LAT - N) * KZ / REG); Z1 = math.ceil((LAT - S) * KZ / REG)
os.makedirs(OUT, exist_ok=True)
proj = lambda g: shapely.transform(g, lambda a: np.column_stack([(a[:, 0] - LON) * KX, (LAT - a[:, 1]) * KZ]))
geo = lambda T: proj(shapely.from_wkb(T["geometry"].to_pylist()))
read = lambda n: pq.read_table(f"{RAW}/{n}.parquet")
rng = np.random.default_rng(7)

# ---------- roads ----------
WID = dict(motorway=11, trunk=10.5, primary=10, secondary=9, tertiary=8, residential=6, living_street=5, unclassified=6, service=4, unknown=5, pedestrian=5, footway=1.8, steps=3, path=1.4, track=3, cycleway=1.8)
CLS = list(WID)
T = read("segment"); g = geo(T)
names, nameix, roads = [], {}, []
flags = T["road_flags"].to_pylist()
for q, st, c, n, f, a in zip(g, T["subtype"].to_pylist(), T["class"].to_pylist(), T["names"].to_pylist(), flags, T["access_restrictions"].to_pylist()):
    if st != "road" or c not in WID or q.geom_type != "LineString": continue
    fl = {v for r in (f or []) for v in (r["values"] or []) if not r.get("between")}
    if "is_tunnel" in fl or "is_under_construction" in fl: continue
    q = q.simplify(0.35)
    if q.length < 1: continue
    k = -1
    if n and n["primary"]:
        en = dict(n["common"] or []).get("en", "")
        key = (n["primary"], en)
        if key not in nameix: nameix[key] = len(names); names.append(key)
        k = nameix[key]
    w = WID[c] * (0.72 if "is_link" in fl else 1)
    one = any((r.get("access_type") == "denied" and (r.get("when") or {}).get("heading") == "backward") for r in (a or []))
    roads.append((q, CLS.index(c), w, k, (1 if "is_bridge" in fl else 0) | (2 if one else 0)))
print("roads", len(roads), "names", len(names), flush=True)
rg = np.array([r[0] for r in roads], object); rw = np.array([r[2] for r in roads]); rc = np.array([r[1] for r in roads])
drive = np.array([CLS[c] not in ("footway", "path", "steps", "track", "cycleway") for c in rc])
rank = np.array([{"motorway": 5, "trunk": 5, "primary": 4, "secondary": 3, "tertiary": 2, "pedestrian": 2}.get(CLS[c], 1 if CLS[c] in ("residential", "living_street", "unclassified") else 0) for c in rc])
rt = STRtree(rg)

# ---------- buildings ----------
T = read("building"); b = geo(T)
und = T["is_underground"].to_pylist(); kind = T["class"].to_pylist(); hh = T["height"].to_pylist(); nf = T["num_floors"].to_pylist()
keep = [i for i in range(len(b)) if not und[i] and b[i].geom_type == "Polygon" and b[i].area > 14 and kind[i] not in ("carport", "shelter")]
b = shapely.make_valid(shapely.simplify(shapely.from_ragged_array(shapely.GeometryType.POLYGON, *(lambda c, o: (c, (o[0], np.arange(len(o[0])))))(*(lambda r: r[1:])(shapely.to_ragged_array(shapely.get_exterior_ring(b[keep]))))) if False else shapely.polygons(shapely.get_exterior_ring(b[keep])), 0.35))
kind = [kind[i] for i in keep]; hh = [hh[i] for i in keep]; nf = [nf[i] for i in keep]
# nothing may stand on a road: cut buildings back from the road edge
di, dr = rt.query(b, predicate="intersects")
near_i, near_r = rt.query(b, predicate="dwithin", distance=9)
cut = collections.defaultdict(list)
for i, r in zip(near_i, near_r):
    if drive[r] and not roads[r][4] & 1: cut[i].append(r)
b = np.array(b, object); lost = 0
for i, rs in cut.items():
    s = b[i]
    a0 = s.area
    for r in rs:
        m = rw[r] / 2 + (1.3 if rank[r] else 0.4)
        if s.distance(rg[r]) < m:
            s = s.difference(rg[r].buffer(m, quad_segs=2))
            if s.is_empty: break
    if s is b[i]: continue
    if s.geom_type != "Polygon": s = max((p for p in getattr(s, "geoms", []) if p.geom_type == "Polygon"), key=lambda p: p.area, default=None)
    if s is None or s.is_empty or s.area < max(18, a0 * 0.35): b[i] = None; lost += 1
    else: b[i] = shapely.Polygon(s.simplify(0.4).exterior)
ok = [i for i in range(len(b)) if b[i] is not None and b[i].geom_type == "Polygon" and not b[i].is_empty]
b = b[ok]; kind = [kind[i] for i in ok]; hh = [hh[i] for i in ok]; nf = [nf[i] for i in ok]
print("buildings", len(b), "dropped on roads", lost, flush=True)
# nothing may stand in another house: the smaller one is cut back to the wall of the bigger one, or left out
bt = STRtree(b); area = shapely.area(b); i, j = bt.query(b, predicate="intersects"); m = i < j; i, j = i[m], j[m]
ov = shapely.area(shapely.intersection(b[i], b[j])); m = ov > .15; i, j, ov = i[m], j[m], ov[m]
print("houses inside each other", len(ov), "by more than a tenth", int((ov > .1 * np.minimum(area[i], area[j])).sum()), flush=True)
gone = set(); big = lambda k: (bool(hh[k] or nf[k]), area[k])
for q in np.argsort(-ov):
    a, c = int(i[q]), int(j[q])
    if a in gone or c in gone: continue
    if (area[a] > area[c]) if area[a] > 3 * area[c] or area[c] > 3 * area[a] else big(a) > big(c): a, c = c, a
    s = b[a].difference(b[c].buffer(.03, join_style=2)); parts = [p for p in getattr(s, "geoms", [s]) if p.geom_type == "Polygon"]
    s = max(parts, key=lambda p: p.area, default=None)
    if s is not None: s = max((p for p in getattr(s.buffer(-.6, join_style=2).buffer(.6, join_style=2).intersection(s), "geoms", [s.buffer(-.6, join_style=2).buffer(.6, join_style=2).intersection(s)]) if p.geom_type == "Polygon"), key=lambda p: p.area, default=None)
    if s is None or s.area < max(20, area[a] * .4): gone.add(a)
    else: b[a] = shapely.Polygon(s.simplify(.05).exterior)
ok = [k for k in range(len(b)) if k not in gone]
b = b[ok]; kind = [kind[k] for k in ok]; hh = [hh[k] for k in ok]; nf = [nf[k] for k in ok]
bt = STRtree(b); i, j = bt.query(b, predicate="intersects"); m = i < j; print("left out", len(gone), "still inside each other", int((shapely.area(shapely.intersection(b[i[m]], b[j[m]])) > .5).sum()), flush=True)
bt = STRtree(b); area = shapely.area(b); cen = shapely.get_coordinates(shapely.centroid(b))
# how busy: shops and offices from the places list, never their names
P = read("place"); pg = geo(P)
SHOP = ("food_and_drink", "shopping", "retail", "services_and_business", "health_and_medical", "eat_and_drink", "beauty", "automotive", "financial_service")
pc = [((t or {}).get("hierarchy") or [""])[0] for t in P["taxonomy"].to_pylist()]
print(collections.Counter(pc).most_common(14))
shopw = np.array([1.0 if any(c.startswith(s) for s in SHOP) or c in ("lifestyle_services", "travel_and_transportation") else 0.3 for c in pc])
busy = np.zeros(len(b))
i, p = STRtree(pg).query(b, predicate="dwithin", distance=14); np.add.at(busy, i, shopw[p])
# mosques: the map marks few, so the places list says which house is one (only the kind is kept, no name)
import re
MOSQ = re.compile(r"(^|\s)(ال)?(مسجد|جامع)(\s|$)|mosque|masjid", re.I)
pn = [(x or {}).get("primary") or "" for x in P["names"].to_pylist()]; ph = [" ".join((t or {}).get("hierarchy") or []) for t in P["taxonomy"].to_pylist()]
mk = [k for k in range(len(pg)) if "muslim" in ph[k] or (MOSQ.search(pn[k]) and "shop" not in ph[k] and "eat" not in ph[k])]; nm = 0
for k in mk:
    c = [q for q in bt.query(pg[k], predicate="dwithin", distance=22) if 110 < area[q] < 5000 and kind[q] != "church"]
    if not c or any(kind[q] == "mosque" for q in bt.query(pg[k], predicate="dwithin", distance=60)): continue
    q = min(c, key=lambda q: b[q].distance(pg[k]) - (6 if .75 < area[q] / max(1, b[q].minimum_rotated_rectangle.area) and 200 < area[q] < 1500 else 0)); kind[q] = "mosque"; nm += 1
print("mosques from the places list", nm, "all", kind.count("mosque"), flush=True)
# the most important road beside each building, and how far
br = np.zeros(len(b), int); bd = np.full(len(b), 99.0)
i, r = rt.query(b, predicate="dwithin", distance=26)
d = shapely.distance(b[i], rg[r]) - rw[r] / 2
for a_, r_, d_ in zip(i, r, d):
    if drive[r_]:
        if d_ < 12: br[a_] = max(br[a_], rank[r_])
        bd[a_] = min(bd[a_], d_)
OLD = [(0, 60, 950), (900, -300, 900), (-150, -900, 650), (1100, 300, 700)]   # Jabal Amman, Downtown, Weibdeh, east of Downtown
floors = np.zeros(len(b), int); style = np.zeros(len(b), int)
K = {"mosque": 5, "church": 6, "industrial": 4, "warehouse": 4, "hangar": 4, "greenhouse": 4, "roof": 7, "school": 1, "hospital": 3, "office": 3, "hotel": 3}
for i in range(len(b)):
    a = area[i]; u = rng.random(); x, z = cen[i]; old = any(math.hypot(x - q[0], z - q[1]) < q[2] for q in OLD)
    if a < 45: f = 1
    elif a < 110: f = 1 + (u > .45) + (u > .85)
    elif a < 220: f = 2 + (u > .4) + (u > .8)
    elif a < 700: f = 3 + (u > .25) + (u > .7)
    elif a < 1800: f = 3 + (u > .5) + (br[i] >= 3)
    else: f = 2 + (u > .5) + (br[i] >= 3)
    if br[i] >= 3 and a > 180: f += int(u * 3)
    if old: f = min(f, 4) if a > 250 else min(f, 3)
    s = 2 if old and (a < 380 and u < .7) else 0 if u < .62 else 1
    if br[i] >= 3 and a > 350 and u > .55 and not old: s = 3
    s = K.get(kind[i], s)
    if kind[i] in ("house", "detached"): f = min(f, 3)
    if s == 4: f = 2
    if s == 7: f = 1
    if s in (5, 6): f = 2 + (a > 500)
    if hh[i]: f = max(1, round(hh[i] / 3.4))
    elif nf[i]: f = nf[i]
    if f >= 10: s = 3
    if -2380 < x < -1590 and -1790 < z < -1380 and a > 260 and s < 2: s = 3; f = max(f, 5)   # the new Abdali: glass and smooth stone
    floors[i] = min(f, 60); style[i] = s
shop = ((busy >= 1) & (br >= 1) & (bd < 13)) | ((br >= 3) & (rng.random(len(b)) < .55) & (bd < 13)) | ((br == 2) & (rng.random(len(b)) < .22) & (bd < 10))
shop &= ~np.isin(style, (4, 5, 6, 7))
print("shops", shop.sum(), "styles", collections.Counter(style.tolist()), "floors", collections.Counter(floors.tolist()).most_common(9), flush=True)

# ---------- green, squares, walls, trees ----------
AREA = {"park": 1, "grass": 1, "garden": 1, "village_green": 1, "forest": 2, "wood": 2, "orchard": 2, "scrub": 3, "heath": 3, "grassland": 3, "cemetery": 4, "pitch": 5, "playground": 5, "plaza": 6, "pedestrian": 6, "parking": 7, "flowerbed": 1, "meadow": 3, "farmland": 3, "stadium": 5}
areas, pts, walls = [], [], []
for n in ("land_use", "land", "infrastructure"):
    T = read(n)
    for q, c in zip(geo(T), T["class"].to_pylist()):
        if q.geom_type in ("Polygon", "MultiPolygon") and c in AREA:
            for p in getattr(q, "geoms", [q]):
                p = p.simplify(0.6)
                if p.geom_type == "Polygon" and p.area > 12: areas.append((shapely.Polygon(p.exterior), AREA[c]))
        elif q.geom_type == "Point" and c == "tree": pts.append((q.x, q.y))
        elif q.geom_type == "LineString" and c == "tree_row": pts += [(p.x, p.y) for p in (q.interpolate(k) for k in np.arange(0, q.length, 6))]
        elif q.geom_type == "LineString" and c in ("wall", "fence"): walls.append((q.simplify(.4), 0 if c == "wall" else 1))
print("areas", len(areas), "trees", len(pts), "walls", len(walls))

# ---------- heights: 30 m satellite heights, buildings filtered out ----------
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
grid = {}
for n, la, lo in (("cop.tif", 32, 35), ("N31_00_E036.tif", 32, 36), ("N32_00_E035.tif", 33, 35), ("N32_00_E036.tif", 33, 36)):
    grid[(la, lo)] = np.asarray(Image.open(f"{RAW}/../{n}"))
STEP = 25
nx = (X1 - X0) * REG // STEP + 1; nz = (Z1 - Z0) * REG // STEP + 1
gx = X0 * REG + np.arange(nx) * STEP; gz = Z0 * REG + np.arange(nz) * STEP
lon = LON + gx / KX; lat = LAT - gz / KZ
full = np.vstack([np.hstack([grid[(33, 35)], grid[(33, 36)]]), np.hstack([grid[(32, 35)], grid[(32, 36)]])])
c0, r0 = int((lon[0] - 35) * 3600) - 8, int((33 - lat[0]) * 3600) - 8
c1, r1 = int((lon[-1] - 35) * 3600) + 9, int((33 - lat[-1]) * 3600) + 9
sub = full[r0:r1, c0:c1].astype(float)
def win(a, f):
    p = np.pad(a, 1, mode="edge"); return f(np.stack([p[1 + i:p.shape[0] - 1 + i, 1 + j:p.shape[1] - 1 + j] for i in (-1, 0, 1) for j in (-1, 0, 1)]))
low = win(win(sub, lambda s: s.min(0)), lambda s: s.max(0)); sub = np.minimum(sub, low + 1.5)
blur = lambda a: win(a, lambda s: np.tensordot(np.array([1, 2, 1, 2, 4, 2, 1, 2, 1]) / 16, s, 1))
sub = blur(blur(sub))
u = (lon - 35) * 3600 - c0 - .5; v = (33 - lat) * 3600 - r0 - .5
ui, vi = u.astype(int), v.astype(int); uf, vf = u - ui, (v - vi)[:, None]
H = (sub[vi][:, ui] * (1 - uf) + sub[vi][:, ui + 1] * uf) * (1 - vf) + (sub[vi + 1][:, ui] * (1 - uf) + sub[vi + 1][:, ui + 1] * uf) * vf
print("heights", H.shape, H.min(), H.max())
base = 700
Hi = np.round((H - base) * 10).astype("<i2")
Hd = np.diff(Hi, axis=1, prepend=0).astype("<i2")
open(f"{OUT}/ground.bin", "wb").write(Hd.tobytes())

# ---------- write one file per 2 km square ----------
def enc(co, ox, oz):
    q = np.round((np.asarray(co) - (ox, oz)) * 10).astype(int); d = np.diff(q, axis=0, prepend=np.zeros((1, 2), int)); return d.ravel().tolist()
R = collections.defaultdict(lambda: dict(roads=[], buildings=[], areas=[], trees=[], walls=[]))
key = lambda x, z: (math.floor(x / REG), math.floor(z / REG))
used = set()
for r in roads:
    x0, z0, x1, z1 = r[0].bounds
    for i in range(key(x0 - 30, 0)[0], key(x1 + 30, 0)[0] + 1):
        for j in range(key(0, z0 - 30)[1], key(0, z1 + 30)[1] + 1):
            R[(i, j)]["roads"].append([r[1], round(r[2] * 10), r[3], r[4], enc(r[0].coords, i * REG, j * REG)])
for i in range(len(b)):
    k = key(*cen[i]); co = np.asarray(shapely.orient_polygons(b[i]).exterior.coords)[:-1]
    R[k]["buildings"].append([int(style[i]), int(floors[i]), int(shop[i]) | (int(min(br[i], 5)) << 1), round((hh[i] or 0) * 10), enc(co, k[0] * REG, k[1] * REG)])
for a, c in areas:
    x0, z0, x1, z1 = a.bounds
    for i in range(key(x0, 0)[0], key(x1, 0)[0] + 1):
        for j in range(key(0, z0)[1], key(0, z1)[1] + 1): R[(i, j)]["areas"].append([c, enc(np.asarray(a.exterior.coords)[:-1], i * REG, j * REG)])
for x, z in pts: k = key(x, z); R[k]["trees"].append([round((x - k[0] * REG) * 10), round((z - k[1] * REG) * 10)])
for w, c in walls: k = key(*w.coords[0]); R[k]["walls"].append([c, enc(w.coords, k[0] * REG, k[1] * REG)])
size = gz_ = 0; have = []; packs = collections.defaultdict(dict)  # four regions in one file
for (i, j), d in R.items():
    if not (X0 <= i < X1 and Z0 <= j < Z1): continue
    s = json.dumps(d, separators=(",", ":")).encode(); packs[f"{i // 2}_{j // 2}"][f"{i},{j}"] = d; size += len(s); gz_ += len(zlib.compress(s, 6)); have.append([i, j])
for k, v in packs.items(): json.dump(v, open(f"{OUT}/p_{k}.json", "w"), separators=(",", ":"))
D = read("division"); hoods = []
for q, n, t in zip(geo(D), D["names"].to_pylist(), D["subtype"].to_pylist()):
    if t in ("neighborhood", "microhood", "macrohood") and q.geom_type == "Point": hoods.append([round(q.x), round(q.y), n["primary"], dict(n["common"] or []).get("en", "")])
json.dump(dict(about="Amman. Overture Maps 2026-12-16 ((c) OpenStreetMap contributors, Microsoft; ODbL). Heights: Copernicus GLO-30. Floors are guessed unless mapped.", region=REG, cell=CELL, x0=X0, x1=X1, z0=Z0, z1=Z1, step=STEP, nx=nx, nz=nz, base=base, classes=CLS, files=have, names=names, hoods=hoods), open(f"{OUT}/city.json", "w"), ensure_ascii=False, separators=(",", ":"))
print("files", len(have), "MB", round(size / 1e6, 1), "zipped", round(gz_ / 1e6, 1))
