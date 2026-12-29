"""Downloads the open map data for tools/build-city.py. Only needed to rebuild the map; the game does not use it.
pip install pyarrow shapely numpy pillow
python tools/get-city-data.py raw      then      python tools/build-city.py raw public/city
Heights: put the Copernicus GLO-30 tiles (N31/N32, E035/E036) from https://copernicus-dem-30m.s3.amazonaws.com next to the raw folder,
named cop.tif (N31 E035), N31_00_E036.tif, N32_00_E035.tif, N32_00_E036.tif."""
import os, sys
import pyarrow.compute as pc, pyarrow.dataset as ds, pyarrow.fs as fs, pyarrow.parquet as pq
OUT = sys.argv[1]
RELEASE = "2026-12-16.0"  # pick a current one from docs.overturemaps.org
W, S, E, N = 35.79, 31.86, 36.03, 32.06
os.makedirs(OUT, exist_ok=True)
disk = fs.S3FileSystem(anonymous=True, region="us-west-2")
for name in ["buildings/building", "transportation/segment", "base/infrastructure", "base/land", "base/land_use", "base/water", "places/place", "divisions/division"]:
    theme, kind = name.split("/")
    d = ds.dataset(f"overturemaps-us-west-2/release/{RELEASE}/theme={theme}/type={kind}/", filesystem=disk, format="parquet")
    box = (pc.field("bbox", "xmin") < E) & (pc.field("bbox", "xmax") > W) & (pc.field("bbox", "ymin") < N) & (pc.field("bbox", "ymax") > S)
    t = d.to_table(filter=box)
    pq.write_table(t, f"{OUT}/{kind}.parquet")
    print(name, t.num_rows)
