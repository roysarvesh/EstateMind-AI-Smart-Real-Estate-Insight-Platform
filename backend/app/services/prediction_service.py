from datetime import date, datetime, time, timedelta, timezone
from typing import List, Optional, Tuple

from sqlalchemy import delete, func, or_, select
from sqlalchemy.orm import Session

from app.models.prediction import Prediction
from app.models.property import Property
from app.schemas.prediction import PriceRequest
from app.services.activity_service import log_activity
from app.services.property_service import like_pattern

SORT_OPTIONS = {
    "newest": (Prediction.created_at.desc(), Prediction.id.desc()),
    "oldest": (Prediction.created_at.asc(), Prediction.id.asc()),
    "price_high": (Prediction.predicted_price.desc(), Prediction.id.desc()),
    "price_low": (Prediction.predicted_price.asc(), Prediction.id.asc()),
}


def record_prediction(
    db: Session,
    request: PriceRequest,
    price_lakhs: float,
    model_version: Optional[str],
    property_id: Optional[int] = None,
) -> Prediction:
    if property_id is not None and db.get(Property, property_id) is None:
        property_id = None  # unknown property: still keep the prediction in history

    record = Prediction(
        property_id=property_id,
        location=request.Location,
        city=request.City,
        bhk=request.BHK,
        total_area=request.Total_Area,
        bathrooms=request.Bathroom,
        balcony=None if request.Balcony is None else bool(request.Balcony),
        price_per_sqft=request.Price_per_SQFT,
        predicted_price=price_lakhs,
        predicted_price_crores=price_lakhs / 100,
        model_version=model_version,
    )
    db.add(record)
    log_activity(
        db,
        "prediction",
        f"Predicted \u20b9{price_lakhs:.2f} Lakhs for {request.BHK} BHK, {request.Total_Area:g} sq ft in {request.Location}",
    )
    db.commit()
    db.refresh(record)
    return record


def _day_start(d: date) -> datetime:
    return datetime.combine(d, time.min, tzinfo=timezone.utc)


def list_predictions(
    db: Session,
    q: Optional[str],
    city: Optional[str],
    date_from: Optional[date],
    date_to: Optional[date],
    min_price: Optional[float],
    max_price: Optional[float],
    sort: str,
    limit: int,
    offset: int,
) -> Tuple[List[Prediction], int]:
    conditions = []
    if q:
        pattern = like_pattern(q.strip())
        conditions.append(
            or_(
                Prediction.location.ilike(pattern, escape="\\"),
                Prediction.city.ilike(pattern, escape="\\"),
            )
        )
    if city:
        conditions.append(func.lower(Prediction.city) == city.strip().lower())
    if date_from:
        conditions.append(Prediction.created_at >= _day_start(date_from))
    if date_to:
        conditions.append(Prediction.created_at < _day_start(date_to + timedelta(days=1)))
    if min_price is not None:
        conditions.append(Prediction.predicted_price >= min_price)
    if max_price is not None:
        conditions.append(Prediction.predicted_price <= max_price)

    total = db.scalar(select(func.count()).select_from(Prediction).where(*conditions)) or 0
    order = SORT_OPTIONS.get(sort, SORT_OPTIONS["newest"])
    stmt = select(Prediction).where(*conditions).order_by(*order).limit(limit).offset(offset)
    return list(db.scalars(stmt)), total


def get_prediction(db: Session, prediction_id: int) -> Optional[Prediction]:
    return db.get(Prediction, prediction_id)


def delete_prediction(db: Session, record: Prediction) -> None:
    log_activity(db, "prediction_deleted", f"Deleted prediction #{record.id} for {record.location}")
    db.delete(record)
    db.commit()


def delete_all_predictions(db: Session) -> int:
    result = db.execute(delete(Prediction))
    count = result.rowcount or 0
    log_activity(db, "history_cleared", f"Cleared prediction history ({count} records)")
    db.commit()
    return count
