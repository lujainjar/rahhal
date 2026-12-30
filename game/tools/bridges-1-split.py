"""Puts the real bridges and underpasses back into the map files (public/city/p_*.json).
The map data gives them as a PART of a street ("from 40% to 55% it is a bridge"), and build-city.py leaves such parts out.
At every place where two streets cross at different heights, the upper one gets a piece marked as a bridge. The lower one stays on the ground;
tools/bridges-2-heights.mjs then gives every street its height, so that there is room between them.
python tools/bridges-1-split.py raw/segment.parquet public/city crossings.json [more.json]      (on files without the new pieces)"""
import pyarrow.parquet as pq, shapely, numpy as np, json, sys, glob, math, collections, os
from shapely import STRtree
from shapely.ops import substring
SEG, OUT, CROSS = sys.argv[1:4]; MORE = json.load(open(sys.argv[4])) if len(sys.argv) > 4 else []  # places found by bridges-2-heights.mjs that need a bridge too
KX, KZ, LON, LAT, REG = 94460.0, 110868.0, 35.9275, 31.95, 2000
WID = dict(motorway=11, trunk=10.5, primary=10, secondary=9, tertiary=8, residential=6, living_street=5, unclassified=6, service=4, unknown=5, pedestrian=5, footway=1.8, steps=3, path=1.4, track=3, cycleway=1.8)
FOOT = {"footway", "path", "steps", "track", "cycleway"}
city = json.load(open(f"{OUT}/city.json")); CLS = city["classes"]
rows = [r for r in pq.read_table(SEG).to_pylist() if r["subtype"] == "road" and r["class"] in WID]
R = []
for r in rows:
    fl = {v for f in (r["road_flags"] or []) for v in (f["values"] or []) if not f.get("between")}
    if "is_under_construction" in fl: continue
    g = shapely.transform(shapely.from_wkb(r["geometry"]), lambda a: np.column_stack([(a[:, 0] - LON) * KX, (LAT - a[:, 1]) * KZ]))
    if g.geom_type != "LineString": continue
    q = g.simplify(0.35)
    if q.length < 1: continue
    dm = [tuple(p) for p in np.round(np.asarray(q.coords) * 10).astype(int).tolist()]
    span = lambda w: [((f.get("between") or [0, 1])[0], (f.get("between") or [0, 1])[1]) for f in (r["road_flags"] or []) if any(w == v for v in f["values"] or [])]
    R.append(dict(c=r["class"], dm=dm, g=shapely.LineString(np.array(dm) / 10), foot=r["class"] in FOOT, w=WID[r["class"]] * (0.72 if "is_link" in fl else 1), whole="is_tunnel" in fl,
                  lv=[((x.get("between") or [0, 1]), x["value"]) for x in (r["level_rules"] or [])], br=span("is_bridge"), tu=span("is_tunnel"), deck=[]))
G = [r["g"] for r in R]; tree = STRtree(G)
def level(r, t):
    v = [x for (a, b), x in r["lv"] if a - 1e-3 <= t <= b + 1e-3]
    if v: return max(v, key=abs)
    if any(a - 1e-3 <= t <= b + 1e-3 for a, b in r["br"]): return 1
    if any(a - 1e-3 <= t <= b + 1e-3 for a, b in r["tu"]): return -1
    return 0
ends = collections.defaultdict(list)
for i, r in enumerate(R):
    if r["c"] in FOOT: continue
    ends[r["dm"][0]].append((i, 0)); ends[r["dm"][-1]].append((i, 1))
def lay(i, a, b, deep=0):  # a bridge from a to b metres along street i; what sticks out goes on in the next street
    r = R[i]; L = r["g"].length; r["deck"].append([max(0, a), min(L, b)])
    if deep > 3: return
    for over, e in ((-a, 0), (b - L, 1)):
        if over < 0.5: continue
        p = r["dm"][-1 if e else 0]; q = r["dm"][-2 if e else 1]; d = np.array(p, float) - q; d /= np.linalg.norm(d); best = None
        for j, f in ends[p]:
            if j == i: continue
            s = R[j]["dm"]; u = np.array(s[-2] if f else s[1], float) - p; c = float(d @ (u / np.linalg.norm(u)))
            if c > 0.8 and (best is None or c > best[0]): best = (c, j, f)
        if best:
            _, j, f = best; M = R[j]["g"].length
            lay(j, M - over if f else 0, M if f else over, deep + 1) if over < M else lay(j, 0 if f else 0, M, 9)
cross = []; special = {i for i, r in enumerate(R) if any(v for _, v in r["lv"]) or r["br"] or r["tu"]}
A = np.array(sorted(special)); ia, ib = tree.query([G[i] for i in A], predicate="intersects"); pairs = {(min(A[x], y), max(A[x], y)) for x, y in zip(ia, ib) if A[x] != y}
for i, j in sorted(pairs):
    x = G[i].intersection(G[j])
    for p in (x.geoms if hasattr(x, "geoms") else [x]):
        if p.geom_type != "Point": continue
        si, sj = G[i].project(p), G[j].project(p); a, b = level(R[i], si / G[i].length), level(R[j], sj / G[j].length)
        if a == b: continue
        if any(s < 0.3 or s > g.length - 0.3 for s, g in ((si, G[i]), (sj, G[j]))) and set(R[i]["dm"]) & set(R[j]["dm"]): continue  # they meet here
        up, lo, su, sl = (i, j, si, sj) if a > b else (j, i, sj, si)
        U, D = R[up], R[lo]
        if D["foot"] and (level(D, sl / G[lo].length) < 0 or not U["foot"]) : continue  # a path under a street: nothing to do
        if U["whole"] or D["whole"]: pass
        d = lambda g, s: np.subtract(*[np.array(g.interpolate(max(0, min(g.length, s + k))).coords[0]) for k in (2, -2)])
        u, v = d(G[up], su), d(G[lo], sl); sn = abs(u[0] * v[1] - u[1] * v[0]) / (np.linalg.norm(u) * np.linalg.norm(v) + 1e-9); sn = max(sn, 0.3); cs = math.sqrt(max(0, 1 - sn * sn))
        half = min(45, (D["w"] / 2 + 2.6) / sn + U["w"] / 2 * cs / sn)
        # two streets that cross at a flat angle lie over each other for a long way
        near = [G[lo]] + [G[j] for e in (0, -1) for j, _ in ends[D["dm"][e]] if j != lo and j != up and R[j]["c"] == D["c"]]; need = (D["w"] + U["w"]) / 2 + 1.5; far = [half, half]
        for k, w in ((0, -1), (1, 1)):
            t = 4
            while t < 110 and 0 < su + w * t < G[up].length and min(n.distance(G[up].interpolate(su + w * t)) for n in near) < need: t += 3
            far[k] = max(half, t + 2)
        lay(up, su - far[0], su + far[1])
        cross.append([round(p.x, 1), round(p.y, 1), up, lo, bool(U["br"] and any(a - .02 <= su / G[up].length <= b + .02 for a, b in U["br"])), bool(any(a - .02 <= sl / G[lo].length <= b + .02 for a, b in D["tu"])), [round(float(math.atan2(w[1], w[0])), 3) for w in (u, v)]])
for x, z, c, a in MORE:
    p = shapely.Point(x, z)
    for i in tree.query(p, predicate="dwithin", distance=0.4):
        if R[i]["c"] != c: continue
        s = G[i].project(p); w = np.subtract(*[np.array(G[i].interpolate(max(0, min(G[i].length, s + k))).coords[0]) for k in (1, -1)])
        if abs(math.sin(math.atan2(w[1], w[0]) - a)) < 0.3: lay(int(i), s - 7, s + 7)
for r in R:  # the mapped length of every bridge
    for a, b in r["br"]: r["deck"].append([a * r["g"].length, b * r["g"].length])
# ---------- cut the streets ----------
new = {}
for i, r in enumerate(R):
    L = r["g"].length; D = []
    if r["whole"] and not r["foot"]: new[i] = None  # was left out of the map: comes back whole
    for a, b in sorted(r["deck"]):
        if a < 6: a = 0
        if b > L - 6: b = L
        if b - a < 2: continue
        if D and a - D[-1][1] < 14: D[-1][1] = max(D[-1][1], b)
        else: D.append([a, b])
    if not D: continue
    out, at = [], 0
    for a, b in D:
        if a > at: out.append((at, a, 0))
        out.append((a, b, 1)); at = b
    if at < L: out.append((at, L, 0))
    new[i] = [([tuple(p) for p in np.round(np.asarray(substring(r["g"], a, b).coords) * 10).astype(int).tolist()], f) for a, b, f in out]
dec = lambda e, ox, oz: tuple(map(tuple, (np.cumsum(np.array(e).reshape(-1, 2), axis=0) + [ox * 10, oz * 10]).tolist()))
def enc(co, ox, oz):
    q = np.array(co) - [ox * 10, oz * 10]; d = np.diff(q, axis=0, prepend=np.zeros((1, 2), int)); return d.ravel().tolist()
want = {}
for i, v in new.items(): want.setdefault((R[i]["c"], tuple(R[i]["dm"])), v)
found = set(); pieces = 0; packs = {f: json.load(open(f)) for f in glob.glob(f"{OUT}/p_*.json")}
for f, pk in packs.items():
    for k, d in pk.items():
        ox, oz = (int(v) * REG for v in k.split(",")); out = []
        for q in d["roads"]:
            key = (CLS[q[0]], dec(q[4], ox, oz)); v = want.get(key)
            if v is None: out.append(q); continue
            found.add(key)
            for co, b in v:
                co = [c for n, c in enumerate(co) if not n or c != co[n - 1]]
                if len(co) > 1: out.append([q[0], q[1], q[2], (q[3] & 2) | b, enc(co, ox, oz)]); pieces += b
        d["roads"] = out
# streets that were tunnels from end to end had been left out
nm = {tuple(n): i for i, n in enumerate(city["names"])}; back = 0
for i, v in new.items():
    r = R[i]
    if not r["whole"] or r["foot"] or (r["c"], tuple(r["dm"])) in found: continue
    v = v or [(r["dm"], 0)]; back += 1; xs = [p[0] / 10 for p in r["dm"]]; zs = [p[1] / 10 for p in r["dm"]]
    for a in range(math.floor((min(xs) - 30) / REG), math.floor((max(xs) + 30) / REG) + 1):
        for b in range(math.floor((min(zs) - 30) / REG), math.floor((max(zs) + 30) / REG) + 1):
            for f, pk in packs.items():
                if f"{a},{b}" in pk:
                    for co, fl in v: pk[f"{a},{b}"]["roads"].append([CLS.index(r["c"]), round(r["w"] * 10), -1, 2 | fl, enc(co, a * REG, b * REG)])
# bus lanes that the map does not have (tools/bus/4-missing-lanes.mjs); a house that stands on one is cut back
if len(sys.argv) > 5:
    M = json.load(open(sys.argv[5])); lanes = [(shapely.LineString(l["p"]).simplify(0.2), l["name"]) for l in M["lanes"]]; allp = {k: (pk, d) for pk in packs.values() for k, d in pk.items()}; cut = gone = 0
    for g, name in lanes:
        co = np.round(np.asarray(g.coords) * 10).astype(int).tolist(); x0, z0, x1, z1 = g.bounds
        for a in range(math.floor((x0 - 30) / REG), math.floor((x1 + 30) / REG) + 1):
            for b in range(math.floor((z0 - 30) / REG), math.floor((z1 + 30) / REG) + 1):
                if f"{a},{b}" in allp: allp[f"{a},{b}"][1]["roads"].append([CLS.index("service"), 45, name, 2, enc(co, a * REG, b * REG)])
        for a in range(math.floor((x0 - 90) / REG), math.floor((x1 + 90) / REG) + 1):
            for b in range(math.floor((z0 - 90) / REG), math.floor((z1 + 90) / REG) + 1):
                if f"{a},{b}" not in allp: continue
                keep = []
                for h in allp[f"{a},{b}"][1]["buildings"]:
                    if len(h[4]) < 6: keep.append(h); continue
                    x, z = h[4][0] / 10 + a * REG, h[4][1] / 10 + b * REG
                    if abs(x - (x0 + x1) / 2) > (x1 - x0) / 2 + 120 or abs(z - (z0 + z1) / 2) > (z1 - z0) / 2 + 120: keep.append(h); continue
                    q = shapely.Polygon(np.array(dec(h[4], a * REG, b * REG)) / 10); 
                    if q.distance(g) > 3.4: keep.append(h); continue
                    t = q.buffer(0).difference(g.buffer(3.6, quad_segs=2)); t = max(getattr(t, "geoms", [t]), key=lambda v: v.area, default=None); cut += 1
                    if t is None or t.area < 25 or t.geom_type != "Polygon": gone += 1; continue
                    c = np.round(np.asarray(shapely.orient_polygons(shapely.Polygon(t.simplify(0.4).exterior)).exterior.coords)[:-1] * 10).astype(int).tolist(); keep.append([*h[:4], enc(c, a * REG, b * REG)])
                allp[f"{a},{b}"][1]["buildings"] = keep
    print("bus lanes added", len(lanes), "houses cut back", cut, "of these removed", gone)
for f, pk in packs.items(): json.dump(pk, open(f, "w"), separators=(",", ":"))
json.dump([[x, z, R[u]["g"].length and u, l, b, t, [R[u]["w"], R[l]["w"]], [R[u]["c"], R[l]["c"]], an] for x, z, u, l, b, t, an in cross], open(CROSS, "w"), default=int)
miss = [k for k in want if k not in found and want[k]]
print("crossings at two heights", len(cross), "streets cut", len(found), "not found", len(miss), "bridge pieces written", pieces, "whole tunnels back", back, collections.Counter(R[c[2]]["c"] for c in cross))
