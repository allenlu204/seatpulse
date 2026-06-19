from uuid import UUID

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

import app.services.reservation as svc
from app.db import get_db
from app.schemas.reservation import ReservationCreate, ReservationRead

router = APIRouter(prefix="/reservations", tags=["reservations"])


@router.post("", response_model=ReservationRead, status_code=status.HTTP_201_CREATED)
def create_reservation(body: ReservationCreate, response: Response, db: Session = Depends(get_db)):
    reservation, is_replay = svc.create_reservation(db, body)
    if is_replay:
        response.status_code = status.HTTP_200_OK
    return reservation


@router.post("/{reservation_id}/cancel", response_model=ReservationRead)
def cancel_reservation(reservation_id: UUID, db: Session = Depends(get_db)):
    return svc.cancel_reservation(db, reservation_id)
