from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel

from app.schemas.activity import ActivityOut
from app.schemas.forecast import ForecastHistoryOut
from app.schemas.prediction import PredictionOut


class DashboardStats(BaseModel):
    total_predictions: int
    saved_properties: int
    forecast_regions: Optional[int] = None  # None if forecast models are not loaded
    activity_last_7_days: int
    average_predicted_price: Optional[float] = None  # Lakhs; None when there are no predictions
    last_prediction_at: Optional[datetime] = None
    recent_predictions: List[PredictionOut]
    recent_forecasts: List[ForecastHistoryOut]
    recent_activity: List[ActivityOut]
