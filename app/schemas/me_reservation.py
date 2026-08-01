from datetime import datetime
from uuid import UUID

from pydantic import BaseModel


class AuthenticatedReservationCreate(BaseModel):
    slot_id: UUID
    idempotency_key: str | None = None
    allow_waitlist: bool = False

    model_config = {"extra": "forbid"}


class MemberReservationRead(BaseModel):
    id: UUID
    slot_id: UUID
    restaurant_id: UUID
    status: str
    expires_at: datetime | None
    confirmed_at: datetime | None
    promoted_from_waitlist_at: datetime | None
    cancellation_reason: str | None
    starts_at: datetime
    ends_at: datetime
    cancelled_at: datetime | None
    created_at: datetime
    updated_at: datetime
    queue_position: int | None = None

    model_config = {"from_attributes": True}


class MemberReservationEnvelopeResponse(BaseModel):
    """Single-reservation response envelope for authenticated member endpoints."""
    server_now: datetime
    reservation: MemberReservationRead


class MemberReservationListResponse(BaseModel):
    """List response envelope for GET /me/reservations."""
    server_now: datetime
    items: list[MemberReservationRead]
