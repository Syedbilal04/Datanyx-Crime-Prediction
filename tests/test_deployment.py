"""Check same-origin production routes and prevent exposing repository files."""
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from deploy.server import PAGE_PATHS, create_app


@pytest.fixture
def client(tmp_path: Path) -> TestClient:
    frontend = tmp_path / "dist"
    frontend.mkdir()
    (frontend / "index.html").write_text("<html>Datanyx</html>", encoding="utf-8")
    (frontend / "assets").mkdir()
    (frontend / "assets" / "app.js").write_text("console.log('app')", encoding="utf-8")
    (tmp_path / ".env").write_text("PRIVATE_VALUE=secret", encoding="utf-8")
    # No context manager: these routing-only tests must not seed the real database.
    return TestClient(create_app(frontend))


def test_pages_and_static_assets(client: TestClient) -> None:
    for path in PAGE_PATHS:
        response = client.get(path)
        assert response.status_code == 200
        assert response.text == "<html>Datanyx</html>"
        assert response.headers["cache-control"] == "no-cache"
    assert client.head("/map").status_code == 200
    assert client.get("/assets/app.js").status_code == 200
    assert client.get("/assets/missing.js").status_code == 404


def test_api_not_shadowed_and_private_files_not_served(client: TestClient) -> None:
    assert client.get("/api/docs").headers["content-type"].startswith("application/json")
    for path in ("/api/not-a-route", "/.env", "/data/app.db", "/backend/main.py",
                 "/assets/%2e%2e/%2e%2e/.env", "/static/not-a-file"):
        assert client.get(path).status_code == 404


def test_missing_frontend_fails_explicitly(tmp_path: Path) -> None:
    with pytest.raises(RuntimeError, match="Frontend build missing"):
        create_app(tmp_path)
