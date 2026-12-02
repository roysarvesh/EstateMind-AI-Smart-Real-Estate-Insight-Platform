from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.schemas.activity import ActivityList
from app.schemas.prediction import PredictionList, PredictionOut
from app.services import activity_service, prediction_service

router = APIRouter(tags=["history"])


@router.get("/api/predictions", response_model=PredictionList)
def list_predictions(
    q: Optional[str] = Query(default=None, max_length=100, description="Search location or city"),
    city: Optional[str] = Query(default=None, max_length=100),
    date_from: Optional[date] = None,
    date_to: Optional[date] = None,
    min_price: Optional[float] = Query(default=None, ge=0),
    max_price: Optional[float] = Query(default=None, ge=0),
    sort: str = Query(default="newest", pattern="^(newest|oldest|price_high|price_low)$"),
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    items, total = prediction_service.list_predictions(
        db, q, city, date_from, date_to, min_price, max_price, sort, limit, offset
    )
    return PredictionList(items=items, total=total)


@router.get("/api/predictions/{prediction_id}", response_model=PredictionOut)
def get_prediction(prediction_id: int, db: Session = Depends(get_db)):
    record = prediction_service.get_prediction(db, prediction_id)
    if record is None:
        raise HTTPException(status_code=404, detail="Prediction not found")
    return record


@router.delete("/api/predictions/{prediction_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_prediction(prediction_id: int, db: Session = Depends(get_db)):
    record = prediction_service.get_prediction(db, prediction_id)
    if record is None:
        raise HTTPException(status_code=404, detail="Prediction not found")
    prediction_service.delete_prediction(db, record)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.delete("/api/predictions")
def clear_predictions(confirm: bool = Query(default=False), db: Session = Depends(get_db)):
    """Bulk delete used by Settings > Clear history. Requires ?confirm=true."""
    if not confirm:
        raise HTTPException(status_code=400, detail="Pass confirm=true to delete all predictions")
    return {"deleted": prediction_service.delete_all_predictions(db)}


@router.get("/api/activity", response_model=ActivityList)
def list_activity(limit: int = Query(default=20, ge=1, le=100), db: Session = Depends(get_db)):
    return ActivityList(items=activity_service.recent_activity(db, limit))
