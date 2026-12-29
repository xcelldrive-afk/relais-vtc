"""Liste des lieux connus de France métropolitaine, tirée d'OpenStreetMap (ODbL). Lancé par .github/workflows/lieux-connus.yml.
Entrée : GeoJSON d'osmium (une ligne par objet) et contours des communes (Etalab). Sortie compressée, une ligne par lieu, trois colonnes (tabulations) :
mots cherchés, mots de la commune, puis Nom|genre|adresse|commune|département|latitude|longitude.
Un genre suivi de * : lieu connu (il a sa page Wikipédia ou Wikidata)."""
import collections, json, re, sys, unicodedata

# Genre court, clé, valeurs. L'ordre compte : le premier trouvé gagne.
GENRES = [(g, k, set(v.split())) for g, k, v in [
    ("hotel", "tourism", "hotel motel"), ("camping", "tourism", "camp_site caravan_site"), ("logement", "tourism", "guest_house hostel chalet"),
    ("musee", "tourism", "museum gallery"), ("visite", "tourism", "attraction theme_park zoo aquarium"),
    ("monument", "historic", "castle monument abbey fort city_gate archaeological_site"),
    ("restaurant", "amenity", "restaurant"), ("cafe", "amenity", "cafe bar pub fast_food nightclub biergarten"),
    ("ecole", "amenity", "school college university kindergarten music_school"), ("sante", "amenity", "hospital clinic"),
    ("etat", "amenity", "townhall courthouse police fire_station prison embassy post_office"), ("etat", "office", "government"),
    ("spectacle", "amenity", "theatre cinema arts_centre conference_centre exhibition_centre events_venue casino"),
    ("culte", "amenity", "place_of_worship"), ("public", "amenity", "library community_centre bus_station ferry_terminal"),
    ("residence", "social_facility", "nursing_home assisted_living"), ("sport", "leisure", "stadium sports_centre water_park golf_course marina"),
    ("parc", "leisure", "park garden"), ("commerce", "shop", "mall department_store"), ("plage", "natural", "beach"),
]]
# Mots qu'on dit sans qu'ils soient dans le nom : « mairie » pour un hôtel de ville, « hôtel » pour « Oceania ».
AUSSI = {
    ("tourism", "hotel"): "hotel", ("tourism", "motel"): "hotel motel", ("tourism", "camp_site"): "camping", ("tourism", "caravan_site"): "camping aire cars",
    ("tourism", "hostel"): "auberge jeunesse", ("tourism", "museum"): "musee", ("tourism", "guest_house"): "chambres hotes",
    ("historic", "castle"): "chateau", ("historic", "abbey"): "abbaye", ("amenity", "restaurant"): "restaurant", ("amenity", "cafe"): "cafe",
    ("amenity", "bar"): "bar", ("amenity", "pub"): "bar pub", ("amenity", "nightclub"): "discotheque boite nuit",
    ("amenity", "school"): "ecole", ("amenity", "kindergarten"): "ecole maternelle creche", ("amenity", "university"): "universite faculte fac",
    ("amenity", "hospital"): "hopital", ("amenity", "clinic"): "clinique", ("amenity", "townhall"): "mairie hotel ville",
    ("amenity", "courthouse"): "tribunal palais justice", ("amenity", "fire_station"): "pompiers caserne", ("amenity", "post_office"): "poste",
    ("amenity", "embassy"): "ambassade consulat", ("amenity", "theatre"): "theatre", ("amenity", "cinema"): "cinema", ("amenity", "casino"): "casino",
    ("amenity", "library"): "bibliotheque mediatheque", ("amenity", "bus_station"): "gare routiere", ("amenity", "conference_centre"): "centre congres",
    ("amenity", "exhibition_centre"): "parc expositions", ("social_facility", "nursing_home"): "ehpad maison retraite",
    ("social_facility", "assisted_living"): "residence seniors", ("leisure", "stadium"): "stade", ("leisure", "golf_course"): "golf",
    ("leisure", "marina"): "port plaisance", ("leisure", "park"): "parc", ("leisure", "garden"): "jardin", ("shop", "mall"): "centre commercial", ("natural", "beach"): "plage",
}
CULTES = {"muslim": "mosquee", "jewish": "synagogue", "christian": "eglise", "buddhist": "temple"}
VIDES = {"de", "du", "des", "d", "la", "le", "les", "l", "a", "au", "aux", "en", "sur", "sous", "et"}


def words(text):
    """Même découpe que `words` dans apps/web/src/lib/addresses/known.ts."""
    text = unicodedata.normalize("NFD", text.lower().replace("œ", "oe").replace("æ", "ae"))
    text = "".join(c for c in text if not unicodedata.combining(c))
    return [w for w in re.sub(r"[^a-z0-9]+", " ", text).split() if w not in VIDES]


def clean(text):
    return re.sub(r"\s+", " ", str(text or "").replace("|", " ")).strip()


def row(tags, town, dept, lat, lon):
    """Une ligne, ou `None` si ce lieu n'est pas à garder."""
    name = clean(tags.get("name"))
    if not 3 <= len(name) <= 90 or not re.search(r"[^\W\d_]{2}", name) or not words(name):
        return None
    genre = next((g for g, k, v in GENRES if tags.get(k) in v), None)
    if not genre or (tags.get("access") == "private" and genre in ("parc", "sport")):
        return None
    # Location chez un particulier : souvent son prénom, et ce n'est pas une adresse publique.
    if re.search(r"air ?b ?n ?b|chez l'habitant", name, re.I):
        return None
    more = [v for (k, w), v in AUSSI.items() if tags.get(k) == w] + (["ecole"] if genre == "ecole" else [])
    if tags.get("amenity") == "place_of_worship":
        more.append(CULTES.get(tags.get("religion"), ""))
    if tags.get("amenity") == "police":
        more.append("gendarmerie" if "gendarmerie" in name.lower() else "commissariat police")
    said = words(name)
    # « Guist'hau » s'écrit aussi « guisthau ».
    more += ["".join(words(part)) for part in re.findall(r"\w{3,}['’]\w{2,}", name)]
    said += [w for w in " ".join(more).split() if w not in said]
    street, number = clean(tags.get("addr:street") or tags.get("contact:street")), clean(tags.get("addr:housenumber") or tags.get("contact:housenumber"))
    address = f"{number} {street}".strip() if street and len(street) <= 60 and len(number) <= 8 else ""
    if tags.get("wikidata") or tags.get("wikipedia"):
        genre += "*"
    return genre, " " + " ".join(said) + "\t " + " ".join(words(town)) + "\t" + "|".join([name, genre, address, town, dept, f"{lat:.5f}", f"{lon:.5f}"])


def main(places, communes, out):
    from shapely.geometry import shape
    from shapely.strtree import STRtree
    with open(communes, encoding="utf-8") as f:
        areas = [(shape(c["geometry"]), c["properties"]["nom"], c["properties"]["code"]) for c in json.load(f)["features"]]
    tree, seen, rows, count = STRtree([a[0] for a in areas]), set(), [], collections.Counter()
    with open(places, encoding="utf-8") as f:
        for line in f:
            line = line.strip().lstrip("\x1e")
            if not line:
                continue
            item = json.loads(line)
            tags = item["properties"]
            if not tags.get("name"):
                continue
            geo = shape(item["geometry"])
            p = geo if geo.geom_type == "Point" else geo.representative_point()
            inside = [i for i in tree.query(p) if areas[i][0].covers(p)] or [tree.nearest(p)]
            area, town, code = areas[inside[0]]
            if code.startswith("97") or area.distance(p) > 0.02:
                continue
            made = row(tags, town, code[:2], p.y, p.x)
            key = (clean(tags["name"]).lower(), code, round(p.y, 2), round(p.x, 2))
            if not made or key in seen:
                continue
            seen.add(key)
            count[made[0].rstrip("*")] += 1
            rows.append(made[1])
    rows.sort()
    import brotli
    with open(out, "wb") as f:
        f.write(brotli.compress(("\n".join(rows) + "\n").encode("utf-8"), quality=11, lgwin=24))
    print(len(rows), dict(count))
    if len(rows) < 100_000:
        sys.exit("Trop peu de lieux : fichier refusé.")


if __name__ == "__main__":
    main(*sys.argv[1:4])
