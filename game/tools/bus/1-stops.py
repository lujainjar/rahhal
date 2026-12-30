"""Takes the bus stops of Amman out of the open map (Overture Maps, from OpenStreetMap).
python tools/bus/1-stops.py raw/infrastructure.parquet tools/bus/osm-stops.json"""
import json, sys
import pyarrow.parquet as pq, shapely.wkb as w
out = []
for x in pq.read_table(sys.argv[1]).to_pylist():
    if x["subtype"] != "transit" or x["class"] not in ("bus_stop", "bus_station", "platform"): continue
    n = x["names"] or {}; c = dict(n.get("common") or []); g = w.loads(x["geometry"]).centroid; t = dict(x["source_tags"] or [])
    p = n.get("primary") or ""; arabic = any("\u0600" <= ch <= "\u06ff" for ch in p)
    out.append(dict(lon=round(g.x, 6), lat=round(g.y, 6), ar=c.get("ar") or (p if arabic else ""), en=c.get("en") or ("" if arabic else p), kind=x["class"], tactile=t.get("tactile_paving") == "yes", who=t.get("network") or t.get("operator") or ""))
json.dump(out, open(sys.argv[2], "w"), ensure_ascii=False, indent=0)
print(len(out))
