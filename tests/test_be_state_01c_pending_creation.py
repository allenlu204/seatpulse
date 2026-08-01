"""
BE-STATE-01C focused tests: direct reservation creation produces pending_confirmation.

Covers:
 A. Direct member creation — status, expires_at, lifecycle nulls, envelope, token omission
 B. Direct guest creation — status, expires_at, lookup-token security, envelope
 C. Occupied capacity — pending counts as occupied, confirmed counts as occupied
 D. Duplicate-active — pending/confirmed/waitlisted block; cancelled does not
 E. Idempotency replay — returns same reservation; no duplicate row; same expires_at
 F. Time correctness — timezone-aware UTC, 30-minute window, no wall-clock flakiness
 G. Waitlist behavior — full pending slot → waitlisted; expires_at NULL on waitlisted
 H. Concurrency correctness — PostgreSQL row-lock prevents oversell under load
 I. DB invariant — no slot has occupied_count > capacity
"""
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import text
from sqlalchemy.orm import Session
from starlette.testclient import TestClient

from app.db import engine
from app.models.reservation import Reservation
from app.models.restaurant import Restaurant, RestaurantSlot
from app.models.user import User


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _register_and_login(client: TestClient, email: str | None = None) -> tuple[str, str]:
    email = email or f"pc_{uuid.uuid4().hex[:8]}@example.com"
    client.post("/auth/register", json={"email": email, "password": "validpass1"})
    resp = client.post("/auth/login", json={"email": email, "password": "validpass1"})
    return email, resp.json()["access_token"]


def _auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def _cleanup_user(email: str) -> None:
    with Session(engine) as db:
        db.query(User).filter(User.email == email.strip().casefold()).delete()
        db.commit()


def _make_slot(db: Session, capacity: int = 1, waitlist_capacity: int | None = None) -> tuple[RestaurantSlot, Restaurant]:
    now = datetime.now(timezone.utc)
    restaurant = Restaurant(name=f"pc_{uuid.uuid4().hex[:6]}")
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
    return slot, restaurant


def _drop_slot(db: Session, slot: RestaurantSlot, restaurant: Restaurant) -> None:
    db.query(Reservation).filter(Reservation.slot_id == slot.id).delete()
    db.delete(db.merge(slot))
    db.delete(db.merge(restaurant))
    db.commit()


def _occupied_count(db: Session, slot_id) -> int:
    return (
        db.query(Reservation)
        .filter(
            Reservation.slot_id == slot_id,
            Reservation.status.in_(["pending_confirmation", "confirmed"]),
        )
        .count()
    )


# ---------------------------------------------------------------------------
# A. Direct member creation
# ---------------------------------------------------------------------------

def test_member_create_status_is_pending_confirmation(client: TestClient, slot: RestaurantSlot):
    email, token = _register_and_login(client)
    try:
        resp = client.post("/me/reservations", json={"slot_id": str(slot.id)}, headers=_auth(token))
        assert resp.status_code == 201
        assert resp.json()["reservation"]["status"] == "pending_confirmation"
    finally:
        _cleanup_user(email)


def test_member_create_expires_at_is_non_null(client: TestClient, slot: RestaurantSlot):
    email, token = _register_and_login(client)
    try:
        resp = client.post("/me/reservations", json={"slot_id": str(slot.id)}, headers=_auth(token))
        assert resp.status_code == 201
        assert resp.json()["reservation"]["expires_at"] is not None
    finally:
        _cleanup_user(email)


def test_member_create_expires_at_is_30_minutes_from_now(client: TestClient, slot: RestaurantSlot):
    """expires_at must be creation_time + 30 minutes (±5s tolerance for test latency)."""
    email, token = _register_and_login(client)
    try:
        before = datetime.now(timezone.utc)
        resp = client.post("/me/reservations", json={"slot_id": str(slot.id)}, headers=_auth(token))
        after = datetime.now(timezone.utc)
        assert resp.status_code == 201

        raw = resp.json()["reservation"]["expires_at"]
        expires_at = datetime.fromisoformat(raw)
        assert expires_at.tzinfo is not None, "expires_at must be timezone-aware"

        expected_low = before + timedelta(minutes=30)
        expected_high = after + timedelta(minutes=30)
        assert expected_low <= expires_at <= expected_high, (
            f"expires_at {expires_at} not in [{expected_low}, {expected_high}]"
        )
    finally:
        _cleanup_user(email)


def test_member_create_confirmed_at_is_null(client: TestClient, slot: RestaurantSlot):
    email, token = _register_and_login(client)
    try:
        resp = client.post("/me/reservations", json={"slot_id": str(slot.id)}, headers=_auth(token))
        assert resp.status_code == 201
        assert resp.json()["reservation"]["confirmed_at"] is None
    finally:
        _cleanup_user(email)


def test_member_create_promoted_from_waitlist_at_is_null(client: TestClient, slot: RestaurantSlot):
    email, token = _register_and_login(client)
    try:
        resp = client.post("/me/reservations", json={"slot_id": str(slot.id)}, headers=_auth(token))
        assert resp.status_code == 201
        assert resp.json()["reservation"]["promoted_from_waitlist_at"] is None
    finally:
        _cleanup_user(email)


def test_member_create_cancellation_reason_is_null(client: TestClient, slot: RestaurantSlot):
    email, token = _register_and_login(client)
    try:
        resp = client.post("/me/reservations", json={"slot_id": str(slot.id)}, headers=_auth(token))
        assert resp.status_code == 201
        assert resp.json()["reservation"]["cancellation_reason"] is None
    finally:
        _cleanup_user(email)


def test_member_create_returns_envelope(client: TestClient, slot: RestaurantSlot):
    email, token = _register_and_login(client)
    try:
        resp = client.post("/me/reservations", json={"slot_id": str(slot.id)}, headers=_auth(token))
        assert resp.status_code == 201
        body = resp.json()
        assert "server_now" in body
        assert "reservation" in body
    finally:
        _cleanup_user(email)


def test_member_create_does_not_expose_public_lookup_token(client: TestClient, slot: RestaurantSlot):
    email, token = _register_and_login(client)
    try:
        resp = client.post("/me/reservations", json={"slot_id": str(slot.id)}, headers=_auth(token))
        assert resp.status_code == 201
        res = resp.json()["reservation"]
        assert "public_lookup_token" not in res
        assert "customer_id" not in res
        assert "idempotency_key" not in res
    finally:
        _cleanup_user(email)


# ---------------------------------------------------------------------------
# B. Direct guest creation
# ---------------------------------------------------------------------------

def test_guest_create_status_is_pending_confirmation(client: TestClient, slot: RestaurantSlot):
    resp = client.post(
        "/reservations",
        json={"slot_id": str(slot.id), "customer_id": str(uuid.uuid4())},
    )
    assert resp.status_code == 201
    assert resp.json()["reservation"]["status"] == "pending_confirmation"


def test_guest_create_expires_at_is_non_null(client: TestClient, slot: RestaurantSlot):
    resp = client.post(
        "/reservations",
        json={"slot_id": str(slot.id), "customer_id": str(uuid.uuid4())},
    )
    assert resp.status_code == 201
    assert resp.json()["reservation"]["expires_at"] is not None


def test_guest_create_expires_at_is_30_minutes_from_now(client: TestClient, slot: RestaurantSlot):
    before = datetime.now(timezone.utc)
    resp = client.post(
        "/reservations",
        json={"slot_id": str(slot.id), "customer_id": str(uuid.uuid4())},
    )
    after = datetime.now(timezone.utc)
    assert resp.status_code == 201

    raw = resp.json()["reservation"]["expires_at"]
    expires_at = datetime.fromisoformat(raw)
    assert expires_at.tzinfo is not None

    expected_low = before + timedelta(minutes=30)
    expected_high = after + timedelta(minutes=30)
    assert expected_low <= expires_at <= expected_high


def test_guest_create_exposes_public_lookup_token(client: TestClient, slot: RestaurantSlot):
    resp = client.post(
        "/reservations",
        json={"slot_id": str(slot.id), "customer_id": str(uuid.uuid4())},
    )
    assert resp.status_code == 201
    res = resp.json()["reservation"]
    assert "public_lookup_token" in res
    assert isinstance(res["public_lookup_token"], str)
    assert len(res["public_lookup_token"]) > 0


def test_guest_create_returns_envelope(client: TestClient, slot: RestaurantSlot):
    resp = client.post(
        "/reservations",
        json={"slot_id": str(slot.id), "customer_id": str(uuid.uuid4())},
    )
    assert resp.status_code == 201
    body = resp.json()
    assert "server_now" in body
    assert "reservation" in body


# ---------------------------------------------------------------------------
# C. Occupied capacity
# ---------------------------------------------------------------------------

def test_pending_occupies_capacity_slot_full(client: TestClient, db: Session):
    """A pending reservation fills a capacity-1 slot; a second customer without waitlist gets 409."""
    slot, restaurant = _make_slot(db, capacity=1)
    try:
        r1 = client.post(
            "/reservations",
            json={"slot_id": str(slot.id), "customer_id": str(uuid.uuid4())},
        )
        assert r1.status_code == 201
        assert r1.json()["reservation"]["status"] == "pending_confirmation"

        r2 = client.post(
            "/reservations",
            json={"slot_id": str(slot.id), "customer_id": str(uuid.uuid4())},
        )
        assert r2.status_code == 409
        assert r2.json()["detail"] == "slot_full"
    finally:
        _drop_slot(db, slot, restaurant)


def test_pending_occupies_capacity_second_joins_waitlist(client: TestClient, db: Session):
    """A pending reservation fills a capacity-1 slot; second customer with allow_waitlist gets waitlisted."""
    slot, restaurant = _make_slot(db, capacity=1)
    try:
        r1 = client.post(
            "/reservations",
            json={"slot_id": str(slot.id), "customer_id": str(uuid.uuid4())},
        )
        assert r1.status_code == 201
        assert r1.json()["reservation"]["status"] == "pending_confirmation"

        r2 = client.post(
            "/reservations",
            json={"slot_id": str(slot.id), "customer_id": str(uuid.uuid4()), "allow_waitlist": True},
        )
        assert r2.status_code == 201
        assert r2.json()["reservation"]["status"] == "waitlisted"
    finally:
        _drop_slot(db, slot, restaurant)


def test_confirmed_still_occupies_capacity(client: TestClient, db: Session):
    """A pre-existing confirmed row (seeded directly) still occupies capacity."""
    slot, restaurant = _make_slot(db, capacity=1)
    confirmed = Reservation(
        slot_id=slot.id,
        customer_id=uuid.uuid4(),
        status="confirmed",
    )
    db.add(confirmed)
    db.commit()
    try:
        r = client.post(
            "/reservations",
            json={"slot_id": str(slot.id), "customer_id": str(uuid.uuid4())},
        )
        assert r.status_code == 409
        assert r.json()["detail"] == "slot_full"
    finally:
        db.query(Reservation).filter(Reservation.id == confirmed.id).delete()
        db.commit()
        _drop_slot(db, slot, restaurant)


def test_confirmed_plus_pending_cannot_exceed_capacity(client: TestClient, db: Session):
    """pending + confirmed must never exceed capacity; capacity-2 slot with 1 confirmed allows 1 more pending."""
    slot, restaurant = _make_slot(db, capacity=2)
    confirmed = Reservation(
        slot_id=slot.id,
        customer_id=uuid.uuid4(),
        status="confirmed",
    )
    db.add(confirmed)
    db.commit()
    try:
        # One capacity unit occupied by confirmed; one more pending should succeed.
        r1 = client.post(
            "/reservations",
            json={"slot_id": str(slot.id), "customer_id": str(uuid.uuid4())},
        )
        assert r1.status_code == 201
        assert r1.json()["reservation"]["status"] == "pending_confirmation"

        db.expire_all()
        occ = _occupied_count(db, slot.id)
        assert occ == 2, f"Expected occupied=2 (1 confirmed + 1 pending), got {occ}"

        # Third customer cannot book — slot full.
        r2 = client.post(
            "/reservations",
            json={"slot_id": str(slot.id), "customer_id": str(uuid.uuid4())},
        )
        assert r2.status_code == 409
        assert r2.json()["detail"] == "slot_full"
    finally:
        db.query(Reservation).filter(Reservation.id == confirmed.id).delete()
        db.commit()
        _drop_slot(db, slot, restaurant)


def test_waitlisted_does_not_occupy_capacity(client: TestClient, db: Session):
    """Waitlisted rows must not count toward the occupied total."""
    slot, restaurant = _make_slot(db, capacity=1)
    try:
        r1 = client.post(
            "/reservations",
            json={"slot_id": str(slot.id), "customer_id": str(uuid.uuid4())},
        )
        assert r1.status_code == 201
        assert r1.json()["reservation"]["status"] == "pending_confirmation"

        r2 = client.post(
            "/reservations",
            json={"slot_id": str(slot.id), "customer_id": str(uuid.uuid4()), "allow_waitlist": True},
        )
        assert r2.status_code == 201
        assert r2.json()["reservation"]["status"] == "waitlisted"

        db.expire_all()
        occ = _occupied_count(db, slot.id)
        assert occ == 1, f"Waitlisted must not increment occupied count; got {occ}"
    finally:
        _drop_slot(db, slot, restaurant)


# ---------------------------------------------------------------------------
# D. Duplicate-active check
# ---------------------------------------------------------------------------

def test_pending_blocks_second_request_same_customer(client: TestClient, db: Session):
    """An existing pending_confirmation blocks a new request from the same customer."""
    slot, restaurant = _make_slot(db, capacity=5)
    customer = str(uuid.uuid4())
    try:
        r1 = client.post("/reservations", json={"slot_id": str(slot.id), "customer_id": customer})
        assert r1.status_code == 201
        assert r1.json()["reservation"]["status"] == "pending_confirmation"

        r2 = client.post("/reservations", json={"slot_id": str(slot.id), "customer_id": customer})
        assert r2.status_code == 409
        assert r2.json()["detail"] == "duplicate_active_reservation"
    finally:
        _drop_slot(db, slot, restaurant)


def test_confirmed_blocks_second_request_same_customer(client: TestClient, db: Session):
    """A pre-existing confirmed reservation blocks a new request from the same customer."""
    slot, restaurant = _make_slot(db, capacity=5)
    customer_id = uuid.uuid4()
    confirmed = Reservation(
        slot_id=slot.id,
        customer_id=customer_id,
        status="confirmed",
    )
    db.add(confirmed)
    db.commit()
    try:
        r = client.post(
            "/reservations",
            json={"slot_id": str(slot.id), "customer_id": str(customer_id)},
        )
        assert r.status_code == 409
        assert r.json()["detail"] == "duplicate_active_reservation"
    finally:
        db.query(Reservation).filter(Reservation.id == confirmed.id).delete()
        db.commit()
        _drop_slot(db, slot, restaurant)


def test_waitlisted_blocks_second_request_same_customer(client: TestClient, db: Session):
    """An existing waitlisted reservation blocks a new request from the same customer."""
    slot, restaurant = _make_slot(db, capacity=1)
    other = str(uuid.uuid4())
    customer = str(uuid.uuid4())
    try:
        # Fill slot so customer must waitlist
        client.post("/reservations", json={"slot_id": str(slot.id), "customer_id": other})

        r1 = client.post(
            "/reservations",
            json={"slot_id": str(slot.id), "customer_id": customer, "allow_waitlist": True},
        )
        assert r1.status_code == 201
        assert r1.json()["reservation"]["status"] == "waitlisted"

        r2 = client.post(
            "/reservations",
            json={"slot_id": str(slot.id), "customer_id": customer, "allow_waitlist": True},
        )
        assert r2.status_code == 409
        assert r2.json()["detail"] == "duplicate_active_reservation"
    finally:
        _drop_slot(db, slot, restaurant)


def test_cancelled_does_not_block_new_request(client: TestClient, db: Session):
    """A cancelled reservation must not prevent the same customer from booking again."""
    slot, restaurant = _make_slot(db, capacity=5)
    customer = str(uuid.uuid4())
    try:
        r1 = client.post("/reservations", json={"slot_id": str(slot.id), "customer_id": customer})
        assert r1.status_code == 201

        # Cancel via legacy endpoint
        rid = r1.json()["reservation"]["id"]
        cancel = client.post(f"/reservations/{rid}/cancel")
        assert cancel.status_code == 200

        r2 = client.post("/reservations", json={"slot_id": str(slot.id), "customer_id": customer})
        assert r2.status_code == 201
        assert r2.json()["reservation"]["status"] == "pending_confirmation"
    finally:
        _drop_slot(db, slot, restaurant)


# ---------------------------------------------------------------------------
# E. Idempotency replay
# ---------------------------------------------------------------------------

def test_idempotency_replay_returns_same_reservation(client: TestClient, db: Session):
    slot, restaurant = _make_slot(db, capacity=1)
    customer = str(uuid.uuid4())
    key = str(uuid.uuid4())
    payload = {"slot_id": str(slot.id), "customer_id": customer, "idempotency_key": key}
    try:
        r1 = client.post("/reservations", json=payload)
        assert r1.status_code == 201
        assert r1.json()["reservation"]["status"] == "pending_confirmation"

        r2 = client.post("/reservations", json=payload)
        assert r2.status_code == 200
        assert r2.json()["reservation"]["id"] == r1.json()["reservation"]["id"]
        assert r2.json()["reservation"]["status"] == "pending_confirmation"
    finally:
        _drop_slot(db, slot, restaurant)


def test_idempotency_replay_same_expires_at(client: TestClient, db: Session):
    slot, restaurant = _make_slot(db, capacity=1)
    customer = str(uuid.uuid4())
    key = str(uuid.uuid4())
    payload = {"slot_id": str(slot.id), "customer_id": customer, "idempotency_key": key}
    try:
        r1 = client.post("/reservations", json=payload)
        assert r1.status_code == 201

        r2 = client.post("/reservations", json=payload)
        assert r2.status_code == 200

        assert r2.json()["reservation"]["expires_at"] == r1.json()["reservation"]["expires_at"]
    finally:
        _drop_slot(db, slot, restaurant)


def test_idempotency_replay_no_duplicate_row(client: TestClient, db: Session):
    slot, restaurant = _make_slot(db, capacity=1)
    customer_id = uuid.uuid4()
    key = str(uuid.uuid4())
    payload = {"slot_id": str(slot.id), "customer_id": str(customer_id), "idempotency_key": key}
    try:
        r1 = client.post("/reservations", json=payload)
        assert r1.status_code == 201

        client.post("/reservations", json=payload)

        with Session(engine) as check_db:
            count = (
                check_db.query(Reservation)
                .filter(
                    Reservation.customer_id == customer_id,
                    Reservation.slot_id == slot.id,
                )
                .count()
            )
        assert count == 1, f"Idempotency replay must not insert a duplicate row; found {count} rows"
    finally:
        _drop_slot(db, slot, restaurant)


def test_idempotency_replay_before_slot_full(client: TestClient, db: Session):
    """Replay must succeed even when the original pending now occupies the last capacity unit."""
    slot, restaurant = _make_slot(db, capacity=1)
    customer = str(uuid.uuid4())
    key = str(uuid.uuid4())
    payload = {"slot_id": str(slot.id), "customer_id": customer, "idempotency_key": key}
    try:
        r1 = client.post("/reservations", json=payload)
        assert r1.status_code == 201
        assert r1.json()["reservation"]["status"] == "pending_confirmation"

        # Slot is now full (pending occupies the 1 unit).
        # Replay must still return 200 with the original reservation.
        r2 = client.post("/reservations", json=payload)
        assert r2.status_code == 200
        assert r2.json()["reservation"]["id"] == r1.json()["reservation"]["id"]
    finally:
        _drop_slot(db, slot, restaurant)


def test_idempotency_replay_same_guest_token(client: TestClient, db: Session):
    slot, restaurant = _make_slot(db, capacity=1)
    customer = str(uuid.uuid4())
    key = str(uuid.uuid4())
    payload = {"slot_id": str(slot.id), "customer_id": customer, "idempotency_key": key}
    try:
        r1 = client.post("/reservations", json=payload)
        assert r1.status_code == 201
        token1 = r1.json()["reservation"]["public_lookup_token"]

        r2 = client.post("/reservations", json=payload)
        assert r2.status_code == 200
        token2 = r2.json()["reservation"]["public_lookup_token"]

        assert token1 == token2
    finally:
        _drop_slot(db, slot, restaurant)


# ---------------------------------------------------------------------------
# F. Time correctness
# ---------------------------------------------------------------------------

def test_expires_at_is_timezone_aware(client: TestClient, slot: RestaurantSlot):
    resp = client.post(
        "/reservations",
        json={"slot_id": str(slot.id), "customer_id": str(uuid.uuid4())},
    )
    assert resp.status_code == 201
    raw = resp.json()["reservation"]["expires_at"]
    dt = datetime.fromisoformat(raw)
    assert dt.tzinfo is not None, f"expires_at is naive: {raw}"
    assert dt.utcoffset().total_seconds() == 0, f"expires_at is not UTC: {raw}"


def test_creation_timestamp_is_timezone_aware(client: TestClient, slot: RestaurantSlot):
    resp = client.post(
        "/reservations",
        json={"slot_id": str(slot.id), "customer_id": str(uuid.uuid4())},
    )
    assert resp.status_code == 201
    raw = resp.json()["reservation"]["created_at"]
    dt = datetime.fromisoformat(raw)
    assert dt.tzinfo is not None, f"created_at is naive: {raw}"


def test_expires_at_duration_is_30_minutes(client: TestClient, slot: RestaurantSlot):
    before = datetime.now(timezone.utc)
    resp = client.post(
        "/reservations",
        json={"slot_id": str(slot.id), "customer_id": str(uuid.uuid4())},
    )
    after = datetime.now(timezone.utc)
    assert resp.status_code == 201

    res = resp.json()["reservation"]
    created_at = datetime.fromisoformat(res["created_at"])
    expires_at = datetime.fromisoformat(res["expires_at"])

    # expires_at = creation_time + 30min; creation_time ~ created_at (server_default)
    delta = expires_at - created_at
    assert timedelta(minutes=29, seconds=55) <= delta <= timedelta(minutes=30, seconds=5), (
        f"Expected ~30 minutes, got {delta}"
    )


# ---------------------------------------------------------------------------
# G. Waitlist behavior
# ---------------------------------------------------------------------------

def test_waitlisted_expires_at_is_null(client: TestClient, db: Session):
    """Waitlisted reservations must not receive a 30-minute expires_at."""
    slot, restaurant = _make_slot(db, capacity=1)
    try:
        # Fill the slot
        client.post(
            "/reservations",
            json={"slot_id": str(slot.id), "customer_id": str(uuid.uuid4())},
        )
        r = client.post(
            "/reservations",
            json={"slot_id": str(slot.id), "customer_id": str(uuid.uuid4()), "allow_waitlist": True},
        )
        assert r.status_code == 201
        assert r.json()["reservation"]["status"] == "waitlisted"
        assert r.json()["reservation"]["expires_at"] is None
    finally:
        _drop_slot(db, slot, restaurant)


def test_full_slot_with_waitlist_requested_creates_waitlisted(client: TestClient, db: Session):
    """Full pending slot → allow_waitlist=True → waitlisted."""
    slot, restaurant = _make_slot(db, capacity=1)
    try:
        r1 = client.post(
            "/reservations",
            json={"slot_id": str(slot.id), "customer_id": str(uuid.uuid4())},
        )
        assert r1.status_code == 201
        assert r1.json()["reservation"]["status"] == "pending_confirmation"

        r2 = client.post(
            "/reservations",
            json={"slot_id": str(slot.id), "customer_id": str(uuid.uuid4()), "allow_waitlist": True},
        )
        assert r2.status_code == 201
        assert r2.json()["reservation"]["status"] == "waitlisted"
    finally:
        _drop_slot(db, slot, restaurant)


def test_full_slot_without_waitlist_returns_slot_full(client: TestClient, db: Session):
    """Full pending slot → allow_waitlist=False → 409 slot_full."""
    slot, restaurant = _make_slot(db, capacity=1)
    try:
        r1 = client.post(
            "/reservations",
            json={"slot_id": str(slot.id), "customer_id": str(uuid.uuid4())},
        )
        assert r1.status_code == 201

        r2 = client.post(
            "/reservations",
            json={"slot_id": str(slot.id), "customer_id": str(uuid.uuid4())},
        )
        assert r2.status_code == 409
        assert r2.json()["detail"] == "slot_full"
    finally:
        _drop_slot(db, slot, restaurant)


# ---------------------------------------------------------------------------
# H. Concurrency correctness
# ---------------------------------------------------------------------------

def test_concurrent_creates_capacity_1_only_one_pending(client: TestClient, db: Session):
    """
    N workers simultaneously request a capacity-1 slot without allow_waitlist.
    Exactly 1 must succeed (pending_confirmation).
    All others must receive slot_full (409) or duplicate_active (409).
    No two occupied reservations may exist.
    No 500 responses.
    """
    N = 8
    slot, restaurant = _make_slot(db, capacity=1)
    customer_ids = [str(uuid.uuid4()) for _ in range(N)]

    def do_create(customer_id: str):
        return client.post(
            "/reservations",
            json={"slot_id": str(slot.id), "customer_id": customer_id},
        )

    try:
        with ThreadPoolExecutor(max_workers=N) as pool:
            futures = [pool.submit(do_create, cid) for cid in customer_ids]
            results = [f.result() for f in futures]

        codes = [r.status_code for r in results]
        unexpected = [c for c in codes if c not in (201, 409)]
        assert not unexpected, f"Unexpected status codes: {unexpected}"

        successes = codes.count(201)
        assert successes == 1, f"Expected exactly 1 success, got {successes}"

        with Session(engine) as check_db:
            occ = (
                check_db.query(Reservation)
                .filter(
                    Reservation.slot_id == slot.id,
                    Reservation.status.in_(["pending_confirmation", "confirmed"]),
                )
                .count()
            )
        assert occ == 1, f"Expected exactly 1 occupied reservation, found {occ}"
    finally:
        _drop_slot(db, slot, restaurant)


def test_concurrent_creates_capacity_3_exact_occupancy(client: TestClient, db: Session):
    """
    8 workers simultaneously request a capacity-3 slot with allow_waitlist=True.
    Exactly 3 must be pending/confirmed; exactly 5 waitlisted.
    occupied_count must not exceed 3.
    """
    N = 8
    CAPACITY = 3
    slot, restaurant = _make_slot(db, capacity=CAPACITY, waitlist_capacity=N - CAPACITY)
    customer_ids = [str(uuid.uuid4()) for _ in range(N)]

    def do_create(customer_id: str):
        return client.post(
            "/reservations",
            json={"slot_id": str(slot.id), "customer_id": customer_id, "allow_waitlist": True},
        )

    try:
        with ThreadPoolExecutor(max_workers=N) as pool:
            futures = [pool.submit(do_create, cid) for cid in customer_ids]
            results = [f.result() for f in futures]

        codes = [r.status_code for r in results]
        assert not [c for c in codes if c == 500], f"Got 500s: {codes}"
        assert all(c in (201, 409) for c in codes), f"Uncontrolled codes: {codes}"

        with Session(engine) as check_db:
            occ = (
                check_db.query(Reservation)
                .filter(
                    Reservation.slot_id == slot.id,
                    Reservation.status.in_(["pending_confirmation", "confirmed"]),
                )
                .count()
            )
            wl = (
                check_db.query(Reservation)
                .filter(Reservation.slot_id == slot.id, Reservation.status == "waitlisted")
                .count()
            )

        assert occ <= CAPACITY, f"Occupied {occ} exceeds capacity {CAPACITY}"
        assert occ + wl == N, f"Total active {occ + wl} != {N}"
    finally:
        _drop_slot(db, slot, restaurant)


# ---------------------------------------------------------------------------
# I. Database invariant
# ---------------------------------------------------------------------------

def test_db_occupied_invariant_returns_zero_rows(client: TestClient, slot: RestaurantSlot):
    """
    No slot may have more pending_confirmation + confirmed rows than its capacity.

    Query targets local test DB only. Any returned row is a blocker.
    """
    # Create some reservations to ensure the invariant is non-trivially tested.
    customer_1 = str(uuid.uuid4())
    customer_2 = str(uuid.uuid4())
    r1 = client.post("/reservations", json={"slot_id": str(slot.id), "customer_id": customer_1})
    assert r1.status_code == 201

    r2 = client.post(
        "/reservations",
        json={"slot_id": str(slot.id), "customer_id": customer_2, "allow_waitlist": True},
    )
    assert r2.status_code == 201

    with Session(engine) as check_db:
        violating_slots = check_db.execute(
            text("""
                SELECT
                    rs.id        AS slot_id,
                    rs.capacity,
                    COUNT(r.id) FILTER (
                        WHERE r.status IN ('pending_confirmation', 'confirmed')
                    ) AS occupied_count
                FROM restaurant_slots rs
                LEFT JOIN reservations r
                    ON r.slot_id = rs.id
                GROUP BY rs.id, rs.capacity
                HAVING COUNT(r.id) FILTER (
                    WHERE r.status IN ('pending_confirmation', 'confirmed')
                ) > rs.capacity
            """)
        ).fetchall()

    assert violating_slots == [], (
        f"DB invariant violated — slots with occupied_count > capacity: {violating_slots}"
    )
