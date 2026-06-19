from datetime import datetime, timezone
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.reservation import Reservation
from app.models.restaurant import RestaurantSlot
from app.schemas.reservation import ReservationCreate


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _find_by_idempotency_key(
    db: Session, customer_id: UUID, idempotency_key: str
) -> Reservation | None:
    return (
        db.query(Reservation)
        .filter(
            Reservation.customer_id == customer_id,
            Reservation.idempotency_key == idempotency_key,
        )
        .first()
    )


def _assert_slot_match(existing: Reservation, requested_slot_id: UUID) -> None:
    if existing.slot_id != requested_slot_id:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="idempotency_key_conflict",
        )


# ---------------------------------------------------------------------------
# Service functions
# ---------------------------------------------------------------------------

def create_reservation(db: Session, data: ReservationCreate) -> tuple[Reservation, bool]:
    """
    Returns (reservation, is_replay).
    is_replay=True  → reservation already existed; caller should respond 200 OK.
    is_replay=False → new reservation created; caller should respond 201 Created.
    """
    # 0. Idempotency pre-check (before acquiring the row lock).
    #    Avoids unnecessary locking on replay requests.
    if data.idempotency_key is not None:
        existing = _find_by_idempotency_key(db, data.customer_id, data.idempotency_key)
        if existing is not None:
            _assert_slot_match(existing, data.slot_id)
            return existing, True

    # 1. Lock the slot row for the duration of this transaction.
    #    All reads and the insert below happen while this row lock is held,
    #    preventing concurrent requests from passing the capacity check simultaneously.
    slot = (
        db.query(RestaurantSlot)
        .filter(RestaurantSlot.id == data.slot_id)
        .with_for_update()
        .first()
    )
    if slot is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="slot_not_found",
        )

    # 2. Reject duplicate active reservation for the same customer + slot.
    #    "active" = confirmed or waitlisted (cancelled is excluded).
    duplicate = (
        db.query(Reservation)
        .filter(
            Reservation.slot_id == data.slot_id,
            Reservation.customer_id == data.customer_id,
            Reservation.status.in_(["confirmed", "waitlisted"]),
        )
        .first()
    )
    if duplicate is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="duplicate_active_reservation",
        )

    # 3. Count confirmed reservations while holding the slot lock.
    confirmed_count = (
        db.query(Reservation)
        .filter(
            Reservation.slot_id == data.slot_id,
            Reservation.status == "confirmed",
        )
        .count()
    )
    if confirmed_count >= slot.capacity:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="slot_full",
        )

    # 4. Create confirmed reservation and commit (releases the row lock).
    reservation = Reservation(
        slot_id=data.slot_id,
        customer_id=data.customer_id,
        status="confirmed",
        idempotency_key=data.idempotency_key,
    )
    db.add(reservation)
    try:
        db.commit()
    except IntegrityError:
        # Race condition: a concurrent request with the same idempotency_key
        # committed between our pre-check (step 0) and this insert.
        db.rollback()
        if data.idempotency_key is None:
            raise  # unexpected constraint — re-raise as-is
        existing = _find_by_idempotency_key(db, data.customer_id, data.idempotency_key)
        if existing is None:
            raise  # different constraint violated — re-raise as-is
        _assert_slot_match(existing, data.slot_id)
        return existing, True

    db.refresh(reservation)
    return reservation, False


def cancel_reservation(db: Session, reservation_id: UUID) -> Reservation:
    reservation = db.get(Reservation, reservation_id)
    if reservation is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="reservation_not_found",
        )

    # Idempotent: already cancelled, return as-is.
    if reservation.status == "cancelled":
        return reservation

    now = datetime.now(timezone.utc)
    reservation.status = "cancelled"
    reservation.cancelled_at = now
    reservation.updated_at = now
    db.commit()
    db.refresh(reservation)
    return reservation
