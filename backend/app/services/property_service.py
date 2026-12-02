from typing import List, Optional, Tuple

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models.property import Property
from app.schemas.prediction import PriceRequest
from app.schemas.property import PropertyCreate
from app.services.activity_service import log_activity


def like_pattern(term: str) -> str:
    escaped = term.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return f"%{escaped}%"


def list_properties(
    db: Session, q: Optional[str], limit: int, offset: int
) -> Tuple[List[Property], int]:
    conditions = []
    if q:
        pattern = like_pattern(q.strip())
        conditions.append(
            or_(
                Property.property_title.ilike(pattern, escape="\\"),
                Property.location.ilike(pattern, escape="\\"),
                Property.city.ilike(pattern, escape="\\"),
            )
        )
    total = db.scalar(select(func.count()).select_from(Property).where(*conditions)) or 0
    stmt = (
        select(Property)
        .where(*conditions)
        .order_by(Property.created_at.desc(), Property.id.desc())
        .limit(limit)
        .offset(offset)
    )
    return list(db.scalars(stmt)), total


def get_property(db: Session, property_id: int) -> Optional[Property]:
    return db.get(Property, property_id)


def create_property(db: Session, data: PropertyCreate) -> Property:
    prop = Property(**data.model_dump())
    db.add(prop)
    log_activity(db, "property_saved", f"Saved property '{prop.property_title}' in {prop.location}")
    db.commit()
    db.refresh(prop)
    return prop


def update_property(db: Session, prop: Property, data: PropertyCreate) -> Property:
    for field, value in data.model_dump().items():
        setattr(prop, field, value)
    log_activity(db, "property_updated", f"Updated property '{prop.property_title}'")
    db.commit()
    db.refresh(prop)
    return prop


def delete_property(db: Session, prop: Property) -> None:
    log_activity(db, "property_deleted", f"Deleted property '{prop.property_title}'")
    db.delete(prop)
    db.commit()


def to_price_request(prop: Property) -> PriceRequest:
    return PriceRequest(
        Location=prop.location,
        City=prop.city,
        BHK=prop.bhk,
        Total_Area=prop.total_area,
        Price_per_SQFT=prop.price_per_sqft,
        Bathroom=prop.bathrooms,
        Balcony=None if prop.balcony is None else int(prop.balcony),
    )
