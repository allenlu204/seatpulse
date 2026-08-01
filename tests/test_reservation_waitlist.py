"""
SPS-9: Waitlist creation and promotion tests.
"""
import uuid

import pytest
from sqlalchemy.orm import Session
from starlette.testclient import TestClient

from app.models.reservation import Reservation
from app.models.restaurant import RestaurantSlot


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _reserve(
    client: TestClient,
    slot_id,
    customer_id: str | None = None,
    allow_waitlist: bool = False,
    idempotency_key: str | None = None,
):
    payload: dict = {
        "slot_id": str(slot_id),
        "customer_id": customer_id or str(uuid.uuid4()),
        "allow_waitlist": allow_waitlist,
    }
    if idempotency_key is not None:
        payload["idempotency_key"] = idempotency_key
    return client.post("/reservations", json=payload)


def _cancel(client: TestClient, reservation_id: str):
    return client.post(f"/reservations/{reservation_id}/cancel")


# ---------------------------------------------------------------------------
# Waitlist creation
# ---------------------------------------------------------------------------

def test_full_slot_with_waitlist_creates_waitlisted(slot: RestaurantSlot, client: TestClient):
    r1 = _reserve(client, slot.id)
    assert r1.status_code == 201
    assert r1.json()["reservation"]["status"] == "pending_confirmation"

    r2 = _reserve(client, slot.id, allow_waitlist=True)
    assert r2.status_code == 201
    assert r2.json()["reservation"]["status"] == "waitlisted"


def test_full_slot_without_waitlist_returns_slot_full(slot: RestaurantSlot, client: TestClient):
    r1 = _reserve(client, slot.id)
    assert r1.status_code == 201

    r2 = _reserve(client, slot.id, allow_waitlist=False)
    assert r2.status_code == 409
    assert r2.json()["detail"] == "slot_full"


def test_waitlisted_does_not_count_toward_capacity(
    slot: RestaurantSlot, client: TestClient, db: Session
):
    # Fill confirmed capacity (capacity=1).
    r1 = _reserve(client, slot.id)
    assert r1.status_code == 201

    # Adding a waitlisted reservation succeeds without consuming confirmed capacity.
    r2 = _reserve(client, slot.id, allow_waitlist=True)
    assert r2.status_code == 201
    assert r2.json()["reservation"]["status"] == "waitlisted"

    # The slot is still full for confirmed — waitlisted did not open a confirmed seat.
    r3 = _reserve(client, slot.id, allow_waitlist=False)
    assert r3.status_code == 409
    assert r3.json()["detail"] == "slot_full"

    # DB invariant: occupied_count = 1 (waitlisted row did not increment it).
    occupied_count = (
        db.query(Reservation)
        .filter(
            Reservation.slot_id == slot.id,
            Reservation.status.in_(["pending_confirmation", "confirmed"]),
        )
        .count()
    )
    assert occupied_count == 1


def test_waitlist_full_returns_waitlist_full(
    slot: RestaurantSlot, client: TestClient
):
    # Fill the one confirmed seat.
    r1 = _reserve(client, slot.id)
    assert r1.status_code == 201

    # Fill the waitlist to capacity (default waitlist_capacity=4).
    for _ in range(4):
        r = _reserve(client, slot.id, allow_waitlist=True)
        assert r.status_code == 201, f"Expected 201, got {r.status_code}: {r.json()}"
        assert r.json()["reservation"]["status"] == "waitlisted"

    # One more should be rejected.
    r_over = _reserve(client, slot.id, allow_waitlist=True)
    assert r_over.status_code == 409
    assert r_over.json()["detail"] == {"error_code": "WAITLIST_FULL"}


# ---------------------------------------------------------------------------
# Duplicate active reservation
# ---------------------------------------------------------------------------

def test_duplicate_active_includes_waitlisted(slot: RestaurantSlot, client: TestClient):
    # Fill the confirmed seat.
    r1 = _reserve(client, slot.id)
    assert r1.status_code == 201

    customer_a = str(uuid.uuid4())

    # Customer A takes a waitlist position.
    r2 = _reserve(client, slot.id, customer_id=customer_a, allow_waitlist=True)
    assert r2.status_code == 201
    assert r2.json()["reservation"]["status"] == "waitlisted"

    # Customer A tries again for the same slot → duplicate_active_reservation.
    r3 = _reserve(client, slot.id, customer_id=customer_a, allow_waitlist=True)
    assert r3.status_code == 409
    assert r3.json()["detail"] == "duplicate_active_reservation"


# ---------------------------------------------------------------------------
# Idempotency
# ---------------------------------------------------------------------------

def test_idempotency_replay_returns_existing_waitlisted_reservation(
    slot: RestaurantSlot, client: TestClient
):
    # Fill the confirmed seat.
    r1 = _reserve(client, slot.id)
    assert r1.status_code == 201

    customer_id = str(uuid.uuid4())
    key = str(uuid.uuid4())

    # First waitlist request with an idempotency key.
    r2 = _reserve(client, slot.id, customer_id=customer_id, allow_waitlist=True, idempotency_key=key)
    assert r2.status_code == 201
    assert r2.json()["reservation"]["status"] == "waitlisted"

    # Replay with the same key → returns existing waitlisted reservation, 200 OK.
    r3 = _reserve(client, slot.id, customer_id=customer_id, allow_waitlist=True, idempotency_key=key)
    assert r3.status_code == 200
    assert r3.json()["reservation"]["id"] == r2.json()["reservation"]["id"]
    assert r3.json()["reservation"]["status"] == "waitlisted"


# ---------------------------------------------------------------------------
# Cancellation + promotion
# ---------------------------------------------------------------------------

def test_cancel_confirmed_promotes_oldest_waitlisted(
    slot: RestaurantSlot, client: TestClient, db: Session
):
    # Seed a confirmed reservation directly — creation API now returns pending_confirmation,
    # so the confirmed state must be arranged explicitly to test the cancel→promote path.
    confirmed_a = Reservation(
        slot_id=slot.id,
        customer_id=uuid.uuid4(),
        status="confirmed",
    )
    db.add(confirmed_a)
    db.commit()
    db.refresh(confirmed_a)
    a_id = str(confirmed_a.id)

    # Customer B waitlists first (older).
    customer_b = str(uuid.uuid4())
    r_b = _reserve(client, slot.id, customer_id=customer_b, allow_waitlist=True)
    assert r_b.status_code == 201
    assert r_b.json()["reservation"]["status"] == "waitlisted"

    # Customer C waitlists second (newer).
    customer_c = str(uuid.uuid4())
    r_c = _reserve(client, slot.id, customer_id=customer_c, allow_waitlist=True)
    assert r_c.status_code == 201
    assert r_c.json()["reservation"]["status"] == "waitlisted"

    # Cancel A's confirmed reservation → B (oldest waitlisted) should be promoted.
    cancel_resp = _cancel(client, a_id)
    assert cancel_resp.status_code == 200
    assert cancel_resp.json()["status"] == "cancelled"

    # DB assertions (expire to avoid stale identity-map reads).
    db.expire_all()
    b_res = db.query(Reservation).filter(Reservation.id == uuid.UUID(r_b.json()["reservation"]["id"])).first()
    c_res = db.query(Reservation).filter(Reservation.id == uuid.UUID(r_c.json()["reservation"]["id"])).first()

    assert b_res.status == "pending_confirmation", f"B should be pending_confirmation after promotion, got {b_res.status}"
    assert c_res.status == "waitlisted", f"C should still be waitlisted, got {c_res.status}"


def test_cancel_waitlisted_does_not_trigger_promotion(
    slot: RestaurantSlot, client: TestClient, db: Session
):
    # Customer A fills the slot.
    r_a = _reserve(client, slot.id)
    assert r_a.status_code == 201

    # Customer B waitlists.
    customer_b = str(uuid.uuid4())
    r_b = _reserve(client, slot.id, customer_id=customer_b, allow_waitlist=True)
    assert r_b.status_code == 201
    assert r_b.json()["reservation"]["status"] == "waitlisted"

    # Cancel B's waitlisted reservation (not A's pending).
    cancel_resp = _cancel(client, r_b.json()["reservation"]["id"])
    assert cancel_resp.status_code == 200
    assert cancel_resp.json()["status"] == "cancelled"

    # A must still be pending_confirmation — cancelling a waitlisted row has no side-effect.
    db.expire_all()
    a_res = db.query(Reservation).filter(Reservation.id == uuid.UUID(r_a.json()["reservation"]["id"])).first()
    assert a_res.status == "pending_confirmation"

    # No waitlisted reservations remain for this slot.
    waitlisted_count = (
        db.query(Reservation)
        .filter(Reservation.slot_id == slot.id, Reservation.status == "waitlisted")
        .count()
    )
    assert waitlisted_count == 0


def test_cancel_already_cancelled_does_not_trigger_promotion_again(
    slot: RestaurantSlot, client: TestClient, db: Session
):
    # Seed a confirmed reservation directly — creation API now returns pending_confirmation.
    confirmed_a = Reservation(
        slot_id=slot.id,
        customer_id=uuid.uuid4(),
        status="confirmed",
    )
    db.add(confirmed_a)
    db.commit()
    db.refresh(confirmed_a)
    a_id = str(confirmed_a.id)

    # Customer B waitlists.
    customer_b = str(uuid.uuid4())
    r_b = _reserve(client, slot.id, customer_id=customer_b, allow_waitlist=True)
    assert r_b.status_code == 201
    assert r_b.json()["reservation"]["status"] == "waitlisted"

    # First cancel of A → B is promoted to confirmed.
    cancel1 = _cancel(client, a_id)
    assert cancel1.status_code == 200
    assert cancel1.json()["status"] == "cancelled"

    db.expire_all()
    b_res = db.query(Reservation).filter(Reservation.id == uuid.UUID(r_b.json()["reservation"]["id"])).first()
    assert b_res.status == "pending_confirmation"

    # Second cancel of A (already cancelled) → idempotent, no second promotion.
    cancel2 = _cancel(client, a_id)
    assert cancel2.status_code == 200
    assert cancel2.json()["status"] == "cancelled"

    # B must still be pending_confirmation and there must be exactly 1 occupied seat for this slot.
    db.expire_all()
    b_res_after = db.query(Reservation).filter(Reservation.id == uuid.UUID(r_b.json()["reservation"]["id"])).first()
    assert b_res_after.status == "pending_confirmation"

    occupied_count = (
        db.query(Reservation)
        .filter(Reservation.slot_id == slot.id, Reservation.status.in_(["pending_confirmation", "confirmed"]))
        .count()
    )
    assert occupied_count == 1
