from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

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


def get_by_lookup_token(db: Session, token: str) -> Reservation:
    """Return the reservation for the given public_lookup_token, or raise 404."""
    reservation = (
        db.query(Reservation)
        .filter(Reservation.public_lookup_token == token)
        .first()
    )
    if reservation is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="reservation_not_found",
        )
    return reservation


def cancel_by_lookup_token(db: Session, token: str) -> Reservation:
    """Look up the reservation by token then cancel it via the existing cancel logic."""
    reservation = get_by_lookup_token(db, token)
    return cancel_reservation(db, reservation.id)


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

    # 2. Post-lock idempotency re-check: catches threads that passed step 0 before a sibling committed.
    if data.idempotency_key is not None:
        existing = _find_by_idempotency_key(db, data.customer_id, data.idempotency_key)
        if existing is not None:
            _assert_slot_match(existing, data.slot_id)
            return existing, True

    # 3. Reject duplicate active reservation for the same customer + slot.
    #    "active" = pending_confirmation, confirmed, or waitlisted (cancelled excluded).
    duplicate = (
        db.query(Reservation)
        .filter(
            Reservation.slot_id == data.slot_id,
            Reservation.customer_id == data.customer_id,
            Reservation.status.in_(["pending_confirmation", "confirmed", "waitlisted"]),
        )
        .first()
    )
    if duplicate is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="duplicate_active_reservation",
        )

    # 4. Count occupied reservations (pending_confirmation + confirmed) while holding the slot lock.
    occupied_count = (
        db.query(Reservation)
        .filter(
            Reservation.slot_id == data.slot_id,
            Reservation.status.in_(["pending_confirmation", "confirmed"]),
        )
        .count()
    )

    if occupied_count < slot.capacity:
        creation_time = datetime.now(timezone.utc)
        new_status = "pending_confirmation"
        expires_at = creation_time + timedelta(minutes=30)
    elif data.allow_waitlist:
        # Slot is full; check waitlist capacity before adding to the queue.
        waitlist_count = (
            db.query(Reservation)
            .filter(
                Reservation.slot_id == data.slot_id,
                Reservation.status == "waitlisted",
            )
            .count()
        )
        if waitlist_count >= slot.waitlist_capacity:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={"error_code": "WAITLIST_FULL"},
            )
        new_status = "waitlisted"
        expires_at = None
    else:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="slot_full",
        )

    # 5. Create reservation and commit (releases the row lock).
    reservation = Reservation(
        slot_id=data.slot_id,
        customer_id=data.customer_id,
        status=new_status,
        expires_at=expires_at,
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

    # Fast path: already cancelled — no lock or promotion needed.
    if reservation.status == "cancelled":
        return reservation

    slot_id = reservation.slot_id

    # Acquire the same slot-level lock used by create_reservation.
    # This serializes cancel against concurrent creates and other cancels.
    db.query(RestaurantSlot).filter(RestaurantSlot.id == slot_id).with_for_update().first()

    # Re-read the reservation after acquiring the lock; a concurrent cancel
    # may have already committed between our initial read and the lock.
    db.refresh(reservation)

    if reservation.status == "cancelled":
        return reservation

    was_occupied = reservation.status in ("confirmed", "pending_confirmation")

    now = datetime.now(timezone.utc)
    reservation.status = "cancelled"
    reservation.cancelled_at = now
    reservation.cancellation_reason = "user_cancelled"
    reservation.updated_at = now

    # Promote the oldest waitlisted reservation when an occupied seat is freed.
    if was_occupied:
        candidate = (
            db.query(Reservation)
            .filter(
                Reservation.slot_id == slot_id,
                Reservation.status == "waitlisted",
            )
            .order_by(Reservation.created_at.asc(), Reservation.id.asc())
            .first()
        )
        # Re-verify status after acquiring slot lock (design-doc race guard).
        if candidate is not None and candidate.status == "waitlisted":
            candidate.status = "pending_confirmation"
            candidate.expires_at = now + timedelta(minutes=180)
            candidate.promoted_from_waitlist_at = now
            candidate.updated_at = now

    db.commit()
    db.refresh(reservation)
    return reservation


def get_reservations_for_owner(
    db: Session, owner_id: UUID, status: str | None = None
) -> list[Reservation]:
    q = (
        db.query(Reservation)
        .options(joinedload(Reservation.slot))
        .filter(Reservation.customer_id == owner_id)
    )
    if status is not None:
        q = q.filter(Reservation.status == status)
    if status == "pending_confirmation":
        # expires_at ASC NULLS LAST (PostgreSQL default for ASC), then stable tiebreak
        q = q.order_by(
            Reservation.expires_at.asc(),
            Reservation.created_at.asc(),
            Reservation.id.asc(),
        )
    else:
        q = q.order_by(Reservation.created_at.desc(), Reservation.id.desc())
    return q.limit(100).all()


def cancel_reservation_for_owner(
    db: Session, reservation_id: UUID, owner_id: UUID
) -> Reservation:
    reservation = (
        db.query(Reservation)
        .filter(
            Reservation.id == reservation_id,
            Reservation.customer_id == owner_id,
        )
        .first()
    )
    if reservation is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="reservation_not_found",
        )
    return cancel_reservation(db, reservation_id)


def confirm_reservation(db: Session, reservation_id: UUID, owner_id: UUID | None) -> tuple[Reservation, datetime]:
    """
    Confirm a pending_confirmation reservation.

    owner_id is the authenticated member's UUID; pass None for guest (token-based) confirms.
    Returns (reservation, server_now) so the caller can build a consistent envelope.

    Transaction order:
    1. Ownership pre-read — 404 if reservation absent or not owned.
    2. Acquire slot-level row lock (same convention as create/cancel).
    3. Re-read reservation under lock.
    4. Generate one authoritative server_now.
    5. Evaluate state: confirmed-replay → pending-expiry → pending-success → non-confirmable.
    6. Commit (releases lock).
    7. Refresh and return.
    """
    # 1. Pre-lock read — establishes reservation exists and ownership.
    q = db.query(Reservation).filter(Reservation.id == reservation_id)
    if owner_id is not None:
        q = q.filter(Reservation.customer_id == owner_id)
    reservation = q.first()
    if reservation is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="reservation_not_found",
        )

    slot_id = reservation.slot_id

    # 2. Acquire slot-level row lock — serializes against concurrent creates, cancels, confirms.
    db.query(RestaurantSlot).filter(RestaurantSlot.id == slot_id).with_for_update().first()

    # 3. Re-read reservation under lock.
    db.refresh(reservation)

    # 4. One authoritative UTC timestamp for the whole transaction.
    server_now = datetime.now(timezone.utc)

    # 5. State evaluation.
    if reservation.status == "confirmed":
        # Already confirmed — idempotent replay; do not alter confirmed_at.
        return reservation, server_now

    if reservation.status == "pending_confirmation":
        if reservation.expires_at is not None and reservation.expires_at <= server_now:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail={"error_code": "RESERVATION_EXPIRED"},
            )
        # Valid transition: pending_confirmation → confirmed.
        reservation.status = "confirmed"
        reservation.confirmed_at = server_now
        reservation.expires_at = None
        reservation.updated_at = server_now
        db.commit()
        db.refresh(reservation)
        return reservation, server_now

    # waitlisted or cancelled — cannot be confirmed directly.
    raise HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail={"error_code": "RESERVATION_NOT_CONFIRMABLE"},
    )


def confirm_reservation_for_owner(
    db: Session, reservation_id: UUID, owner_id: UUID
) -> tuple[Reservation, datetime]:
    """Member-authenticated confirm: ownership enforced by owner_id filter."""
    return confirm_reservation(db, reservation_id, owner_id)


def confirm_by_lookup_token(db: Session, token: str) -> tuple[Reservation, datetime]:
    """Guest confirm: authorization is the possession of the correct lookup token."""
    reservation = get_by_lookup_token(db, token)
    return confirm_reservation(db, reservation.id, None)
