r"""Evaluate location and incident date on gold crime rows: LLM extraction vs simple baselines.

    .venv\\Scripts\\python.exe -m ml.eval_location_date [--gold PATH] [--out PATH]
"""
from __future__ import annotations

import argparse
import csv
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

from backend.analytics.geocoding import resolve
from ml import common_data as cd


def _n(s) -> str:
    return re.sub(r"\s+", " ", str(s or "").strip().lower())


def contains_either(a, b) -> bool:
    a, b = _n(a), _n(b)
    return bool(a) and bool(b) and (a in b or b in a)


def district_names() -> list[str]:
    with open(cd.ROOT / "data/reference/gazetteer.csv", encoding="utf-8", newline="") as f:
        names = {r["place"] for r in csv.DictReader(f) if r["place_type"] in ("district", "commissionerate")}
    return sorted(names, key=len, reverse=True)


def first_district(text: str, names: list[str]) -> str:
    """The district name appearing earliest in the text."""
    best, pos = "", 10**9
    for n in names:
        m = re.search(rf"(?<![A-Za-z]){re.escape(n)}(?![A-Za-z])", text, re.I)
        if m and m.start() < pos:
            best, pos = n, m.start()
    return best


def rate(hits: int, n: int) -> dict:
    return {"correct": int(hits), "n": n, "rate": round(hits / n, 3) if n else None}


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--gold", default=str(cd.GOLD_PATH))
    ap.add_argument("--out", default=str(cd.OUT_DIR / "location_date_metrics.json"))
    args = ap.parse_args(argv)
    gold = cd.load_gold(args.gold)
    if not gold["is_crime"].isin(["yes", "no"]).all():
        print(cd.not_labelled_message(gold))
        return 0
    rows = gold[(gold["is_crime"] == "yes") & (gold["in_telangana"] == "yes")].reset_index(drop=True)
    ext = cd.load_extraction().set_index("article_id")
    names = district_names()

    d_rows = rows[rows["district"].str.strip() != ""]
    l_rows = rows[rows["locality"].str.strip() != ""]
    dt_rows = rows[rows["incident_date"].str.strip() != ""]

    def llm(a, col):
        v = ext.at[a, col] if a in ext.index else ""
        return v if isinstance(v, str) else ""

    d_llm = d_base = d_geo = d_cov = 0
    for _, r in d_rows.iterrows():
        a = r["article_id"]
        d_cov += a in ext.index
        d_llm += contains_either(r["district"], llm(a, "district_or_city"))
        d_base += contains_either(r["district"], first_district(r["title"] + " " + r["summary"], names))
        g = resolve(llm(a, "locality") or llm(a, "district_or_city"), llm(a, "district_or_city"))
        d_geo += any(contains_either(r["district"], x) for x in (g.place, g.parent_district_pre2016, g.police_unit_ncrb))

    l_llm = l_cov = 0
    for _, r in l_rows.iterrows():
        a = r["article_id"]
        l_cov += a in ext.index
        l_llm += contains_either(r["locality"], llm(a, "locality"))

    placed_llm = sum(bool(llm(a, "locality")) for a in rows["article_id"])

    t_llm = t_base = t_cov = 0
    for _, r in dt_rows.iterrows():
        a = r["article_id"]
        t_cov += a in ext.index
        t_llm += _n(llm(a, "incident_date"))[:10] == r["incident_date"].strip()
        t_base += r["published_at"].strip()[:10] == r["incident_date"].strip()

    out = {
        "n": len(rows),
        "period": f"gold articles published {gold['published_at'].min()} to {gold['published_at'].max()}",
        "baseline": "first Telangana district/commissionerate name in title+summary (gazetteer.csv); "
                    "publish date as incident date",
        "model": "LLM extraction fields (district_or_city, locality, incident_date); geocoding.resolve on LLM place",
        "metrics": {
            "district_accuracy": {
                "scored_on": "gold crime+Telangana rows with a district label",
                "llm_district_or_city": rate(d_llm, len(d_rows)),
                "llm_via_geocoding_resolve": rate(d_geo, len(d_rows)),
                "baseline_first_district_name": rate(d_base, len(d_rows)),
                "llm_coverage_rows": d_cov,
            },
            "locality_match": {
                "scored_on": "gold crime+Telangana rows with a locality label; case-insensitive containment either way",
                "llm": rate(l_llm, len(l_rows)),
                "baseline": "not applicable (a district-name baseline cannot return a locality)",
                "llm_coverage_rows": l_cov,
            },
            "placed_at_locality": {
                "llm": rate(placed_llm, len(rows)),
                "baseline": rate(0, len(rows)),
                "note": "share of gold crime+Telangana rows where a locality is returned (not checked for correctness)",
            },
            "incident_date_exact_day": {
                "scored_on": "gold crime+Telangana rows where gold has an incident_date",
                "llm": rate(t_llm, len(dt_rows)),
                "baseline_publish_date": rate(t_base, len(dt_rows)),
                "llm_coverage_rows": t_cov,
            },
        },
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "notes": [
            "rows with no LLM extraction record count as misses for the LLM; coverage is listed per metric",
            "geocoding variant compares the gold district with the resolved place, parent district or police unit",
        ],
    }
    Path(args.out).parent.mkdir(parents=True, exist_ok=True)
    Path(args.out).write_text(json.dumps(out, indent=2), encoding="utf-8")
    print(f"wrote {args.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
