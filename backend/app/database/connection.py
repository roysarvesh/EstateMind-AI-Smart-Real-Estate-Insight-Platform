"""Lazy, process-wide SQLAlchemy engine for Supabase Postgres.

Connection modes (see Supabase docs, "Connect to your database"):
  * Session pooler  (host *.pooler.supabase.com, port 5432): IPv4, recommended for Render.
  * Transaction pooler (port 6543): no prepared statements, so we disable them
    and use NullPool, as Supabase recommends for SQLAlchemy.
  * Direct connection (db.<ref>.supabase.co:5432): IPv6 only on the free plan.
"""
import logging
import threading
import time
from typing import Optional

from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine, make_url
from sqlalchemy.pool import NullPool

from app.core.config import Settings, get_settings, normalize_database_url

logger = logging.getLogger(__name__)

_LOCAL_HOSTS = {"", "localhost", "127.0.0.1", "::1"}
_engine: Optional[Engine] = None
_engine_lock = threading.Lock()
_health = {"checked_at": 0.0, "status": "not_configured"}


def database_configured() -> bool:
    return bool(get_settings().database_url)


def _build_engine(settings: Settings) -> Engine:
    url = make_url(normalize_database_url(settings.database_url or ""))
    if (url.host or "") not in _LOCAL_HOSTS and "sslmode" not in url.query:
        url = url.update_query_dict({"sslmode": "require"})

    connect_args = {"connect_timeout": 10}
    options = {"pool_pre_ping": True}

    if url.port == 6543:
        connect_args["prepare_threshold"] = None
        options["poolclass"] = NullPool
    else:
        options.update(
            pool_size=settings.db_pool_size,
            max_overflow=settings.db_max_overflow,
            pool_recycle=1800,
        )

    logger.info("Database configured (host=%s, port=%s)", url.host, url.port)
    return create_engine(url, connect_args=connect_args, **options)


def get_engine() -> Optional[Engine]:
    """Return the shared engine, or None when DATABASE_URL is not set."""
    global _engine
    settings = get_settings()
    if not settings.database_url:
        return None
    if _engine is None:
        with _engine_lock:
            if _engine is None:
                _engine = _build_engine(settings)
    return _engine


def dispose_engine() -> None:
    global _engine
    if _engine is not None:
        _engine.dispose()
        _engine = None


def check_database() -> str:
    """'ok', 'unavailable' or 'not_configured'. Cached so health checks stay cheap."""
    engine = get_engine()
    if engine is None:
        return "not_configured"

    ttl = get_settings().db_health_ttl_seconds
    now = time.monotonic()
    if _health["checked_at"] and now - _health["checked_at"] < ttl:
        return _health["status"]

    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        status = "ok"
    except Exception as exc:  # never log the message: it may contain the host
        logger.warning("Database health check failed: %s", exc.__class__.__name__)
        status = "unavailable"

    _health["checked_at"] = now
    _health["status"] = status
    return status
