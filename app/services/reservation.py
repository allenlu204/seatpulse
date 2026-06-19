from datetime import datetime, timezone
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.reservation import Reservation
from app.models.restaurant import RestaurantSlot
from app.schemas.reservation import ReservationCreate


def create_reservation(db: Session, data: ReservationCreate) -> Reservation:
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
    db.commit()
    db.refresh(reservation)
    return reservation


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
