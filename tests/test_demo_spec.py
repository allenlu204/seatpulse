"""
tests/test_demo_spec.py

Pure unit tests for scripts/demo_spec.py.

No database. No SQLAlchemy imports. No fixtures from conftest.py.
All tests are pure functions of fixed inputs.
"""
from __future__ import annotations

import uuid
from datetime import date, datetime, timezone

import pytest

from scripts.demo_spec import (
    aggregate_counts,
    all_slot_specs,
    demo_customer_id,
    demo_reservation_id,
    demo_restaurant_id,
    demo_slot_id,
    fake_reservation_specs,
    restaurant_specs,
    slot_dates,
    slot_ranges,
)

# Fixed Day 0 — explicit date, no system clock.
_DAY0 = date(2026, 8, 1)


def test_six_stable_unique_restaurant_ids() -> None:
    """Six restaurants produce six distinct, stable UUIDs."""
    specs = restaurant_specs()
    ids_first  = [demo_restaurant_id(s.key) for s in specs]
    ids_second = [demo_restaurant_id(s.key) for s in specs]
    assert len(ids_first) == 6
    assert len(set(ids_first)) == 6
    assert ids_first == ids_second


def test_same_inputs_produce_same_ids() -> None:
    """Restaurant ID, slot ID, customer ID, and reservation ID are all stable."""
    rid = demo_restaurant_id("pine")
    assert demo_restaurant_id("pine") == rid

    starts = datetime(2026, 8, 1, 1, 0, 0, tzinfo=timezone.utc)
    sid = demo_slot_id(rid, starts)
    assert demo_slot_id(rid, starts) == sid

    cid = demo_customer_id(sid, "confirmed", 1)
    assert demo_customer_id(sid, "confirmed", 1) == cid

    res_id = demo_reservation_id(sid, cid)
    assert demo_reservation_id(sid, cid) == res_id


def test_different_slot_times_produce_different_ids() -> None:
    """Two slots for the same restaurant at different times get different IDs."""
    rid = demo_restaurant_id("moon")
    t1 = datetime(2026, 8, 1,  1, 0, 0, tzinfo=timezone.utc)
    t2 = datetime(2026, 8, 1, 11, 0, 0, tzinfo=timezone.utc)
    assert demo_slot_id(rid, t1) != demo_slot_id(rid, t2)


def test_day0_to_day6_produces_42_occurrences() -> None:
    """7 days × 6 time ranges = exactly 42 (date, time-range) occurrences per restaurant."""
    dates = slot_dates(_DAY0)
    assert len(dates) == 7
    assert dates[0] == _DAY0
    assert len(dates) * len(slot_ranges()) == 42


def test_six_exact_taipei_time_ranges() -> None:
    """Slot ranges match the locked Asia/Taipei hours; minutes are all zero."""
    ranges = slot_ranges()
    assert len(ranges) == 6
    expected_hours = [(9, 11), (11, 13), (13, 15), (15, 17), (17, 19), (19, 21)]
    for sr, (sh, eh) in zip(ranges, expected_hours):
        assert (sr.start_hour, sr.end_hour) == (sh, eh)
        assert sr.start_minute == 0
        assert sr.end_minute == 0


def test_all_generated_utc_timestamps_are_aware() -> None:
    """Every starts_at_utc and ends_at_utc in the full slot set carries tzinfo."""
    for slot in all_slot_specs(_DAY0):
        assert slot.starts_at_utc.tzinfo is not None, (
            f"starts_at_utc naive on slot {slot.slot_id}"
        )
        assert slot.ends_at_utc.tzinfo is not None, (
            f"ends_at_utc naive on slot {slot.slot_id}"
        )


def test_exactly_252_unique_slot_ids() -> None:
    """Full slot generation yields exactly 252 slots with no duplicate IDs."""
    slots = all_slot_specs(_DAY0)
    assert len(slots) == 252
    assert len({s.slot_id for s in slots}) == 252


def test_fake_customer_ids_differ_by_slot_queue_type_and_position() -> None:
    """Customer IDs vary across all three dimensions of identity."""
    slots = all_slot_specs(_DAY0)
    sid_a, sid_b = slots[0].slot_id, slots[1].slot_id

    # Different slot, same queue_type and position
    assert demo_customer_id(sid_a, "confirmed", 1) != demo_customer_id(sid_b, "confirmed", 1)
    # Same slot, different queue_type
    assert demo_customer_id(sid_a, "confirmed", 1) != demo_customer_id(sid_a, "waitlisted", 1)
    # Same slot and queue_type, different position
    assert demo_customer_id(sid_a, "confirmed", 1) != demo_customer_id(sid_a, "confirmed", 2)


def test_reservation_ids_are_deterministic_and_unique() -> None:
    """Reservation IDs are stable on repeated calls; no two rows share an ID."""
    slots = all_slot_specs(_DAY0)
    # Stability check
    cid = demo_customer_id(slots[0].slot_id, "confirmed", 1)
    r1 = demo_reservation_id(slots[0].slot_id, cid)
    r2 = demo_reservation_id(slots[0].slot_id, cid)
    assert r1 == r2
    # Uniqueness across all 1218 fake reservation specs
    all_ids: set[uuid.UUID] = set()
    for slot in slots:
        for spec in fake_reservation_specs(slot):
            assert spec.reservation_id not in all_ids, "Duplicate reservation ID"
            all_ids.add(spec.reservation_id)
    assert len(all_ids) == 1218


def test_per_restaurant_occupancy_profiles_are_exact() -> None:
    """Each restaurant spec carries the locked confirmed and waitlisted counts."""
    expected = {
        "pine":   (4, 4),
        "bamboo": (2, 0),
        "plum":   (0, 0),
        "snow":   (4, 0),
        "moon":   (4, 3),
        "flower": (4, 4),
    }
    for spec in restaurant_specs():
        assert (spec.confirmed, spec.waitlisted) == expected[spec.key], (
            f"{spec.key}: expected confirmed={expected[spec.key][0]}, "
            f"waitlisted={expected[spec.key][1]}; "
            f"got confirmed={spec.confirmed}, waitlisted={spec.waitlisted}"
        )


def test_totals_equal_756_462_1218() -> None:
    """Aggregate counts match the locked demo spec totals."""
    counts = aggregate_counts(_DAY0)
    assert counts["restaurants"] == 6
    assert counts["occurrences"] == 42
    assert counts["slots"] == 252
    assert counts["confirmed"] == 756
    assert counts["waitlisted"] == 462
    assert counts["total_reservations"] == 1218


def test_invalid_inputs_are_rejected() -> None:
    """Unknown key, bad queue_type, position < 1, and naive datetime all raise ValueError."""
    with pytest.raises(ValueError, match="Unknown restaurant key"):
        demo_restaurant_id("doesnotexist")

    slots = all_slot_specs(_DAY0)
    sid = slots[0].slot_id

    with pytest.raises(ValueError, match="Invalid queue_type"):
        demo_customer_id(sid, "rejected", 1)

    with pytest.raises(ValueError, match="position"):
        demo_customer_id(sid, "confirmed", 0)

    rid = demo_restaurant_id("pine")
    naive = datetime(2026, 8, 1, 1, 0, 0)  # no tzinfo
    with pytest.raises(ValueError, match="timezone-aware"):
        demo_slot_id(rid, naive)
