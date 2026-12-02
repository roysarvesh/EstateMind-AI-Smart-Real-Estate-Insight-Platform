from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field


class ForecastRequest(BaseModel):
    region: str = Field(min_length=1, max_length=200)
    horizon: int = Field(ge=1, le=120)


class ForecastHistoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    region: str
    horizon: int
    last_training_date: Optional[datetime] = None
    created_at: datetime


class ForecastHistoryList(BaseModel):
    items: List[ForecastHistoryOut]
    total: int
