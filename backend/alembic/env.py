import os
import sys
from pathlib import Path

from alembic import context
from sqlalchemy import create_engine, pool

# Make `app` importable when alembic is run from backend/
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.core.config import normalize_database_url  # noqa: E402
from app.database.base import Base  # noqa: E402
import app.models  # noqa: E402,F401  (registers all tables on Base.metadata)

config = context.config
target_metadata = Base.metadata


def _database_url() -> str:
    raw = os.getenv("DATABASE_URL", "").strip()
    if not raw:
        raise RuntimeError("DATABASE_URL is not set. Export it before running Alembic.")
    return normalize_database_url(raw)


def run_migrations_offline() -> None:
    context.configure(
        url=_database_url(),
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    # Reuse the app's engine factory so SSL / pooler settings stay identical.
    from app.database.connection import get_engine

    engine = get_engine()
    if engine is None:  # pragma: no cover - guarded by _database_url()
        engine = create_engine(_database_url(), poolclass=pool.NullPool)

    with engine.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata)
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
