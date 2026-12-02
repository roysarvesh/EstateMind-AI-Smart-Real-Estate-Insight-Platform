"""Application settings, read once from environment variables.

Nothing secret is hardcoded here. DATABASE_URL (Supabase Postgres) is only ever
read from the environment and is never logged.
"""
import os
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import List, Optional

# backend/app/core/config.py -> parents[2] is backend/
BACKEND_DIR = Path(__file__).resolve().parents[2]
REPO_ROOT = BACKEND_DIR.parent


def _split_csv(value: str) -> List[str]:
    return [item.strip().rstrip("/") for item in value.split(",") if item.strip()]


def _int_env(name: str, default: int) -> int:
    try:
        return int(os.getenv(name, str(default)))
    except ValueError:
        return default


def normalize_database_url(raw: str) -> str:
    """Make a Supabase/Heroku style URL usable with SQLAlchemy + psycopg 3."""
    raw = raw.strip()
    if raw.startswith("postgres://"):
        raw = "postgresql://" + raw[len("postgres://"):]
    if raw.startswith("postgresql://"):
        raw = "postgresql+psycopg://" + raw[len("postgresql://"):]
    return raw


@dataclass(frozen=True)
class Settings:
    app_name: str
    app_version: str
    log_level: str
    allowed_origins: List[str]
    models_dir: Path
    pipeline_filename: str
    forecast_models_filename: str
    database_url: Optional[str]
    db_pool_size: int
    db_max_overflow: int
    db_health_ttl_seconds: int


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    origins = _split_csv(os.getenv("FRONTEND_URL", "*")) or ["*"]
    database_url = (os.getenv("DATABASE_URL") or "").strip() or None
    return Settings(
        app_name="EstateMind AI Backend API",
        app_version="2.0.0",
        log_level=os.getenv("LOG_LEVEL", "INFO").upper(),
        allowed_origins=origins,
        models_dir=Path(os.getenv("MODELS_DIR", str(REPO_ROOT / "Models"))),
        pipeline_filename=os.getenv(
            "PIPELINE_FILENAME", "real_estate_pipeline_v20250915_182141.joblib"
        ),
        forecast_models_filename=os.getenv(
            "FORECAST_MODELS_FILENAME", "all_region_models.joblib"
        ),
        database_url=database_url,
        db_pool_size=_int_env("DB_POOL_SIZE", 5),
        db_max_overflow=_int_env("DB_MAX_OVERFLOW", 5),
        db_health_ttl_seconds=_int_env("DB_HEALTH_TTL_SECONDS", 30),
    )
