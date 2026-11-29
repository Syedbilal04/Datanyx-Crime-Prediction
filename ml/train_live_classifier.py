r"""Train the live classifier: TF-IDF + logistic regression, trained on LLM extraction labels.

Heads: is_crime (is_crime_incident AND in_telangana) and crime_category (crime rows only).
Trains only on articles published <= 2025-12-31 and never on gold ids.

    .venv\Scripts\python.exe -m ml.train_live_classifier [--gold PATH]
"""
from __future__ import annotations

import argparse
import sys
from datetime import datetime, timezone

import joblib
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline

from ml import common_data as cd

MODEL_PATH = cd.OUT_DIR / "live_classifier.joblib"


def _pipe() -> Pipeline:
    return Pipeline([
        ("tfidf", TfidfVectorizer(ngram_range=(1, 2), min_df=2, sublinear_tf=True, stop_words="english")),
        ("lr", LogisticRegression(max_iter=2000, class_weight="balanced", C=2.0)),
    ])


def predict(bundle: dict, texts: list[str]) -> tuple[list[bool], list[str]]:
    crime = [bool(x) for x in bundle["is_crime"].predict(texts)]
    cats = list(bundle["category"].predict(texts))
    return crime, cats


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--gold", default=str(cd.GOLD_PATH))
    ap.add_argument("--out", default=str(MODEL_PATH))
    args = ap.parse_args(argv)
    gold = cd.load_gold(args.gold)
    df = cd.training_frame(set(gold["article_id"]))
    df["text"] = [cd.make_text(t, s, f) for t, s, f in zip(df["title"], df["summary"], df["full_text"])]
    df["y"] = df["is_crime_incident"].fillna(False).astype(bool) & df["in_telangana"].fillna(False).astype(bool)
    crime_rows = df[df["y"] & df["crime_category"].notna()]
    m_crime = _pipe().fit(df["text"], df["y"])
    m_cat = _pipe().fit(crime_rows["text"], crime_rows["crime_category"])
    meta = {
        "n_train_is_crime": int(len(df)), "n_positive": int(df["y"].sum()),
        "n_train_category": int(len(crime_rows)), "train_cutoff": cd.TRAIN_CUTOFF,
        "train_min_published": str(df["published_at"].astype(str).str.slice(0, 10).min()),
        "train_max_published": str(df["published_at"].astype(str).str.slice(0, 10).max()),
        "gold_ids_excluded": int(len(set(gold["article_id"]))),
        "trained_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    }
    cd.OUT_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump({"is_crime": m_crime, "category": m_cat, "meta": meta}, args.out)
    print(pd.Series(meta).to_string())
    return 0


if __name__ == "__main__":
    sys.exit(main())
