from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, ConfigDict, Field


class PriceRequest(BaseModel):
    """Field names and types are unchanged: they must match the trained pipeline."""

    Location: str = Field(min_length=1, max_length=200)
    City: str = Field(min_length=1, max_length=100)
    BHK: int = Field(ge=1, le=20)
    Total_Area: float = Field(gt=0, le=100000)
    Price_per_SQFT: Optional[float] = Field(default=None, gt=0, le=10000000)  # pipeline imputes the training median
    Bathroom: int = Field(ge=0, le=20)
    Balcony: Optional[int] = None


class PriceResponse(BaseModel):
    property_data: Dict[str, Any]
    predicted_price: float
    predicted_price_crores: float
    # Added fields (the original response keys above are unchanged)
    prediction_id: Optional[int] = None
    model_version: Optional[str] = None
    history_saved: bool = False


class PredictionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    property_id: Optional[int] = None
    location: str
    city: str
    bhk: int
    total_area: float
    bathrooms: int
    balcony: Optional[bool] = None
    price_per_sqft: Optional[float] = None
    predicted_price: float
    predicted_price_crores: float
    model_version: Optional[str] = None
    created_at: datetime


class PredictionList(BaseModel):
    items: List[PredictionOut]
    total: int
