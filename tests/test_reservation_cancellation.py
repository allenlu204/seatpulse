"""
SPS-8: Reservation cancellation MVP tests.

Covers POST /reservations/{reservation_id}/cancel behavior:
- 404 for unknown reservation_id
- confirmed → cancelled (with cancelled_at set)
- idempotent cancel (already cancelled → 200, no mutation)
- cancelled reservation frees slot capacity for a new confirmed reservation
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

def _create_reservation(client: TestClient, slot_id: str, customer_id: str | None = None) -> dict:
    customer_id = customer_id or str(uuid.uuid4())
    resp = client.post(
        "/reservations",
        json={"slot_id": slot_id, "customer_id": customer_id},
    )
    assert resp.status_code == 201, resp.json()
    return resp.json()["reservation"]


def _cancel(client: TestClient, reservation_id: str):
    return client.post(f"/reservations/{reservation_id}/cancel")


# ---------------------------------------------------------------------------
# Tests
# ---------------------------------------------------------------------------

def test_cancel_not_found(client: TestClient):
    resp = _cancel(client, str(uuid.uuid4()))
    assert resp.status_code == 404
    assert resp.json()["detail"] == "reservation_not_found"


def test_cancel_confirmed_reservation(slot: RestaurantSlot, client: TestClient):
    reservation = _create_reservation(client, str(slot.id))
    assert reservation["status"] == "pending_confirmation"

    resp = _cancel(client, reservation["id"])

    assert resp.status_code == 200
    body = resp.json()
    assert body["id"] == reservation["id"]
    assert body["status"] == "cancelled"
    assert body["cancelled_at"] is not None
    assert body["slot_id"] == reservation["slot_id"]
    assert body["customer_id"] == reservation["customer_id"]
    assert body["restaurant_id"] == reservation["restaurant_id"]


def test_cancel_is_idempotent(slot: RestaurantSlot, client: TestClient):
    reservation = _create_reservation(client, str(slot.id))

    first = _cancel(client, reservation["id"])
    assert first.status_code == 200
    assert first.json()["status"] == "cancelled"

    # Second cancel must also return 200 with the same cancelled reservation.
    second = _cancel(client, reservation["id"])
    assert second.status_code == 200
    assert second.json()["status"] == "cancelled"
    assert second.json()["cancelled_at"] == first.json()["cancelled_at"]


def test_cancel_frees_slot_capacity(slot: RestaurantSlot, client: TestClient, db: Session):
    """
    capacity=1 slot: first reservation fills it, cancel frees it,
    a new reservation from a different customer should succeed.
    """
    first_customer = str(uuid.uuid4())
    second_customer = str(uuid.uuid4())
    slot_id = str(slot.id)

    first = _create_reservation(client, slot_id, first_customer)
    assert first["status"] == "pending_confirmation"

    # Slot is full — second customer cannot book.
    blocked = client.post(
        "/reservations",
        json={"slot_id": slot_id, "customer_id": second_customer},
    )
    assert blocked.status_code == 409
    assert blocked.json()["detail"] == "slot_full"

    # Cancel the first reservation.
    cancel_resp = _cancel(client, first["id"])
    assert cancel_resp.status_code == 200

    # Now the second customer can book.
    second = client.post(
        "/reservations",
        json={"slot_id": slot_id, "customer_id": second_customer},
    )
    assert second.status_code == 201
    assert second.json()["reservation"]["status"] == "pending_confirmation"

    # DB correctness: exactly 1 occupied reservation for this slot.
    # Cancelled first reservation must not be counted.
    occupied_count = (
        db.query(Reservation)
        .filter(
            Reservation.slot_id == slot.id,
            Reservation.status.in_(["pending_confirmation", "confirmed"]),
        )
        .count()
    )
    assert occupied_count == 1, (
        f"Expected 1 occupied reservation for slot (capacity=1), got {occupied_count}"
    )
