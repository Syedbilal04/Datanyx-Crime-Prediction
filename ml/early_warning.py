"""M-7 early-warning backtest: will a district x category group see a surge next month?

Reads LLM extraction batches plus article metadata, builds a monthly district x group panel, trains a
Poisson GLM and gradient boosting on a chronological split, compares with two baselines and writes
metrics, alerts and a plot into ml/outputs/. Nothing is filled or invented: months with no extracted
articles are treated as not covered, never as zero incidents.
"""
from __future__ import annotations

import glob
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

OUT = ROOT / "ml" / "outputs"
TRAIN_END = "2025-06"
VAL_START, VAL_END = "2025-07", "2025-12"
TEST_START, TEST_END = "2026-01", "2026-12"
RATIO, MIN_COUNT = 1.5, 3
MIN_COVER = 20  # statewide incidents needed for a month to count as covered
TOP_K = 10
EXTERNAL_CUTOFF = "2026-08"  # flags counted for target months before this

GROUPS = {
    "Narcotics & excise": "narcotics",
    "Cyber crime": "cyber_fraud",
    "Economic, fraud & organised": "cyber_fraud",
    "Violent & bodily harm": "violent_sexual",
    "Sexual offences": "violent_sexual",
    "Domestic & dowry": "violent_sexual",
}
GROUP_NAMES = ["narcotics", "cyber_fraud", "violent_sexual", "other"]
FEATURES = ["lag0", "lag1", "lag2", "mean3", "trend", "msin", "mcos", "state_group_lag0",
            "district_total_lag0"] + [f"g_{g}" for g in GROUP_NAMES]
EXTERNAL = [("Adilabad", "narcotics", "Adilabad"), ("Nizamabad", "narcotics", "Nizamabad"),
            ("Warangal", "narcotics", "Warangal"), ("Cyberabad", "narcotics", "Ranga Reddy")]


def period_of(month: str) -> str:
    if month <= TRAIN_END:
        return "train"
    if VAL_START <= month <= VAL_END:
        return "validation"
    if month >= TEST_START:
        return "test"
    return "none"


def split_rows(df: pd.DataFrame, col: str = "target_month") -> dict[str, pd.DataFrame]:
    """Chronological split on the month being predicted; the three parts never overlap."""
    p = df[col].map(period_of)
    return {k: df[p == k] for k in ("train", "validation", "test")}


def _read_jsonl(pattern: str) -> list[dict]:
    rows = []
    for f in sorted(glob.glob(pattern)):
        for line in Path(f).read_text(encoding="utf8").splitlines():
            try:
                rows.append(json.loads(line))
            except json.JSONDecodeError:
                continue
    return rows


def load_incidents(notes: dict) -> pd.DataFrame:
    from backend.analytics.geocoding import resolve

    ex = {r["article_id"]: r for r in _read_jsonl(str(ROOT / "data/processed/extracted/batches/batch_*.jsonl")) if "article_id" in r}
    meta = {r["article_id"]: r for r in _read_jsonl(str(ROOT / "data/processed/extraction_input/batch_*.jsonl")) if "article_id" in r}
    notes["extraction_records_parsed"] = len(ex)
    rows, dropped_unresolved, no_date, used_inc_date = [], 0, 0, 0
    for aid, r in ex.items():
        if not (r.get("is_crime_incident") is True and r.get("in_telangana") is True):
            continue
        m = meta.get(aid)
        pub = pd.to_datetime(m.get("published_at"), errors="coerce", utc=True) if m else pd.NaT
        if pd.isna(pub):
            no_date += 1
            continue
        pub = pub.tz_localize(None)
        when = pub
        inc = pd.to_datetime(r.get("incident_date"), errors="coerce")
        if pd.notna(inc) and inc.tzinfo is not None:
            inc = inc.tz_localize(None)
        if pd.notna(inc) and inc <= pub and (pub - inc).days <= 90:
            when = inc
            used_inc_date += 1
        g = resolve(r.get("locality") or r.get("district_or_city"), r.get("district_or_city"))
        district = g.parent_district_pre2016
        if not district:
            dropped_unresolved += 1
            continue
        rows.append({"article_id": aid, "month": when.strftime("%Y-%m"), "district": district,
                     "group": GROUPS.get(r.get("crime_category"), "other")})
    notes["incidents_crime_telangana_resolved"] = len(rows)
    notes["incidents_dropped_unresolved_district"] = dropped_unresolved
    notes["incidents_dropped_no_metadata_or_date"] = no_date
    notes["incidents_dated_by_incident_date"] = used_inc_date
    return pd.DataFrame(rows)


def build_panel(inc: pd.DataFrame, min_cover: int = MIN_COVER) -> tuple[pd.DataFrame, list[str]]:
    """One row per (district, group, month t): features from months <= t, target = month t+1.

    Months with fewer than `min_cover` statewide incidents are not covered; rows whose lookback (t-3..t)
    or target month (t+1) is uncovered are dropped, so a data gap is never read as zero crime.
    """
    allm = pd.period_range(inc["month"].min(), inc["month"].max(), freq="M")
    names = [str(p) for p in allm]
    state_tot = inc.groupby("month").size().reindex(names, fill_value=0)
    covered = (state_tot >= min_cover).to_dict()
    cnt = inc.groupby(["district", "group", "month"]).size()
    districts = sorted(inc["district"].unique())
    dist_tot = inc.groupby(["district", "month"]).size()
    state_grp = inc.groupby(["group", "month"]).size()
    recs = []
    for d in districts:
        for g in GROUP_NAMES:
            c = np.array([cnt.get((d, g, m), 0) for m in names], dtype=float)
            for i in range(3, len(names) - 1):
                if not all(covered[m] for m in names[i - 3:i + 2]):
                    continue
                lag0, lag1, lag2 = c[i], c[i - 1], c[i - 2]
                mean3 = (lag0 + lag1 + lag2) / 3
                prev3 = (lag1 + lag2 + c[i - 3]) / 3
                t = pd.Period(names[i + 1]).month
                y = c[i + 1]
                recs.append({
                    "district": d, "group": g, "feature_month": names[i], "target_month": names[i + 1],
                    "lag0": lag0, "lag1": lag1, "lag2": lag2, "mean3": mean3, "trend": lag0 - mean3,
                    "msin": np.sin(2 * np.pi * t / 12), "mcos": np.cos(2 * np.pi * t / 12),
                    "state_group_lag0": float(state_grp.get((g, names[i]), 0)),
                    "district_total_lag0": float(dist_tot.get((d, names[i]), 0)),
                    "next_count": y,
                    "y": int(y > RATIO * mean3 and y >= MIN_COUNT),
                    "flag_now": int(lag0 > RATIO * prev3 and lag0 >= MIN_COUNT),
                })
    df = pd.DataFrame(recs)
    if len(df):
        for g in GROUP_NAMES:
            df[f"g_{g}"] = (df["group"] == g).astype(int)
    return df, [m for m in names if covered[m]]


def _pr_auc(y, s) -> float | None:
    from sklearn.metrics import average_precision_score
    return float(average_precision_score(y, s)) if len(y) and int(np.sum(y)) > 0 else None


def metrics_at_k(y: np.ndarray, s: np.ndarray, k: int) -> dict:
    n = len(y)
    out = {"n": int(n), "n_positive": int(np.sum(y)), "base_rate": float(np.mean(y)) if n else None,
           "pr_auc": _pr_auc(y, s) if n else None, "k": None, "precision_at_k": None, "recall_at_k": None}
    if n == 0:
        return out
    kk = min(k, n)
    top = np.argsort(-s, kind="stable")[:kk]
    hits = y[top].sum()
    out.update(k=int(kk), precision_at_k=float(hits / kk),
               recall_at_k=float(hits / y.sum()) if y.sum() else None)
    return out


def fit_models(train: pd.DataFrame):
    from sklearn.linear_model import PoissonRegressor
    from xgboost import XGBClassifier

    glm = PoissonRegressor(alpha=1.0, max_iter=1000).fit(train[FEATURES], train["next_count"])
    xgb = None
    if train["y"].nunique() == 2:
        xgb = XGBClassifier(n_estimators=100, max_depth=3, learning_rate=0.05, subsample=0.8,
                            eval_metric="logloss", random_state=0, n_jobs=1)
        xgb.fit(train[FEATURES], train["y"])
    return glm, xgb


def score_glm(glm, df: pd.DataFrame) -> np.ndarray:
    """P(next count > 1.5 x trailing mean and >= 3) under a Poisson with the GLM's predicted mean."""
    from scipy.stats import poisson
    mu = glm.predict(df[FEATURES])
    k = np.maximum(MIN_COUNT, np.floor(RATIO * df["mean3"].to_numpy()) + 1)
    return poisson.sf(k - 1, mu)


def baseline_scores(df: pd.DataFrame) -> dict[str, np.ndarray]:
    return {
        "persistence": df["flag_now"].to_numpy() + 1e-3 * df["lag0"].to_numpy(),
        "trailing_mean_rule": df["mean3"].to_numpy(),
    }


def run() -> dict:
    OUT.mkdir(parents=True, exist_ok=True)
    notes: dict = {}
    inc = load_incidents(notes)
    df, covered = build_panel(inc)
    parts = split_rows(df)
    sizes = {k: int(len(v)) for k, v in parts.items()}
    glm, xgb = fit_models(parts["train"])

    def all_scores(p: pd.DataFrame) -> dict[str, np.ndarray]:
        if not len(p):
            return {k: np.array([]) for k in ("poisson_glm", "xgboost", "persistence", "trailing_mean_rule")}
        s = {"poisson_glm": score_glm(glm, p)}
        if xgb is not None:
            s["xgboost"] = xgb.predict_proba(p[FEATURES])[:, 1]
        s.update(baseline_scores(p))
        return s

    res: dict = {}
    for name in ("validation", "test"):
        p = parts[name]
        sc = all_scores(p)
        res[name] = {m: metrics_at_k(p["y"].to_numpy(), s, TOP_K) for m, s in sc.items()}
    val_pr = {m: (v["pr_auc"] or 0) for m, v in res["validation"].items() if m in ("poisson_glm", "xgboost")}
    chosen = max(val_pr, key=val_pr.get)  # model selection on validation only

    # alert threshold: best F1 on validation; test never consulted
    val = parts["validation"]
    vs = all_scores(val).get(chosen, np.array([]))
    thr = 0.5
    if len(val) and val["y"].sum():
        best = -1.0
        yv = val["y"].to_numpy()
        for t in np.unique(np.round(vs, 4)):
            pred = vs >= t
            tp = (pred & (yv == 1)).sum()
            f1 = 2 * tp / (pred.sum() + yv.sum())
            if f1 > best:
                best, thr = f1, float(t)

    ev = pd.concat([parts["validation"].assign(split="validation"), parts["test"].assign(split="test")])
    cols = ["split", "target_month", "district", "group", "score", "alert", "trailing_mean_3m",
            "current_count", "actual_next_count", "actual_surge"]
    alerts = pd.DataFrame(columns=cols)
    if len(ev):
        ev = ev.assign(score=all_scores(ev)[chosen])
        ev["alert"] = (ev["score"] >= thr).astype(int)
        alerts = ev.rename(columns={"mean3": "trailing_mean_3m", "lag0": "current_count",
                                    "next_count": "actual_next_count", "y": "actual_surge"})[cols]
        alerts = alerts.sort_values(["target_month", "score"], ascending=[True, False])
    alerts.to_csv(OUT / "early_warning_alerts.csv", index=False)

    ext = []
    months_cov = sorted(m for m in covered if TEST_START <= m < EXTERNAL_CUTOFF)
    for area, grp, parent in EXTERNAL:
        a = alerts[(alerts["district"] == parent) & (alerts["group"] == grp) & (alerts["split"] == "test")
                   & (alerts["target_month"] < EXTERNAL_CUTOFF)]
        flagged = a[a["alert"] == 1]
        if len(a) == 0:
            status, first = "not_evaluable", None
        elif len(flagged):
            status, first = "hit", str(flagged["target_month"].min())
        else:
            status, first = "miss", None
        ext.append({"area": area, "category": grp, "mapped_to_district": parent, "status": status,
                    "first_flag_target_month": first, "evaluated_target_months": int(len(a)),
                    "caveat": "Cyberabad is a commissionerate; its parent district Ranga Reddy is used" if area == "Cyberabad" else None})

    notes.update({
        "unit": "district (pre-2016 parent district from backend.analytics.geocoding; 10 districts), not police unit",
        "period_choice": "monthly, not weekly: weekly district x group counts are almost all zero in this corpus",
        "target": "count in month t+1 > 1.5 x mean of months t-2..t AND >= 3 (the plan's weekly 1.5x/>=3 rule, rescaled to monthly with a 3-month trailing mean)",
        "date_rule": "incident_date if parseable, not after published_at and within 90 days before it; else published_at. No dates are filled in",
        "category_groups": "crime_category grouped to narcotics, cyber_fraud (Cyber crime + Economic, fraud & organised), violent_sexual (Violent + Sexual + Domestic), other (all remaining values, incl. Property, Unclassified)",
        "validation_of_records": "scripts/validate_extraction.py not run; all parseable records used",
        "coverage_rule": f"a month is covered only if >= {MIN_COVER} extracted statewide incidents; rows whose lookback (t-3..t) or target month is uncovered are dropped (a gap is not zero crime)",
        "covered_months": covered,
        "split": f"by target month: train <= {TRAIN_END}, validation {VAL_START}..{VAL_END}, test >= {TEST_START}",
        "model_selection": f"{chosen} chosen on validation PR-AUC; alert threshold {thr:.4f} chosen by best F1 on validation; nothing tuned on test",
        "poisson_glm_score": "P(Poisson(predicted mean) meets the surge condition); trained on next-month count",
        "baselines": "persistence: surge this month (lag0 > 1.5 x prior 3-month mean and >= 3) predicts surge next month; trailing_mean_rule: score = trailing 3-month mean",
        "alert_budget": f"top {TOP_K} district-group rows over the whole evaluated split (not per month)",
        "external_validation": f"flags for target months before {EXTERNAL_CUTOFF}, using the chosen model and validation threshold; not_evaluable means no covered test month in the window (data gap), not a miss. Police-review figures are a cited review, not our computation",
        "hyperparameters": "fixed in code (PoissonRegressor alpha=1; XGBoost 100 trees, depth 3, lr 0.05); not searched",
    })
    if sizes["test"] == 0:
        notes["TEST_EMPTY"] = "No test rows: extraction currently has no covered 2026 months with a covered lookback. Headline numbers are validation, not test. Re-run after more batches land."
    hs = "test" if sizes["test"] else "validation"
    out = {
        "task": "M-7",
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "n": {"incidents_used": int(len(inc)), "panel_rows": int(len(df)), **sizes},
        "period": {"train": f"<= {TRAIN_END}", "validation": f"{VAL_START}..{VAL_END}",
                   "test": f"{TEST_START}..{TEST_END}; target months actually evaluated: {sorted(parts['test']['target_month'].unique().tolist())}",
                   "headline_split": hs},
        "baseline": {m: res[hs][m] for m in ("persistence", "trailing_mean_rule")},
        "model": {"chosen": chosen, **{m: res[hs][m] for m in ("poisson_glm", "xgboost") if m in res[hs]}},
        "metrics": res,
        "external_validation": ext,
        "notes": notes,
    }
    (OUT / "early_warning_metrics.json").write_text(json.dumps(out, indent=2, default=str), encoding="utf8")
    plot(alerts, chosen, thr)
    return out


def plot(alerts: pd.DataFrame, chosen: str, thr: float) -> None:
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    fig, ax = plt.subplots(figsize=(9, 4))
    if len(alerts):
        a = alerts.assign(hit=((alerts["actual_surge"] == 1) & (alerts["alert"] == 1)).astype(int))
        g = a.groupby("target_month").agg(surges=("actual_surge", "sum"), alerts=("alert", "sum"), hits=("hit", "sum"))
        x = np.arange(len(g))
        ax.bar(x - 0.27, g["surges"], 0.27, label="actual surges")
        ax.bar(x, g["alerts"], 0.27, label="alerts raised")
        ax.bar(x + 0.27, g["hits"], 0.27, label="alerts that were surges")
        ax.set_xticks(x)
        ax.set_xticklabels(g.index, rotation=60, fontsize=8)
        ax.legend()
    else:
        ax.text(0.5, 0.5, "no validation/test rows yet", ha="center")
    ax.set_title(f"Early-warning backtest ({chosen}, threshold {thr:.2f}); validation + test months")
    ax.set_ylabel("district x group rows")
    fig.tight_layout()
    fig.savefig(OUT / "early_warning_backtest.png", dpi=120)
    plt.close(fig)


if __name__ == "__main__":
    r = run()
    print(json.dumps({k: r[k] for k in ("n", "period", "baseline", "model", "external_validation")}, indent=2, default=str))
