from datetime import datetime
from typing import Optional

from sqlalchemy import (
    Boolean, CheckConstraint, DateTime, Float, ForeignKey, Index, Integer, String, func,
)
from sqlalchemy.orm import Mapped, mapped_column

from app.database.base import Base


class Property(Base):
    __tablename__ = "properties"
    __table_args__ = (
        CheckConstraint("bhk BETWEEN 1 AND 20", name="bhk_range"),
        CheckConstraint("total_area > 0", name="total_area_positive"),
        CheckConstraint("bathrooms BETWEEN 0 AND 20", name="bathrooms_range"),
        CheckConstraint("price_per_sqft IS NULL OR price_per_sqft > 0", name="price_per_sqft_positive"),
        Index("ix_properties_user_id", "user_id"),
        Index("ix_properties_city", "city"),
        Index("ix_properties_created_at", "created_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    property_title: Mapped[str] = mapped_column(String(200), nullable=False)
    location: Mapped[str] = mapped_column(String(200), nullable=False)
    city: Mapped[str] = mapped_column(String(100), nullable=False)
    bhk: Mapped[int] = mapped_column(Integer, nullable=False)
    total_area: Mapped[float] = mapped_column(Float, nullable=False)
    bathrooms: Mapped[int] = mapped_column(Integer, nullable=False)
    balcony: Mapped[Optional[bool]] = mapped_column(Boolean)
    price_per_sqft: Mapped[Optional[float]] = mapped_column(Float)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )
