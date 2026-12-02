import logging
from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.database.session import get_optional_db
from app.ml import inference
from app.ml.model_loader import get_registry
from app.schemas.prediction import PriceRequest, PriceResponse
from app.services import prediction_service

logger = logging.getLogger(__name__)
router = APIRouter(tags=["prediction"])


@router.post("/predict_price", response_model=PriceResponse)
def predict_price(
    request: PriceRequest,
    property_id: Optional[int] = Query(default=None, ge=1, description="Link the prediction to a saved property"),
    db: Optional[Session] = Depends(get_optional_db),
):
    registry = get_registry()
    property_data = request.model_dump()
    price = inference.predict_price(registry, property_data)

    prediction_id = None
    saved = False
    if db is not None:
        # History is best-effort: a database problem must never break a prediction.
        try:
            record = prediction_service.record_prediction(db, request, price, registry.model_version, property_id)
            prediction_id = record.id
            saved = True
        except SQLAlchemyError as exc:
            db.rollback()
            logger.warning("Could not save prediction history: %s", exc.__class__.__name__)

    return PriceResponse(
        property_data=property_data,
        predicted_price=price,
        predicted_price_crores=price / 100,
        prediction_id=prediction_id,
        model_version=registry.model_version,
        history_saved=saved,
    )
