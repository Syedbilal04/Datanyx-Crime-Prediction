"""Serve the built React application and FastAPI API from one origin."""
from __future__ import annotations

from pathlib import Path

from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from backend.constants import ROOT
from backend.main import create_app as create_api

PAGE_PATHS = ("/", "/map", "/trends", "/alerts", "/model", "/methodology", "/demo")


def create_app(frontend_dir: Path | None = None) -> FastAPI:
    """Mount only the built public assets, preserving API and plot routing."""
    folder = frontend_dir if frontend_dir is not None else ROOT / "frontend" / "dist"
    index = folder / "index.html"
    if not index.is_file():
        raise RuntimeError("Frontend build missing; run npm --prefix frontend run build")
    app = create_api()

    def page() -> FileResponse:
        return FileResponse(index, headers={"Cache-Control": "no-cache"})

    for path in PAGE_PATHS:
        app.add_api_route(path, page, methods=["GET", "HEAD"], include_in_schema=False)
    app.mount("/", StaticFiles(directory=folder), name="frontend")
    return app
