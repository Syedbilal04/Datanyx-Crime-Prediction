r"""Evaluate is_crime and category on the hand-labelled gold set: LLM extractor vs live classifier vs keyword baseline.

    .venv\\Scripts\\python.exe -m ml.eval_extraction [--gold PATH] [--out PATH]
"""
from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

import joblib
from sklearn.metrics import confusion_matrix, f1_score, precision_recall_fscore_support

from backend.ingestion.common import find_crime_terms, is_relevant
from ml import common_data as cd
from ml.train_live_classifier import MODEL_PATH, predict


def prf(y_true: list[bool], y_pred: list[bool]) -> dict:
    if not y_true:
        return {"n": 0, "note": "no rows (no LLM extraction record for any gold article)"}
    p, r, f, _ = precision_recall_fscore_support(y_true, y_pred, average="binary", pos_label=True, zero_division=0)
    return {"precision": round(float(p), 3), "recall": round(float(r), 3), "f1": round(float(f), 3),
            "n": len(y_true), "true_positives": sum(a and b for a, b in zip(y_true, y_pred)),
            "gold_positives": sum(y_true)}


def cat_metrics(y_true: list[str], y_pred: list[str]) -> dict:
    if not y_true:
        return {"n": 0, "note": "no rows (no LLM extraction record for any gold crime article)"}
    labels = sorted(set(y_true) | set(y_pred))
    per = f1_score(y_true, y_pred, labels=labels, average=None, zero_division=0)
    return {
        "n": len(y_true),
        "accuracy": round(sum(a == b for a, b in zip(y_true, y_pred)) / max(len(y_true), 1), 3),
        "macro_f1": round(float(f1_score(y_true, y_pred, labels=labels, average="macro", zero_division=0)), 3),
        "per_class_f1": {lab: round(float(v), 3) for lab, v in zip(labels, per)},
        "labels": labels,
        "confusion_matrix_rows_true_cols_pred": confusion_matrix(y_true, y_pred, labels=labels).tolist(),
    }


def keyword_category(text: str, kc: dict[str, list[str]]) -> str:
    terms = {t.lower() for t in find_crime_terms(text)}
    for cat, words in kc.items():  # dict order = priority
        if terms & set(words):
            return cat
    return "Unclassified"


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--gold", default=str(cd.GOLD_PATH))
    ap.add_argument("--out", default=str(cd.OUT_DIR / "extraction_metrics.json"))
    args = ap.parse_args(argv)
    gold = cd.load_gold(args.gold)
    lab = gold[gold["is_crime"].isin(["yes", "no"])].reset_index(drop=True)
    if len(lab) < len(gold):
        print(cd.not_labelled_message(gold))
        return 0
    texts = lab["text"].tolist()
    truth_crime = (lab["is_crime"] == "yes").tolist()
    truth_pos = [c and t == "yes" for c, t in zip(truth_crime, lab["in_telangana"])]

    ext = cd.load_extraction().set_index("article_id")
    has = [a in ext.index for a in lab["article_id"]]
    llm_crime = [bool(ext.at[a, "is_crime_incident"]) if h else False for a, h in zip(lab["article_id"], has)]
    llm_pos = [bool(ext.at[a, "is_crime_incident"]) and bool(ext.at[a, "in_telangana"]) if h else False
               for a, h in zip(lab["article_id"], has)]
    llm_cat = [ext.at[a, "crime_category"] if h and isinstance(ext.at[a, "crime_category"], str) else None for a, h in zip(lab["article_id"], has)]

    kw_any = [bool(find_crime_terms(t)) for t in texts]
    kw_pos = [is_relevant(t, region_scoped=False) for t in texts]
    kw_pos_scoped = [is_relevant(t, region_scoped=True) for t in texts]

    bundle = joblib.load(MODEL_PATH)
    clf_pos, clf_cat_all = predict(bundle, texts)

    idx_has = [i for i, h in enumerate(has) if h]

    def sub(v, idx):
        return [v[i] for i in idx]

    metrics = {
        "is_crime_and_telangana": {
            "llm_extractor_on_covered_rows": prf(sub(truth_pos, idx_has), sub(llm_pos, idx_has)),
            "llm_extractor_uncovered_counted_negative": prf(truth_pos, llm_pos),
            "live_classifier": prf(truth_pos, clf_pos),
            "live_classifier_on_llm_covered_rows": prf(sub(truth_pos, idx_has), sub(clf_pos, idx_has)),
            "keyword_baseline": prf(truth_pos, kw_pos),
            "keyword_baseline_region_scoped": prf(truth_pos, kw_pos_scoped),
        },
        "is_crime_alone": {
            "llm_extractor_on_covered_rows": prf(sub(truth_crime, idx_has), sub(llm_crime, idx_has)),
            "keyword_baseline": prf(truth_crime, kw_any),
            "note": "live classifier is trained on crime AND Telangana, so it is scored on the joint target only",
        },
    }
    crows = [i for i in range(len(lab)) if truth_crime[i] and lab.at[i, "category"]]
    kc = cd.load_keyword_category()
    cat_true = [lab.at[i, "category"] for i in crows]
    cat_idx_llm = [i for i in crows if has[i] and llm_cat[i]]
    metrics["category"] = {
        "llm_extractor_on_covered_rows": cat_metrics([lab.at[i, "category"] for i in cat_idx_llm],
                                                     [llm_cat[i] for i in cat_idx_llm]),
        "live_classifier": cat_metrics(cat_true, [clf_cat_all[i] for i in crows]),
        "keyword_baseline": cat_metrics(cat_true, [keyword_category(texts[i], kc) for i in crows]),
    }
    out = {
        "n": len(lab),
        "period": f"gold articles published {lab['published_at'].min()} to {lab['published_at'].max()}",
        "baseline": "keyword filter backend/ingestion/common.py (is_relevant / find_crime_terms); keyword->category map",
        "model": "LLM extractor records; TF-IDF + logistic regression live classifier (trained <= "
                 f"{cd.TRAIN_CUTOFF}, gold excluded)",
        "metrics": metrics,
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "notes": [
            f"LLM extraction coverage of gold rows: {sum(has)} of {len(lab)}",
            "positive class for the joint target = is_crime yes AND in_telangana yes",
            f"category evaluated on {len(crows)} gold crime rows with a category label; "
            f"LLM category on the {len(cat_idx_llm)} of those with an extraction record",
            "KEYWORD_CATEGORY read with ast from notebooks/build_spatiotemporal_notebook.py (not copied)",
            "classifier training meta: " + json.dumps(bundle["meta"]),
        ],
    }
    Path(args.out).parent.mkdir(parents=True, exist_ok=True)
    Path(args.out).write_text(json.dumps(out, indent=2), encoding="utf-8")
    print(f"wrote {args.out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
