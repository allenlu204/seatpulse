"""
scripts/demo_spec.py

Pure deterministic seed specification for SeatPulse Demo Data Lane.

No database access. No SQLAlchemy imports. No random token generation.
No system clock reads. All public functions are pure transformations of
their arguments.

Public tokens (public_lookup_token) are explicitly excluded: they remain
random at database-insertion time and are never derived here.
"""
from __future__ import annotations

import uuid
from datetime import date, datetime, timedelta, timezone
from typing import NamedTuple
from zoneinfo import ZoneInfo

# ---------------------------------------------------------------------------
# Root namespace — derived once from a stable URL string, never changes.
# ---------------------------------------------------------------------------
DEMO_NAMESPACE: uuid.UUID = uuid.uuid5(uuid.NAMESPACE_URL, "seatpulse:demo-seed:v1")

_TZ_TAIPEI = ZoneInfo("Asia/Taipei")
_ALLOWED_QUEUE_TYPES: frozenset[str] = frozenset({"confirmed", "waitlisted"})


# ---------------------------------------------------------------------------
# Typed structures
# ---------------------------------------------------------------------------

class RestaurantSpec(NamedTuple):
    key: str           # stable identity key, never changes
    display_name: str  # mutable display name (Chinese character)
    capacity: int
    confirmed: int     # confirmed rows per slot
    waitlisted: int    # waitlisted rows per slot


class SlotRange(NamedTuple):
    start_hour: int
    start_minute: int
    end_hour: int
    end_minute: int


class SlotSpec(NamedTuple):
    slot_id: uuid.UUID
    restaurant_id: uuid.UUID
    restaurant_key: str
    starts_at_utc: datetime   # always timezone-aware UTC
    ends_at_utc: datetime     # always timezone-aware UTC
    capacity: int
    confirmed: int
    waitlisted: int


class FakeReservationSpec(NamedTuple):
    reservation_id: uuid.UUID
    slot_id: uuid.UUID
    customer_id: uuid.UUID
    queue_type: str  # "confirmed" or "waitlisted"
    position: int    # 1-indexed within queue_type for this slot


# ---------------------------------------------------------------------------
# Locked restaurant data
# ---------------------------------------------------------------------------

_RESTAURANT_SPECS: tuple[RestaurantSpec, ...] = (
    RestaurantSpec("pine",   "松", 4, 4, 4),
    RestaurantSpec("bamboo", "竹", 4, 2, 0),
    RestaurantSpec("plum",   "梅", 4, 0, 0),
    RestaurantSpec("snow",   "雪", 4, 4, 0),
    RestaurantSpec("moon",   "月", 4, 4, 3),
    RestaurantSpec("flower", "花", 4, 4, 4),
)

_KEY_TO_SPEC: dict[str, RestaurantSpec] = {s.key: s for s in _RESTAURANT_SPECS}

_SLOT_RANGES: tuple[SlotRange, ...] = (
    SlotRange( 9, 0, 11, 0),
    SlotRange(11, 0, 13, 0),
    SlotRange(13, 0, 15, 0),
    SlotRange(15, 0, 17, 0),
    SlotRange(17, 0, 19, 0),
    SlotRange(19, 0, 21, 0),
)


# ---------------------------------------------------------------------------
# ID generators
# ---------------------------------------------------------------------------

def demo_restaurant_id(key: str) -> uuid.UUID:
    """Return the deterministic UUID for a demo restaurant stable key."""
    if key not in _KEY_TO_SPEC:
        raise ValueError(
            f"Unknown restaurant key: {key!r}. Valid keys: {sorted(_KEY_TO_SPEC)}"
        )
    return uuid.uuid5(DEMO_NAMESPACE, f"restaurant:{key}")


def demo_slot_id(restaurant_id: uuid.UUID, starts_at_utc: datetime) -> uuid.UUID:
    """Return the deterministic UUID for a demo slot.

    starts_at_utc must be a timezone-aware datetime; naive datetimes are rejected.
    """
    if starts_at_utc.tzinfo is None:
        raise ValueError(
            "starts_at_utc must be timezone-aware; received a naive datetime"
        )
    iso = starts_at_utc.astimezone(timezone.utc).isoformat()
    return uuid.uuid5(DEMO_NAMESPACE, f"slot:{restaurant_id}:{iso}")


def demo_customer_id(slot_id: uuid.UUID, queue_type: str, position: int) -> uuid.UUID:
    """Return the deterministic fake customer UUID for a (slot, queue_type, position) triple.

    queue_type must be "confirmed" or "waitlisted".
    position is 1-indexed: the first position in a queue is 1.
    """
    if queue_type not in _ALLOWED_QUEUE_TYPES:
        raise ValueError(
            f"Invalid queue_type: {queue_type!r}. Allowed: {sorted(_ALLOWED_QUEUE_TYPES)}"
        )
    if position < 1:
        raise ValueError(f"position must be >= 1 (1-indexed); got {position!r}")
    return uuid.uuid5(DEMO_NAMESPACE, f"customer:{slot_id}:{queue_type}:{position}")


def demo_reservation_id(slot_id: uuid.UUID, fake_customer_id: uuid.UUID) -> uuid.UUID:
    """Return the deterministic UUID for a fake reservation row."""
    return uuid.uuid5(DEMO_NAMESPACE, f"reservation:{slot_id}:{fake_customer_id}")


# ---------------------------------------------------------------------------
# Specification generators
# ---------------------------------------------------------------------------

def restaurant_specs() -> tuple[RestaurantSpec, ...]:
    """Return all six restaurant specifications in locked order."""
    return _RESTAURANT_SPECS


def slot_dates(day0: date) -> tuple[date, ...]:
    """Return the 7 Asia/Taipei dates for Day 0 through Day 6.

    day0 is an explicit date argument. The system clock is never read here.
    """
    return tuple(day0 + timedelta(days=i) for i in range(7))


def slot_ranges() -> tuple[SlotRange, ...]:
    """Return the six locked Asia/Taipei local time ranges."""
    return _SLOT_RANGES


def all_slot_specs(day0: date) -> tuple[SlotSpec, ...]:
    """Return all 252 SlotSpec records for the given Day 0.

    Outer loop: restaurants (6). Inner loops: dates (7) then time ranges (6).
    All UTC datetimes are produced via ZoneInfo, never by fixed-offset arithmetic.
    """
    specs: list[SlotSpec] = []
    for r_spec in _RESTAURANT_SPECS:
        rid = demo_restaurant_id(r_spec.key)
        for d in slot_dates(day0):
            for sr in _SLOT_RANGES:
                starts_local = datetime(
                    d.year, d.month, d.day,
                    sr.start_hour, sr.start_minute,
                    tzinfo=_TZ_TAIPEI,
                )
                ends_local = datetime(
                    d.year, d.month, d.day,
                    sr.end_hour, sr.end_minute,
                    tzinfo=_TZ_TAIPEI,
                )
                starts_utc = starts_local.astimezone(timezone.utc)
                ends_utc = ends_local.astimezone(timezone.utc)
                sid = demo_slot_id(rid, starts_utc)
                specs.append(SlotSpec(
                    slot_id=sid,
                    restaurant_id=rid,
                    restaurant_key=r_spec.key,
                    starts_at_utc=starts_utc,
                    ends_at_utc=ends_utc,
                    capacity=r_spec.capacity,
                    confirmed=r_spec.confirmed,
                    waitlisted=r_spec.waitlisted,
                ))
    return tuple(specs)


def fake_reservation_specs(slot: SlotSpec) -> tuple[FakeReservationSpec, ...]:
    """Return all FakeReservationSpec records for a single slot.

    Confirmed positions (1..confirmed) come first, then waitlisted (1..waitlisted).
    Positions are 1-indexed.
    """
    result: list[FakeReservationSpec] = []
    for pos in range(1, slot.confirmed + 1):
        cid = demo_customer_id(slot.slot_id, "confirmed", pos)
        rid = demo_reservation_id(slot.slot_id, cid)
        result.append(FakeReservationSpec(rid, slot.slot_id, cid, "confirmed", pos))
    for pos in range(1, slot.waitlisted + 1):
        cid = demo_customer_id(slot.slot_id, "waitlisted", pos)
        rid = demo_reservation_id(slot.slot_id, cid)
        result.append(FakeReservationSpec(rid, slot.slot_id, cid, "waitlisted", pos))
    return tuple(result)


def aggregate_counts(day0: date) -> dict[str, int]:
    """Return the expected aggregate counts for the full demo dataset."""
    slots = all_slot_specs(day0)
    confirmed = sum(s.confirmed for s in slots)
    waitlisted = sum(s.waitlisted for s in slots)
    return {
        "restaurants": len(_RESTAURANT_SPECS),
        "occurrences": len(slot_dates(day0)) * len(_SLOT_RANGES),
        "slots": len(slots),
        "confirmed": confirmed,
        "waitlisted": waitlisted,
        "total_reservations": confirmed + waitlisted,
    }
