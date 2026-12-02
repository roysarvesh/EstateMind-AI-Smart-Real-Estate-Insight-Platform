from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.schemas.property import PropertyCreate, PropertyList, PropertyOut
from app.services import property_service

router = APIRouter(prefix="/api/properties", tags=["properties"])


def _get_or_404(db: Session, property_id: int):
    prop = property_service.get_property(db, property_id)
    if prop is None:
        raise HTTPException(status_code=404, detail="Property not found")
    return prop


@router.get("", response_model=PropertyList)
def list_properties(
    q: Optional[str] = Query(default=None, max_length=100),
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    items, total = property_service.list_properties(db, q, limit, offset)
    return PropertyList(items=items, total=total)


@router.post("", response_model=PropertyOut, status_code=status.HTTP_201_CREATED)
def create_property(data: PropertyCreate, db: Session = Depends(get_db)):
    return property_service.create_property(db, data)


@router.get("/{property_id}", response_model=PropertyOut)
def get_property(property_id: int, db: Session = Depends(get_db)):
    return _get_or_404(db, property_id)


@router.put("/{property_id}", response_model=PropertyOut)
def update_property(property_id: int, data: PropertyCreate, db: Session = Depends(get_db)):
    return property_service.update_property(db, _get_or_404(db, property_id), data)


@router.delete("/{property_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_property(property_id: int, db: Session = Depends(get_db)):
    property_service.delete_property(db, _get_or_404(db, property_id))
    return Response(status_code=status.HTTP_204_NO_CONTENT)
