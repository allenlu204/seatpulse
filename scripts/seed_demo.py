#!/usr/bin/env python3
"""
SeatPulse six-restaurant demo seed.

Creates six deterministic Demo restaurants (松竹梅雪月花), a rolling seven-day
slot window, and pre-populated fake reservations for each slot.

Safe to run multiple times (idempotent and partial-run safe).

Rules:
  - Deterministic restaurant / slot / customer / reservation IDs.
  - Public lookup tokens are secure-random on first insert; never re-derived.
  - Second run creates zero new rows.
  - Cancelled fake reservations are not recreated.
  - Concurrent runs are safe: savepoints prevent session-aborting IntegrityErrors.
  - No restaurant or reservation rows are deleted.
  - All non-demo restaurants are set is_active = False (not deleted).
  - DATABASE_URL is read from environment; never printed.
  - Public lookup tokens are never printed in full.
"""
import os
import secrets
import sys
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db import SessionLocal
from app.models.reservation import Reservation
from app.models.restaurant import Restaurant, RestaurantSlot
from scripts.demo_spec import (
    all_slot_specs,
    demo_restaurant_id,
    fake_reservation_specs,
    restaurant_specs,
)

_TZ_TAIPEI = ZoneInfo("Asia/Taipei")
_SEED_WAITLIST_CAPACITY = 4


def seed(db: Session) -> dict[str, int]:
    """
    Seed six demo restaurants, rolling Day 0-6 slots, and fake reservations.

    Returns counts of rows created in this run (zero if already present).
    Does not push to any remote.
    """
    seed_time = datetime.now(timezone.utc)
    day0 = datetime.now(_TZ_TAIPEI).date()

    restaurants_created = 0
    restaurants_deactivated = 0
    slots_created = 0
    reservations_created = 0

    # ------------------------------------------------------------------
    # Step 1 — upsert six demo restaurants by deterministic PK
    # ------------------------------------------------------------------
    demo_ids: set = set()
    for spec in restaurant_specs():
        rid = demo_restaurant_id(spec.key)
        demo_ids.add(rid)

        sp = db.begin_nested()
        try:
            db.add(Restaurant(id=rid, name=spec.display_name, is_active=True,
                              updated_at=seed_time))
            db.flush()
            restaurants_created += 1
            sp.commit()
        except IntegrityError:
            sp.rollback()
            r = db.get(Restaurant, rid)
            if r is not None and not r.is_active:
                r.is_active = True
                r.updated_at = seed_time

    # ------------------------------------------------------------------
    # Step 2 — deactivate all restaurants not in the six demo set
    # ------------------------------------------------------------------
    non_demo = (
        db.query(Restaurant)
        .filter(Restaurant.is_active == True, ~Restaurant.id.in_(demo_ids))  # noqa: E712
        .all()
    )
    for r in non_demo:
        r.is_active = False
        r.updated_at = seed_time
        restaurants_deactivated += 1

    db.flush()

    # ------------------------------------------------------------------
    # Step 3 — upsert deterministic Day 0-6 slots for all six restaurants
    # ------------------------------------------------------------------
    slot_specs = all_slot_specs(day0)
    for slot_spec in slot_specs:
        sp = db.begin_nested()
        try:
            db.add(RestaurantSlot(
                id=slot_spec.slot_id,
                restaurant_id=slot_spec.restaurant_id,
                starts_at=slot_spec.starts_at_utc,
                ends_at=slot_spec.ends_at_utc,
                capacity=slot_spec.capacity,
                waitlist_capacity=_SEED_WAITLIST_CAPACITY,
            ))
            db.flush()
            slots_created += 1
            sp.commit()
        except IntegrityError:
            sp.rollback()

    db.flush()

    # ------------------------------------------------------------------
    # Step 4 — upsert fake reservations for every slot (partial-run safe)
    #
    # Check every expected position by deterministic PK.
    # A row that already exists (any status, including 'cancelled') is skipped.
    # The slot's occupied capacity is NOT refilled after cancellation.
    # ------------------------------------------------------------------
    for slot_spec in slot_specs:
        for res_spec in fake_reservation_specs(slot_spec):
            if db.get(Reservation, res_spec.reservation_id) is not None:
                continue

            if res_spec.queue_type == "confirmed":
                offset_us = res_spec.position - 1
                status = "confirmed"
                confirmed_at = seed_time
            else:
                offset_us = slot_spec.confirmed + (res_spec.position - 1)
                status = "waitlisted"
                confirmed_at = None

            created_at = seed_time + timedelta(microseconds=offset_us)

            sp = db.begin_nested()
            try:
                db.add(Reservation(
                    id=res_spec.reservation_id,
                    slot_id=res_spec.slot_id,
                    customer_id=res_spec.customer_id,
                    status=status,
                    confirmed_at=confirmed_at,
                    expires_at=None,
                    promoted_from_waitlist_at=None,
                    cancellation_reason=None,
                    created_at=created_at,
                    updated_at=seed_time,
                    public_lookup_token=secrets.token_urlsafe(32),
                ))
                db.flush()
                reservations_created += 1
                sp.commit()
            except IntegrityError:
                sp.rollback()

    # ------------------------------------------------------------------
    # Step 5 — flush cache key if cache is enabled
    # ------------------------------------------------------------------
    try:
        from app.cache import keys as cache_keys
        from app.cache import service as cache_svc
        from app.config import settings
        if settings.cache_enabled:
            cache_svc.cache_delete(cache_keys.RESTAURANT_LIST_KEY)
    except Exception:
        pass

    db.commit()
    return {
        "restaurants_created": restaurants_created,
        "restaurants_deactivated": restaurants_deactivated,
        "slots_created": slots_created,
        "reservations_created": reservations_created,
    }


if __name__ == "__main__":
    db: Session = SessionLocal()
    try:
        result = seed(db)
        print(
            f"restaurants_created:    {result['restaurants_created']}\n"
            f"restaurants_deactivated:{result['restaurants_deactivated']}\n"
            f"slots_created:          {result['slots_created']}\n"
            f"reservations_created:   {result['reservations_created']}"
        )
    except Exception as exc:
        print(f"Seed failed: {exc}", file=sys.stderr)
        db.rollback()
        sys.exit(1)
    finally:
        db.close()
