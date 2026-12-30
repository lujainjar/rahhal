"""Reads the places of the real traffic lights (Overture Maps, from OpenStreetMap, ODbL) into tools/lights-osm.json. Only needed for newer map data.
pip install pyarrow shapely, then tools/get-city-data.py raw, then: python tools/lights-osm.py raw/infrastructure.parquet"""
import json, os, sys, pyarrow.parquet as pq, shapely
T = pq.read_table(sys.argv[1]); L = []
for c, g in zip(T["class"].to_pylist(), T["geometry"].to_pylist()):
    if c == "traffic_signals": p = shapely.centroid(shapely.from_wkb(g)); L.append([round((p.x - 35.9275) * 94460, 1), round((31.95 - p.y) * 110868, 1)])
json.dump(L, open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "lights-osm.json"), "w"), separators=(",", ":")); print(len(L))
