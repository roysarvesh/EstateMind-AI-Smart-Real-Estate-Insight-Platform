import logging
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.errors import RegionNotFound
from app.database.session import get_db, get_optional_db
from app.ml import inference
from app.ml.model_loader import get_registry
from app.schemas.forecast import ForecastHistoryList, ForecastRequest
from app.services import forecast_service

logger = logging.getLogger(__name__)
router = APIRouter(tags=["forecasting"])


@router.get("/available_regions")
def available_regions():
    return {"regions": get_registry().regions()}


@router.post("/forecast", response_model=None)
def forecast(
    request: ForecastRequest,
    record: bool = Query(default=True, description="Set false to skip saving this run to forecast history"),
    db: Optional[Session] = Depends(get_optional_db),
):
    """Response shape is unchanged: {historical, forecast, last_training_date}."""
    try:
        payload, last_training_date = inference.forecast_region(get_registry(), request.region, request.horizon)
    except RegionNotFound:
        raise HTTPException(status_code=404, detail="Region not found")

    if record and db is not None:
        try:
            forecast_service.record_forecast(db, request.region, request.horizon, last_training_date)
        except SQLAlchemyError as exc:
            db.rollback()
            logger.warning("Could not save forecast history: %s", exc.__class__.__name__)

    return payload


@router.get("/api/forecast/history", response_model=ForecastHistoryList)
def forecast_history(
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    items, total = forecast_service.list_forecast_history(db, limit, offset)
    return ForecastHistoryList(items=items, total=total)
