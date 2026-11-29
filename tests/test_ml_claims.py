"""GET /api/models/claims reads ml/outputs and lists missing outputs as pending."""

import json

from fastapi.testclient import TestClient

from backend.api import models_api
from backend.main import app


def test_claims_pending_when_no_outputs(tmp_path, monkeypatch):
    monkeypatch.setattr(models_api, "ML_OUTPUTS", tmp_path)
    r = TestClient(app).get("/api/models/claims")
    assert r.status_code == 200
    body = r.json()
    assert body["claims"] == []
    assert set(body["pending"]) == {"extraction", "location_date", "early_warning"}


def test_claims_early_warning_rows(tmp_path, monkeypatch):
    split = {k: {"n": 10, "pr_auc": v} for k, v in
             {"xgboost": 0.3, "poisson_glm": 0.2, "persistence": 0.1, "trailing_mean_rule": 0.15}.items()}
    doc = {"period": {"validation": "2025-07..2025-12"}, "metrics": {"validation": split, "test": {"xgboost": {"n": 0}}}}
    (tmp_path / "early_warning_metrics.json").write_text(json.dumps(doc), encoding="utf-8")
    monkeypatch.setattr(models_api, "ML_OUTPUTS", tmp_path)
    rows = TestClient(app).get("/api/models/claims").json()["claims"]
    assert [r["model"] for r in rows] == ["XGBoost", "Poisson GLM"]
    assert rows[0]["baseline"] == "Trailing-mean rule" and rows[0]["baseline_value"] == 0.15
    assert rows[0]["period"].startswith("validation")
