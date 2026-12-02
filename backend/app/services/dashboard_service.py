from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.errors import ModelUnavailable
from app.ml.model_loader import get_registry
from app.models.activity import ActivityLog
from app.models.forecast_history import ForecastHistory
from app.models.prediction import Prediction
from app.models.property import Property
from app.schemas.dashboard import DashboardStats
from app.services.activity_service import recent_activity


def build_stats(db: Session) -> DashboardStats:
    """Every number comes from real database rows or the loaded models."""
    week_ago = datetime.now(timezone.utc) - timedelta(days=7)

    total_predictions = db.scalar(select(func.count()).select_from(Prediction)) or 0
    saved_properties = db.scalar(select(func.count()).select_from(Property)) or 0
    activity_count = db.scalar(
        select(func.count()).select_from(ActivityLog).where(ActivityLog.created_at >= week_ago)
    ) or 0
    average_price = db.scalar(select(func.avg(Prediction.predicted_price)))
    last_prediction_at = db.scalar(select(func.max(Prediction.created_at)))

    recent_predictions = list(
        db.scalars(select(Prediction).order_by(Prediction.created_at.desc(), Prediction.id.desc()).limit(5))
    )
    recent_forecasts = list(
        db.scalars(
            select(ForecastHistory).order_by(ForecastHistory.created_at.desc(), ForecastHistory.id.desc()).limit(5)
        )
    )

    try:
        region_count = len(get_registry().regions())
    except ModelUnavailable:
        region_count = None

    return DashboardStats(
        total_predictions=total_predictions,
        saved_properties=saved_properties,
        forecast_regions=region_count,
        activity_last_7_days=activity_count,
        average_predicted_price=float(average_price) if average_price is not None else None,
        last_prediction_at=last_prediction_at,
        recent_predictions=recent_predictions,
        recent_forecasts=recent_forecasts,
        recent_activity=recent_activity(db, 8),
    )
