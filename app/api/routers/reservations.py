from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

import app.services.reservation as svc
from app.db import get_db
from app.schemas.reservation import ReservationCreate, ReservationRead

router = APIRouter(prefix="/reservations", tags=["reservations"])


@router.post("", response_model=ReservationRead, status_code=status.HTTP_201_CREATED)
def create_reservation(body: ReservationCreate, db: Session = Depends(get_db)):
    return svc.create_reservation(db, body)
