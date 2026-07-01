from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

import app.services.reservation as svc
from app.db import get_db
from app.schemas.reservation import ReservationRead

router = APIRouter(prefix="/reservation-lookup", tags=["reservation-lookup"])


@router.get("/{public_lookup_token}", response_model=ReservationRead)
def lookup_reservation(public_lookup_token: str, db: Session = Depends(get_db)):
    return svc.get_by_lookup_token(db, public_lookup_token)


@router.post("/{public_lookup_token}/cancel", response_model=ReservationRead)
def cancel_by_token(public_lookup_token: str, db: Session = Depends(get_db)):
    return svc.cancel_by_lookup_token(db, public_lookup_token)
