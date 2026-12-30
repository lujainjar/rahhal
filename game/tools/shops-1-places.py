"""Which kind of shop stands where, from the open places list (Overture Maps). Only the kind and the place are kept, never a name.
python tools/get-city-data.py raw     then     python tools/shops-1-places.py raw/place.parquet work
Writes work/places.json for tools/shops-2-rooms.mjs, and work/real-names.json: only used there to make sure that none of our invented names is a real one."""
import sys, os, re, json, collections
import pyarrow.parquet as pq, shapely
SRC, OUT = sys.argv[1], sys.argv[2]; os.makedirs(OUT, exist_ok=True)
KX, KZ, LON, LAT = 94460.0, 110868.0, 35.9275, 31.95
# by the kind in the list: [part of the path, our kind], first match wins
KIND = [("barber", "barber"), ("hair_salon", "salon"), ("beauty_salon", "salon"), ("nail_salon", "salon"), ("laundry", "laundry"), ("dry_cleaning", "laundry"),
 ("produce_store", "veg"), ("butcher", "butcher"), ("bakery", "bakery"), ("ice_cream", "sweets"), ("dessert", "sweets"), ("candy", "sweets"), ("chocolat", "sweets"), ("juice", "juice"),
 ("grocery", "market"), ("convenience", "market"), ("supermarket", "market"), ("health_food", "spices"), ("specialty_foods", "spices"), ("food_and_beverage_store", "market"),
 ("coffee", "cafe"), ("cafe", "cafe"), ("tea_room", "cafe"), ("fast_food", "grill"), ("meat_restaurant", "grill"), ("restaurant", "food"),
 ("pharmacy", "pharmacy"), ("shoe_store", "shoes"), ("jewelry", "gold"), ("eyewear", "optics"), ("fashion_accessories", "gifts"), ("clothing_store", "clothes"), ("fashion_and_apparel", "clothes"), ("fabric_store", "clothes"),
 ("mobile_phone", "phones"), ("electronics_store", "phones"), ("computer", "phones"), ("bookstore", "books"), ("printing_service", "books"), ("office_equipment", "books"), ("arts_crafts", "books"),
 ("flowers_and_gifts", "gifts"), ("toys_and_games", "gifts"), ("beauty_supply", "perfume"), ("perfume", "perfume"), ("antique", "gifts"), ("home_goods", "gifts"),
 ("hardware_store", "hardware"), ("building_supply", "hardware"), ("home_improvement", "hardware"), ("lighting_store", "hardware"), ("paint", "hardware")]
# the name often says it better than the list
WORD = [(r"مصبغ|دراي ?كلين|dry ?clean|laundry|غسيل ملابس", "laundry"), (r"حلاق|barber|صالون رجالي|صالون .*للرجال", "barber"), (r"محمص|roaster|مكسرات|\bnuts\b|عطار|بهارات|spices", "spices"), (r"فلافل|falafel|حمص|فول", "food"),
 (r"شاورما|shawa?rma|مشاوي|grill|كباب|دجاج|broast", "grill"), (r"مخبز|مخابز|bakery|bakeries|فرن ", "bakery"), (r"حلويات|sweets|كنافة|kunafa|knafeh", "sweets"), (r"عصير|juice|كوكتيل", "juice"), (r"ملحمة|لحوم|butcher", "butcher"),
 (r"خضار|خضروات|vegetable", "veg"), (r"صيدلي|pharmac", "pharmacy"), (r"عطور|perfume", "perfume"), (r"مجوهرات|jewel+er", "gold"), (r"أحذية|احذية|shoes", "shoes"), (r"مكتبة|قرطاسية|stationery", "books"), (r"سوبر ?ماركت|supermarket|mini ?market|بقالة", "market")]
WORD = [(re.compile(a, re.I), b) for a, b in WORD]
SHOPLIKE = ("food_and_drink", "shopping", "lifestyle_services/personal_or_beauty", "services_and_business/laundry", "services_and_business/printing")
T = pq.read_table(SRC); g = shapely.get_coordinates(shapely.from_wkb(T["geometry"].to_pylist())); out, names = [], set()
for (lon, lat), t, n, c, op in zip(g, T["taxonomy"].to_pylist(), T["names"].to_pylist(), T["confidence"].to_pylist(), T["operating_status"].to_pylist()):
    path = "/".join((t or {}).get("hierarchy") or []); nm = [(n or {}).get("primary") or ""] + [v for _, v in ((n or {}).get("common") or [])]
    for q in nm:
        if q: names.add(re.sub(r"\s+", " ", q).strip().lower())
    if c < 0.35 or op in ("permanently_closed", "temporarily_closed") or not (path.startswith(SHOPLIKE) or path == ""): continue
    if re.search(r"/(used_)?auto_dealer|/car_dealer", path) and not re.search(r"قطع|parts|rent|تأجير|leasing|truck", nm[0] + path, re.I): out.append(["cars", round((lon - LON) * KX, 1), round((LAT - lat) * KZ, 1), round(c, 2)]); continue
    if re.search(r"shopping_mall|vehicle|furniture|warehouse|bar$|lounge", path): continue
    k = next((b for a, b in WORD if a.search(nm[0])), None) if path else None
    k = k or next((b for a, b in KIND if a in path), None)
    if k: out.append([k, round((lon - LON) * KX, 1), round((LAT - lat) * KZ, 1), round(c, 2)])
json.dump(out, open(OUT + "/places.json", "w")); json.dump(sorted(names), open(OUT + "/real-names.json", "w"), ensure_ascii=False)
print(len(out), collections.Counter(k for k, *_ in out).most_common())
