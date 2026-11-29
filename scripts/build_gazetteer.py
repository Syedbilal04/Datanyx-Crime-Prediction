"""Build data/reference/gazetteer.csv: Telangana place names -> coordinates, parent district, police unit.

Coordinates come from OpenStreetMap Nominatim (max 1 request/second, every response cached in
data/reference/geocode_cache.json, so reruns are offline). A result is accepted only if it is inside
the Telangana bounding box AND inside the union of the district polygons in
data/official/raw_github/telangana_districts.geojson (and, for Hyderabad suburbs, within 45 km of the
city centre). Otherwise the row falls back to the centroid of its parent district
(coord_source=district_centroid) and the reason is written to `notes`.

parent_district_pre2016 is assigned by point-in-polygon (factual). The police unit is only marked
"known" for a whole-district police force or a point clearly inside the old Hyderabad district; the
Cyberabad / Rachakonda split is a west vs east heuristic and is marked "inferred". Anything else is
left empty with "unknown". Commissionerate boundaries are not in our data.

Run: .venv\\Scripts\\python scripts/build_gazetteer.py
Then: .venv\\Scripts\\python scripts/build_gazetteer.py --from-extraction
adds rows for localities found by the news extraction (see extraction_main). The base run keeps those
rows (their notes start with "from extraction"), and the extraction run only queries what is new, so both
can be re-run at any time (every Nominatim response is cached).
"""
from __future__ import annotations

import argparse
import csv
import json
import logging
import math
import re
import sys
import time
import urllib.parse
import urllib.request
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from shapely.geometry import Point, shape  # noqa: E402
from shapely.ops import unary_union  # noqa: E402

from backend.analytics import geocoding  # noqa: E402
from backend.constants import PARENT_DISTRICTS  # noqa: E402
from backend.ingestion.common import TELANGANA_PLACES  # noqa: E402

log = logging.getLogger("build_gazetteer")

GEOJSON = ROOT / "data/official/raw_github/telangana_districts.geojson"
CACHE_PATH = ROOT / "data/reference/geocode_cache.json"
OUT_PATH = ROOT / "data/reference/gazetteer.csv"
NOMINATIM = "https://nominatim.openstreetmap.org/search"
USER_AGENT = "Datanyx-research-geocoder/0.1"
MIN_INTERVAL = 1.1  # seconds between live requests (policy: max 1/s)
BBOX = (15.8, 19.95, 77.2, 81.35)  # lat_min, lat_max, lon_min, lon_max
HYD_CENTRE = (17.385, 78.4867)
HYD_MAX_KM = 45.0
PLACE_CATEGORIES = {"place", "boundary"}  # Nominatim categories that are settlements / areas
LANDMARK_CATEGORIES = {"tourism", "historic", "railway"}  # named landmarks accepted only if no place result passes
INCIDENTS_PATH = ROOT / "data/processed/extracted/incidents.jsonl"
HINT_MAX_KM = 25.0  # extraction rows must be inside the hinted parent district or this close to its point
# Wider landmark set, used only for extraction rows (named hospitals, airports, hotels, sanctuaries, plants).
EXTRACTION_LANDMARKS = {"tourism", "amenity", "aeroway", "railway", "historic", "leisure", "natural",
                        "man_made", "power", "landuse", "industrial", "building", "highway"}
GENERIC_WORDS = {"village", "hospital", "hotel", "sanctuary", "junction", "airport", "thermal", "power", "plant",
                 "basti", "thanda", "wildlife", "colony", "road", "bus", "stand", "station", "the", "and", "of"}

COLUMNS = ["place", "aliases", "lat", "lon", "coord_source", "place_type", "district_current",
           "parent_district_pre2016", "police_unit_ncrb", "police_unit_source", "notes"]

# Unit names exactly as used in scripts/build_official_dataset.py (PARENT_DISTRICT keys).
HYD = "Hyderabad Commissionerate"
CYB = "Cyberabad Commissionerate"
RACH = "Rachakonda Commissionerate"

# --- place table -------------------------------------------------------------------------------
# (canonical, aliases, place_type, fallback parent (used only if no accepted Nominatim point),
#  district_current, police_unit, police_unit_source)
# district_current / police_unit here are author knowledge for non-locality rows; "" = unknown.
_D = "district"
_T = "town"
NON_LOCALITY = [
    ("Hyderabad", "", _D, "Hyderabad", "Hyderabad", HYD, "known"),
    ("Cyberabad", "Cyberabad Commissionerate", "commissionerate", "Ranga Reddy", "", CYB, "known"),
    ("Rachakonda", "Rachakonda Commissionerate", "commissionerate", "Ranga Reddy", "", RACH, "known"),
    ("Ramagundam", "Ramagundam Commissionerate", _T, "Karimnagar", "Peddapalli", "Ramagundam Commissionerate", "inferred"),
    ("Secunderabad", "", _T, "Hyderabad", "Hyderabad", HYD, "known"),
    ("Adilabad", "", _D, "Adilabad", "Adilabad", "Adilabad", "known"),
    ("Bhadradri Kothagudem", "", _D, "Khammam", "Bhadradri Kothagudem", "Bhadradri Kothagudem", "known"),
    ("Kothagudem", "", _T, "Khammam", "Bhadradri Kothagudem", "Bhadradri Kothagudem", "inferred"),
    ("Jagitial", "Jagtial", _D, "Karimnagar", "Jagtial", "Jagitial", "known"),
    ("Jayashankar Bhupalpally", "Jayashankar Bhupalapally|Jayashankar Bhupalpalli", _D, "Warangal",
     "Jayashankar Bhupalpally", "Jayashankar Bhupalapally", "known"),
    ("Bhupalpally", "Bhupalapally|Bhoopalpally", _T, "Warangal", "Jayashankar Bhupalpally",
     "Jayashankar Bhupalapally", "inferred"),
    ("Jogulamba Gadwal", "", _D, "Mahabubnagar", "Jogulamba Gadwal", "Jogulamba Gadwal", "known"),
    ("Gadwal", "", _T, "Mahabubnagar", "Jogulamba Gadwal", "Jogulamba Gadwal", "inferred"),
    ("Kamareddy", "", _D, "Nizamabad", "Kamareddy", "Kamareddy", "known"),
    ("Karimnagar", "", _D, "Karimnagar", "Karimnagar", "Karimnagar Commissionerate", "inferred"),
    ("Khammam", "", _D, "Khammam", "Khammam", "Khammam Commissionerate", "inferred"),
    ("Kumuram Bheem Asifabad", "Komaram Bheem Asifabad|Kumaram Bheem Asifabad|Kumram Bheem|Komaram Bheem", _D, "Adilabad",
     "Kumuram Bheem Asifabad", "Kumuram Bheem Asifabad", "known"),
    ("Asifabad", "", _T, "Adilabad", "Kumuram Bheem Asifabad", "Kumuram Bheem Asifabad", "inferred"),
    ("Mahabubabad", "", _D, "Warangal", "Mahabubabad", "Mahabubabad", "known"),
    ("Mahabubnagar", "Mahbubnagar|Mahaboobnagar", _D, "Mahabubnagar", "Mahabubnagar", "Mahabubnagar", "known"),
    ("Mancherial", "", _D, "Adilabad", "Mancherial", "", "unknown"),
    ("Medak", "", _D, "Medak", "Medak", "Medak", "known"),
    ("Medchal", "Medchal-Malkajgiri|Medchal Malkajgiri", _D, "Ranga Reddy", "Medchal-Malkajgiri", "", "unknown"),
    ("Mulugu", "", _D, "Warangal", "Mulugu", "Mulugu", "known"),
    ("Nagarkurnool", "Nagar Kurnool", _D, "Mahabubnagar", "Nagarkurnool", "Nagarkurnool", "known"),
    ("Nalgonda", "", _D, "Nalgonda", "Nalgonda", "Nalgonda", "known"),
    ("Narayanpet", "", _D, "Mahabubnagar", "Narayanpet", "Narayanpet", "known"),
    ("Nirmal", "", _D, "Adilabad", "Nirmal", "Nirmal", "known"),
    ("Nizamabad", "", _D, "Nizamabad", "Nizamabad", "Nizamabad Commissionerate", "inferred"),
    ("Peddapalli", "", _D, "Karimnagar", "Peddapalli", "", "unknown"),
    ("Rajanna Sircilla", "Rajanna Siricilla", _D, "Karimnagar", "Rajanna Sircilla", "Rajanna Sircilla", "known"),
    ("Sircilla", "Siricilla", _T, "Karimnagar", "Rajanna Sircilla", "Rajanna Sircilla", "inferred"),
    ("Ranga Reddy", "Rangareddy|Ranga Reddy district", _D, "Ranga Reddy", "Rangareddy", "Ranga Reddy", "known"),
    ("Sangareddy", "", _D, "Medak", "Sangareddy", "Sangareddy", "known"),
    ("Siddipet", "", _D, "Medak", "Siddipet", "Siddipet Commissionerate", "inferred"),
    ("Suryapet", "", _D, "Nalgonda", "Suryapet", "Suryapet", "known"),
    ("Vikarabad", "", _D, "Ranga Reddy", "Vikarabad", "Vikarabad", "known"),
    ("Wanaparthy", "", _D, "Mahabubnagar", "Wanaparthy", "Wanaparthy", "known"),
    ("Warangal", "", _D, "Warangal", "Warangal", "Warangal Commissionerate", "inferred"),
    ("Hanamkonda", "Hanumakonda", _T, "Warangal", "Hanumakonda", "Warangal Commissionerate", "inferred"),
    ("Kazipet", "", _T, "Warangal", "Hanumakonda", "Warangal Commissionerate", "inferred"),
    ("Yadadri Bhuvanagiri", "Yadadri|Yadadri-Bhuvanagiri", _D, "Nalgonda", "Yadadri Bhuvanagiri", RACH, "inferred"),
    ("Bhongir", "Bhuvanagiri|Bhonagiri", _T, "Nalgonda", "Yadadri Bhuvanagiri", RACH, "inferred"),
    ("Miryalaguda", "", _T, "Nalgonda", "Nalgonda", "Nalgonda", "inferred"),
    ("Kodad", "", _T, "Nalgonda", "Suryapet", "Suryapet", "inferred"),
    ("Bodhan", "", _T, "Nizamabad", "Nizamabad", "", "unknown"),
    ("Bellampalli", "", _T, "Adilabad", "Mancherial", "", "unknown"),
    ("Zaheerabad", "", _T, "Medak", "Sangareddy", "Sangareddy", "inferred"),
    ("Patancheru", "", _T, "Medak", "Sangareddy", "", "unknown"),
    ("Shadnagar", "", _T, "Mahabubnagar", "Rangareddy", CYB, "inferred"),
    ("Jadcherla", "", _T, "Mahabubnagar", "Mahabubnagar", "Mahabubnagar", "inferred"),
    ("Manuguru", "", _T, "Khammam", "Bhadradri Kothagudem", "Bhadradri Kothagudem", "inferred"),
]
NON_LOCALITY_NAMES = {r[0] for r in NON_LOCALITY}
# Names in TELANGANA_PLACES that are covered by an alias of a row above (not separate places).
SKIP_PLACES = {"Telangana"}  # the whole state has no point; resolver returns precision "none"

# Locality aliases (extra spellings). Everything not listed gets no alias.
LOCALITY_ALIASES = {
    "LB Nagar": "L.B. Nagar|L B Nagar|LB. Nagar",
    "HITEC City": "Hitech City|HITECH City|Hi-Tech City|Hi Tech City",
    "KPHB": "KPHB Colony|K.P.H.B.",
    "Langar Houz": "Langar Hauz",
    "Basheerbagh": "Basheer Bagh",
    "Humayun Nagar": "Humayunnagar",
    "Pahadishareef": "Pahadi Shareef",
    "Begum Bazaar": "Begum Bazar",
    "Dhoolpet": "Dhulpet",
    "Bachupally": "Bachupalli",
    "Old City": "Old City Hyderabad|Old Hyderabad",
    "Quthbullapur": "Qutbullapur",
    "Kukatpally": "Kukatpalli",
    "Jeedimetla": "Jeedimetla Industrial Area",
}
LOCALITY_ALIASES_SKIP = {"L.B. Nagar", "Bachupalli"}  # merged into the rows above

EXTRA_PLACES = ["Dhoolpet", "Bandlaguda", "Kothapet", "Jadcherla", "Manuguru", "Begum Bazaar", "Future City", "Malkajgiri"]

# Hyderabad suburbs whose fallback parent is old Hyderabad district (everything else defaults to Ranga Reddy).
HYD_CORE = {
    "Secunderabad", "Banjara Hills", "Jubilee Hills", "Ameerpet", "Begumpet", "Punjagutta", "Somajiguda",
    "Charminar", "Old City", "Falaknuma", "Chandrayangutta", "Santoshnagar", "Malakpet", "Tarnaka", "Habsiguda",
    "Musheerabad", "Abids", "Koti", "Nampally", "Mehdipatnam", "Tolichowki", "Golconda", "Langar Houz",
    "Amberpet", "Chikkadpally", "Narayanguda", "Himayatnagar", "Basheerbagh", "Lakdikapul", "Khairatabad",
    "Saifabad", "Marredpally", "Lalaguda", "Chilkalguda", "Gopalapuram", "Kachiguda", "Bahadurpura",
    "Kalapathar", "Dabeerpura", "Mirchowk", "Hussaini Alam", "Shalibanda", "Kamatipura", "Chatrinaka",
    "Reinbazar", "Asifnagar", "Humayun Nagar", "Masab Tank", "Film Nagar", "Erragadda", "Borabanda",
    "Sanathnagar", "Bowenpally", "Dhoolpet", "Begum Bazaar", "Bandlaguda",
}
# Fallback-parent exceptions for non-Hyderabad-core suburbs.
LOCALITY_PARENT_FALLBACK = {"Patancheru": "Medak"}

# West / north-west -> Cyberabad, east -> Rachakonda. Heuristic only: marked "inferred".
CYBERABAD_LOCALITIES = {
    "Gachibowli", "Madhapur", "Kukatpally", "Miyapur", "Kondapur", "Shamshabad", "Rajendranagar", "Chevella",
    "HITEC City", "Raidurg", "Serilingampally", "Lingampally", "Narsingi", "Manikonda", "Kokapet",
    "Nanakramguda", "Financial District", "Chandanagar", "KPHB", "Bachupally", "Nizampet", "Attapur",
    "Maheshwaram", "Tukkuguda", "Future City",
}
RACHAKONDA_LOCALITIES = {
    "LB Nagar", "Vanasthalipuram", "Uppal", "Malkajgiri", "Hayathnagar", "Ibrahimpatnam", "Nacharam",
    "Kushaiguda", "Saroornagar", "Meerpet", "Dilsukhnagar", "Ghatkesar", "Keesara", "Sainikpuri", "ECIL",
    "Kothapet",
}
# Author knowledge of today's district for suburbs (not verified against a boundary file).
LOCALITY_DISTRICT_CURRENT = {
    **{p: "Rangareddy" for p in (
        "Gachibowli", "Madhapur", "Kondapur", "HITEC City", "Raidurg", "Serilingampally", "Lingampally",
        "Narsingi", "Manikonda", "Kokapet", "Nanakramguda", "Financial District", "Miyapur", "Chandanagar",
        "Shamshabad", "Rajendranagar", "Attapur", "Chevella", "Maheshwaram", "Tukkuguda", "Ibrahimpatnam",
        "Hayathnagar", "Vanasthalipuram", "LB Nagar", "Saroornagar", "Meerpet", "Dilsukhnagar", "Kothapet",
        "Future City")},
    **{p: "Medchal-Malkajgiri" for p in (
        "Kukatpally", "KPHB", "Bachupally", "Nizampet", "Quthbullapur", "Jeedimetla", "Balanagar", "Kompally",
        "Alwal", "Dundigal", "Bollaram", "Shamirpet", "Keesara", "Ghatkesar", "Uppal", "Nacharam",
        "Pet Basheerabad", "Jawaharnagar", "Sainikpuri", "ECIL", "Kushaiguda", "Trimulgherry", "Bolarum",
        "Malkajgiri", "Moosapet")},
}


# --- helpers -----------------------------------------------------------------------------------
def load_polygons() -> tuple[dict, object, dict]:
    """Return ({D_N: polygon}, union of all polygons, {parent name: centroid (lat, lon)})."""
    gj = json.loads(GEOJSON.read_text(encoding="utf-8"))
    polys, centroids = {}, {}
    for f in gj["features"]:
        dn = f["properties"]["D_N"]
        name = parent_name(dn)
        polys[name] = shape(f["geometry"])
        c = polys[name].centroid
        centroids[name] = (round(c.y, 6), round(c.x, 6))
    return polys, unary_union(list(polys.values())), centroids


def parent_name(dn: str) -> str:
    """Map the geojson D_N value (uppercase) to the PARENT_DISTRICTS spelling."""
    key = dn.replace(" ", "").upper()
    for p in PARENT_DISTRICTS:
        if p.replace(" ", "").upper() == key:
            return p
    raise ValueError(f"unmapped district {dn!r}")


def parent_of(polys: dict, lat: float, lon: float) -> str:
    pt = Point(lon, lat)
    for name, poly in polys.items():
        if poly.covers(pt):
            return name
    return min(polys, key=lambda n: polys[n].distance(pt))


def haversine_km(a: tuple[float, float], b: tuple[float, float]) -> float:
    la1, lo1, la2, lo2 = map(math.radians, (*a, *b))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))


def load_cache() -> dict:
    if CACHE_PATH.exists():
        return json.loads(CACHE_PATH.read_text(encoding="utf-8"))
    return {}


def save_cache(cache: dict) -> None:
    CACHE_PATH.parent.mkdir(parents=True, exist_ok=True)
    tmp = CACHE_PATH.with_suffix(".json.tmp")
    tmp.write_text(json.dumps(cache, ensure_ascii=False, indent=1, sort_keys=True), encoding="utf-8")
    for attempt in range(5):  # Windows can briefly lock the target (indexer, antivirus, another reader)
        try:
            tmp.replace(CACHE_PATH)
            return
        except OSError:
            time.sleep(0.5 * (attempt + 1))
    tmp.replace(CACHE_PATH)


class Nominatim:
    """Cached, rate-limited Nominatim client."""

    def __init__(self, cache: dict) -> None:
        self.cache = cache
        self.last = 0.0
        self.live_calls = 0

    def search(self, query: str) -> list[dict]:
        if query in self.cache:
            return self.cache[query]
        wait = MIN_INTERVAL - (time.monotonic() - self.last)
        if wait > 0:
            time.sleep(wait)
        params = urllib.parse.urlencode({"q": query, "format": "jsonv2", "countrycodes": "in", "limit": 5})
        req = urllib.request.Request(f"{NOMINATIM}?{params}", headers={"User-Agent": USER_AGENT})
        for attempt in range(3):
            try:
                self.last = time.monotonic()
                with urllib.request.urlopen(req, timeout=30) as resp:
                    data = json.loads(resp.read().decode("utf-8"))
                break
            except Exception as exc:  # network / HTTP errors: back off, never cache a failure
                log.warning("Nominatim error for %r (attempt %d): %s", query, attempt + 1, exc)
                time.sleep(5 * (attempt + 1))
        else:
            raise RuntimeError(f"Nominatim failed for {query!r}")
        self.live_calls += 1
        slim = [{k: r.get(k) for k in ("lat", "lon", "display_name", "type", "category", "importance")} for r in data]
        self.cache[query] = slim
        save_cache(self.cache)
        return slim


def build_rows() -> list[dict]:
    """Assemble the place list: (name, aliases, type, ...) for every place we geocode."""
    rows: list[dict] = []
    seen: set[str] = set()
    for r in NON_LOCALITY:
        rows.append({"place": r[0], "aliases": r[1], "type": r[2], "fb_parent": r[3], "dc": r[4], "unit": r[5], "usrc": r[6]})
        seen.add(r[0].lower())
        seen.update(a.lower() for a in r[1].split("|") if a)
    # Every spelling of a non-locality row is already covered; remaining TELANGANA_PLACES are localities.
    names = [p for p in TELANGANA_PLACES + EXTRA_PLACES if p not in SKIP_PLACES]
    for p in dict.fromkeys(names):
        if p.lower() in seen or p in LOCALITY_ALIASES_SKIP:
            continue
        seen.add(p.lower())
        fb = "Hyderabad" if p in HYD_CORE else LOCALITY_PARENT_FALLBACK.get(p, "Ranga Reddy")
        rows.append({"place": p, "aliases": LOCALITY_ALIASES.get(p, ""), "type": "locality", "fb_parent": fb,
                     "dc": LOCALITY_DISTRICT_CURRENT.get(p, ""), "unit": "", "usrc": "unknown"})
    # Spellings from TELANGANA_PLACES that were merged into an alias must still be in aliases.
    for r in rows:
        extra = [a for a in ("L.B. Nagar",) if r["place"] == "LB Nagar"]
        if extra:
            r["aliases"] = "|".join(dict.fromkeys([*r["aliases"].split("|"), *extra]))
    return rows


def pick_result(results: list[dict], union, near_hyd: bool) -> tuple[tuple[float, float] | None, str]:
    """First Nominatim result that passes every check, else (None, reason)."""
    if not results:
        return None, "Nominatim returned no result"
    reasons = []
    ranked = [r for r in results if r.get("category") in PLACE_CATEGORIES]
    ranked += [r for r in results if r.get("category") in LANDMARK_CATEGORIES]
    if not ranked:
        reasons.append("only non-place results (shops, offices, wards)")
    for r in ranked:
        lat, lon = float(r["lat"]), float(r["lon"])
        if not (BBOX[0] <= lat <= BBOX[1] and BBOX[2] <= lon <= BBOX[3]):
            reasons.append("outside Telangana bounding box")
        elif not union.covers(Point(lon, lat)):
            reasons.append("outside district polygons")
        elif near_hyd and haversine_km((lat, lon), HYD_CENTRE) > HYD_MAX_KM:
            reasons.append(f"more than {HYD_MAX_KM:.0f} km from Hyderabad")
        else:
            return (round(lat, 6), round(lon, 6)), ""
    return None, "; ".join(dict.fromkeys(reasons)) + " (all results rejected)"


def read_extraction_rows() -> list[dict]:
    """Rows of the current gazetteer that were added by --from-extraction."""
    if not OUT_PATH.exists():
        return []
    with OUT_PATH.open(encoding="utf-8", newline="") as fh:
        return [r for r in csv.DictReader(fh) if r["notes"].startswith("from extraction")]


def write_gazetteer(rows: list[dict]) -> None:
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    with OUT_PATH.open("w", newline="", encoding="utf-8") as fh:
        w = csv.DictWriter(fh, fieldnames=COLUMNS)
        w.writeheader()
        w.writerows(rows)


# --- extraction mode ---------------------------------------------------------------------------
def _clean_hint(hint: str | None) -> str | None:
    if not hint or not hint.strip():
        return None
    h = re.sub(r"\s+(district|urban|rural|mandal)$", "", hint.strip(), flags=re.IGNORECASE)
    return h or None


def _distinctive_tokens(name: str) -> list[str]:
    toks = [t for t in re.findall(r"[a-z0-9]+", name.lower()) if len(t) >= 3 and t not in GENERIC_WORDS]
    return toks or re.findall(r"[a-z0-9]+", name.lower())


class Gazetteer:
    """In-memory view of the gazetteer rows, looked up by place name or alias."""

    def __init__(self, rows: list[dict]) -> None:
        self.index: dict[str, list[dict]] = {}
        for r in rows:
            for n in [r["place"], *[a for a in r["aliases"].split("|") if a]]:
                self.index.setdefault(" ".join(n.lower().split()), []).append(r)

    def lookup(self, name: str) -> dict | None:
        """Most precise row for a name (a point over a centroid, a town over a district)."""
        rows = self.index.get(" ".join(name.lower().split()))
        if not rows:
            return None
        return max(rows, key=lambda r: (r["coord_source"] == "nominatim", r["place_type"] != "district"))

    def locality_precise(self, name: str) -> bool:
        rows = self.index.get(" ".join(name.lower().split()), [])
        return any(r["coord_source"] == "nominatim" and r["place_type"] not in ("district", "commissionerate")
                   for r in rows)


def make_constraint(hint: str | None, polys: dict, gaz: Gazetteer):
    """From a district_or_city hint: (description, check(lat, lon) -> reason-for-rejection or None)."""
    hint = _clean_hint(hint)
    if not hint:
        return "no district_or_city given", lambda lat, lon: None
    row = gaz.lookup(hint)
    if row is None:
        return f"district_or_city {hint!r} not in gazetteer, no proximity check", lambda lat, lon: None
    parent = row["parent_district_pre2016"]
    point = (float(row["lat"]), float(row["lon"]))
    is_point = row["coord_source"] == "nominatim"

    def check(lat: float, lon: float) -> str | None:
        if polys[parent].covers(Point(lon, lat)):
            return None
        if is_point and haversine_km((lat, lon), point) <= HINT_MAX_KM:
            return None
        if parent == "Hyderabad" and haversine_km((lat, lon), HYD_CENTRE) <= HYD_MAX_KM:
            return None  # the old Hyderabad polygon is coarse, so allow the metro area
        return f"outside parent district {parent} and more than {HINT_MAX_KM:.0f} km from {hint}"

    return f"hint {hint} ({parent})", check


def pick_extraction_result(results: list[dict], name: str, union, check, towns_only: bool = False
                           ) -> tuple[dict | None, str]:
    """First result passing every rule: place/boundary first, then named landmarks; plus the hint check.

    With towns_only, only a place=town/city node is accepted (used for district-named towns).
    """
    if not results:
        return None, "Nominatim returned no result"
    if towns_only:
        ranked = [r for r in results if r.get("category") == "place" and r.get("type") in ("town", "city")]
        if not ranked:
            return None, "no place=town/city node in the results"
    else:
        toks = _distinctive_tokens(name)
        ranked = [r for r in results if r.get("category") in PLACE_CATEGORIES]
        ranked += [r for r in results if r.get("category") in EXTRACTION_LANDMARKS
                   and any(t in (r.get("display_name") or "").lower() for t in toks)]
        if not ranked:
            return None, "no place/boundary result and no named landmark result"
    reasons = []
    for r in ranked:
        lat, lon = float(r["lat"]), float(r["lon"])
        if not (BBOX[0] <= lat <= BBOX[1] and BBOX[2] <= lon <= BBOX[3]):
            reasons.append("outside Telangana bounding box")
        elif not union.covers(Point(lon, lat)):
            reasons.append("outside district polygons")
        else:
            bad = check(lat, lon)
            if not bad:
                return r, ""
            reasons.append(bad)
    return None, "; ".join(dict.fromkeys(reasons)) + " (all results rejected)"


def extraction_targets(path: Path) -> dict[str, list[tuple[str, str | None]]]:
    """locality -> [(article_id, district_or_city)] for crime-in-Telangana records, in file order."""
    out: dict[str, list[tuple[str, str | None]]] = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        rec = json.loads(line)
        loc = (rec.get("locality") or "").strip()
        if loc and rec.get("is_crime_incident") and rec.get("in_telangana"):
            out.setdefault(loc, []).append((rec.get("article_id", "?"), rec.get("district_or_city")))
    return out


def extraction_main(path: Path) -> dict[str, str]:
    """Add gazetteer rows for localities of extracted crime records that do not resolve at locality precision.

    Returns {locality: outcome}. Idempotent: localities that already have a point row are skipped and every
    Nominatim response is cached, so a rerun only queries localities that are new.
    """
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    polys, union, _ = load_polygons()
    client = Nominatim(load_cache())
    with OUT_PATH.open(encoding="utf-8", newline="") as fh:
        rows = list(csv.DictReader(fh))
    gaz = Gazetteer(rows)
    outcome: dict[str, str] = {}
    added = 0
    for loc, recs in extraction_targets(path).items():
        geocoding._gazetteer.cache_clear()  # re-read the CSV: rows added earlier in this run count
        if geocoding.resolve(loc).geo_precision == "locality":
            continue
        existing = gaz.lookup(loc)
        if loc.lower() == "hyderabad" or (existing and existing["place_type"] == "commissionerate"):
            outcome[loc] = "kept at district/unit precision (a bare city or unit name is not a point)"
            continue
        town_mode = bool(existing and existing["place_type"] == "district")
        found, why = None, ""
        for aid, hint in dict.fromkeys(recs):
            desc, check = make_constraint(hint, polys, gaz)
            if town_mode:  # the town node must sit in the district row's own parent district
                par, pt = existing["parent_district_pre2016"], (float(existing["lat"]), float(existing["lon"]))
                check = (lambda lat, lon, par=par, pt=pt: None
                         if polys[par].covers(Point(lon, lat)) or haversine_km((lat, lon), pt) <= HINT_MAX_KM
                         else f"outside parent district {par}")
                queries = [f"{loc}, Telangana, India"]
            else:
                h = _clean_hint(hint)
                queries = ([f"{loc}, {h}, Telangana, India"] if h else []) + [f"{loc}, Telangana, India"]
            for q in queries:
                hit, why = pick_extraction_result(client.search(q), loc, union, check, towns_only=town_mode)
                if hit:
                    found = (hit, aid, desc)
                    break
            if found:
                break
        if not found:
            outcome[loc] = f"not added: {why}"
            log.info("%-35s %s", loc, outcome[loc])
            continue
        hit, aid, desc = found
        lat, lon = round(float(hit["lat"]), 6), round(float(hit["lon"]), 6)
        parent = parent_of(polys, lat, lon)
        ptype = "town" if town_mode else ("locality" if hit.get("category") in PLACE_CATEGORIES else "landmark")
        unit, usrc = "", "unknown"
        notes = [f"from extraction {aid}", f"Nominatim {hit.get('category')}/{hit.get('type')}", desc]
        if town_mode:
            unit = existing["police_unit_ncrb"]
            usrc = "inferred" if unit else "unknown"
            notes.append("town node; the district row of the same name stays at district precision")
        elif parent == "Hyderabad":
            unit, usrc = HYD, "known"
        rows.append({"place": loc, "aliases": "", "lat": f"{lat:.6f}", "lon": f"{lon:.6f}",
                     "coord_source": "nominatim", "place_type": ptype, "district_current": "",
                     "parent_district_pre2016": parent, "police_unit_ncrb": unit, "police_unit_source": usrc,
                     "notes": "; ".join(notes)})
        gaz = Gazetteer(rows)
        write_gazetteer(rows)  # persist per row so an interruption loses nothing
        added += 1
        outcome[loc] = f"added {ptype} at {lat:.5f},{lon:.5f} ({parent})"
        log.info("%-35s %s", loc, outcome[loc])
    write_gazetteer(rows)
    print(f"extraction rows added this run: {added}; live Nominatim calls: {client.live_calls}")
    return outcome


def main() -> None:
    ap = argparse.ArgumentParser(description="Build the Telangana place gazetteer.")
    ap.add_argument("--from-extraction", nargs="?", const=str(INCIDENTS_PATH), metavar="INCIDENTS_JSONL",
                    help="add rows for localities in the extraction output instead of rebuilding the base list")
    ns = ap.parse_args()
    if ns.from_extraction:
        extraction_main(Path(ns.from_extraction))
        return
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    polys, union, centroids = load_polygons()
    client = Nominatim(load_cache())
    out: list[dict] = []
    for r in build_rows():
        name, ptype = r["place"], r["type"]
        notes: list[str] = []
        point, source = None, "district_centroid"
        if name in ("Hyderabad", "Cyberabad", "Rachakonda"):
            notes.append("centroid of parent district polygon; boundaries of this unit are not in our data, not a point location")
        else:
            near_hyd = ptype == "locality" and r["fb_parent"] in ("Hyderabad", "Ranga Reddy")
            query = f"{name}, Hyderabad, Telangana" if ptype == "locality" and near_hyd else f"{name}, Telangana, India"
            point, why = pick_result(client.search(query), union, near_hyd)
            if not point and ptype == "locality":  # retry with the state-wide query before giving up
                point, why2 = pick_result(client.search(f"{name}, Telangana, India"), union, near_hyd)
                why = f"{why}; retry '{name}, Telangana, India': {why2}" if not point else why
                if point:
                    notes.append("found with the state-wide query after the Hyderabad query failed")
            if point:
                source = "nominatim"
            else:
                notes.append(f"fallback to {r['fb_parent']} centroid: {why}")
        if point:
            lat, lon = point
            parent = parent_of(polys, lat, lon)
        else:
            parent = r["fb_parent"]
            lat, lon = centroids[parent]
        unit, usrc = r["unit"], r["usrc"]
        if ptype == "locality":
            if source == "nominatim" and parent == "Hyderabad":
                unit, usrc = HYD, "known"
            elif name in CYBERABAD_LOCALITIES:
                unit, usrc = CYB, "inferred"
            elif name in RACHAKONDA_LOCALITIES:
                unit, usrc = RACH, "inferred"
            elif parent == "Hyderabad":  # fallback centroid with a Hyderabad-core hint, not a verified point
                unit, usrc = HYD, "inferred"
            if usrc == "inferred":
                notes.append("police unit inferred from west/east position; commissionerate boundaries not in data")
            if r["dc"]:
                notes.append("district_current from author knowledge, not checked against a boundary file")
        elif usrc == "inferred":
            notes.append("police unit inferred (city may sit in a commissionerate or district force)")
        out.append({"place": name, "aliases": r["aliases"], "lat": f"{lat:.6f}", "lon": f"{lon:.6f}",
                    "coord_source": source, "place_type": ptype, "district_current": r["dc"],
                    "parent_district_pre2016": parent, "police_unit_ncrb": unit, "police_unit_source": usrc,
                    "notes": "; ".join(notes)})
    out.extend(read_extraction_rows())  # keep rows added by --from-extraction
    write_gazetteer(out)
    src = Counter(o["coord_source"] for o in out)
    usrc = Counter(o["police_unit_source"] for o in out)
    print(f"places: {len(out)} (live Nominatim calls this run: {client.live_calls})")
    print(f"coord_source: {dict(src)}")
    print(f"police_unit_source: {dict(usrc)}")
    print(f"wrote {OUT_PATH}")


if __name__ == "__main__":
    main()
