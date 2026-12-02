from datetime import datetime
from typing import Optional

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base


class ForecastHistory(Base):
    __tablename__ = "forecast_history"
    __table_args__ = (
        CheckConstraint("horizon > 0", name="horizon_positive"),
        Index("ix_forecast_history_user_id", "user_id"),
        Index("ix_forecast_history_region", "region"),
        Index("ix_forecast_history_created_at", "created_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    region: Mapped[str] = mapped_column(String(200), nullable=False)
    horizon: Mapped[int] = mapped_column(Integer, nullable=False)
    last_training_date: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=False))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
