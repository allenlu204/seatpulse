from datetime import datetime
from uuid import UUID

from pydantic import BaseModel


class ReservationCreate(BaseModel):
    slot_id: UUID
    customer_id: UUID
    idempotency_key: str | None = None
    allow_waitlist: bool = False


class ReservationRead(BaseModel):
    id: UUID
    slot_id: UUID
    restaurant_id: UUID
    customer_id: UUID
    idempotency_key: str | None
    public_lookup_token: str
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


class ReservationEnvelopeResponse(BaseModel):
    """Single-reservation response envelope for guest/public endpoints."""
    server_now: datetime
    reservation: ReservationRead
