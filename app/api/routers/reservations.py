from datetime import datetime, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

import app.services.reservation as svc
from app.api.guards import require_legacy_id_cancel
from app.db import get_db
from app.rate_limit.dependencies import guest_reservation_rate_limit
from app.schemas.reservation import ReservationCreate, ReservationEnvelopeResponse, ReservationRead

router = APIRouter(prefix="/reservations", tags=["reservations"])


@router.post(
    "",
    response_model=ReservationEnvelopeResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(guest_reservation_rate_limit)],
)
def create_reservation(
    body: ReservationCreate, response: Response, db: Session = Depends(get_db)
) -> ReservationEnvelopeResponse:
    reservation, is_replay = svc.create_reservation(db, body)
    if is_replay:
        response.status_code = status.HTTP_200_OK
    return ReservationEnvelopeResponse(
        server_now=datetime.now(timezone.utc),
        reservation=ReservationRead.model_validate(reservation),
    )


@router.post(
    "/{reservation_id}/cancel",
    response_model=ReservationRead,
    dependencies=[Depends(require_legacy_id_cancel)],
)
def cancel_reservation(reservation_id: UUID, db: Session = Depends(get_db)):
    return svc.cancel_reservation(db, reservation_id)
