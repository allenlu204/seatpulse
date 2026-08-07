from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

import app.services.reservation as svc
from app.db import get_db
from app.rate_limit.dependencies import lookup_cancel_rate_limit, lookup_confirm_rate_limit, lookup_read_rate_limit
from app.schemas.reservation import ReservationEnvelopeResponse, ReservationRead

router = APIRouter(prefix="/reservation-lookup", tags=["reservation-lookup"])


@router.get(
    "/{public_lookup_token}",
    response_model=ReservationEnvelopeResponse,
    dependencies=[Depends(lookup_read_rate_limit)],
)
def lookup_reservation(
    public_lookup_token: str, db: Session = Depends(get_db)
) -> ReservationEnvelopeResponse:
    reservation = svc.get_by_lookup_token(db, public_lookup_token, expire_stale=True)
    return ReservationEnvelopeResponse(
        server_now=datetime.now(timezone.utc),
        reservation=ReservationRead.model_validate(reservation),
    )


@router.post(
    "/{public_lookup_token}/cancel",
    response_model=ReservationEnvelopeResponse,
    dependencies=[Depends(lookup_cancel_rate_limit)],
)
def cancel_by_token(
    public_lookup_token: str, db: Session = Depends(get_db)
) -> ReservationEnvelopeResponse:
    reservation = svc.cancel_by_lookup_token(db, public_lookup_token)
    return ReservationEnvelopeResponse(
        server_now=datetime.now(timezone.utc),
        reservation=ReservationRead.model_validate(reservation),
    )


@router.post(
    "/{public_lookup_token}/confirm",
    response_model=ReservationEnvelopeResponse,
    dependencies=[Depends(lookup_confirm_rate_limit)],
)
def confirm_by_token(
    public_lookup_token: str, db: Session = Depends(get_db)
) -> ReservationEnvelopeResponse:
    reservation, server_now = svc.confirm_by_lookup_token(db, public_lookup_token)
    return ReservationEnvelopeResponse(
        server_now=server_now,
        reservation=ReservationRead.model_validate(reservation),
    )
