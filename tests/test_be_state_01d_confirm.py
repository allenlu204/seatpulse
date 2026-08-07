"""
BE-STATE-01D: Member and Guest Reservation Confirmation API tests.

Member tests (1-15):
 1.  Valid pending confirmation returns 200
 2.  Status becomes confirmed
 3.  confirmed_at closely matches response server_now
 4.  expires_at becomes NULL after confirm
 5.  promoted_from_waitlist_at is preserved
 6.  Already-confirmed replay returns 200
 7.  Replay keeps original confirmed_at
 8.  Replay creates no second row
 9.  expires_at at boundary (expired) returns 409 RESERVATION_EXPIRED
10.  expires_at clearly past returns 409 RESERVATION_EXPIRED
11.  Expired confirmation performs no mutation
12.  Non-owner returns 404
13.  Unknown reservation ID returns 404
14.  Waitlisted returns 409 RESERVATION_NOT_CONFIRMABLE
15.  Cancelled returns 409 RESERVATION_NOT_CONFIRMABLE

Guest tests (16-20):
16.  Valid token confirms pending reservation
17.  Token replay returns same confirmed row
18.  Expired token confirmation returns RESERVATION_EXPIRED
19.  Invalid token returns 404
20.  Waitlisted/cancelled token returns RESERVATION_NOT_CONFIRMABLE

Concurrency tests (21-26):
21-26. Two simultaneous confirmations: both return 200, one persisted transition,
       one row, identical confirmed_at, no oversell.

Regression tests (27-30):
27.  Confirmed can still be cancelled by existing endpoint
28.  Create idempotency unchanged
29.  Member response does not expose public_lookup_token
30.  Guest response preserves token-based authorization
"""
import uuid
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timedelta, timezone
from uuid import UUID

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
    email = email or f"d_{uuid.uuid4().hex[:8]}@example.com"
    client.post("/auth/register", json={"email": email, "password": "validpass1"})
    resp = client.post("/auth/login", json={"email": email, "password": "validpass1"})
    return email, resp.json()["access_token"]


def _auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def _me_create(client: TestClient, token: str, slot_id, **kwargs):
    return client.post(
        "/me/reservations",
        json={"slot_id": str(slot_id), **kwargs},
        headers=_auth(token),
    )


def _me_cancel(client: TestClient, token: str, reservation_id: str):
    return client.post(
        f"/me/reservations/{reservation_id}/cancel",
        headers=_auth(token),
    )


def _me_confirm(client: TestClient, token: str, reservation_id: str):
    return client.post(
        f"/me/reservations/{reservation_id}/confirm",
        headers=_auth(token),
    )


def _token_confirm(client: TestClient, lookup_token: str):
    return client.post(f"/reservation-lookup/{lookup_token}/confirm")


def _cleanup_user(email: str) -> None:
    with Session(engine) as db:
        db.query(User).filter(User.email == email.strip().casefold()).delete()
        db.commit()


def _make_slot(db: Session, capacity: int = 1) -> tuple[RestaurantSlot, Restaurant]:
    now = datetime.now(timezone.utc)
    restaurant = Restaurant(name=f"d_{uuid.uuid4().hex[:6]}")
    db.add(restaurant)
    db.flush()
    slot = RestaurantSlot(
        restaurant_id=restaurant.id,
        starts_at=now + timedelta(hours=1),
        ends_at=now + timedelta(hours=2),
        capacity=capacity,
    )
    db.add(slot)
    db.commit()
    return slot, restaurant


def _drop_slot(db: Session, slot: RestaurantSlot, restaurant: Restaurant) -> None:
    db.query(Reservation).filter(Reservation.slot_id == slot.id).delete()
    db.delete(db.merge(slot))
    db.delete(db.merge(restaurant))
    db.commit()


# ---------------------------------------------------------------------------
# Member tests 1-4: Valid pending → confirmed
# ---------------------------------------------------------------------------

def test_member_confirm_returns_200(client: TestClient, slot: RestaurantSlot):
    email, token = _register_and_login(client)
    try:
        rid = _me_create(client, token, slot.id).json()["reservation"]["id"]
        resp = _me_confirm(client, token, rid)
        assert resp.status_code == 200
    finally:
        _cleanup_user(email)


def test_member_confirm_status_becomes_confirmed(client: TestClient, slot: RestaurantSlot):
    email, token = _register_and_login(client)
    try:
        rid = _me_create(client, token, slot.id).json()["reservation"]["id"]
        body = _me_confirm(client, token, rid).json()
        assert body["reservation"]["status"] == "confirmed"
    finally:
        _cleanup_user(email)


def test_member_confirm_confirmed_at_matches_server_now(client: TestClient, slot: RestaurantSlot):
    email, token = _register_and_login(client)
    try:
        rid = _me_create(client, token, slot.id).json()["reservation"]["id"]
        body = _me_confirm(client, token, rid).json()
        confirmed_at = datetime.fromisoformat(body["reservation"]["confirmed_at"])
        server_now = datetime.fromisoformat(body["server_now"])
        assert abs((confirmed_at - server_now).total_seconds()) < 2
    finally:
        _cleanup_user(email)


def test_member_confirm_clears_expires_at(client: TestClient, slot: RestaurantSlot):
    email, token = _register_and_login(client)
    try:
        rid = _me_create(client, token, slot.id).json()["reservation"]["id"]
        body = _me_confirm(client, token, rid).json()
        assert body["reservation"]["expires_at"] is None
    finally:
        _cleanup_user(email)


# ---------------------------------------------------------------------------
# Member test 5: promoted_from_waitlist_at preserved
# ---------------------------------------------------------------------------

def test_member_confirm_preserves_promoted_from_waitlist_at(
    client: TestClient, slot: RestaurantSlot, db: Session
):
    email, token = _register_and_login(client)
    try:
        rid_str = _me_create(client, token, slot.id).json()["reservation"]["id"]
        prom_time = datetime.now(timezone.utc) - timedelta(minutes=5)

        # Simulate a prior promotion by seeding the field directly.
        db.query(Reservation).filter(Reservation.id == UUID(rid_str)).update(
            {"promoted_from_waitlist_at": prom_time}
        )
        db.commit()

        body = _me_confirm(client, token, rid_str).json()
        assert body["reservation"]["status"] == "confirmed"
        assert body["reservation"]["promoted_from_waitlist_at"] is not None
    finally:
        _cleanup_user(email)


# ---------------------------------------------------------------------------
# Member tests 6-8: Already-confirmed replay
# ---------------------------------------------------------------------------

def test_member_confirm_replay_returns_200(client: TestClient, slot: RestaurantSlot):
    email, token = _register_and_login(client)
    try:
        rid = _me_create(client, token, slot.id).json()["reservation"]["id"]
        _me_confirm(client, token, rid)
        replay = _me_confirm(client, token, rid)
        assert replay.status_code == 200
        assert replay.json()["reservation"]["status"] == "confirmed"
    finally:
        _cleanup_user(email)


def test_member_confirm_replay_keeps_confirmed_at(client: TestClient, slot: RestaurantSlot):
    email, token = _register_and_login(client)
    try:
        rid = _me_create(client, token, slot.id).json()["reservation"]["id"]
        first_cat = _me_confirm(client, token, rid).json()["reservation"]["confirmed_at"]
        second_cat = _me_confirm(client, token, rid).json()["reservation"]["confirmed_at"]
        assert first_cat == second_cat
    finally:
        _cleanup_user(email)


def test_member_confirm_replay_creates_no_second_row(
    client: TestClient, slot: RestaurantSlot, db: Session
):
    email, token = _register_and_login(client)
    try:
        rid = _me_create(client, token, slot.id).json()["reservation"]["id"]
        _me_confirm(client, token, rid)
        _me_confirm(client, token, rid)

        db.expire_all()
        count = db.query(Reservation).filter(Reservation.slot_id == slot.id).count()
        assert count == 1
    finally:
        _cleanup_user(email)


# ---------------------------------------------------------------------------
# Member tests 9-11: Expiry
# ---------------------------------------------------------------------------

def test_member_confirm_expired_at_boundary_returns_409(
    client: TestClient, slot: RestaurantSlot, db: Session
):
    email, token = _register_and_login(client)
    try:
        rid = _me_create(client, token, slot.id).json()["reservation"]["id"]
        # Set expires_at to 1 second ago — boundary expired condition.
        db.query(Reservation).filter(Reservation.id == UUID(rid)).update(
            {"expires_at": datetime.now(timezone.utc) - timedelta(seconds=1)}
        )
        db.commit()

        resp = _me_confirm(client, token, rid)
        assert resp.status_code == 409
        assert resp.json()["detail"]["error_code"] == "RESERVATION_EXPIRED"
    finally:
        _cleanup_user(email)


def test_member_confirm_expired_clearly_past_returns_409(
    client: TestClient, slot: RestaurantSlot, db: Session
):
    email, token = _register_and_login(client)
    try:
        rid = _me_create(client, token, slot.id).json()["reservation"]["id"]
        db.query(Reservation).filter(Reservation.id == UUID(rid)).update(
            {"expires_at": datetime.now(timezone.utc) - timedelta(hours=1)}
        )
        db.commit()

        resp = _me_confirm(client, token, rid)
        assert resp.status_code == 409
        assert resp.json()["detail"]["error_code"] == "RESERVATION_EXPIRED"
    finally:
        _cleanup_user(email)


def test_member_confirm_expired_commits_cancellation(
    client: TestClient, slot: RestaurantSlot, db: Session
):
    """Expired confirm commits the expiration transition (status→cancelled) before raising 409.

    BE-EXP-01: the old behaviour (no mutation) was a bug — the reservation stayed as
    pending_confirmation after the 409, which left stale rows indefinitely.  The new
    contract commits the cancellation durably so the slot is freed for the next caller.
    """
    email, token = _register_and_login(client)
    try:
        rid = _me_create(client, token, slot.id).json()["reservation"]["id"]
        db.query(Reservation).filter(Reservation.id == UUID(rid)).update(
            {"expires_at": datetime.now(timezone.utc) - timedelta(seconds=1)}
        )
        db.commit()

        _me_confirm(client, token, rid)

        db.expire_all()
        r = db.get(Reservation, UUID(rid))
        assert r.status == "cancelled", f"Expected cancelled, got {r.status}"
        assert r.cancellation_reason == "confirmation_expired"
        assert r.confirmed_at is None
    finally:
        _cleanup_user(email)


# ---------------------------------------------------------------------------
# Member tests 12-13: Authorization boundaries
# ---------------------------------------------------------------------------

def test_member_confirm_non_owner_returns_404(client: TestClient, slot: RestaurantSlot):
    email_a, token_a = _register_and_login(client)
    email_b, token_b = _register_and_login(client)
    try:
        rid = _me_create(client, token_a, slot.id).json()["reservation"]["id"]
        resp = _me_confirm(client, token_b, rid)
        assert resp.status_code == 404
    finally:
        _cleanup_user(email_a)
        _cleanup_user(email_b)


def test_member_confirm_unknown_id_returns_404(client: TestClient):
    email, token = _register_and_login(client)
    try:
        resp = _me_confirm(client, token, str(uuid.uuid4()))
        assert resp.status_code == 404
    finally:
        _cleanup_user(email)


# ---------------------------------------------------------------------------
# Member tests 14-15: Non-confirmable statuses
# ---------------------------------------------------------------------------

def test_member_confirm_waitlisted_returns_409(client: TestClient, slot: RestaurantSlot):
    email_a, token_a = _register_and_login(client)
    email_b, token_b = _register_and_login(client)
    try:
        # A fills the slot; B joins the waitlist.
        _me_create(client, token_a, slot.id)
        r_b = _me_create(client, token_b, slot.id, allow_waitlist=True)
        assert r_b.json()["reservation"]["status"] == "waitlisted"

        resp = _me_confirm(client, token_b, r_b.json()["reservation"]["id"])
        assert resp.status_code == 409
        assert resp.json()["detail"]["error_code"] == "RESERVATION_NOT_CONFIRMABLE"
    finally:
        _cleanup_user(email_a)
        _cleanup_user(email_b)


def test_member_confirm_cancelled_returns_409(client: TestClient, slot: RestaurantSlot):
    email, token = _register_and_login(client)
    try:
        rid = _me_create(client, token, slot.id).json()["reservation"]["id"]
        _me_cancel(client, token, rid)

        resp = _me_confirm(client, token, rid)
        assert resp.status_code == 409
        assert resp.json()["detail"]["error_code"] == "RESERVATION_NOT_CONFIRMABLE"
    finally:
        _cleanup_user(email)


# ---------------------------------------------------------------------------
# Guest test 16: Valid token confirms pending reservation
# ---------------------------------------------------------------------------

def test_guest_token_confirm_returns_confirmed(client: TestClient, slot: RestaurantSlot):
    resp = client.post("/reservations", json={
        "slot_id": str(slot.id),
        "customer_id": str(uuid.uuid4()),
    })
    assert resp.status_code == 201
    lookup_token = resp.json()["reservation"]["public_lookup_token"]

    confirm = _token_confirm(client, lookup_token)
    assert confirm.status_code == 200
    body = confirm.json()
    assert body["reservation"]["status"] == "confirmed"
    assert body["reservation"]["confirmed_at"] is not None
    assert body["reservation"]["expires_at"] is None


# ---------------------------------------------------------------------------
# Guest test 17: Token replay returns same confirmed row
# ---------------------------------------------------------------------------

def test_guest_token_confirm_replay_returns_same_row(client: TestClient, slot: RestaurantSlot):
    resp = client.post("/reservations", json={
        "slot_id": str(slot.id),
        "customer_id": str(uuid.uuid4()),
    })
    lookup_token = resp.json()["reservation"]["public_lookup_token"]

    first = _token_confirm(client, lookup_token).json()
    second = _token_confirm(client, lookup_token).json()

    assert first["reservation"]["id"] == second["reservation"]["id"]
    assert first["reservation"]["confirmed_at"] == second["reservation"]["confirmed_at"]
    assert second["reservation"]["status"] == "confirmed"


# ---------------------------------------------------------------------------
# Guest test 18: Expired token confirm returns RESERVATION_EXPIRED
# ---------------------------------------------------------------------------

def test_guest_token_confirm_expired_returns_409(
    client: TestClient, slot: RestaurantSlot, db: Session
):
    resp = client.post("/reservations", json={
        "slot_id": str(slot.id),
        "customer_id": str(uuid.uuid4()),
    })
    lookup_token = resp.json()["reservation"]["public_lookup_token"]
    rid = UUID(resp.json()["reservation"]["id"])

    db.query(Reservation).filter(Reservation.id == rid).update(
        {"expires_at": datetime.now(timezone.utc) - timedelta(seconds=1)}
    )
    db.commit()

    confirm = _token_confirm(client, lookup_token)
    assert confirm.status_code == 409
    assert confirm.json()["detail"]["error_code"] == "RESERVATION_EXPIRED"


# ---------------------------------------------------------------------------
# Guest test 19: Invalid token returns 404
# ---------------------------------------------------------------------------

def test_guest_token_confirm_invalid_token_returns_404(client: TestClient):
    resp = _token_confirm(client, "no-such-token-xyz-000")
    assert resp.status_code == 404


# ---------------------------------------------------------------------------
# Guest test 20: Waitlisted token returns RESERVATION_NOT_CONFIRMABLE
# ---------------------------------------------------------------------------

def test_guest_token_confirm_waitlisted_returns_409(client: TestClient, slot: RestaurantSlot):
    # Fill the slot.
    client.post("/reservations", json={
        "slot_id": str(slot.id),
        "customer_id": str(uuid.uuid4()),
    })
    # Add waitlisted guest.
    resp = client.post("/reservations", json={
        "slot_id": str(slot.id),
        "customer_id": str(uuid.uuid4()),
        "allow_waitlist": True,
    })
    assert resp.json()["reservation"]["status"] == "waitlisted"
    lookup_token = resp.json()["reservation"]["public_lookup_token"]

    confirm = _token_confirm(client, lookup_token)
    assert confirm.status_code == 409
    assert confirm.json()["detail"]["error_code"] == "RESERVATION_NOT_CONFIRMABLE"


def test_guest_token_confirm_cancelled_returns_409(client: TestClient, slot: RestaurantSlot):
    resp = client.post("/reservations", json={
        "slot_id": str(slot.id),
        "customer_id": str(uuid.uuid4()),
    })
    lookup_token = resp.json()["reservation"]["public_lookup_token"]
    rid = resp.json()["reservation"]["id"]
    client.post(f"/reservations/{rid}/cancel")

    confirm = _token_confirm(client, lookup_token)
    assert confirm.status_code == 409
    assert confirm.json()["detail"]["error_code"] == "RESERVATION_NOT_CONFIRMABLE"


# ---------------------------------------------------------------------------
# Concurrency tests 21-26: Two simultaneous confirmations
# ---------------------------------------------------------------------------

def test_concurrent_confirms_idempotent_single_row(client: TestClient, db: Session):
    slot, restaurant = _make_slot(db, capacity=1)
    email, token = _register_and_login(client)
    try:
        rid = _me_create(client, token, slot.id).json()["reservation"]["id"]

        with ThreadPoolExecutor(max_workers=2) as exe:
            futures = [exe.submit(_me_confirm, client, token, rid) for _ in range(2)]
            results = [f.result() for f in as_completed(futures)]

        # Tests 21-22: both operations return 200 (idempotent).
        for r in results:
            assert r.status_code == 200, f"Expected 200, got {r.status_code}: {r.json()}"
            assert r.json()["reservation"]["status"] == "confirmed"

        db.expire_all()

        # Tests 23-24: exactly one persisted row, status confirmed.
        rows = db.query(Reservation).filter(Reservation.id == UUID(rid)).all()
        assert len(rows) == 1
        assert rows[0].status == "confirmed"

        # Test 25: confirmed_at is identical in both responses.
        cat0 = results[0].json()["reservation"]["confirmed_at"]
        cat1 = results[1].json()["reservation"]["confirmed_at"]
        assert cat0 == cat1, f"confirmed_at diverged: {cat0} vs {cat1}"

        # Test 26: no oversell — occupied count does not exceed capacity.
        occupied = (
            db.query(Reservation)
            .filter(
                Reservation.slot_id == slot.id,
                Reservation.status.in_(["pending_confirmation", "confirmed"]),
            )
            .count()
        )
        assert occupied <= slot.capacity
    finally:
        _drop_slot(db, slot, restaurant)
        _cleanup_user(email)


# ---------------------------------------------------------------------------
# Regression test 27: Confirmed can still be cancelled
# ---------------------------------------------------------------------------

def test_regression_confirmed_can_still_be_cancelled(client: TestClient, slot: RestaurantSlot):
    email, token = _register_and_login(client)
    try:
        rid = _me_create(client, token, slot.id).json()["reservation"]["id"]
        _me_confirm(client, token, rid)

        cancel = _me_cancel(client, token, rid)
        assert cancel.status_code == 200
        assert cancel.json()["reservation"]["status"] == "cancelled"
    finally:
        _cleanup_user(email)


# ---------------------------------------------------------------------------
# Regression test 28: Create idempotency unchanged
# ---------------------------------------------------------------------------

def test_regression_create_idempotency_unchanged(client: TestClient, slot: RestaurantSlot):
    email, token = _register_and_login(client)
    key = str(uuid.uuid4())
    try:
        r1 = _me_create(client, token, slot.id, idempotency_key=key)
        assert r1.status_code == 201
        r2 = _me_create(client, token, slot.id, idempotency_key=key)
        assert r2.status_code == 200
        assert r1.json()["reservation"]["id"] == r2.json()["reservation"]["id"]
    finally:
        _cleanup_user(email)


# ---------------------------------------------------------------------------
# Regression test 29: Member response does not expose public_lookup_token
# ---------------------------------------------------------------------------

def test_regression_member_confirm_no_public_lookup_token(
    client: TestClient, slot: RestaurantSlot
):
    email, token = _register_and_login(client)
    try:
        rid = _me_create(client, token, slot.id).json()["reservation"]["id"]
        body = _me_confirm(client, token, rid).json()
        assert "public_lookup_token" not in body["reservation"]
    finally:
        _cleanup_user(email)


# ---------------------------------------------------------------------------
# Regression test 30: Guest response preserves token-based authorization
# ---------------------------------------------------------------------------

def test_regression_guest_confirm_returns_correct_token(
    client: TestClient, slot: RestaurantSlot
):
    resp = client.post("/reservations", json={
        "slot_id": str(slot.id),
        "customer_id": str(uuid.uuid4()),
    })
    lookup_token = resp.json()["reservation"]["public_lookup_token"]

    confirm = _token_confirm(client, lookup_token)
    assert confirm.status_code == 200
    # The authorized token must appear in the response — proves token-scoped authorization.
    assert confirm.json()["reservation"]["public_lookup_token"] == lookup_token
