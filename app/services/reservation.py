from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import and_, func, or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.models.reservation import Reservation
from app.models.restaurant import RestaurantSlot
from app.schemas.reservation import ReservationCreate


# ---------------------------------------------------------------------------
# Result type for batch expiration
# ---------------------------------------------------------------------------

@dataclass
class ExpirationResult:
    scanned_slots: int = 0
    expired_reservations: int = 0
    promoted_reservations: int = 0
    skipped_candidates: int = 0
    failures: int = 0


# ---------------------------------------------------------------------------
# Internal helpers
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


def _promote_one_waitlisted(db: Session, slot_id: UUID, server_now: datetime) -> bool:
    """
    Promote the oldest waitlisted reservation for slot_id to pending_confirmation.
    Must be called while the slot row lock is held.
    Returns True when a promotion occurred.
    """
    candidate = (
        db.query(Reservation)
        .filter(Reservation.slot_id == slot_id, Reservation.status == "waitlisted")
        .order_by(Reservation.created_at.asc(), Reservation.id.asc())
        .first()
    )
    if candidate is not None and candidate.status == "waitlisted":
        candidate.status = "pending_confirmation"
        candidate.expires_at = server_now + timedelta(minutes=180)
        candidate.promoted_from_waitlist_at = server_now
        candidate.confirmed_at = None
        candidate.cancellation_reason = None
        candidate.updated_at = server_now
        return True
    return False


def _expire_if_overdue(db: Session, reservation: Reservation) -> Reservation:
    """
    If the reservation is a pending_confirmation past its expires_at deadline,
    expire it under the slot lock, attempt one FIFO promotion, commit, and
    return the refreshed (cancelled) state.

    Safe to call from read endpoints: re-checks the condition under the lock
    to prevent double-expiry from concurrent requests.
    """
    if reservation.status != "pending_confirmation" or reservation.expires_at is None:
        return reservation
    server_now = datetime.now(timezone.utc)
    if reservation.expires_at > server_now:
        return reservation

    slot_id = reservation.slot_id
    db.query(RestaurantSlot).filter(RestaurantSlot.id == slot_id).with_for_update().first()
    db.refresh(reservation)

    # Re-check under lock — a concurrent request may have already handled it.
    if (
        reservation.status != "pending_confirmation"
        or reservation.expires_at is None
        or reservation.expires_at > server_now
    ):
        return reservation

    reservation.status = "cancelled"
    reservation.cancellation_reason = "confirmation_expired"
    reservation.cancelled_at = server_now
    reservation.updated_at = server_now
    _promote_one_waitlisted(db, slot_id, server_now)
    db.commit()
    db.refresh(reservation)
    return reservation


def _assert_slot_match(existing: Reservation, requested_slot_id: UUID) -> None:
    if existing.slot_id != requested_slot_id:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="idempotency_key_conflict",
        )


# ---------------------------------------------------------------------------
# Queue-position helpers (no lock required — read-only computation)
# ---------------------------------------------------------------------------

def _compute_queue_position(db: Session, reservation: Reservation) -> int:
    """
    Return the 1-based FIFO position of a waitlisted reservation within its slot.

    Counts all waitlisted rows for the same slot that precede this one under
    the promotion order (created_at ASC, id ASC). Matches _promote_one_waitlisted
    exactly so position-1 is always the next row to be promoted.

    Must only be called when reservation.status == 'waitlisted'.
    """
    count_before = (
        db.query(func.count(Reservation.id))
        .filter(
            Reservation.slot_id == reservation.slot_id,
            Reservation.status == "waitlisted",
            or_(
                Reservation.created_at < reservation.created_at,
                and_(
                    Reservation.created_at == reservation.created_at,
                    Reservation.id < reservation.id,
                ),
            ),
        )
        .scalar()
    )
    return (count_before or 0) + 1


def _attach_queue_positions(db: Session, reservations: list[Reservation]) -> None:
    """
    For every waitlisted row in the list, compute and attach queue_position as a
    Python attribute. Non-waitlisted rows are left untouched (schema default = None).

    Uses one query per distinct slot_id to avoid N+1 and to reflect the full queue
    across all customers (not only the owner's rows), so positions are accurate.
    """
    waitlisted = [r for r in reservations if r.status == "waitlisted"]
    if not waitlisted:
        return
    for slot_id in {r.slot_id for r in waitlisted}:
        queue_ids = [
            row_id
            for (row_id,) in (
                db.query(Reservation.id)
                .filter(
                    Reservation.slot_id == slot_id,
                    Reservation.status == "waitlisted",
                )
                .order_by(Reservation.created_at.asc(), Reservation.id.asc())
                .all()
            )
        ]
        position_map = {row_id: pos + 1 for pos, row_id in enumerate(queue_ids)}
        for r in waitlisted:
            if r.slot_id == slot_id:
                r.queue_position = position_map.get(r.id)


# ---------------------------------------------------------------------------
# Public read helpers
# ---------------------------------------------------------------------------

def get_by_lookup_token(
    db: Session, token: str, *, expire_stale: bool = False
) -> Reservation:
    """Return the reservation for the given public_lookup_token, or raise 404.

    When expire_stale=True (used by the GET lookup endpoint), an overdue
    pending_confirmation is expired in-place before returning, so callers
    always receive the authoritative persisted state.
    """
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
    if expire_stale:
        reservation = _expire_if_overdue(db, reservation)
    if reservation.status == "waitlisted":
        reservation.queue_position = _compute_queue_position(db, reservation)
    return reservation


def cancel_by_lookup_token(db: Session, token: str) -> Reservation:
    """Look up the reservation by token then cancel it via the existing cancel logic."""
    reservation = get_by_lookup_token(db, token)
    return cancel_reservation(db, reservation.id)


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

    now = datetime.now(timezone.utc)
    was_occupied = reservation.status in ("confirmed", "pending_confirmation")

    # Expired pending reservations are cancelled for confirmation_expired, not user_cancelled.
    is_expired_pending = (
        reservation.status == "pending_confirmation"
        and reservation.expires_at is not None
        and reservation.expires_at <= now
    )

    reservation.status = "cancelled"
    reservation.cancelled_at = now
    reservation.cancellation_reason = (
        "confirmation_expired" if is_expired_pending else "user_cancelled"
    )
    reservation.updated_at = now

    # Promote the oldest waitlisted reservation when an occupied seat is freed.
    if was_occupied:
        _promote_one_waitlisted(db, slot_id, now)

    db.commit()
    db.refresh(reservation)
    return reservation


def get_reservations_for_owner(
    db: Session, owner_id: UUID, status: str | None = None
) -> list[Reservation]:
    if status == "pending_confirmation":
        server_now = datetime.now(timezone.utc)

        # Discover expired pending rows for this owner BEFORE the main query.
        # expire_pending_for_slot acquires the slot-level row lock, cancels every
        # overdue row, and attempts one FIFO promotion per freed seat — all in the
        # same lock-ordered transaction used by create/cancel/confirm paths.
        expired_rows = (
            db.query(Reservation)
            .filter(
                Reservation.customer_id == owner_id,
                Reservation.status == "pending_confirmation",
                Reservation.expires_at <= server_now,
            )
            .all()
        )
        # Group by slot_id (deterministic sort matches run_expiration_batch).
        slot_ids = sorted({r.slot_id for r in expired_rows})
        for slot_id in slot_ids:
            expire_pending_for_slot(db, slot_id, server_now)

    q = (
        db.query(Reservation)
        .options(joinedload(Reservation.slot))
        .filter(Reservation.customer_id == owner_id)
    )
    if status is not None:
        q = q.filter(Reservation.status == status)
    if status == "pending_confirmation":
        # After expiry is persisted, the filter below excludes any rows another
        # concurrent session may have expired between our expiry pass and the query.
        q = q.filter(
            (Reservation.expires_at == None) | (Reservation.expires_at > server_now)
        )
        q = q.order_by(
            Reservation.expires_at.asc(),
            Reservation.created_at.asc(),
            Reservation.id.asc(),
        )
    else:
        q = q.order_by(Reservation.created_at.desc(), Reservation.id.desc())
    reservations = q.limit(100).all()
    _attach_queue_positions(db, reservations)
    return reservations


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


def confirm_reservation(
    db: Session, reservation_id: UUID, owner_id: UUID | None
) -> tuple[Reservation, datetime]:
    """
    Confirm a pending_confirmation reservation.

    owner_id is the authenticated member's UUID; pass None for guest (token-based) confirms.
    Returns (reservation, server_now) so the caller can build a consistent envelope.

    Transaction order:
    1. Ownership pre-read — 404 if reservation absent or not owned.
    2. Acquire slot-level row lock (same convention as create/cancel).
    3. Re-read reservation under lock.
    4. Generate one authoritative server_now.
    5. Evaluate state:
       - confirmed → idempotent replay (200).
       - pending_confirmation + expired → expire, promote FIFO, commit, then raise 409.
       - pending_confirmation + valid → confirm, commit, return.
       - other → raise 409 RESERVATION_NOT_CONFIRMABLE.
    6. Commit releases lock.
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
            # Expire the reservation, promote FIFO, commit — THEN raise 409.
            # Committing before raising ensures the transition is durable even if
            # the caller retries immediately or the connection drops.
            reservation.status = "cancelled"
            reservation.cancellation_reason = "confirmation_expired"
            reservation.cancelled_at = server_now
            reservation.updated_at = server_now
            _promote_one_waitlisted(db, slot_id, server_now)
            db.commit()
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


# ---------------------------------------------------------------------------
# Expiration batch — used by Cron and one-shot command
# ---------------------------------------------------------------------------

def expire_pending_for_slot(
    db: Session,
    slot_id: UUID,
    server_now: datetime | None = None,
) -> tuple[int, int]:
    """
    Acquire the slot lock, expire every overdue pending_confirmation reservation
    for slot_id, and promote one waitlisted row per freed seat.

    Uses the provided server_now for all comparisons and timestamps so that
    an entire batch run shares one consistent reference point.

    Returns (expired_count, promoted_count).
    Commits once when at least one row is expired; no-op otherwise.
    """
    slot = (
        db.query(RestaurantSlot)
        .filter(RestaurantSlot.id == slot_id)
        .with_for_update()
        .first()
    )
    if slot is None:
        return 0, 0

    if server_now is None:
        server_now = datetime.now(timezone.utc)

    # Select expired rows under the lock.  Newly promoted rows have
    # expires_at = server_now + 180 min (future), so they are never included.
    expired_rows = (
        db.query(Reservation)
        .filter(
            Reservation.slot_id == slot_id,
            Reservation.status == "pending_confirmation",
            Reservation.expires_at <= server_now,
        )
        .all()
    )

    expired_count = 0
    promoted_count = 0

    for reservation in expired_rows:
        reservation.status = "cancelled"
        reservation.cancellation_reason = "confirmation_expired"
        reservation.cancelled_at = server_now
        reservation.updated_at = server_now
        expired_count += 1

        if _promote_one_waitlisted(db, slot_id, server_now):
            promoted_count += 1

    if expired_count > 0:
        db.commit()

    return expired_count, promoted_count


def run_expiration_batch(db: Session) -> ExpirationResult:
    """
    Discover all slots with overdue pending_confirmation reservations and
    process each in its own bounded transaction.

    Slot IDs are sorted deterministically to produce a consistent lock-acquisition
    order across concurrent callers, reducing deadlock probability.

    Returns a structured ExpirationResult suitable for logging.
    """
    result = ExpirationResult()
    server_now = datetime.now(timezone.utc)

    # Candidate discovery: read-only, no locks.
    rows = (
        db.query(Reservation.slot_id)
        .filter(
            Reservation.status == "pending_confirmation",
            Reservation.expires_at <= server_now,
        )
        .distinct()
        .all()
    )
    slot_ids = sorted(row[0] for row in rows)
    result.scanned_slots = len(slot_ids)

    for slot_id in slot_ids:
        try:
            expired, promoted = expire_pending_for_slot(db, slot_id, server_now)
            result.expired_reservations += expired
            result.promoted_reservations += promoted
            if expired == 0:
                # Slot was in the candidate list but all rows were already handled
                # by a concurrent process before we acquired the lock.
                result.skipped_candidates += 1
        except Exception:
            db.rollback()
            result.failures += 1

    return result
