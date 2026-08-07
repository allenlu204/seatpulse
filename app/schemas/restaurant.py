from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field, model_validator


class RestaurantCreate(BaseModel):
    name: str


class RestaurantRead(BaseModel):
    id: UUID
    name: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class SlotCreate(BaseModel):
    starts_at: datetime
    ends_at: datetime
    capacity: int = Field(gt=0)

    @model_validator(mode="after")
    def ends_after_starts(self) -> "SlotCreate":
        if self.ends_at <= self.starts_at:
            raise ValueError("ends_at must be after starts_at")
        return self


class SlotRead(BaseModel):
    id: UUID
    restaurant_id: UUID
    starts_at: datetime
    ends_at: datetime
    capacity: int
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class SlotAvailabilityRead(SlotRead):
    """
    Read-only availability read-model for GET /restaurants/{id}/slots
    (API-SLOT-02). Additive on top of SlotRead — existing clients that only
    read the SlotRead fields are unaffected.

    All fields below are advisory, point-in-time snapshots computed from the
    same active-status counting rules already used by the reservation create
    transaction (see app/services/reservation.py::create_reservation, steps
    3-4). They are NOT taken under the slot row lock and do NOT guarantee
    that a later POST /reservations will succeed — the create endpoint
    remains the sole authority on whether a reservation can actually be
    created. A concurrent write between this read and a later POST can make
    these values stale; that race is handled by the create endpoint's own
    locked recheck and 409 responses, unchanged by this read model.

    Status counting (mirrors create_reservation exactly):
      - Confirmed capacity is occupied by status in
        ("pending_confirmation", "confirmed").
      - "cancelled" never counts toward anything.
      - "waitlisted" counts only toward waitlist occupancy, never confirmed
        capacity.

    Field semantics:
      - confirmed_remaining = max(capacity - occupied_count, 0)
      - waitlist_remaining  = max(waitlist_capacity - waitlist_count, 0)
      - can_reserve         = occupied_count < capacity
      - can_join_waitlist   = (not can_reserve) and waitlist_count < waitlist_capacity
      - is_waitlist_full    = (not can_reserve) and not can_join_waitlist

    can_join_waitlist and is_waitlist_full are only ever evaluated once
    can_reserve is False — a full waitlist can never disable direct
    reservation of a slot that still has confirmed capacity remaining.
    """

    confirmed_remaining: int
    waitlist_remaining: int
    can_reserve: bool
    can_join_waitlist: bool
    is_waitlist_full: bool
