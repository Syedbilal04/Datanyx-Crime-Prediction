import pandas as pd
import pytest

from ml import common_data as cd


def _df():
    return pd.DataFrame({
        "article_id": ["a", "b", "c", "d", "e"],
        "published_at": ["2024-05-01T00:00:00Z", "2025-12-31T23:00:00Z", "2026-01-02T00:00:00Z",
                         "2025-06-01", ""],
    })


def test_split_excludes_gold_and_test_months():
    out = cd.select_training_rows(_df(), gold_ids={"a"})
    assert list(out["article_id"]) == ["b", "d"]


def test_no_2026_rows_in_split():
    out = cd.select_training_rows(_df(), gold_ids=set())
    assert (out["published_at"].str.slice(0, 10) <= cd.TRAIN_CUTOFF).all()


@pytest.mark.skipif(not cd.EXTRACTED_DIR.exists() or not cd.INPUT_DIR.exists(), reason="extraction data absent")
def test_real_training_frame_has_no_gold_or_test_rows():
    if not cd.GOLD_PATH.exists():
        pytest.skip("gold file absent")
    gold_ids = set(cd.load_gold()["article_id"])
    df = cd.training_frame(gold_ids)
    assert len(df) > 0
    assert not (set(df["article_id"]) & gold_ids)
    assert df["published_at"].astype(str).str.slice(0, 10).max() <= cd.TRAIN_CUTOFF
