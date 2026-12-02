from typing import List

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.activity import ActivityLog


def log_activity(db: Session, activity_type: str, description: str) -> None:
    """Adds a log row to the caller's transaction (the caller commits)."""
    db.add(ActivityLog(activity_type=activity_type, description=description[:1000]))


def recent_activity(db: Session, limit: int = 20) -> List[ActivityLog]:
    stmt = select(ActivityLog).order_by(ActivityLog.created_at.desc(), ActivityLog.id.desc()).limit(limit)
    return list(db.scalars(stmt))
