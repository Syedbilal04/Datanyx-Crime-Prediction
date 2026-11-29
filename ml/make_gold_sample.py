"""Draw the blind gold sample for human labelling (task M-2, cut to 50 articles).

Articles come only from the test months (2026-01 onward) and are stratified by
month. No LLM labels are written, so the labeller is not anchored by them.

Usage: .venv\\Scripts\\python ml/make_gold_sample.py [--n 50] [--seed 1702]
Output: data/annotated/gold_to_label.csv (UTF-8 with BOM so Excel opens it cleanly)
"""

from __future__ import annotations

import argparse
import csv
import glob
import json
import random
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
INPUT_GLOB = str(ROOT / "data/processed/extraction_input/batch_*.jsonl")
OUT = ROOT / "data/annotated/gold_to_label.csv"
TEST_START = "2026-01"
TEXT_LIMIT = 1500  # keep cells readable in Excel

LABEL_COLUMNS = [
    "is_crime",
    "in_telangana",
    "category",
    "locality",
    "district",
    "incident_date",
    "labeller",
    "notes",
]


def load_test_articles() -> list[dict]:
    seen: set[str] = set()
    rows: list[dict] = []
    for path in sorted(glob.glob(INPUT_GLOB)):
        with open(path, encoding="utf-8") as fh:
            for line in fh:
                line = line.strip()
                if not line:
                    continue
                r = json.loads(line)
                if r["article_id"] in seen or (r.get("published_at") or "") < TEST_START:
                    continue
                seen.add(r["article_id"])
                rows.append(r)
    return rows


def stratified_sample(rows: list[dict], n: int, seed: int) -> list[dict]:
    by_month: dict[str, list[dict]] = defaultdict(list)
    for r in rows:
        by_month[r["published_at"][:7]].append(r)
    rng = random.Random(seed)
    months = sorted(by_month)
    for m in months:
        rng.shuffle(by_month[m])
    picked: list[dict] = []
    i = 0
    # Round-robin across months so each month gets an equal share.
    while len(picked) < n and any(by_month[m] for m in months):
        m = months[i % len(months)]
        if by_month[m]:
            picked.append(by_month[m].pop())
        i += 1
    picked.sort(key=lambda r: r["published_at"])
    return picked


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--n", type=int, default=50)
    ap.add_argument("--seed", type=int, default=1702)
    args = ap.parse_args()

    sample = stratified_sample(load_test_articles(), args.n, args.seed)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    with open(OUT, "w", newline="", encoding="utf-8-sig") as fh:
        w = csv.writer(fh)
        w.writerow(["row", "article_id", "published_at", "title", "summary", "full_text", "url", *LABEL_COLUMNS])
        for k, r in enumerate(sample, 1):
            text = (r.get("full_text") or "")[:TEXT_LIMIT]
            w.writerow(
                [k, r["article_id"], r["published_at"][:10], r.get("title", ""), r.get("summary", ""), text, r.get("url", "")]
                + [""] * len(LABEL_COLUMNS)
            )
    months = sorted({r["published_at"][:7] for r in sample})
    print(f"wrote {len(sample)} articles from {months[0]}..{months[-1]} to {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
