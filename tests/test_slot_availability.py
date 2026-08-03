"""
API-SLOT-02: Read-only slot availability read model.

Covers GET /restaurants/{restaurant_id}/slots (SlotAvailabilityRead), added
on top of the existing SlotRead fields. These fields are advisory snapshots
only — POST /reservations remains the sole authority on whether a create
actually succeeds (see app/schemas/restaurant.py::SlotAvailabilityRead and
app/services/restaurant.py::get_slots_with_availability docstrings).

This file does NOT re-prove no-overselling — that is proved by the
transaction/concurrency suites (test_reservation_concurrency.py,
test_reservation_waitlist_concurrency.py), unchanged by this round.
"""
import uuid
from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy import event
from sqlalchemy.orm import Session
from starlette.testclient import TestClient

from app.db import engine
from app.models.reservation import Reservation
from app.models.restaurant import Restaurant, RestaurantSlot


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _make_slot(
    db: Session, capacity: int = 4, waitlist_capacity: int | None = None
) -> tuple[RestaurantSlot, Restaurant]:
    now = datetime.now(timezone.utc)
    restaurant = Restaurant(name=f"slotavail_{uuid.uuid4().hex[:6]}")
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


def _make_restaurant_with_slots(
    db: Session, n: int, capacity: int = 4, waitlist_capacity: int = 4
) -> tuple[Restaurant, list[RestaurantSlot]]:
    now = datetime.now(timezone.utc)
    restaurant = Restaurant(name=f"slotavail_multi_{uuid.uuid4().hex[:6]}")
    db.add(restaurant)
    db.flush()
    slots = []
    for i in range(n):
        s = RestaurantSlot(
            restaurant_id=restaurant.id,
            starts_at=now + timedelta(hours=1 + i),
            ends_at=now + timedelta(hours=2 + i),
            capacity=capacity,
            waitlist_capacity=waitlist_capacity,
        )
        db.add(s)
        slots.append(s)
    db.commit()
    for s in slots:
        db.refresh(s)
    return restaurant, slots


def _drop(db: Session, slot_or_slots, restaurant: Restaurant) -> None:
    slots = slot_or_slots if isinstance(slot_or_slots, list) else [slot_or_slots]
    slot_ids = [s.id for s in slots]
    db.query(Reservation).filter(Reservation.slot_id.in_(slot_ids)).delete(synchronize_session=False)
    for s in slots:
        db.delete(db.merge(s))
    db.delete(db.merge(restaurant))
    db.commit()


def _seed(db: Session, slot_id, status: str, count: int = 1) -> list[Reservation]:
    """Directly seed `count` reservation rows with the given status for slot_id.

    Bypasses POST /reservations so tests can construct states unreachable
    through the API alone (e.g. a 'cancelled' row, or a 'confirmed' row —
    the create endpoint only ever returns pending_confirmation or
    waitlisted directly, per the locked reservation flow).
    """
    rows = []
    for _ in range(count):
        r = Reservation(slot_id=slot_id, customer_id=uuid.uuid4(), status=status)
        db.add(r)
        rows.append(r)
    db.commit()
    for r in rows:
        db.refresh(r)
    return rows


def _get_slots(client: TestClient, restaurant_id) -> list[dict]:
    resp = client.get(f"/restaurants/{restaurant_id}/slots")
    assert resp.status_code == 200, resp.text
    return resp.json()


def _find(slots_json: list[dict], slot_id) -> dict:
    match = next(s for s in slots_json if s["id"] == str(slot_id))
    return match


class _QueryCounter:
    """Counts SQL statements executed against `engine` while active."""

    def __init__(self):
        self.count = 0

    def _inc(self, *_args, **_kwargs):
        self.count += 1

    def __enter__(self):
        event.listen(engine, "before_cursor_execute", self._inc)
        return self

    def __exit__(self, *_exc):
        event.remove(engine, "before_cursor_execute", self._inc)


# ---------------------------------------------------------------------------
# 1. Empty slot — direct reservation available
# ---------------------------------------------------------------------------

def test_empty_slot_is_directly_reservable(client: TestClient, db: Session):
    slot, restaurant = _make_slot(db, capacity=4, waitlist_capacity=4)
    try:
        row = _find(_get_slots(client, restaurant.id), slot.id)
        assert row["can_reserve"] is True
        assert row["confirmed_remaining"] == 4
        assert row["can_join_waitlist"] is False  # waitlist path not required — direct path exists
        assert row["is_waitlist_full"] is False
    finally:
        _drop(db, slot, restaurant)


# ---------------------------------------------------------------------------
# 2. Partially confirmed slot — confirmed_remaining calculated correctly
# ---------------------------------------------------------------------------

def test_partially_confirmed_slot_remaining_count(client: TestClient, db: Session):
    slot, restaurant = _make_slot(db, capacity=4, waitlist_capacity=4)
    try:
        _seed(db, slot.id, "confirmed", count=1)
        _seed(db, slot.id, "pending_confirmation", count=1)

        row = _find(_get_slots(client, restaurant.id), slot.id)
        assert row["confirmed_remaining"] == 2  # 4 - (1 confirmed + 1 pending_confirmation)
        assert row["can_reserve"] is True
    finally:
        _drop(db, slot, restaurant)


# ---------------------------------------------------------------------------
# 3. Confirmed-full, waitlist room available
# ---------------------------------------------------------------------------

def test_confirmed_full_waitlist_available(client: TestClient, db: Session):
    slot, restaurant = _make_slot(db, capacity=1, waitlist_capacity=4)
    try:
        _seed(db, slot.id, "confirmed", count=1)

        row = _find(_get_slots(client, restaurant.id), slot.id)
        assert row["can_reserve"] is False
        assert row["can_join_waitlist"] is True
        assert row["is_waitlist_full"] is False
        assert row["confirmed_remaining"] == 0
        assert row["waitlist_remaining"] == 4
    finally:
        _drop(db, slot, restaurant)


# ---------------------------------------------------------------------------
# 4. Confirmed-full and waitlist-full
# ---------------------------------------------------------------------------

def test_confirmed_full_and_waitlist_full(client: TestClient, db: Session):
    slot, restaurant = _make_slot(db, capacity=1, waitlist_capacity=2)
    try:
        _seed(db, slot.id, "confirmed", count=1)
        _seed(db, slot.id, "waitlisted", count=2)

        row = _find(_get_slots(client, restaurant.id), slot.id)
        assert row["can_reserve"] is False
        assert row["can_join_waitlist"] is False
        assert row["is_waitlist_full"] is True
        assert row["confirmed_remaining"] == 0
        assert row["waitlist_remaining"] == 0
    finally:
        _drop(db, slot, restaurant)


# ---------------------------------------------------------------------------
# 5. Cancelled reservations excluded
# ---------------------------------------------------------------------------

def test_cancelled_reservations_excluded_from_confirmed_count(client: TestClient, db: Session):
    slot, restaurant = _make_slot(db, capacity=1, waitlist_capacity=4)
    try:
        _seed(db, slot.id, "cancelled", count=3)  # would fill capacity=1 many times over if miscounted

        row = _find(_get_slots(client, restaurant.id), slot.id)
        assert row["can_reserve"] is True
        assert row["confirmed_remaining"] == 1
    finally:
        _drop(db, slot, restaurant)


# ---------------------------------------------------------------------------
# 6 & 7. Waitlisted reservations excluded from confirmed capacity, counted
#         only toward waitlist occupancy
# ---------------------------------------------------------------------------

def test_waitlisted_excluded_from_confirmed_but_counted_in_waitlist(
    client: TestClient, db: Session
):
    slot, restaurant = _make_slot(db, capacity=2, waitlist_capacity=3)
    try:
        # Seed waitlisted rows directly (a state the API itself would only allow
        # once confirmed capacity is full) to independently prove the read
        # model's status-counting rule, not just the API's own gate.
        _seed(db, slot.id, "waitlisted", count=2)

        row = _find(_get_slots(client, restaurant.id), slot.id)
        # Confirmed capacity is untouched by waitlisted rows.
        assert row["confirmed_remaining"] == 2
        assert row["can_reserve"] is True
        # Waitlist occupancy reflects the 2 waitlisted rows.
        assert row["waitlist_remaining"] == 1  # 3 - 2
    finally:
        _drop(db, slot, restaurant)


# ---------------------------------------------------------------------------
# 8. Response is non-negative and internally consistent
# ---------------------------------------------------------------------------

def test_response_non_negative_and_internally_consistent(client: TestClient, db: Session):
    slot, restaurant = _make_slot(db, capacity=1, waitlist_capacity=1)
    try:
        _seed(db, slot.id, "confirmed", count=1)
        _seed(db, slot.id, "waitlisted", count=1)

        row = _find(_get_slots(client, restaurant.id), slot.id)
        assert row["confirmed_remaining"] >= 0
        assert row["waitlist_remaining"] >= 0
        assert row["confirmed_remaining"] == 0
        assert row["waitlist_remaining"] == 0

        # Internal consistency: can_reserve and (can_join_waitlist or is_waitlist_full)
        # are mutually exclusive, and can_join_waitlist / is_waitlist_full never
        # both true. A full waitlist never disables a directly reservable slot.
        assert row["can_reserve"] is False
        assert row["is_waitlist_full"] is True
        assert row["can_join_waitlist"] is False
        assert not (row["can_join_waitlist"] and row["is_waitlist_full"])
        assert not (row["can_reserve"] and row["is_waitlist_full"])
        assert not (row["can_reserve"] and row["can_join_waitlist"])
    finally:
        _drop(db, slot, restaurant)


def test_can_join_waitlist_never_disables_a_reservable_slot(client: TestClient, db: Session):
    """A slot with confirmed capacity remaining is always can_reserve=True,
    regardless of how full its waitlist independently is — a full waitlist
    must never disable direct reservation."""
    slot, restaurant = _make_slot(db, capacity=4, waitlist_capacity=1)
    try:
        _seed(db, slot.id, "waitlisted", count=1)  # waitlist "full" at capacity=1

        row = _find(_get_slots(client, restaurant.id), slot.id)
        assert row["can_reserve"] is True
        assert row["can_join_waitlist"] is False
        assert row["is_waitlist_full"] is False
    finally:
        _drop(db, slot, restaurant)


# ---------------------------------------------------------------------------
# 9. Existing slot-list response remains backward compatible
# ---------------------------------------------------------------------------

def test_existing_slot_fields_remain_backward_compatible(client: TestClient, db: Session):
    slot, restaurant = _make_slot(db, capacity=3, waitlist_capacity=4)
    try:
        row = _find(_get_slots(client, restaurant.id), slot.id)
        assert row["id"] == str(slot.id)
        assert row["restaurant_id"] == str(restaurant.id)
        assert row["capacity"] == 3
        assert "starts_at" in row
        assert "ends_at" in row
        assert "created_at" in row
        assert "updated_at" in row
    finally:
        _drop(db, slot, restaurant)


# ---------------------------------------------------------------------------
# N+1 avoidance
# ---------------------------------------------------------------------------

def test_slot_list_query_count_does_not_scale_with_slot_count(client: TestClient, db: Session):
    """
    Proves get_slots_with_availability issues a constant number of queries
    regardless of how many slots the restaurant has (2 GROUP BY aggregates
    total, not 2-per-slot) — a restaurant with 3 slots and one with 6 slots
    must produce the identical query count for this endpoint.
    """
    restaurant_a, slots_a = _make_restaurant_with_slots(db, n=3)
    restaurant_b, slots_b = _make_restaurant_with_slots(db, n=6)
    try:
        # A couple of reservations so the aggregate queries have real rows to group.
        _seed(db, slots_a[0].id, "confirmed", count=1)
        _seed(db, slots_b[0].id, "confirmed", count=1)
        _seed(db, slots_b[1].id, "waitlisted", count=1)

        with _QueryCounter() as qc_a:
            resp_a = client.get(f"/restaurants/{restaurant_a.id}/slots")
        assert resp_a.status_code == 200
        assert len(resp_a.json()) == 3
        count_a = qc_a.count

        with _QueryCounter() as qc_b:
            resp_b = client.get(f"/restaurants/{restaurant_b.id}/slots")
        assert resp_b.status_code == 200
        assert len(resp_b.json()) == 6
        count_b = qc_b.count

        assert count_a == count_b, (
            f"query count scaled with slot count ({count_a} for 3 slots vs "
            f"{count_b} for 6 slots) — indicates an N+1 regression"
        )
    finally:
        _drop(db, slots_a, restaurant_a)
        _drop(db, slots_b, restaurant_b)


# ---------------------------------------------------------------------------
# Restaurant-not-found still 404s (unchanged behavior)
# ---------------------------------------------------------------------------

def test_unknown_restaurant_still_404s(client: TestClient):
    resp = client.get(f"/restaurants/{uuid.uuid4()}/slots")
    assert resp.status_code == 404
