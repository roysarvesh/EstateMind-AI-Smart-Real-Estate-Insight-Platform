from fastapi import APIRouter

from app.database.connection import check_database
from app.ml.model_loader import get_registry

router = APIRouter(tags=["health"])


@router.get("/healthz")
def health_check():
    """Liveness probe for Render. Always 200 so a database outage never restarts the service;
    the body reports model and database status."""
    registry = get_registry()
    return {
        "status": "ok",
        "models": registry.status(),
        "database": check_database(),
    }
