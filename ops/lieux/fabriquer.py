"""Liste des lieux connus de France métropolitaine, tirée d'OpenStreetMap (ODbL). Lancé par .github/workflows/lieux-connus.yml.
Entrée : GeoJSON d'osmium (une ligne par objet) et contours des communes (Etalab). Sortie : une ligne par lieu, compressée.
Nom|genre|adresse|commune|département|latitude|longitude"""
import gzip, json, re, sys, collections
from shapely.geometry import shape, Point
from shapely.strtree import STRtree

GENRES = [  # genre court, clé, valeurs. L'ordre compte : le premier trouvé gagne.
    ("hotel", "tourism", "hotel motel"), ("logement", "tourism", "guest_house hostel chalet camp_site caravan_site"),
    ("musee", "tourism", "museum gallery"), ("visite", "tourism", "attraction theme_park zoo aquarium"),
    ("monument", "historic", "castle monument abbey fort city_gate archaeological_site"),
    ("restaurant", "amenity", "restaurant"), ("cafe", "amenity", "cafe bar pub fast_food nightclub biergarten"),
    ("ecole", "amenity", "school college university kindergarten music_school"),
    ("sante", "amenity", "hospital clinic"), ("etat", "amenity", "townhall courthouse police fire_station prison embassy post_office"),
    ("etat", "office", "government"), ("spectacle", "amenity", "theatre cinema arts_centre conference_centre exhibition_centre events_venue casino"),
    ("culte", "amenity", "place_of_worship"), ("public", "amenity", "library community_centre bus_station ferry_terminal"),
    ("residence", "social_facility", "nursing_home assisted_living"),
    ("sport", "leisure", "stadium sports_centre water_park golf_course marina"), ("parc", "leisure", "park garden"),
    ("commerce", "shop", "mall department_store"), ("plage", "natural", "beach"),
]
GENRES = [(g, k, set(v.split())) for g, k, v in GENRES]
clean = lambda s: re.sub(r"\s+", " ", str(s).replace("|", " ")).strip()

def main(places, communes, out):
    areas = [(shape(f["geometry"]), f["properties"]["nom"], f["properties"]["code"]) for f in json.load(open(communes))["features"]]
    tree = STRtree([a[0] for a in areas])
    seen, rows, count = set(), [], collections.Counter()
    for line in open(places, encoding="utf-8"):
        line = line.strip().lstrip("\x1e")
        if not line: continue
        f = json.loads(line); t = f["properties"]; name = clean(t.get("name", ""))
        if not 3 <= len(name) <= 90 or not re.search(r"[^\W\d_]{2}", name): continue
        genre = next((g for g, k, v in GENRES if t.get(k) in v), None)
        if not genre or t.get("access") == "private" and genre in ("parc", "sport"): continue
        geo = shape(f["geometry"]); p = geo if geo.geom_type == "Point" else geo.representative_point()
        near = [i for i in tree.query(p) if areas[i][0].covers(p)] or [tree.nearest(p)]
        area, town, code = areas[near[0]]
        if area.distance(p) > 0.02: continue
        dept = code[:2]
        if dept == "97": continue
        street = clean(t.get("addr:street") or t.get("contact:street") or ""); number = clean(t.get("addr:housenumber") or t.get("contact:housenumber") or "")
        address = f"{number} {street}".strip() if street and len(street) <= 60 and len(number) <= 8 else ""
        key = (name.lower(), code, round(p.y, 2), round(p.x, 2))
        if key in seen: continue
        seen.add(key); count[genre] += 1
        rows.append("|".join([name, genre, address, town, dept, f"{p.y:.5f}", f"{p.x:.5f}"]))
    rows.sort()
    with gzip.GzipFile(out, "wb", 9, mtime=0) as z: z.write("\n".join(rows).encode("utf-8"))
    print(len(rows), dict(count))
    if len(rows) < 100_000: sys.exit("Trop peu de lieux : fichier refusé.")

main(*sys.argv[1:4])
