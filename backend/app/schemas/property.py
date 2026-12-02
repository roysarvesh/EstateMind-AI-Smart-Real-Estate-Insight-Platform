from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator


class PropertyCreate(BaseModel):
    property_title: str = Field(min_length=1, max_length=200)
    location: str = Field(min_length=1, max_length=200)
    city: str = Field(min_length=1, max_length=100)
    bhk: int = Field(ge=1, le=20)
    total_area: float = Field(gt=0, le=100000)
    bathrooms: int = Field(ge=0, le=20)
    balcony: Optional[bool] = None
    price_per_sqft: Optional[float] = Field(default=None, gt=0, le=10000000)

    @field_validator("property_title", "location", "city")
    @classmethod
    def _strip(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("must not be blank")
        return value


class PropertyOut(PropertyCreate):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    updated_at: datetime


class PropertyList(BaseModel):
    items: List[PropertyOut]
    total: int
