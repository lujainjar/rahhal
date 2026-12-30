"""Where the gas stations of Amman really are, from open map data. Only the place and a number for the company are kept, never a name.
python tools/get-city-data.py raw     then     python tools/fuel-1-places.py raw work [osm.json]
raw/place.parquet: Overture Maps places. raw/land_use.parquet: outlines of stations drawn in OpenStreetMap.
osm.json (if you have it): the answer of overpass-api.de to   [out:json];nwr["amenity"="fuel"](31.86,35.79,32.06,36.03);out tags center;
Writes work/fuel-places.json for tools/fuel-2-pads.mjs."""
import sys, re, json, collections
import pyarrow.parquet as pq, shapely
RAW, OUT = sys.argv[1], sys.argv[2]
KX, KZ, LON, LAT = 94460.0, 110868.0, 35.9275, 31.95
X0, X1, Z0, Z1 = -13800, 11800, -11800, 11800  # the map of the game
at = lambda lon, lat: ((lon - LON) * KX, (LAT - lat) * KZ)
# all stations of one real company get the same invented company (src/fuel/brands.js); 9: we do not know it
WHO = [(r"total|توتال", 0), (r"manaseer|المناصير", 1), (r"jo ?petrol|جو ?بترول|بترول", 2), (r"gulf|جولف|watany|وطني", 3)]
who = lambda s: next((k for r, k in WHO if re.search(r, s, re.I)), 9)
# in the list as a gas station, but it is an office, a gas bottle seller or something else
NOT = r"وكاله غاز|وكالة غاز|مستودع|مكتب|استشارات|مركز الوحدات|المدينة الخضراء|syndicate|نقابة|requests department|السكراب|car plaza|wash|بيتولا|شركة الطاقة"
got = []  # [x, z, how sure, company, source]
for g, st, n in zip(*[pq.read_table(f"{RAW}/land_use.parquet")[k].to_pylist() for k in ("geometry", "source_tags", "names")]):
    t = dict(st or [])
    if t.get("amenity") == "fuel": c = shapely.from_wkb(g).centroid; got.append([*at(c.x, c.y), 2.0, who(" ".join([t.get("brand", ""), t.get("wikipedia", ""), (n or {}).get("primary") or ""])), "OpenStreetMap"])
T = pq.read_table(f"{RAW}/place.parquet"); left = []
for g, tx, n, c, op, src in zip(*[T[k].to_pylist() for k in ("geometry", "taxonomy", "names", "confidence", "operating_status", "sources")]):
    path = "/".join((tx or {}).get("hierarchy") or []); name = (n or {}).get("primary") or ""
    fuel = re.search(r"gas_station|fueling_station", path) or (re.search(r"oil_refinery", path) and re.search("total", name, re.I)) or re.search(r"محطة.*(محروقات|للمحروقات|وقود|بنزين)", name)
    if not fuel or op in ("permanently_closed", "temporarily_closed"): continue
    if re.search(NOT, name, re.I) or c < 0.3: left.append(name); continue
    p = shapely.from_wkb(g); s = src[0]["dataset"]; got.append([*at(p.x, p.y), c + (0.5 if s == "AllThePlaces" else 0), who(name), s])
if len(sys.argv) > 3:
    for e in json.load(open(sys.argv[3]))["elements"]:
        c = e.get("center") or e; t = e["tags"]; got.append([*at(c["lon"], c["lat"]), 2.0, who(" ".join(t.get(k, "") for k in ("brand", "operator", "name", "name:en"))), "OpenStreetMap"])
got = [q for q in got if X0 < q[0] < X1 and Z0 < q[1] < Z1]; got.sort(key=lambda q: -q[2]); out = []
for q in got:  # the same station from two lists: less than 90 m apart, and not two known companies
    o = next((o for o in out if ((o[0] - q[0]) ** 2 + (o[1] - q[1]) ** 2) ** 0.5 < (90 if 9 in (o[3], q[3]) or o[3] == q[3] else 35)), None)
    if o: o[4] = "+".join(sorted({*o[4].split("+"), q[4]})); o[3] = q[3] if o[3] == 9 else o[3]
    else: out.append(q)
json.dump([[round(x, 1), round(z, 1), round(min(1, s), 2), k, src] for x, z, s, k, src in out], open(f"{OUT}/fuel-places.json", "w"))
print(len(got), "entries,", len(out), "stations", collections.Counter(q[3] for q in out), collections.Counter(q[4] for q in out)); print("left out:", left)
