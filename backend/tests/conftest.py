from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend.app.config import Settings
from backend.app.main import create_app


@pytest.fixture
def client(tmp_path: Path):
    frontend_dist_dir = tmp_path / "frontend-dist"
    frontend_dist_dir.mkdir()
    (frontend_dist_dir / "index.html").write_text(
        "<!doctype html><html><body>frontend</body></html>",
        encoding="utf-8",
    )

    settings = Settings(
        app_name="Kanban MVP Test",
        gemini_api_key="test-gemini-key",
        session_secret="test-session-secret",
        database_path=tmp_path / "kanban.sqlite3",
        frontend_dist_dir=frontend_dist_dir,
        hardcoded_username="user",
        hardcoded_password="password",
        cors_allowed_origins=("http://localhost:3000",),
    )

    with TestClient(create_app(settings)) as test_client:
        yield test_client
