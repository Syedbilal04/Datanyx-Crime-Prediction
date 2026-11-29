r"""Write extraction_input batches (numbered after the last one) for every article that now has full text
but was first extracted from title + summary only. Re-running the extractor on these and merging upserts by
article_id, so the newer full-text record replaces the headline-only one. Whole corpus, not only test articles.

Usage: .venv\Scripts\python scripts/build_fulltext_batches.py [--size 25]
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from validate_extraction import INPUT_DIR, load_full_text, load_inputs  # noqa: E402


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--size", type=int, default=25)
    args = ap.parse_args()
    full = load_full_text()
    inputs = load_inputs()
    todo = [dict(r) for aid, r in inputs.items() if not (r.get("full_text") or "").strip() and len(full.get(aid, "")) > 200]
    todo.sort(key=lambda r: r.get("published_at") or "")
    last = max(int(p.stem.split("_")[1]) for p in INPUT_DIR.glob("batch_*.jsonl"))
    n = 0
    for i in range(0, len(todo), args.size):
        n += 1
        path = INPUT_DIR / f"batch_{last + n:03d}.jsonl"
        with open(path, "w", encoding="utf-8") as fh:
            for r in todo[i : i + args.size]:
                r.pop("_batch", None)
                r["full_text"] = full[r["article_id"]]
                fh.write(json.dumps(r, ensure_ascii=False) + "\n")
    print(f"{len(todo)} articles -> batches {last + 1:03d}..{last + n:03d}")


if __name__ == "__main__":
    main()
