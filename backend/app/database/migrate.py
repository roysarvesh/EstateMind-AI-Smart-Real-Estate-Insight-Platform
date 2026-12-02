"""Run `alembic upgrade head` at deploy time.

    python -m app.database.migrate

Never blocks the web service from starting: if the database is missing or
unreachable it logs the problem and exits 0, so the ML endpoints still work.
"""
import logging
import sys

from app.core.config import BACKEND_DIR, get_settings
from app.core.logging import configure_logging

logger = logging.getLogger("migrate")


def run_migrations() -> None:
    if not get_settings().database_url:
        logger.warning("DATABASE_URL is not set - skipping database migrations.")
        return

    from alembic import command
    from alembic.config import Config

    cfg = Config(str(BACKEND_DIR / "alembic.ini"))
    cfg.set_main_option("script_location", str(BACKEND_DIR / "alembic"))
    try:
        command.upgrade(cfg, "head")
        logger.info("Database migrations are up to date.")
    except Exception as exc:  # keep serving the ML endpoints
        logger.error("Database migration FAILED (%s). Check DATABASE_URL and run it manually.", exc.__class__.__name__)


if __name__ == "__main__":
    configure_logging()
    run_migrations()
    sys.exit(0)
