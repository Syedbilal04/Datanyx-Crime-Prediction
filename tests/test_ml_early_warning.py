import sys
from pathlib import Path

import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from ml.early_warning import MIN_COVER, build_panel, metrics_at_k, period_of, split_rows  # noqa: E402


def _incidents():
    rows = []
    for m in pd.period_range("2025-01", "2026-04", freq="M"):
        for i in range(MIN_COVER + 2):
            rows.append({"article_id": f"{m}-{i}", "month": str(m),
                         "district": "Adilabad" if i % 2 else "Hyderabad", "group": "narcotics"})
    return pd.DataFrame(rows)


def test_period_boundaries():
    assert period_of("2025-06") == "train"
    assert period_of("2025-07") == "validation"
    assert period_of("2025-12") == "validation"
    assert period_of("2026-01") == "test"


def test_no_test_rows_in_training():
    df, _ = build_panel(_incidents())
    parts = split_rows(df)
    assert len(parts["test"]) > 0
    assert parts["train"]["target_month"].max() <= "2025-06"
    assert parts["test"]["target_month"].min() >= "2026-01"
    assert parts["validation"]["target_month"].between("2025-07", "2025-12").all()
    keys = [set(map(tuple, p[["district", "group", "target_month"]].values)) for p in parts.values()]
    assert not (keys[0] & keys[1]) and not (keys[0] & keys[2]) and not (keys[1] & keys[2])


def test_uncovered_month_is_not_zero():
    inc = _incidents()
    inc = inc[inc["month"] != "2025-09"]
    df, covered = build_panel(inc)
    assert "2025-09" not in covered
    assert not df["target_month"].eq("2025-09").any()
    assert not df["feature_month"].eq("2025-09").any()


def test_metrics_at_k():
    m = metrics_at_k(np.array([1, 0, 1, 0]), np.array([0.9, 0.8, 0.1, 0.0]), 2)
    assert m["precision_at_k"] == 0.5 and m["recall_at_k"] == 0.5 and m["n_positive"] == 2
