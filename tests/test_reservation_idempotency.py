"""
SPS-9: Idempotency key behavior tests for POST /reservations.
"""
import uuid
from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy.orm import Session
from starlette.testclient import TestClient

from app.models.reservation import Reservation
from app.models.restaurant import Restaurant, RestaurantSlot


@pytest.fixture
def second_slot(db: Session):
    """A second slot (different restaurant) for idempotency conflict tests."""
    now = datetime.now(timezone.utc)
    restaurant = Restaurant(name="Test Restaurant B")
    db.add(restaurant)
    db.flush()

    s = RestaurantSlot(
        restaurant_id=restaurant.id,
        starts_at=now + timedelta(hours=3),
        ends_at=now + timedelta(hours=4),
        capacity=1,
    )
    db.add(s)
    db.commit()

    yield s

    db.query(Reservation).filter(Reservation.slot_id == s.id).delete()
    db.delete(db.merge(s))
    db.delete(db.merge(restaurant))
    db.commit()


def test_idempotency_replay_returns_existing_reservation(
    slot: RestaurantSlot, client: TestClient
):
    customer_id = str(uuid.uuid4())
    idempotency_key = str(uuid.uuid4())
    payload = {
        "slot_id": str(slot.id),
        "customer_id": customer_id,
        "idempotency_key": idempotency_key,
    }

    first = client.post("/reservations", json=payload)
    assert first.status_code == 201
    assert first.json()["reservation"]["status"] == "pending_confirmation"

    second = client.post("/reservations", json=payload)
    assert second.status_code == 200
    assert second.json()["reservation"]["id"] == first.json()["reservation"]["id"]


def test_idempotency_key_conflict_for_different_slot(
    slot: RestaurantSlot, second_slot: RestaurantSlot, client: TestClient
):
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

    conflict = client.post(
        "/reservations",
        json={
            "slot_id": str(second_slot.id),
            "customer_id": customer_id,
            "idempotency_key": idempotency_key,
        },
    )
    assert conflict.status_code == 409
    assert conflict.json()["detail"] == "idempotency_key_conflict"


def test_reservation_without_idempotency_key_still_works(
    slot: RestaurantSlot, client: TestClient
):
    resp = client.post(
        "/reservations",
        json={
            "slot_id": str(slot.id),
            "customer_id": str(uuid.uuid4()),
        },
    )
    assert resp.status_code == 201
    assert resp.json()["reservation"]["status"] == "pending_confirmation"
