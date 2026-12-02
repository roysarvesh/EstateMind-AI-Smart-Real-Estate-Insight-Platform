from typing import List, Tuple

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.forecast_history import ForecastHistory
from app.services.activity_service import log_activity


def record_forecast(db: Session, region: str, horizon: int, last_training_date) -> None:
    last_dt = last_training_date.to_pydatetime() if hasattr(last_training_date, "to_pydatetime") else last_training_date
    db.add(ForecastHistory(region=region, horizon=horizon, last_training_date=last_dt))
    log_activity(db, "forecast", f"Ran {horizon}-month forecast for {region}")
    db.commit()


def list_forecast_history(db: Session, limit: int, offset: int) -> Tuple[List[ForecastHistory], int]:
    total = db.scalar(select(func.count()).select_from(ForecastHistory)) or 0
    stmt = (
        select(ForecastHistory)
        .order_by(ForecastHistory.created_at.desc(), ForecastHistory.id.desc())
        .limit(limit)
        .offset(offset)
    )
    return list(db.scalars(stmt)), total
