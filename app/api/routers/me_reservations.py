from datetime import datetime, timezone
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

import app.services.reservation as svc
from app.api.deps import get_current_user
from app.db import get_db
from app.models.user import User
from app.rate_limit.dependencies import member_cancel_rate_limit, member_confirm_rate_limit, member_reservation_rate_limit
from app.schemas.me_reservation import (
    AuthenticatedReservationCreate,
    MemberReservationEnvelopeResponse,
    MemberReservationListResponse,
    MemberReservationRead,
)
from app.schemas.reservation import ReservationCreate

router = APIRouter(prefix="/me/reservations", tags=["me"])


@router.post(
    "",
    response_model=MemberReservationEnvelopeResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(member_reservation_rate_limit)],
)
def create_my_reservation(
    body: AuthenticatedReservationCreate,
    response: Response,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MemberReservationEnvelopeResponse:
    service_input = ReservationCreate(
        slot_id=body.slot_id,
        customer_id=current_user.id,
        idempotency_key=body.idempotency_key,
        allow_waitlist=body.allow_waitlist,
    )
    reservation, is_replay = svc.create_reservation(db, service_input)
    if is_replay:
        response.status_code = status.HTTP_200_OK
    return MemberReservationEnvelopeResponse(
        server_now=datetime.now(timezone.utc),
        reservation=MemberReservationRead.model_validate(reservation),
    )


@router.get("", response_model=MemberReservationListResponse)
def list_my_reservations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
    status: Literal["pending_confirmation", "confirmed", "waitlisted", "cancelled"] | None = None,
) -> MemberReservationListResponse:
    reservations = svc.get_reservations_for_owner(db, current_user.id, status=status)
    return MemberReservationListResponse(
        server_now=datetime.now(timezone.utc),
        items=[MemberReservationRead.model_validate(r) for r in reservations],
    )


@router.post(
    "/{reservation_id}/cancel",
    response_model=MemberReservationEnvelopeResponse,
    dependencies=[Depends(member_cancel_rate_limit)],
)
def cancel_my_reservation(
    reservation_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MemberReservationEnvelopeResponse:
    reservation = svc.cancel_reservation_for_owner(db, reservation_id, current_user.id)
    return MemberReservationEnvelopeResponse(
        server_now=datetime.now(timezone.utc),
        reservation=MemberReservationRead.model_validate(reservation),
    )


@router.post(
    "/{reservation_id}/confirm",
    response_model=MemberReservationEnvelopeResponse,
    dependencies=[Depends(member_confirm_rate_limit)],
)
def confirm_my_reservation(
    reservation_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MemberReservationEnvelopeResponse:
    reservation, server_now = svc.confirm_reservation_for_owner(db, reservation_id, current_user.id)
    return MemberReservationEnvelopeResponse(
        server_now=server_now,
        reservation=MemberReservationRead.model_validate(reservation),
    )
