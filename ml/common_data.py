"""Shared loaders for the live classifier and the gold-set evaluations (workstream M)."""
from __future__ import annotations

import ast
import json
import re
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
GOLD_PATH = ROOT / "data/annotated/gold_to_label.csv"
EXTRACTED_DIR = ROOT / "data/processed/extracted/batches"
INPUT_DIR = ROOT / "data/processed/extraction_input"
OUT_DIR = ROOT / "ml/outputs"
TRAIN_CUTOFF = "2025-12-31"
CATEGORIES = [
    "Violent & bodily harm", "Sexual offences", "Domestic & dowry", "Property crime",
    "Economic, fraud & organised", "Cyber crime", "Narcotics & excise", "Public order & security",
    "Crimes against SC/ST", "Negligence & traffic", "Other / regulatory", "Unclassified",
]


def load_jsonl(directory: Path) -> list[dict]:
    rows = []
    for p in sorted(directory.glob("batch_*.jsonl")):
        for line in p.read_text(encoding="utf-8-sig").splitlines():
            if not line.strip():
                continue
            try:
                rows.append(json.loads(line))
            except json.JSONDecodeError:  # a batch file still being written; skip the damaged line
                continue
    return rows


def load_extraction() -> pd.DataFrame:
    """LLM extraction records (one per article_id; last write wins)."""
    rows = load_jsonl(EXTRACTED_DIR)
    df = pd.DataFrame(rows)
    return df.drop_duplicates("article_id", keep="last").reset_index(drop=True)


def load_inputs() -> pd.DataFrame:
    df = pd.DataFrame(load_jsonl(INPUT_DIR))
    return df.drop_duplicates("article_id", keep="last").reset_index(drop=True)


def make_text(title, summary, full_text) -> str:
    return " . ".join(str(x) for x in (title, summary, full_text) if isinstance(x, str) and x.strip())


def load_gold(path: Path | str | None = None) -> pd.DataFrame:
    df = pd.read_csv(path or GOLD_PATH, dtype=str, encoding="utf-8-sig").fillna("")
    for c in ("is_crime", "in_telangana"):
        df[c] = df[c].str.strip().str.lower()
    df["category"] = df["category"].str.strip()
    df["text"] = [make_text(t, s, f) for t, s, f in zip(df["title"], df["summary"], df["full_text"])]
    return df


def gold_progress(gold: pd.DataFrame) -> tuple[int, int]:
    return int(gold["is_crime"].isin(["yes", "no"]).sum()), len(gold)


def not_labelled_message(gold: pd.DataFrame) -> str:
    n, total = gold_progress(gold)
    return f"gold not labelled yet: {n} of {total} rows have is_crime"


def training_frame(gold_ids: set[str], cutoff: str = TRAIN_CUTOFF) -> pd.DataFrame:
    """LLM-labelled articles joined to their text; gold ids and anything after `cutoff` removed."""
    ext, inp = load_extraction(), load_inputs()
    df = ext.merge(inp[["article_id", "title", "summary", "full_text", "published_at"]], on="article_id", how="inner")
    return select_training_rows(df, gold_ids, cutoff)


def select_training_rows(df: pd.DataFrame, gold_ids: set[str], cutoff: str = TRAIN_CUTOFF) -> pd.DataFrame:
    day = df["published_at"].astype(str).str.slice(0, 10)
    keep = (day <= cutoff) & (day != "") & ~df["article_id"].isin(gold_ids)
    return df[keep].reset_index(drop=True)


def load_keyword_category() -> dict[str, list[str]]:
    """KEYWORD_CATEGORY lives inside the notebook builder (no importable module); read it with ast, not a copy."""
    src = (ROOT / "notebooks/build_spatiotemporal_notebook.py").read_text(encoding="utf-8")
    m = re.search(r"^KEYWORD_CATEGORY = (\{.*?^\})", src, re.S | re.M)
    return ast.literal_eval(m.group(1))
