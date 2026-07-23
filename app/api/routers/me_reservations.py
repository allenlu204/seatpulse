from uuid import UUID

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

import app.services.reservation as svc
from app.api.deps import get_current_user
from app.db import get_db
from app.models.user import User
from app.rate_limit.dependencies import member_cancel_rate_limit, member_reservation_rate_limit
from app.schemas.me_reservation import AuthenticatedReservationCreate, MemberReservationRead
from app.schemas.reservation import ReservationCreate

router = APIRouter(prefix="/me/reservations", tags=["me"])


@router.post(
    "",
    response_model=MemberReservationRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(member_reservation_rate_limit)],
)
def create_my_reservation(
    body: AuthenticatedReservationCreate,
    response: Response,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    service_input = ReservationCreate(
        slot_id=body.slot_id,
        customer_id=current_user.id,
        idempotency_key=body.idempotency_key,
        allow_waitlist=body.allow_waitlist,
    )
    reservation, is_replay = svc.create_reservation(db, service_input)
    if is_replay:
        response.status_code = status.HTTP_200_OK
    return reservation


@router.get("", response_model=list[MemberReservationRead])
def list_my_reservations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return svc.get_reservations_for_owner(db, current_user.id)


@router.post(
    "/{reservation_id}/cancel",
    response_model=MemberReservationRead,
    dependencies=[Depends(member_cancel_rate_limit)],
)
def cancel_my_reservation(
    reservation_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return svc.cancel_reservation_for_owner(db, reservation_id, current_user.id)
