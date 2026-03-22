from __future__ import annotations

from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
import os
from typing import Optional


ROOT_DIR = Path(__file__).resolve().parents[2]
DEFAULT_DATABASE_PATH = ROOT_DIR / "data" / "kanban.sqlite3"
DEFAULT_FRONTEND_DIST_DIR = ROOT_DIR / "frontend" / "dist"


def _load_dotenv(path: Path) -> None:
    if not path.exists():
        return

    for raw_line in path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()

        if not line or line.startswith("#") or "=" not in line:
            continue

        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip())


@dataclass(frozen=True)
class Settings:
    app_name: str
    gemini_api_key: Optional[str]
    session_secret: str
    database_path: Path
    frontend_dist_dir: Path
    hardcoded_username: str
    hardcoded_password: str
    cors_allowed_origins: tuple[str, ...]


@lru_cache
def get_settings() -> Settings:
    _load_dotenv(ROOT_DIR / ".env")

    return Settings(
        app_name="Kanban MVP",
        gemini_api_key=os.getenv("GEMINI_API_KEY"),
        session_secret=os.getenv("SESSION_SECRET", "local-dev-session-secret"),
        database_path=Path(os.getenv("DATABASE_PATH", DEFAULT_DATABASE_PATH)),
        frontend_dist_dir=Path(
            os.getenv("FRONTEND_DIST_DIR", DEFAULT_FRONTEND_DIST_DIR)
        ),
        hardcoded_username=os.getenv("APP_USERNAME", "user"),
        hardcoded_password=os.getenv("APP_PASSWORD", "password"),
        cors_allowed_origins=tuple(
            origin.strip()
            for origin in os.getenv(
                "CORS_ALLOWED_ORIGINS",
                "http://localhost:3000,http://127.0.0.1:3000",
            ).split(",")
            if origin.strip()
        ),
    )
