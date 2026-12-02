from typing import Iterator, Optional

from sqlalchemy.orm import Session, sessionmaker

from app.core.errors import DatabaseUnavailable
from app.database.connection import get_engine

_factory: Optional[sessionmaker] = None


def get_session_factory() -> Optional[sessionmaker]:
    global _factory
    engine = get_engine()
    if engine is None:
        return None
    if _factory is None:
        _factory = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)
    return _factory


def get_db() -> Iterator[Session]:
    """Request-scoped session. Raises 503 (via handler) when no database is configured."""
    factory = get_session_factory()
    if factory is None:
        raise DatabaseUnavailable(
            "Database is not configured. Set the DATABASE_URL environment variable."
        )
    db = factory()
    try:
        yield db
    finally:
        db.close()  # rolls back anything uncommitted and returns the connection


def get_optional_db() -> Iterator[Optional[Session]]:
    """Like get_db, but yields None when no database is configured (ML endpoints keep working)."""
    factory = get_session_factory()
    if factory is None:
        yield None
        return
    db = factory()
    try:
        yield db
    finally:
        db.close()
