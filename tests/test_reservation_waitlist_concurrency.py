"""
SPS-9: Waitlist cancellation / promotion concurrency correctness tests.

Verifies that concurrent cancel requests do not break the confirmed_count <= capacity
invariant and do not cause double-promotion or phantom confirmed reservations.

Each test fires multiple cancel requests simultaneously via ThreadPoolExecutor.
The slot-level SELECT ... FOR UPDATE in cancel_reservation serializes all workers,
so these tests probe whether the lock discipline actually holds under contention.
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


# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------

@pytest.fixture
def large_slot(db: Session):
    """Slot with capacity=10 for bulk concurrent-cancel tests."""
    now = datetime.now(timezone.utc)
    restaurant = Restaurant(name="Concurrency Waitlist Restaurant")
    db.add(restaurant)
    db.flush()

    s = RestaurantSlot(
        restaurant_id=restaurant.id,
        starts_at=now + timedelta(hours=1),
        ends_at=now + timedelta(hours=2),
        capacity=10,
    )
    db.add(s)
    db.commit()

    yield s

    db.query(Reservation).filter(Reservation.slot_id == s.id).delete()
    db.delete(db.merge(s))
    db.delete(db.merge(restaurant))
    db.commit()


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _post_cancel(client: TestClient, reservation_id: str) -> tuple[int, dict]:
    resp = client.post(f"/reservations/{reservation_id}/cancel")
    return resp.status_code, resp.json()


def _check_oversold(slot_id) -> list:
    """Return rows where occupied_count (pending_confirmation + confirmed) > capacity."""
    with Session(engine) as check_db:
        return check_db.execute(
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
            {"slot_id": slot_id},
        ).fetchall()


# ---------------------------------------------------------------------------
# Tests
# ---------------------------------------------------------------------------

def test_concurrent_cancel_multiple_confirmed_reservations(
    large_slot: RestaurantSlot, client: TestClient, db: Session
):
    """
    10 confirmed reservations cancelled simultaneously.

    Without the slot-level lock, concurrent cancels could each read
    confirmed_count=10 simultaneously and then all decrement, which is fine
    here — but this also verifies that each cancel is accepted (200) and that
    the final confirmed_count is 0 with no invariant violation.
    """
    CAPACITY = 10
    slot_id = str(large_slot.id)

    # Setup: fill all 10 confirmed seats sequentially.
    reservation_ids: list[str] = []
    for _ in range(CAPACITY):
        r = client.post(
            "/reservations",
            json={"slot_id": slot_id, "customer_id": str(uuid.uuid4())},
        )
        assert r.status_code == 201, f"Setup failed: {r.json()}"
        assert r.json()["reservation"]["status"] == "pending_confirmation"
        reservation_ids.append(r.json()["reservation"]["id"])

    # Fire all 10 cancel requests in parallel.
    with ThreadPoolExecutor(max_workers=CAPACITY) as executor:
        futures = [
            executor.submit(_post_cancel, client, rid) for rid in reservation_ids
        ]
        results = [f.result() for f in futures]

    # Every concurrent cancel must succeed.
    for i, (code, body) in enumerate(results):
        assert code == 200, (
            f"Cancel [{i}] returned HTTP {code}: {body}"
        )
        assert body["status"] == "cancelled", (
            f"Reservation {reservation_ids[i]} expected cancelled, got {body['status']}"
        )

    # DB final-state: all 10 rows are cancelled, none confirmed.
    db.expire_all()

    confirmed_count = (
        db.query(Reservation)
        .filter(Reservation.slot_id == large_slot.id, Reservation.status == "confirmed")
        .count()
    )
    cancelled_count = (
        db.query(Reservation)
        .filter(Reservation.slot_id == large_slot.id, Reservation.status == "cancelled")
        .count()
    )

    assert confirmed_count == 0, (
        f"Expected 0 confirmed after all cancels, got {confirmed_count}"
    )
    assert cancelled_count == CAPACITY, (
        f"Expected {CAPACITY} cancelled rows, got {cancelled_count}"
    )

    # DB invariant: no slot has more confirmed reservations than its capacity.
    oversold = _check_oversold(large_slot.id)
    assert oversold == [], f"DB invariant violated — oversold rows: {oversold}"


def test_concurrent_cancel_confirmed_and_waitlisted_reservations(
    slot: RestaurantSlot, client: TestClient, db: Session
):
    """
    1 pending_confirmation (A) + 4 waitlisted (W1-W4) cancelled simultaneously on a
    capacity=1 slot (default waitlist_capacity=4).

    The slot lock serializes each cancel in an unpredictable order.  Possible
    promotion chains:

    - If A is cancelled first, the oldest remaining waitlisted is promoted to
      pending_confirmation; that promotion is then cancelled by its own in-flight
      request, which in turn promotes the next waitlisted — until no waitlisted remain.

    - If some waitlisted reservations are cancelled before A, they are simply
      removed from the queue and skipped when A's cancel later runs the
      promotion query.

    In every interleaving, the final state must be:
      confirmed_count = 0, waitlisted_count = 0, total_rows = 5 (no phantoms).

    Intermediate promotion order is NOT asserted here — only final state.
    """
    WAITLIST_SIZE = 4
    slot_id = str(slot.id)

    # Pending confirmation seat.
    r_a = client.post(
        "/reservations",
        json={"slot_id": slot_id, "customer_id": str(uuid.uuid4())},
    )
    assert r_a.status_code == 201
    assert r_a.json()["reservation"]["status"] == "pending_confirmation"
    a_id: str = r_a.json()["reservation"]["id"]

    # Waitlisted seats (W1 .. W4, created in ascending created_at order).
    waitlist_ids: list[str] = []
    for _ in range(WAITLIST_SIZE):
        r = client.post(
            "/reservations",
            json={
                "slot_id": slot_id,
                "customer_id": str(uuid.uuid4()),
                "allow_waitlist": True,
            },
        )
        assert r.status_code == 201, f"Waitlist setup failed: {r.json()}"
        assert r.json()["reservation"]["status"] == "waitlisted"
        waitlist_ids.append(r.json()["reservation"]["id"])

    all_ids = [a_id] + waitlist_ids  # 5 total

    # Fire all 5 cancel requests in parallel.
    with ThreadPoolExecutor(max_workers=len(all_ids)) as executor:
        futures = [
            executor.submit(_post_cancel, client, rid) for rid in all_ids
        ]
        results = [f.result() for f in futures]

    # Every cancel must return 200 with status=cancelled.
    # A waitlisted reservation that was promoted mid-race is cancelled as confirmed
    # by its own in-flight cancel request — the response still shows "cancelled".
    for i, (code, body) in enumerate(results):
        assert code == 200, (
            f"Cancel for reservation {all_ids[i]} returned HTTP {code}: {body}"
        )
        assert body["status"] == "cancelled", (
            f"Expected cancelled, got {body['status']} for reservation {all_ids[i]}"
        )

    # DB final-state assertions.
    db.expire_all()

    # A is cancelled.
    a_res = db.query(Reservation).filter(Reservation.id == uuid.UUID(a_id)).first()
    assert a_res.status == "cancelled", (
        f"A expected cancelled, got {a_res.status}"
    )

    # Every waitlisted reservation is cancelled regardless of any intermediate promotion.
    for w_id in waitlist_ids:
        w_res = db.query(Reservation).filter(Reservation.id == uuid.UUID(w_id)).first()
        assert w_res.status == "cancelled", (
            f"Waitlisted {w_id} expected cancelled, got {w_res.status}"
        )

    # No confirmed or waitlisted rows remain.
    confirmed_count = (
        db.query(Reservation)
        .filter(Reservation.slot_id == slot.id, Reservation.status == "confirmed")
        .count()
    )
    waitlisted_count = (
        db.query(Reservation)
        .filter(Reservation.slot_id == slot.id, Reservation.status == "waitlisted")
        .count()
    )
    assert confirmed_count == 0, f"Expected 0 confirmed, got {confirmed_count}"
    assert waitlisted_count == 0, f"Expected 0 waitlisted, got {waitlisted_count}"

    # Total row count must match what we created — no phantom rows from double-promotion.
    # (Promotion updates status in-place; it never inserts rows.)
    total_count = (
        db.query(Reservation)
        .filter(Reservation.slot_id == slot.id)
        .count()
    )
    assert total_count == len(all_ids), (
        f"Expected {len(all_ids)} total rows, got {total_count} — phantom rows detected"
    )

    # DB invariant: occupied_count (pending_confirmation + confirmed) must never exceed capacity.
    oversold = _check_oversold(slot.id)
    assert oversold == [], f"DB invariant violated — oversold rows: {oversold}"


def test_invariant_detects_pending_confirmation_oversell(
    slot: RestaurantSlot, db: Session
):
    """
    Regression proof: _check_oversold catches oversell via pending_confirmation rows.

    The old confirmed-only filter returned [] for this scenario, masking a real
    Model B capacity violation. This test must fail with the old filter and
    pass with the updated IN ('pending_confirmation', 'confirmed') filter.
    """
    proof_capacity = slot.capacity  # 1, per conftest slot fixture

    # Insert capacity+1 pending_confirmation rows with distinct customers.
    # Direct insertion bypasses the application layer to simulate an oversell
    # that the invariant helper must detect.
    for _ in range(proof_capacity + 1):
        r = Reservation(
            slot_id=slot.id,
            customer_id=uuid.uuid4(),
            status="pending_confirmation",
            expires_at=datetime.now(timezone.utc) + timedelta(minutes=30),
        )
        db.add(r)
    db.commit()

    oversold = _check_oversold(slot.id)
    assert oversold != [], (
        "Regression: _check_oversold returned [] for a pending_confirmation oversell — "
        "the old confirmed-only filter would have missed this Model B violation."
    )
    assert oversold[0].occupied_count > proof_capacity, (
        f"Expected occupied_count > {proof_capacity}, got {oversold[0].occupied_count}"
    )
