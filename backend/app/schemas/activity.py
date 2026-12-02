from datetime import datetime
from typing import List

from pydantic import BaseModel, ConfigDict


class ActivityOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    activity_type: str
    description: str
    created_at: datetime


class ActivityList(BaseModel):
    items: List[ActivityOut]
