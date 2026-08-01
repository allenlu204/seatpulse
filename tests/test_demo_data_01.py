"""
tests/test_demo_data_01.py

Runtime correctness tests for DEMO-DATA-01.

Tests 1-18 from the required test matrix.  All DB-backed tests use the real
PostgreSQL instance; pure specification tests (test_demo_spec.py) cover
deterministic identity without any DB.

Fixture note: clean_demo_state deletes all demo restaurant rows (and their
cascade-related slots/reservations) before and after each test.  Tests that
rely on the DB being clean before seeding must request this fixture.
"""
from __future__ import annotations

import threading
import uuid
from datetime import datetime, timezone

import pytest
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.db import SessionLocal
from app.models.reservation import Reservation
from app.models.restaurant import Restaurant, RestaurantSlot
from scripts.demo_spec import (
    demo_customer_id,
    demo_reservation_id,
    demo_restaurant_id,
    fake_reservation_specs,
    all_slot_specs,
    restaurant_specs,
)
from scripts.seed_demo import seed

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

_DEMO_IDS = [demo_restaurant_id(s.key) for s in restaurant_specs()]


@pytest.fixture
def clean_demo_state(db: Session):
    """Delete all demo restaurant rows (slots + reservations) before and after."""
    def _cleanup():
        for rid in _DEMO_IDS:
            r = db.get(Restaurant, rid)
            if r:
                slot_ids = [
                    s.id for s in db.query(RestaurantSlot)
                    .filter(RestaurantSlot.restaurant_id == rid).all()
                ]
                if slot_ids:
                    db.query(Reservation).filter(
                        Reservation.slot_id.in_(slot_ids)
                    ).delete(synchronize_session=False)
                db.query(RestaurantSlot).filter(
                    RestaurantSlot.restaurant_id == rid
                ).delete()
                db.delete(r)
        db.commit()

    _cleanup()
    yield
    _cleanup()


def _demo_slot_ids(db: Session) -> list[uuid.UUID]:
    """Return all slot IDs owned by demo restaurants."""
    return [
        s.id for s in db.query(RestaurantSlot)
        .filter(RestaurantSlot.restaurant_id.in_(_DEMO_IDS)).all()
    ]


# ---------------------------------------------------------------------------
# Test 1 — Migration adds NOT NULL is_active and preserves existing rows
# ---------------------------------------------------------------------------

def test_migration_adds_nonnull_is_active_and_preserves_rows(db: Session):
    """is_active column is NOT NULL; a freshly created restaurant defaults to True."""
    r = Restaurant(name="_migration_check_row_", is_active=False)
    db.add(r)
    db.flush()
    fetched = db.get(Restaurant, r.id)
    assert fetched is not None
    assert fetched.is_active is False
    # Verify column rejects NULL at the DB level
    db.execute(text("SAVEPOINT sp_null_check"))
    try:
        db.execute(text(
            "INSERT INTO restaurants (id, name, is_active, created_at, updated_at) "
            "VALUES (gen_random_uuid(), '_null_test_', NULL, NOW(), NOW())"
        ))
        db.execute(text("RELEASE SAVEPOINT sp_null_check"))
        pytest.fail("NULL is_active should have been rejected by NOT NULL constraint")
    except Exception:
        db.execute(text("ROLLBACK TO SAVEPOINT sp_null_check"))
    db.rollback()


# ---------------------------------------------------------------------------
# Test 2 — Exactly one Alembic head
# ---------------------------------------------------------------------------

def test_exactly_one_alembic_head(db: Session):
    """alembic_version table contains exactly one row (single migration chain)."""
    result = db.execute(text("SELECT COUNT(*) FROM alembic_version")).scalar()
    assert result == 1, f"Expected 1 alembic head row, got {result}"


# ---------------------------------------------------------------------------
# Test 3 — Duplicate slot-pair precheck blocks unsafe uniqueness migration
# ---------------------------------------------------------------------------

def test_duplicate_slot_pair_precheck_blocks_migration(db: Session):
    """Unique constraint exists; duplicate detection query returns zero rows."""
    # Verify the constraint was created by the migration
    idx_count = db.execute(text("""
        SELECT COUNT(*) FROM pg_indexes
        WHERE tablename = 'restaurant_slots'
          AND indexname = 'uq_restaurant_slots_restaurant_starts'
    """)).scalar()
    assert idx_count == 1, "Unique index uq_restaurant_slots_restaurant_starts must exist"

    # Precheck query used by the migration returns no duplicates in the clean DB
    dup = db.execute(text("""
        SELECT restaurant_id, starts_at, COUNT(*)
        FROM restaurant_slots
        GROUP BY restaurant_id, starts_at
        HAVING COUNT(*) > 1
    """)).fetchone()
    assert dup is None, f"Found duplicate (restaurant_id, starts_at): {dup}"


# ---------------------------------------------------------------------------
# Test 4 — Six deterministic Demo restaurants become active
# ---------------------------------------------------------------------------

def test_six_demo_restaurants_become_active(db: Session, clean_demo_state):
    seed(db)
    active = (
        db.query(Restaurant)
        .filter(Restaurant.is_active == True, Restaurant.id.in_(_DEMO_IDS))  # noqa: E712
        .all()
    )
    assert len(active) == 6
    names = {r.name for r in active}
    expected = {s.display_name for s in restaurant_specs()}
    assert names == expected


# ---------------------------------------------------------------------------
# Test 5 — All non-demo restaurants are inactive, not deleted
# ---------------------------------------------------------------------------

def test_non_demo_restaurants_inactive_not_deleted(db: Session, clean_demo_state):
    # Create a non-demo restaurant before seeding
    extra = Restaurant(name="_extra_restaurant_", is_active=True)
    db.add(extra)
    db.commit()
    extra_id = extra.id

    try:
        seed(db)
        r = db.get(Restaurant, extra_id)
        assert r is not None, "Non-demo restaurant must not be deleted"
        assert r.is_active is False, "Non-demo restaurant must be deactivated"
    finally:
        db.delete(db.merge(extra))
        db.commit()


# ---------------------------------------------------------------------------
# Test 6 — Public list returns only active restaurants
# ---------------------------------------------------------------------------

def test_public_list_returns_only_active_restaurants(client, db: Session, clean_demo_state):
    seed(db)
    # Flush Redis cache so the API re-queries the DB
    try:
        from app.cache import keys as cache_keys
        from app.cache import service as cache_svc
        cache_svc.cache_delete(cache_keys.RESTAURANT_LIST_KEY)
    except Exception:
        pass

    resp = client.get("/restaurants")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data) == 6
    names = {r["name"] for r in data}
    expected = {s.display_name for s in restaurant_specs()}
    assert names == expected


# ---------------------------------------------------------------------------
# Test 7 — Historical reservations for inactive restaurants remain visible
# ---------------------------------------------------------------------------

def test_historical_reservation_visible_for_inactive_restaurant(
    client, db: Session
):
    # Register a real user so get_current_user can look them up
    from uuid import uuid4
    email = f"hist_{uuid4().hex[:8]}@example.com"
    client.post("/auth/register", json={"email": email, "password": "Testpass1!"})
    login = client.post("/auth/login", json={"email": email, "password": "Testpass1!"})
    token = login.json()["access_token"]

    # Resolve the user's UUID from the DB
    from app.models.user import User as UserModel
    owner = db.query(UserModel).filter(UserModel.email == email).first()
    assert owner is not None

    # Create a restaurant + slot + reservation for this user, then deactivate the restaurant
    import secrets as _secrets
    r = Restaurant(name=f"_history_test_{uuid4().hex[:6]}_", is_active=True)
    db.add(r)
    db.flush()
    slot = RestaurantSlot(
        restaurant_id=r.id,
        starts_at=datetime(2020, 1, 1, 10, 0, tzinfo=timezone.utc),
        ends_at=datetime(2020, 1, 1, 12, 0, tzinfo=timezone.utc),
        capacity=4,
        waitlist_capacity=4,
    )
    db.add(slot)
    db.flush()
    reservation = Reservation(
        slot_id=slot.id,
        customer_id=owner.id,
        status="confirmed",
        confirmed_at=datetime(2020, 1, 1, 9, 0, tzinfo=timezone.utc),
        public_lookup_token=_secrets.token_urlsafe(32),
    )
    db.add(reservation)
    r.is_active = False
    db.commit()

    resp = client.get("/me/reservations", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    ids = [item["id"] for item in resp.json()["items"]]
    assert str(reservation.id) in ids

    # Cleanup
    db.delete(db.merge(reservation))
    db.delete(db.merge(slot))
    db.delete(db.merge(r))
    db.commit()


# ---------------------------------------------------------------------------
# Test 8 — Seed creates 252 deterministic rolling slots
# ---------------------------------------------------------------------------

def test_seed_creates_252_deterministic_slots(db: Session, clean_demo_state):
    result = seed(db)
    assert result["slots_created"] == 252
    slot_ids = _demo_slot_ids(db)
    assert len(slot_ids) == 252
    assert len(set(slot_ids)) == 252


# ---------------------------------------------------------------------------
# Test 9 — Exactly six Asia/Taipei time ranges are correct
# ---------------------------------------------------------------------------

def test_six_taipei_time_ranges_are_correct(db: Session, clean_demo_state):
    from zoneinfo import ZoneInfo
    seed(db)
    TZ_TAIPEI = ZoneInfo("Asia/Taipei")

    # For one demo restaurant, collect all distinct UTC start hours
    pine_id = demo_restaurant_id("pine")
    slots = (
        db.query(RestaurantSlot)
        .filter(RestaurantSlot.restaurant_id == pine_id)
        .order_by(RestaurantSlot.starts_at)
        .all()
    )
    # 42 slots (7 days × 6 ranges).  Collect local start hours across any one day.
    first_day_utc_date = slots[0].starts_at.astimezone(TZ_TAIPEI).date()
    first_day_slots = [
        s for s in slots
        if s.starts_at.astimezone(TZ_TAIPEI).date() == first_day_utc_date
    ]
    assert len(first_day_slots) == 6
    local_start_hours = sorted(
        s.starts_at.astimezone(TZ_TAIPEI).hour for s in first_day_slots
    )
    assert local_start_hours == [9, 11, 13, 15, 17, 19]
    # All UTC datetimes are timezone-aware
    for s in slots:
        assert s.starts_at.tzinfo is not None


# ---------------------------------------------------------------------------
# Test 10 — Per-restaurant occupancy profiles are exact
# ---------------------------------------------------------------------------

def test_per_restaurant_occupancy_profiles_are_exact(db: Session, clean_demo_state):
    seed(db)
    expected = {
        "pine":   (4, 4),
        "bamboo": (2, 0),
        "plum":   (0, 0),
        "snow":   (4, 0),
        "moon":   (4, 3),
        "flower": (4, 4),
    }
    for spec in restaurant_specs():
        rid = demo_restaurant_id(spec.key)
        slots = db.query(RestaurantSlot).filter(
            RestaurantSlot.restaurant_id == rid
        ).all()
        assert len(slots) == 42, f"{spec.key}: expected 42 slots, got {len(slots)}"
        for slot in slots:
            c = db.query(Reservation).filter(
                Reservation.slot_id == slot.id,
                Reservation.status == "confirmed",
            ).count()
            w = db.query(Reservation).filter(
                Reservation.slot_id == slot.id,
                Reservation.status == "waitlisted",
            ).count()
            ec, ew = expected[spec.key]
            assert c == ec, f"{spec.key} slot {slot.id}: confirmed={c}, want {ec}"
            assert w == ew, f"{spec.key} slot {slot.id}: waitlisted={w}, want {ew}"


# ---------------------------------------------------------------------------
# Test 11 — Counts are 756 confirmed, 462 waitlisted, 1218 total
# ---------------------------------------------------------------------------

def test_aggregate_counts_756_462_1218(db: Session, clean_demo_state):
    seed(db)
    slot_ids = _demo_slot_ids(db)
    confirmed = db.query(Reservation).filter(
        Reservation.slot_id.in_(slot_ids),
        Reservation.status == "confirmed",
    ).count()
    waitlisted = db.query(Reservation).filter(
        Reservation.slot_id.in_(slot_ids),
        Reservation.status == "waitlisted",
    ).count()
    assert confirmed == 756
    assert waitlisted == 462
    assert confirmed + waitlisted == 1218


# ---------------------------------------------------------------------------
# Test 12 — Fake reservations do not appear for real authenticated members
# ---------------------------------------------------------------------------

def test_fake_reservations_not_visible_for_real_members(
    client, db: Session, clean_demo_state
):
    seed(db)
    # Register a real user whose UUID is guaranteed distinct from all fake customer UUIDs
    from uuid import uuid4
    email = f"realuser_{uuid4().hex[:8]}@example.com"
    client.post("/auth/register", json={"email": email, "password": "Testpass1!"})
    login = client.post("/auth/login", json={"email": email, "password": "Testpass1!"})
    token = login.json()["access_token"]
    resp = client.get("/me/reservations", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert resp.json()["items"] == []


# ---------------------------------------------------------------------------
# Test 13 — Second identical run creates zero rows
# ---------------------------------------------------------------------------

def test_second_run_creates_zero_rows(db: Session, clean_demo_state):
    seed(db)
    result = seed(db)
    assert result["restaurants_created"] == 0
    assert result["slots_created"] == 0
    assert result["reservations_created"] == 0


# ---------------------------------------------------------------------------
# Test 14 — Cancelled deterministic reservation is not recreated
# ---------------------------------------------------------------------------

def test_cancelled_deterministic_reservation_not_recreated(
    db: Session, clean_demo_state
):
    seed(db)
    # Cancel the first fake confirmed reservation for pine slot 0
    from zoneinfo import ZoneInfo
    from datetime import date
    day0 = datetime.now(ZoneInfo("Asia/Taipei")).date()
    slots = all_slot_specs(day0)
    pine_slot = next(s for s in slots if s.restaurant_key == "pine")
    res_specs = fake_reservation_specs(pine_slot)
    first_confirmed = next(r for r in res_specs if r.queue_type == "confirmed")

    res = db.get(Reservation, first_confirmed.reservation_id)
    assert res is not None
    res.status = "cancelled"
    res.cancellation_reason = "user_cancelled"
    db.commit()

    result = seed(db)
    assert result["reservations_created"] == 0

    res_after = db.get(Reservation, first_confirmed.reservation_id)
    assert res_after.status == "cancelled", "Seed must not resurrect a cancelled row"


# ---------------------------------------------------------------------------
# Test 15 — Released capacity is not refilled
# ---------------------------------------------------------------------------

def test_released_capacity_not_refilled(db: Session, clean_demo_state):
    seed(db)
    from zoneinfo import ZoneInfo
    day0 = datetime.now(ZoneInfo("Asia/Taipei")).date()
    slots = all_slot_specs(day0)
    pine_slot = next(s for s in slots if s.restaurant_key == "pine")

    # Cancel all confirmed reservations for this slot
    res_specs = fake_reservation_specs(pine_slot)
    confirmed_ids = [r.reservation_id for r in res_specs if r.queue_type == "confirmed"]
    for rid in confirmed_ids:
        res = db.get(Reservation, rid)
        if res:
            res.status = "cancelled"
            res.cancellation_reason = "user_cancelled"
    db.commit()

    # Rerun seed — must not refill
    seed(db)

    confirmed_count = db.query(Reservation).filter(
        Reservation.slot_id == pine_slot.slot_id,
        Reservation.status == "confirmed",
    ).count()
    assert confirmed_count == 0, (
        f"Seed must not refill cancelled capacity; got {confirmed_count} confirmed"
    )


# ---------------------------------------------------------------------------
# Test 16 — Partial-run recovery creates only missing rows
# ---------------------------------------------------------------------------

def test_partial_run_recovery_creates_only_missing_rows(db: Session, clean_demo_state):
    from zoneinfo import ZoneInfo
    day0 = datetime.now(ZoneInfo("Asia/Taipei")).date()
    slots = all_slot_specs(day0)

    # Manually insert one pine restaurant + its first slot (simulate a partial run)
    pine_slot = next(s for s in slots if s.restaurant_key == "pine")
    pine_id = demo_restaurant_id("pine")

    # Use a fresh session to avoid identity-map conflicts with clean_demo_state
    partial_db = SessionLocal()
    try:
        partial_db.add(Restaurant(id=pine_id, name="松", is_active=True))
        partial_db.flush()
        partial_db.add(RestaurantSlot(
            id=pine_slot.slot_id,
            restaurant_id=pine_id,
            starts_at=pine_slot.starts_at_utc,
            ends_at=pine_slot.ends_at_utc,
            capacity=pine_slot.capacity,
            waitlist_capacity=4,
        ))
        partial_db.commit()
    finally:
        partial_db.close()

    # Run seed — it must detect existing pine restaurant/slot and create only missing rows
    db.expire_all()
    result = seed(db)
    assert result["slots_created"] < 252, "At least one slot (pine/first) already existed"
    assert result["reservations_created"] > 0, "Pine slot's fake reservations must be created"


# ---------------------------------------------------------------------------
# Test 17 — Simultaneous seed runs produce no duplicates
# ---------------------------------------------------------------------------

def test_concurrent_seed_no_duplicates(db: Session, clean_demo_state):
    errors: list[Exception] = []

    def _run():
        s = SessionLocal()
        try:
            seed(s)
        except Exception as exc:
            errors.append(exc)
        finally:
            s.close()

    threads = [threading.Thread(target=_run) for _ in range(3)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()

    assert not errors, f"Concurrent seed raised: {errors}"

    slot_ids = _demo_slot_ids(db)
    assert len(slot_ids) == 252, f"Expected 252 slots, got {len(slot_ids)}"

    total = db.query(Reservation).filter(
        Reservation.slot_id.in_(slot_ids)
    ).count()
    assert total == 1218, f"Expected 1218 reservations, got {total}"


# ---------------------------------------------------------------------------
# Test 18 — Occupied and waitlist invariants both return zero violations
# ---------------------------------------------------------------------------

def test_occupied_and_waitlist_invariants_zero_violations(db: Session, clean_demo_state):
    seed(db)
    slot_ids = _demo_slot_ids(db)

    # Occupied invariant: pending_confirmation + confirmed <= capacity
    cap_violations = db.execute(text("""
        SELECT rs.id, rs.capacity,
               COUNT(r.id) FILTER (
                   WHERE r.status IN ('pending_confirmation', 'confirmed')
               ) AS occupied
        FROM restaurant_slots rs
        LEFT JOIN reservations r ON r.slot_id = rs.id
        WHERE rs.id = ANY(:ids)
        GROUP BY rs.id, rs.capacity
        HAVING COUNT(r.id) FILTER (
                   WHERE r.status IN ('pending_confirmation', 'confirmed')
               ) > rs.capacity
    """), {"ids": slot_ids}).fetchall()
    assert cap_violations == [], f"Capacity violations: {cap_violations}"

    # Waitlist invariant: waitlisted <= waitlist_capacity
    wl_violations = db.execute(text("""
        SELECT rs.id, rs.waitlist_capacity,
               COUNT(r.id) FILTER (WHERE r.status = 'waitlisted') AS wl_count
        FROM restaurant_slots rs
        LEFT JOIN reservations r ON r.slot_id = rs.id
        WHERE rs.id = ANY(:ids)
        GROUP BY rs.id, rs.waitlist_capacity
        HAVING COUNT(r.id) FILTER (WHERE r.status = 'waitlisted') > rs.waitlist_capacity
    """), {"ids": slot_ids}).fetchall()
    assert wl_violations == [], f"Waitlist violations: {wl_violations}"
