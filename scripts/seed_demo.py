#!/usr/bin/env python3
"""
SeatPulse demo seed script.

Creates portfolio restaurant data for the interactive Render demo.
Safe to run multiple times (idempotent).

Usage:
    python scripts/seed_demo.py

On Render (one-off job or shell):
    python scripts/seed_demo.py

Rules:
  - Synthetic data only; no real names, emails, addresses, or phone numbers.
  - No transaction-test, cancellation-test, idempotency-test, JMeter, or
    LOADTEST restaurant names.
  - No reservation rows are created.
  - Slots are always in the future relative to execution time.
  - Running twice creates no duplicates.
  - DATABASE_URL is read from environment; never printed.
"""
import os
import sys
from datetime import datetime, timedelta, timezone

# Allow running from the project root without installing the package.
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy.orm import Session

from app.db import SessionLocal
from app.models.restaurant import Restaurant, RestaurantSlot

# ---------------------------------------------------------------------------
# Portfolio demo restaurants.
# Names are product-facing and suitable for a public demo.
# ---------------------------------------------------------------------------
DEMO_RESTAURANTS = [
    "Glasshouse Bistro",
    "Courtyard Table",
    "Terrace Room",
]

_SLOTS_PER_RESTAURANT = 4
_SLOT_CAPACITY = 3          # Small enough to demonstrate waitlist easily.
_SLOT_DURATION_HOURS = 2
_FIRST_SLOT_DAYS_AHEAD = 7  # Start 7 days in the future.
_SLOT_INTERVAL_DAYS = 3     # One slot every 3 days.


def _slot_start_times(n: int) -> list[datetime]:
    """Return n deterministic future slot start times (UTC noon)."""
    today = datetime.now(timezone.utc).date()
    times = []
    for i in range(n):
        days_ahead = _FIRST_SLOT_DAYS_AHEAD + i * _SLOT_INTERVAL_DAYS
        target_date = today + timedelta(days=days_ahead)
        times.append(
            datetime(
                target_date.year,
                target_date.month,
                target_date.day,
                12, 0, 0,
                tzinfo=timezone.utc,
            )
        )
    return times


def seed(db: Session) -> dict[str, int]:
    """
    Create demo restaurants and future slots.

    Returns counts of newly created rows (zero if already present).
    """
    restaurants_created = 0
    slots_created = 0

    slot_times = _slot_start_times(_SLOTS_PER_RESTAURANT)

    for name in DEMO_RESTAURANTS:
        # Idempotency: find or create the restaurant.
        restaurant = db.query(Restaurant).filter(Restaurant.name == name).first()
        if restaurant is None:
            restaurant = Restaurant(name=name)
            db.add(restaurant)
            db.flush()  # Assign id before creating slots.
            restaurants_created += 1

        # Idempotency: create only missing slots (matched by restaurant + starts_at).
        for starts_at in slot_times:
            ends_at = starts_at + timedelta(hours=_SLOT_DURATION_HOURS)
            exists = (
                db.query(RestaurantSlot)
                .filter(
                    RestaurantSlot.restaurant_id == restaurant.id,
                    RestaurantSlot.starts_at == starts_at,
                )
                .first()
            )
            if exists is None:
                db.add(
                    RestaurantSlot(
                        restaurant_id=restaurant.id,
                        starts_at=starts_at,
                        ends_at=ends_at,
                        capacity=_SLOT_CAPACITY,
                    )
                )
                slots_created += 1

    db.commit()
    return {"restaurants_created": restaurants_created, "slots_created": slots_created}


if __name__ == "__main__":
    db: Session = SessionLocal()
    try:
        result = seed(db)
        print(
            f"Seed complete: "
            f"{result['restaurants_created']} restaurant(s) created, "
            f"{result['slots_created']} slot(s) created."
        )
        if result["restaurants_created"] == 0 and result["slots_created"] == 0:
            print("No new rows needed — demo data already present.")
    finally:
        db.close()
