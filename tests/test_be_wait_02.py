"""
BE-WAIT-02 focused tests: per-slot waitlist capacity, promotion to pending_confirmation,
cancellation_reason, FIFO order, and DB invariants.

Covers:
  A. waitlist_capacity column — default 4, custom values, per-slot independence
  B. WAITLIST_FULL structured error (error_code dict, 409 status)
  C. pending_confirmation cancel triggers FIFO promotion
  D. confirmed cancel triggers FIFO promotion (promotion target is pending_confirmation)
  E. promoted reservation fields — expires_at 180 min, promoted_from_waitlist_at, confirmed_at null
  F. cancellation_reason = "user_cancelled" on all manual cancels
  G. FIFO order (oldest by created_at/id promoted first)
  H. Idempotent cancel — second cancel of same reservation triggers no second promotion
  I. DB invariants — occupied count, cancellation_reason, promoted_from_waitlist_at
"""
import uuid
from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy.orm import Session
from starlette.testclient import TestClient

from app.db import engine
from app.models.reservation import Reservation
from app.models.restaurant import Restaurant, RestaurantSlot


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _reserve(
    client: TestClient,
    slot_id,
    *,
    customer_id: str | None = None,
    allow_waitlist: bool = False,
) -> dict:
    payload: dict = {
        "slot_id": str(slot_id),
        "customer_id": customer_id or str(uuid.uuid4()),
        "allow_waitlist": allow_waitlist,
    }
    resp = client.post("/reservations", json=payload)
    return resp


def _cancel(client: TestClient, reservation_id: str):
    return client.post(f"/reservations/{reservation_id}/cancel")


def _make_slot(db: Session, capacity: int = 1, waitlist_capacity: int | None = None) -> tuple[RestaurantSlot, Restaurant]:
    now = datetime.now(timezone.utc)
    restaurant = Restaurant(name=f"wt02_{uuid.uuid4().hex[:6]}")
    db.add(restaurant)
    db.flush()
    kwargs: dict = {
        "restaurant_id": restaurant.id,
        "starts_at": now + timedelta(hours=1),
        "ends_at": now + timedelta(hours=2),
        "capacity": capacity,
    }
    if waitlist_capacity is not None:
        kwargs["waitlist_capacity"] = waitlist_capacity
    slot = RestaurantSlot(**kwargs)
    db.add(slot)
    db.commit()
    db.refresh(slot)
    return slot, restaurant


def _drop_slot(db: Session, slot: RestaurantSlot, restaurant: Restaurant) -> None:
    db.query(Reservation).filter(Reservation.slot_id == slot.id).delete()
    db.delete(db.merge(slot))
    db.delete(db.merge(restaurant))
    db.commit()


def _seed_confirmed(db: Session, slot_id) -> Reservation:
    r = Reservation(slot_id=slot_id, customer_id=uuid.uuid4(), status="confirmed")
    db.add(r)
    db.commit()
    db.refresh(r)
    return r


# ---------------------------------------------------------------------------
# A. waitlist_capacity column
# ---------------------------------------------------------------------------

def test_waitlist_capacity_column_default_is_4(slot: RestaurantSlot, db: Session):
    """Slot created without explicit waitlist_capacity gets the server default of 4."""
    db.expire_all()
    slot_db = db.get(RestaurantSlot, slot.id)
    assert slot_db.waitlist_capacity == 4


def test_custom_waitlist_capacity_persists_to_db(db: Session):
    """waitlist_capacity=2 is stored and retrievable."""
    slot, restaurant = _make_slot(db, capacity=1, waitlist_capacity=2)
    try:
        db.expire_all()
        slot_db = db.get(RestaurantSlot, slot.id)
        assert slot_db.waitlist_capacity == 2
    finally:
        _drop_slot(db, slot, restaurant)


def test_different_slots_have_independent_waitlist_capacities(client: TestClient, db: Session):
    """Waitlist capacity is per-slot; filling slot A's list does not affect slot B."""
    slot_a, rest_a = _make_slot(db, capacity=1, waitlist_capacity=2)
    slot_b, rest_b = _make_slot(db, capacity=1, waitlist_capacity=1)
    try:
        # Fill slot A's seat, add 2 waitlisted (both succeed, hits limit exactly).
        _reserve(client, slot_a.id)
        for _ in range(2):
            r = _reserve(client, slot_a.id, allow_waitlist=True)
            assert r.status_code == 201
        # 3rd waitlisted on A should be rejected.
        r_over_a = _reserve(client, slot_a.id, allow_waitlist=True)
        assert r_over_a.status_code == 409
        assert r_over_a.json()["detail"] == {"error_code": "WAITLIST_FULL"}

        # Slot B is independent: its limit is 1, and its own seat is empty.
        _reserve(client, slot_b.id)
        r_w1b = _reserve(client, slot_b.id, allow_waitlist=True)
        assert r_w1b.status_code == 201
        r_over_b = _reserve(client, slot_b.id, allow_waitlist=True)
        assert r_over_b.status_code == 409
        assert r_over_b.json()["detail"] == {"error_code": "WAITLIST_FULL"}
    finally:
        _drop_slot(db, slot_a, rest_a)
        _drop_slot(db, slot_b, rest_b)


# ---------------------------------------------------------------------------
# B. WAITLIST_FULL structured error
# ---------------------------------------------------------------------------

def test_exactly_4_waitlisted_entries_accepted(slot: RestaurantSlot, client: TestClient):
    """All 4 waitlist slots are accepted before the limit."""
    _reserve(client, slot.id)  # fill confirmed seat
    for i in range(4):
        r = _reserve(client, slot.id, allow_waitlist=True)
        assert r.status_code == 201, f"Entry {i+1} failed: {r.json()}"
        assert r.json()["reservation"]["status"] == "waitlisted"


def test_fifth_waitlisted_rejected_with_409(slot: RestaurantSlot, client: TestClient):
    """5th waitlist attempt returns HTTP 409."""
    _reserve(client, slot.id)
    for _ in range(4):
        _reserve(client, slot.id, allow_waitlist=True)
    r = _reserve(client, slot.id, allow_waitlist=True)
    assert r.status_code == 409


def test_waitlist_full_error_code_is_structured(slot: RestaurantSlot, client: TestClient):
    """WAITLIST_FULL detail is a structured dict, not a bare string."""
    _reserve(client, slot.id)
    for _ in range(4):
        _reserve(client, slot.id, allow_waitlist=True)
    r = _reserve(client, slot.id, allow_waitlist=True)
    assert r.json()["detail"] == {"error_code": "WAITLIST_FULL"}


def test_custom_waitlist_capacity_2_blocks_third_entry(client: TestClient, db: Session):
    """A slot with waitlist_capacity=2 rejects the 3rd waitlist attempt."""
    slot, restaurant = _make_slot(db, capacity=1, waitlist_capacity=2)
    try:
        _reserve(client, slot.id)
        _reserve(client, slot.id, allow_waitlist=True)
        _reserve(client, slot.id, allow_waitlist=True)
        r = _reserve(client, slot.id, allow_waitlist=True)
        assert r.status_code == 409
        assert r.json()["detail"] == {"error_code": "WAITLIST_FULL"}
    finally:
        _drop_slot(db, slot, restaurant)


# ---------------------------------------------------------------------------
# C. pending_confirmation cancel triggers promotion
# ---------------------------------------------------------------------------

def test_cancel_pending_triggers_waitlist_promotion(slot: RestaurantSlot, client: TestClient, db: Session):
    """Cancelling a pending_confirmation reservation promotes the oldest waitlisted."""
    r_a = _reserve(client, slot.id)
    assert r_a.json()["reservation"]["status"] == "pending_confirmation"
    a_id = r_a.json()["reservation"]["id"]

    r_b = _reserve(client, slot.id, allow_waitlist=True)
    assert r_b.json()["reservation"]["status"] == "waitlisted"
    b_id = r_b.json()["reservation"]["id"]

    resp = _cancel(client, a_id)
    assert resp.status_code == 200

    db.expire_all()
    b_db = db.get(Reservation, uuid.UUID(b_id))
    assert b_db.status == "pending_confirmation"


def test_cancel_pending_promoted_status_is_pending_confirmation(slot: RestaurantSlot, client: TestClient, db: Session):
    """Promotion from pending_confirmation cancel lands the candidate in pending_confirmation."""
    r_a = _reserve(client, slot.id)
    a_id = r_a.json()["reservation"]["id"]
    r_b = _reserve(client, slot.id, allow_waitlist=True)
    b_id = r_b.json()["reservation"]["id"]

    _cancel(client, a_id)

    db.expire_all()
    b_db = db.get(Reservation, uuid.UUID(b_id))
    assert b_db.status == "pending_confirmation"


def test_cancel_pending_promoted_expires_at_is_180_min(slot: RestaurantSlot, client: TestClient, db: Session):
    """Promoted reservation gets expires_at ≈ cancel time + 180 minutes."""
    r_a = _reserve(client, slot.id)
    a_id = r_a.json()["reservation"]["id"]
    r_b = _reserve(client, slot.id, allow_waitlist=True)
    b_id = r_b.json()["reservation"]["id"]

    before_cancel = datetime.now(timezone.utc)
    _cancel(client, a_id)
    after_cancel = datetime.now(timezone.utc)

    db.expire_all()
    b_db = db.get(Reservation, uuid.UUID(b_id))
    assert b_db.expires_at is not None
    expected_low = before_cancel + timedelta(minutes=180)
    expected_high = after_cancel + timedelta(minutes=180)
    assert expected_low <= b_db.expires_at <= expected_high, (
        f"expires_at {b_db.expires_at} not in [{expected_low}, {expected_high}]"
    )


def test_cancel_pending_second_waitlisted_stays_waitlisted(slot: RestaurantSlot, client: TestClient, db: Session):
    """Only the oldest waitlisted is promoted; a second stays waitlisted."""
    r_a = _reserve(client, slot.id)
    a_id = r_a.json()["reservation"]["id"]
    r_b = _reserve(client, slot.id, allow_waitlist=True)
    r_c = _reserve(client, slot.id, allow_waitlist=True)
    c_id = r_c.json()["reservation"]["id"]

    _cancel(client, a_id)

    db.expire_all()
    c_db = db.get(Reservation, uuid.UUID(c_id))
    assert c_db.status == "waitlisted"


# ---------------------------------------------------------------------------
# D. confirmed cancel promotes to pending_confirmation
# ---------------------------------------------------------------------------

def test_cancel_confirmed_promotes_to_pending_confirmation(slot: RestaurantSlot, client: TestClient, db: Session):
    """Cancelling a confirmed reservation promotes the oldest waitlisted to pending_confirmation."""
    confirmed_a = _seed_confirmed(db, slot.id)
    a_id = str(confirmed_a.id)

    r_b = _reserve(client, slot.id, allow_waitlist=True)
    b_id = r_b.json()["reservation"]["id"]

    _cancel(client, a_id)

    db.expire_all()
    b_db = db.get(Reservation, uuid.UUID(b_id))
    assert b_db.status == "pending_confirmation"


def test_cancel_confirmed_promoted_expires_at_is_180_min(slot: RestaurantSlot, client: TestClient, db: Session):
    """Promotion from confirmed cancel gives a 180-minute window."""
    confirmed_a = _seed_confirmed(db, slot.id)
    r_b = _reserve(client, slot.id, allow_waitlist=True)
    b_id = r_b.json()["reservation"]["id"]

    before_cancel = datetime.now(timezone.utc)
    _cancel(client, str(confirmed_a.id))
    after_cancel = datetime.now(timezone.utc)

    db.expire_all()
    b_db = db.get(Reservation, uuid.UUID(b_id))
    assert b_db.expires_at is not None
    expected_low = before_cancel + timedelta(minutes=180)
    expected_high = after_cancel + timedelta(minutes=180)
    assert expected_low <= b_db.expires_at <= expected_high


def test_cancel_confirmed_second_waitlisted_stays_waitlisted(slot: RestaurantSlot, client: TestClient, db: Session):
    """Second waitlisted entry is not promoted when first confirmed is cancelled."""
    confirmed_a = _seed_confirmed(db, slot.id)
    r_b = _reserve(client, slot.id, allow_waitlist=True)
    r_c = _reserve(client, slot.id, allow_waitlist=True)
    c_id = r_c.json()["reservation"]["id"]

    _cancel(client, str(confirmed_a.id))

    db.expire_all()
    c_db = db.get(Reservation, uuid.UUID(c_id))
    assert c_db.status == "waitlisted"


# ---------------------------------------------------------------------------
# E. promoted reservation fields
# ---------------------------------------------------------------------------

def test_promoted_from_waitlist_at_is_set(slot: RestaurantSlot, client: TestClient, db: Session):
    """promoted_from_waitlist_at is non-null after promotion."""
    r_a = _reserve(client, slot.id)
    a_id = r_a.json()["reservation"]["id"]
    r_b = _reserve(client, slot.id, allow_waitlist=True)
    b_id = r_b.json()["reservation"]["id"]

    _cancel(client, a_id)

    db.expire_all()
    b_db = db.get(Reservation, uuid.UUID(b_id))
    assert b_db.promoted_from_waitlist_at is not None


def test_promoted_confirmed_at_is_null(slot: RestaurantSlot, client: TestClient, db: Session):
    """Promotion does not set confirmed_at; that requires an explicit confirm call."""
    r_a = _reserve(client, slot.id)
    a_id = r_a.json()["reservation"]["id"]
    r_b = _reserve(client, slot.id, allow_waitlist=True)
    b_id = r_b.json()["reservation"]["id"]

    _cancel(client, a_id)

    db.expire_all()
    b_db = db.get(Reservation, uuid.UUID(b_id))
    assert b_db.confirmed_at is None


def test_promoted_cancellation_reason_is_null(slot: RestaurantSlot, client: TestClient, db: Session):
    """Promotion does not set cancellation_reason on the promoted reservation."""
    r_a = _reserve(client, slot.id)
    a_id = r_a.json()["reservation"]["id"]
    r_b = _reserve(client, slot.id, allow_waitlist=True)
    b_id = r_b.json()["reservation"]["id"]

    _cancel(client, a_id)

    db.expire_all()
    b_db = db.get(Reservation, uuid.UUID(b_id))
    assert b_db.cancellation_reason is None


def test_promoted_expires_at_within_window(slot: RestaurantSlot, client: TestClient, db: Session):
    """Promoted expires_at is strictly more than 179 minutes from now (≈ 180)."""
    r_a = _reserve(client, slot.id)
    a_id = r_a.json()["reservation"]["id"]
    r_b = _reserve(client, slot.id, allow_waitlist=True)
    b_id = r_b.json()["reservation"]["id"]

    _cancel(client, a_id)

    db.expire_all()
    b_db = db.get(Reservation, uuid.UUID(b_id))
    now = datetime.now(timezone.utc)
    assert b_db.expires_at > now + timedelta(minutes=179), (
        f"expires_at {b_db.expires_at} should be >179 min from now {now}"
    )


def test_promoted_timestamp_uses_authoritative_server_now(slot: RestaurantSlot, client: TestClient, db: Session):
    """expires_at - promoted_from_waitlist_at == 180 minutes (same server_now used for both)."""
    r_a = _reserve(client, slot.id)
    a_id = r_a.json()["reservation"]["id"]
    r_b = _reserve(client, slot.id, allow_waitlist=True)
    b_id = r_b.json()["reservation"]["id"]

    _cancel(client, a_id)

    db.expire_all()
    b_db = db.get(Reservation, uuid.UUID(b_id))
    delta = b_db.expires_at - b_db.promoted_from_waitlist_at
    assert abs(delta.total_seconds() - 180 * 60) < 1, (
        f"expires_at - promoted_from_waitlist_at should be 180 min, got {delta}"
    )


# ---------------------------------------------------------------------------
# F. cancellation_reason
# ---------------------------------------------------------------------------

def test_cancel_pending_sets_cancellation_reason_user_cancelled(slot: RestaurantSlot, client: TestClient, db: Session):
    """Cancelling a pending_confirmation sets cancellation_reason = 'user_cancelled'."""
    r_a = _reserve(client, slot.id)
    a_id = r_a.json()["reservation"]["id"]

    _cancel(client, a_id)

    db.expire_all()
    a_db = db.get(Reservation, uuid.UUID(a_id))
    assert a_db.cancellation_reason == "user_cancelled"


def test_cancel_confirmed_sets_cancellation_reason_user_cancelled(slot: RestaurantSlot, client: TestClient, db: Session):
    """Cancelling a confirmed reservation sets cancellation_reason = 'user_cancelled'."""
    confirmed_a = _seed_confirmed(db, slot.id)
    a_id = str(confirmed_a.id)

    _cancel(client, a_id)

    db.expire_all()
    a_db = db.get(Reservation, uuid.UUID(a_id))
    assert a_db.cancellation_reason == "user_cancelled"


def test_cancel_waitlisted_sets_cancellation_reason_user_cancelled(slot: RestaurantSlot, client: TestClient, db: Session):
    """Cancelling a waitlisted reservation also sets cancellation_reason = 'user_cancelled'."""
    _reserve(client, slot.id)  # fill confirmed seat
    r_b = _reserve(client, slot.id, allow_waitlist=True)
    b_id = r_b.json()["reservation"]["id"]

    _cancel(client, b_id)

    db.expire_all()
    b_db = db.get(Reservation, uuid.UUID(b_id))
    assert b_db.cancellation_reason == "user_cancelled"


def test_cancellation_reason_in_response_body(slot: RestaurantSlot, client: TestClient):
    """cancellation_reason = 'user_cancelled' is present in the cancel response."""
    r_a = _reserve(client, slot.id)
    a_id = r_a.json()["reservation"]["id"]

    resp = _cancel(client, a_id)
    assert resp.status_code == 200
    assert resp.json()["cancellation_reason"] == "user_cancelled"


# ---------------------------------------------------------------------------
# G. FIFO order
# ---------------------------------------------------------------------------

def test_fifo_promotes_oldest_waitlisted_first(slot: RestaurantSlot, client: TestClient, db: Session):
    """The waitlisted reservation with the earliest created_at is promoted first."""
    r_a = _reserve(client, slot.id)
    a_id = r_a.json()["reservation"]["id"]
    # B joins waitlist before C.
    r_b = _reserve(client, slot.id, allow_waitlist=True)
    r_c = _reserve(client, slot.id, allow_waitlist=True)
    b_id = r_b.json()["reservation"]["id"]
    c_id = r_c.json()["reservation"]["id"]

    _cancel(client, a_id)

    db.expire_all()
    b_db = db.get(Reservation, uuid.UUID(b_id))
    c_db = db.get(Reservation, uuid.UUID(c_id))
    assert b_db.status == "pending_confirmation", f"B (oldest) should be promoted, got {b_db.status}"
    assert c_db.status == "waitlisted", f"C (newer) should still wait, got {c_db.status}"


def test_fifo_second_cancel_promotes_next_oldest(slot: RestaurantSlot, client: TestClient, db: Session):
    """Two sequential cancels promote two distinct waitlisted entries in FIFO order."""
    # Seed two confirmed reservations.
    confirmed_a = _seed_confirmed(db, slot.id)
    confirmed_x = _seed_confirmed(db, slot.id)

    # Two waitlisted (B is older than C).
    r_b = _reserve(client, slot.id, allow_waitlist=True)
    r_c = _reserve(client, slot.id, allow_waitlist=True)
    b_id = r_b.json()["reservation"]["id"]
    c_id = r_c.json()["reservation"]["id"]

    # First cancel promotes B.
    _cancel(client, str(confirmed_a.id))
    db.expire_all()
    b_db = db.get(Reservation, uuid.UUID(b_id))
    assert b_db.status == "pending_confirmation"

    # Second cancel promotes C (B is no longer waitlisted).
    _cancel(client, str(confirmed_x.id))
    db.expire_all()
    c_db = db.get(Reservation, uuid.UUID(c_id))
    assert c_db.status == "pending_confirmation"


def test_cancel_waitlisted_no_promotion(slot: RestaurantSlot, client: TestClient, db: Session):
    """Cancelling a waitlisted reservation does NOT trigger any promotion."""
    r_a = _reserve(client, slot.id)
    a_id = r_a.json()["reservation"]["id"]
    r_b = _reserve(client, slot.id, allow_waitlist=True)
    b_id = r_b.json()["reservation"]["id"]

    # Cancel waitlisted B — A (pending) must not change.
    _cancel(client, b_id)

    db.expire_all()
    a_db = db.get(Reservation, uuid.UUID(a_id))
    assert a_db.status == "pending_confirmation"


# ---------------------------------------------------------------------------
# H. Idempotent cancel — no second promotion
# ---------------------------------------------------------------------------

def test_double_cancel_confirmed_no_second_promotion(slot: RestaurantSlot, client: TestClient, db: Session):
    """Second cancel of an already-cancelled confirmed reservation triggers no promotion."""
    confirmed_a = _seed_confirmed(db, slot.id)
    a_id = str(confirmed_a.id)

    r_b = _reserve(client, slot.id, allow_waitlist=True)
    r_c = _reserve(client, slot.id, allow_waitlist=True)
    b_id = r_b.json()["reservation"]["id"]
    c_id = r_c.json()["reservation"]["id"]

    # First cancel → B is promoted.
    _cancel(client, a_id)
    db.expire_all()
    b_db = db.get(Reservation, uuid.UUID(b_id))
    assert b_db.status == "pending_confirmation"

    # Second cancel of A (already cancelled) → C must remain waitlisted.
    resp2 = _cancel(client, a_id)
    assert resp2.status_code == 200
    db.expire_all()
    c_db = db.get(Reservation, uuid.UUID(c_id))
    assert c_db.status == "waitlisted"


def test_double_cancel_pending_no_second_promotion(slot: RestaurantSlot, client: TestClient, db: Session):
    """Second cancel of an already-cancelled pending_confirmation triggers no promotion."""
    r_a = _reserve(client, slot.id)
    a_id = r_a.json()["reservation"]["id"]

    r_b = _reserve(client, slot.id, allow_waitlist=True)
    r_c = _reserve(client, slot.id, allow_waitlist=True)
    b_id = r_b.json()["reservation"]["id"]
    c_id = r_c.json()["reservation"]["id"]

    # First cancel → B is promoted.
    _cancel(client, a_id)
    db.expire_all()
    b_db = db.get(Reservation, uuid.UUID(b_id))
    assert b_db.status == "pending_confirmation"

    # Second cancel of A → C must remain waitlisted.
    resp2 = _cancel(client, a_id)
    assert resp2.status_code == 200
    db.expire_all()
    c_db = db.get(Reservation, uuid.UUID(c_id))
    assert c_db.status == "waitlisted"


# ---------------------------------------------------------------------------
# I. DB invariants
# ---------------------------------------------------------------------------

def test_db_invariant_no_oversell_after_promotion(slot: RestaurantSlot, client: TestClient, db: Session):
    """After promotion, occupied_count (pending+confirmed) must not exceed capacity."""
    r_a = _reserve(client, slot.id)
    a_id = r_a.json()["reservation"]["id"]
    _reserve(client, slot.id, allow_waitlist=True)

    _cancel(client, a_id)

    db.expire_all()
    occupied = (
        db.query(Reservation)
        .filter(
            Reservation.slot_id == slot.id,
            Reservation.status.in_(["pending_confirmation", "confirmed"]),
        )
        .count()
    )
    assert occupied <= slot.capacity, f"Oversell: occupied={occupied} > capacity={slot.capacity}"


def test_db_invariant_cancelled_has_cancellation_reason_and_cancelled_at(slot: RestaurantSlot, client: TestClient, db: Session):
    """Every cancelled reservation from a user cancel has cancellation_reason and cancelled_at set."""
    r_a = _reserve(client, slot.id)
    a_id = r_a.json()["reservation"]["id"]
    _cancel(client, a_id)

    db.expire_all()
    a_db = db.get(Reservation, uuid.UUID(a_id))
    assert a_db.status == "cancelled"
    assert a_db.cancellation_reason == "user_cancelled"
    assert a_db.cancelled_at is not None


def test_db_invariant_promoted_has_promoted_from_waitlist_at(slot: RestaurantSlot, client: TestClient, db: Session):
    """Every promoted reservation has promoted_from_waitlist_at non-null."""
    r_a = _reserve(client, slot.id)
    a_id = r_a.json()["reservation"]["id"]
    r_b = _reserve(client, slot.id, allow_waitlist=True)
    b_id = r_b.json()["reservation"]["id"]

    _cancel(client, a_id)

    db.expire_all()
    b_db = db.get(Reservation, uuid.UUID(b_id))
    assert b_db.promoted_from_waitlist_at is not None
    assert b_db.status == "pending_confirmation"


def test_db_invariant_total_row_count_matches_after_promotion(slot: RestaurantSlot, client: TestClient, db: Session):
    """Promotion updates status in-place; it never inserts new rows."""
    r_a = _reserve(client, slot.id)
    a_id = r_a.json()["reservation"]["id"]
    r_b = _reserve(client, slot.id, allow_waitlist=True)

    before_count = db.query(Reservation).filter(Reservation.slot_id == slot.id).count()
    _cancel(client, a_id)
    db.expire_all()
    after_count = db.query(Reservation).filter(Reservation.slot_id == slot.id).count()

    assert after_count == before_count, (
        f"Phantom row detected: before={before_count}, after={after_count}"
    )
