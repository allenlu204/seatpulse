"""
SPS-7: Concurrency correctness test for POST /reservations.

Verifies that SELECT ... FOR UPDATE (SPS-6) prevents overselling when
multiple concurrent requests target the same slot.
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

# Number of concurrent reservation requests to send.
CONCURRENCY = 5
CAPACITY = 1


@pytest.fixture
def slot(db: Session):
    """
    Create one restaurant + one slot with capacity=1.
    Cleans up all created rows after the test.
    """
    now = datetime.now(timezone.utc)
    restaurant = Restaurant(name="Concurrency Test Restaurant")
    db.add(restaurant)
    db.flush()

    test_slot = RestaurantSlot(
        restaurant_id=restaurant.id,
        starts_at=now + timedelta(hours=1),
        ends_at=now + timedelta(hours=2),
        capacity=CAPACITY,
    )
    db.add(test_slot)
    db.commit()

    yield test_slot

    # Teardown: delete in FK order (reservations → slot → restaurant).
    db.query(Reservation).filter(Reservation.slot_id == test_slot.id).delete()
    db.delete(db.merge(test_slot))
    db.delete(db.merge(restaurant))
    db.commit()


def _post_reservation(client: TestClient, slot_id: str, customer_id: str) -> int:
    """Send one POST /reservations and return the HTTP status code."""
    resp = client.post(
        "/reservations",
        json={"slot_id": slot_id, "customer_id": customer_id},
    )
    return resp.status_code


def test_no_oversell_concurrent_reservations(slot: RestaurantSlot, client: TestClient):
    """
    Send CONCURRENCY reservation requests simultaneously for a slot with
    capacity=1. Asserts that at most 1 reservation is confirmed and that
    the DB invariant (occupied_count <= capacity) holds, where occupied
    includes both pending_confirmation and confirmed (Model B).
    """
    slot_id = str(slot.id)
    customer_ids = [str(uuid.uuid4()) for _ in range(CONCURRENCY)]

    # Fire all requests in parallel; each worker gets its own get_db session
    # and competes for the SELECT ... FOR UPDATE row lock on the slot.
    with ThreadPoolExecutor(max_workers=CONCURRENCY) as executor:
        futures = [
            executor.submit(_post_reservation, client, slot_id, cid)
            for cid in customer_ids
        ]
        status_codes = [f.result() for f in futures]

    confirmed_count = status_codes.count(201)
    conflict_count = status_codes.count(409)

    assert confirmed_count <= CAPACITY, (
        f"Oversell detected: {confirmed_count} confirmed for capacity={CAPACITY}. "
        f"All status codes: {status_codes}"
    )
    assert confirmed_count + conflict_count == CONCURRENCY, (
        f"Unexpected status codes: {status_codes}"
    )

    # DB invariant: any row returned means occupied_count > capacity.
    # Model B: occupied = pending_confirmation + confirmed.
    with Session(engine) as check_db:
        oversold_rows = check_db.execute(
            text("""
                SELECT
                    rs.id        AS slot_id,
                    rs.capacity,
                    COUNT(r.id)  AS occupied_count
                FROM restaurant_slots rs
                LEFT JOIN reservations r
                    ON r.slot_id = rs.id
                   AND r.status IN ('pending_confirmation', 'confirmed')
                WHERE rs.id = :slot_id
                GROUP BY rs.id, rs.capacity
                HAVING COUNT(r.id) > rs.capacity
            """),
            {"slot_id": slot.id},
        ).fetchall()

    assert oversold_rows == [], (
        f"DB invariant violated — oversold slot rows: {oversold_rows}"
    )
