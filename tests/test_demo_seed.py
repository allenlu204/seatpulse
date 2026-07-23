"""
Tests for Task F — demo seed script.

Verifies:
  - First run creates the expected restaurants and slots.
  - Second run creates zero new rows (idempotency).
  - All generated slots are in the future relative to execution time.
  - No test/load/JMeter restaurant names are used.
"""
from datetime import datetime, timezone

import pytest
from sqlalchemy.orm import Session

from app.models.reservation import Reservation
from app.models.restaurant import Restaurant, RestaurantSlot
from scripts.seed_demo import DEMO_RESTAURANTS, seed


_FORBIDDEN_KEYWORDS = {"transaction", "cancellation", "idempotency", "jmeter", "loadtest", "load_test"}


@pytest.fixture
def clean_seed_state(db: Session):
    """Remove all demo restaurants (and their slots/reservations) before and after the test."""
    def _cleanup():
        for name in DEMO_RESTAURANTS:
            restaurant = db.query(Restaurant).filter(Restaurant.name == name).first()
            if restaurant:
                slot_ids = [s.id for s in db.query(RestaurantSlot).filter(
                    RestaurantSlot.restaurant_id == restaurant.id
                ).all()]
                if slot_ids:
                    db.query(Reservation).filter(Reservation.slot_id.in_(slot_ids)).delete(
                        synchronize_session=False
                    )
                db.query(RestaurantSlot).filter(
                    RestaurantSlot.restaurant_id == restaurant.id
                ).delete()
                db.delete(restaurant)
        db.commit()

    _cleanup()
    yield
    _cleanup()


class TestDemoSeed:
    def test_first_run_creates_restaurants(self, db: Session, clean_seed_state):
        result = seed(db)
        assert result["restaurants_created"] == len(DEMO_RESTAURANTS)

    def test_first_run_creates_slots(self, db: Session, clean_seed_state):
        result = seed(db)
        assert result["slots_created"] > 0

    def test_second_run_creates_no_duplicates(self, db: Session, clean_seed_state):
        seed(db)  # first run
        result = seed(db)  # second run
        assert result["restaurants_created"] == 0
        assert result["slots_created"] == 0

    def test_all_slots_are_in_the_future(self, db: Session, clean_seed_state):
        seed(db)
        now = datetime.now(timezone.utc)
        for name in DEMO_RESTAURANTS:
            restaurant = db.query(Restaurant).filter(Restaurant.name == name).first()
            assert restaurant is not None
            slots = db.query(RestaurantSlot).filter(
                RestaurantSlot.restaurant_id == restaurant.id
            ).all()
            for slot in slots:
                assert slot.starts_at.tzinfo is not None, "starts_at must be timezone-aware"
                assert slot.starts_at > now, f"Slot {slot.id} starts_at is not in the future"

    def test_no_forbidden_restaurant_names(self, clean_seed_state):
        for name in DEMO_RESTAURANTS:
            lowered = name.lower().replace(" ", "_")
            for keyword in _FORBIDDEN_KEYWORDS:
                assert keyword not in lowered, \
                    f"Restaurant name '{name}' contains forbidden keyword '{keyword}'"

    def test_expected_restaurant_names_present(self, db: Session, clean_seed_state):
        seed(db)
        for name in DEMO_RESTAURANTS:
            restaurant = db.query(Restaurant).filter(Restaurant.name == name).first()
            assert restaurant is not None, f"Expected restaurant '{name}' not found after seed"

    def test_slot_ends_after_starts(self, db: Session, clean_seed_state):
        seed(db)
        for name in DEMO_RESTAURANTS:
            restaurant = db.query(Restaurant).filter(Restaurant.name == name).first()
            slots = db.query(RestaurantSlot).filter(
                RestaurantSlot.restaurant_id == restaurant.id
            ).all()
            for slot in slots:
                assert slot.ends_at > slot.starts_at, "ends_at must be after starts_at"

    def test_slot_capacity_positive(self, db: Session, clean_seed_state):
        seed(db)
        for name in DEMO_RESTAURANTS:
            restaurant = db.query(Restaurant).filter(Restaurant.name == name).first()
            slots = db.query(RestaurantSlot).filter(
                RestaurantSlot.restaurant_id == restaurant.id
            ).all()
            for slot in slots:
                assert slot.capacity > 0
