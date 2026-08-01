"""
Prompt 19A: public_lookup_token field and token-based lookup/cancel endpoints.

Tests:
1.  create reservation includes public_lookup_token
2.  ReservationCreate ignores client-supplied public_lookup_token
3.  lookup token can fetch reservation
4.  invalid lookup token returns 404
5.  token cancel confirmed reservation returns cancelled
6.  token cancel confirmed reservation may promote oldest waitlisted entry
7.  token cancel waitlisted reservation returns cancelled and no promotion
8.  token cancel already-cancelled reservation returns 200 unchanged
9.  idempotency replay returns same reservation id and same public_lookup_token
10. existing reservation id cancel endpoint still works
11. DB invariant after token cancel returns 0 rows
"""
import uuid
from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import text
from sqlalchemy.orm import Session
from starlette.testclient import TestClient

from app.models.reservation import Reservation
from app.models.restaurant import Restaurant, RestaurantSlot


# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------

@pytest.fixture
def slot2(db: Session):
    """Slot with capacity=2 for waitlist promotion tests."""
    now = datetime.now(timezone.utc)
    restaurant = Restaurant(name="Token Test Restaurant")
    db.add(restaurant)
    db.flush()

    s = RestaurantSlot(
        restaurant_id=restaurant.id,
        starts_at=now + timedelta(hours=5),
        ends_at=now + timedelta(hours=6),
        capacity=2,
    )
    db.add(s)
    db.commit()

    yield s

    db.query(Reservation).filter(Reservation.slot_id == s.id).delete()
    db.delete(db.merge(s))
    db.delete(db.merge(restaurant))
    db.commit()


def _create(client: TestClient, slot_id: str, *, allow_waitlist: bool = False,
            customer_id: str | None = None, idempotency_key: str | None = None) -> dict:
    payload: dict = {
        "slot_id": slot_id,
        "customer_id": customer_id or str(uuid.uuid4()),
        "allow_waitlist": allow_waitlist,
    }
    if idempotency_key is not None:
        payload["idempotency_key"] = idempotency_key
    resp = client.post("/reservations", json=payload)
    assert resp.status_code in (200, 201), resp.json()
    return resp.json()["reservation"]


def _lookup(client: TestClient, token: str):
    return client.get(f"/reservation-lookup/{token}")


def _token_cancel(client: TestClient, token: str):
    return client.post(f"/reservation-lookup/{token}/cancel")


def _id_cancel(client: TestClient, reservation_id: str):
    return client.post(f"/reservations/{reservation_id}/cancel")


# ---------------------------------------------------------------------------
# 1. create reservation includes public_lookup_token
# ---------------------------------------------------------------------------

def test_create_includes_public_lookup_token(slot: RestaurantSlot, client: TestClient):
    r = _create(client, str(slot.id))
    assert "public_lookup_token" in r
    assert isinstance(r["public_lookup_token"], str)
    assert len(r["public_lookup_token"]) > 0


# ---------------------------------------------------------------------------
# 2. ReservationCreate ignores client-supplied public_lookup_token
# ---------------------------------------------------------------------------

def test_create_ignores_client_supplied_token(slot: RestaurantSlot, client: TestClient):
    forged_token = "attacker-supplied-token-should-be-ignored"
    payload = {
        "slot_id": str(slot.id),
        "customer_id": str(uuid.uuid4()),
        "public_lookup_token": forged_token,
    }
    resp = client.post("/reservations", json=payload)
    assert resp.status_code == 201
    body = resp.json()["reservation"]
    # Token must be backend-generated, not the client-supplied value.
    assert body["public_lookup_token"] != forged_token


# ---------------------------------------------------------------------------
# 3. lookup token can fetch reservation
# ---------------------------------------------------------------------------

def test_lookup_by_token_returns_reservation(slot: RestaurantSlot, client: TestClient):
    r = _create(client, str(slot.id))
    token = r["public_lookup_token"]

    resp = _lookup(client, token)
    assert resp.status_code == 200
    body = resp.json()["reservation"]
    assert body["id"] == r["id"]
    assert body["public_lookup_token"] == token
    assert body["status"] == r["status"]


# ---------------------------------------------------------------------------
# 4. invalid lookup token returns 404
# ---------------------------------------------------------------------------

def test_lookup_invalid_token_returns_404(client: TestClient):
    resp = _lookup(client, "nonexistent-token-xyz-000")
    assert resp.status_code == 404
    assert resp.json()["detail"] == "reservation_not_found"


# ---------------------------------------------------------------------------
# 5. token cancel confirmed reservation returns cancelled
# ---------------------------------------------------------------------------

def test_token_cancel_confirmed(slot: RestaurantSlot, client: TestClient):
    r = _create(client, str(slot.id))
    assert r["status"] == "pending_confirmation"
    token = r["public_lookup_token"]

    resp = _token_cancel(client, token)
    assert resp.status_code == 200
    body = resp.json()["reservation"]
    assert body["id"] == r["id"]
    assert body["status"] == "cancelled"
    assert body["cancelled_at"] is not None


# ---------------------------------------------------------------------------
# 6. token cancel confirmed may promote oldest waitlisted entry
# ---------------------------------------------------------------------------

def test_token_cancel_confirmed_promotes_oldest_waitlisted(
    slot2: RestaurantSlot, client: TestClient, db: Session
):
    slot_id = str(slot2.id)

    # Seed two confirmed reservations directly — creation API now returns pending_confirmation,
    # so confirmed state must be arranged explicitly to exercise the cancel→promote path.
    # public_lookup_token is auto-generated by the model default.
    confirmed_c1 = Reservation(
        slot_id=slot2.id,
        customer_id=uuid.uuid4(),
        status="confirmed",
    )
    confirmed_c2 = Reservation(
        slot_id=slot2.id,
        customer_id=uuid.uuid4(),
        status="confirmed",
    )
    db.add_all([confirmed_c1, confirmed_c2])
    db.commit()
    db.refresh(confirmed_c1)
    c1_token = confirmed_c1.public_lookup_token

    # Third and fourth guests join waitlist (slot capacity=2 is full with two confirmed rows).
    w1 = _create(client, slot_id, allow_waitlist=True)
    w2 = _create(client, slot_id, allow_waitlist=True)
    assert w1["status"] == "waitlisted"
    assert w2["status"] == "waitlisted"

    # Cancel the first confirmed reservation via its token.
    resp = _token_cancel(client, c1_token)
    assert resp.status_code == 200
    assert resp.json()["reservation"]["status"] == "cancelled"

    # The oldest waitlisted entry (w1) must now be confirmed.
    db.expire_all()
    w1_db = db.get(Reservation, uuid.UUID(w1["id"]))
    w2_db = db.get(Reservation, uuid.UUID(w2["id"]))
    assert w1_db.status == "pending_confirmation", f"w1 expected pending_confirmation, got {w1_db.status}"
    assert w2_db.status == "waitlisted", f"w2 expected waitlisted, got {w2_db.status}"


# ---------------------------------------------------------------------------
# 7. token cancel waitlisted reservation — no promotion
# ---------------------------------------------------------------------------

def test_token_cancel_waitlisted_no_promotion(
    slot: RestaurantSlot, client: TestClient, db: Session
):
    slot_id = str(slot.id)

    # Fill the single-capacity slot.
    pending = _create(client, slot_id)
    assert pending["status"] == "pending_confirmation"

    # One waitlisted guest.
    waitlisted = _create(client, slot_id, allow_waitlist=True)
    assert waitlisted["status"] == "waitlisted"

    # Cancel the waitlisted guest via token — must not change the pending reservation.
    resp = _token_cancel(client, waitlisted["public_lookup_token"])
    assert resp.status_code == 200
    assert resp.json()["reservation"]["status"] == "cancelled"

    # The pending reservation is unchanged.
    db.expire_all()
    pending_db = db.get(Reservation, uuid.UUID(pending["id"]))
    assert pending_db.status == "pending_confirmation"

    # Slot is still occupied by the pending reservation (no new seat opened).
    occupied_count = (
        db.query(Reservation)
        .filter(
            Reservation.slot_id == slot.id,
            Reservation.status.in_(["pending_confirmation", "confirmed"]),
        )
        .count()
    )
    assert occupied_count == 1


# ---------------------------------------------------------------------------
# 8. token cancel already-cancelled returns 200 unchanged
# ---------------------------------------------------------------------------

def test_token_cancel_already_cancelled_is_idempotent(
    slot: RestaurantSlot, client: TestClient
):
    r = _create(client, str(slot.id))
    token = r["public_lookup_token"]

    first = _token_cancel(client, token)
    assert first.status_code == 200
    assert first.json()["reservation"]["status"] == "cancelled"
    cancelled_at_first = first.json()["reservation"]["cancelled_at"]

    second = _token_cancel(client, token)
    assert second.status_code == 200
    assert second.json()["reservation"]["status"] == "cancelled"
    # cancelled_at must not change on repeated cancel.
    assert second.json()["reservation"]["cancelled_at"] == cancelled_at_first


# ---------------------------------------------------------------------------
# 9. idempotency replay returns same reservation id and same public_lookup_token
# ---------------------------------------------------------------------------

def test_idempotency_replay_returns_same_token(slot: RestaurantSlot, client: TestClient):
    customer_id = str(uuid.uuid4())
    idempotency_key = str(uuid.uuid4())

    first = client.post(
        "/reservations",
        json={
            "slot_id": str(slot.id),
            "customer_id": customer_id,
            "idempotency_key": idempotency_key,
        },
    )
    assert first.status_code == 201
    first_body = first.json()

    second = client.post(
        "/reservations",
        json={
            "slot_id": str(slot.id),
            "customer_id": customer_id,
            "idempotency_key": idempotency_key,
        },
    )
    assert second.status_code == 200
    second_body = second.json()

    assert second_body["reservation"]["id"] == first_body["reservation"]["id"]
    assert second_body["reservation"]["public_lookup_token"] == first_body["reservation"]["public_lookup_token"]


# ---------------------------------------------------------------------------
# 10. existing reservation id cancel endpoint still works
# ---------------------------------------------------------------------------

def test_existing_id_cancel_endpoint_still_works(slot: RestaurantSlot, client: TestClient):
    r = _create(client, str(slot.id))
    resp = _id_cancel(client, r["id"])
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "cancelled"
    assert body["public_lookup_token"] == r["public_lookup_token"]


# ---------------------------------------------------------------------------
# 11. DB invariant: confirmed_count <= capacity for all slots after token cancel
# ---------------------------------------------------------------------------

def test_db_invariant_after_token_cancel(slot2: RestaurantSlot, client: TestClient, db: Session):
    slot_id = str(slot2.id)

    c1 = _create(client, slot_id)
    c2 = _create(client, slot_id)
    _create(client, slot_id, allow_waitlist=True)

    # Cancel one confirmed via token — triggers promotion.
    _token_cancel(client, c1["public_lookup_token"])

    invariant_violations = db.execute(
        text(
            """
            SELECT rs.id AS slot_id, rs.capacity, COUNT(r.id) AS confirmed_count
            FROM restaurant_slots rs
            LEFT JOIN reservations r
              ON r.slot_id = rs.id AND r.status = 'confirmed'
            GROUP BY rs.id, rs.capacity
            HAVING COUNT(r.id) > rs.capacity
            """
        )
    ).fetchall()

    assert invariant_violations == [], (
        f"DB invariant violated: {invariant_violations}"
    )
