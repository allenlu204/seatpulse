"""
Tests for the demo seed script — compatibility layer.

Basic structural invariants.  Full correctness coverage is in test_demo_data_01.py.
"""
import pytest
from sqlalchemy.orm import Session

from app.models.reservation import Reservation
from app.models.restaurant import Restaurant, RestaurantSlot
from scripts.demo_spec import demo_restaurant_id, restaurant_specs
from scripts.seed_demo import seed

_DEMO_KEYS = [s.key for s in restaurant_specs()]
_DEMO_IDS = [demo_restaurant_id(k) for k in _DEMO_KEYS]
_FORBIDDEN_KEYWORDS = {
    "transaction", "cancellation", "idempotency", "jmeter", "loadtest", "load_test"
}


@pytest.fixture
def clean_seed_state(db: Session):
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


class TestDemoSeed:
    def test_first_run_creates_six_restaurants(self, db: Session, clean_seed_state):
        result = seed(db)
        assert result["restaurants_created"] == 6

    def test_first_run_creates_slots(self, db: Session, clean_seed_state):
        result = seed(db)
        assert result["slots_created"] > 0

    def test_second_run_creates_no_duplicates(self, db: Session, clean_seed_state):
        seed(db)
        result = seed(db)
        assert result["restaurants_created"] == 0
        assert result["slots_created"] == 0
        assert result["reservations_created"] == 0

    def test_no_forbidden_restaurant_names(self, db: Session, clean_seed_state):
        seed(db)
        for spec in restaurant_specs():
            lowered = spec.display_name.lower().replace(" ", "_")
            for keyword in _FORBIDDEN_KEYWORDS:
                assert keyword not in lowered

    def test_expected_display_names_present(self, db: Session, clean_seed_state):
        seed(db)
        names = {
            r.name for r in db.query(Restaurant)
            .filter(Restaurant.id.in_(_DEMO_IDS)).all()
        }
        expected = {s.display_name for s in restaurant_specs()}
        assert names == expected

    def test_slot_ends_after_starts(self, db: Session, clean_seed_state):
        seed(db)
        for rid in _DEMO_IDS:
            for slot in db.query(RestaurantSlot).filter(
                RestaurantSlot.restaurant_id == rid
            ).all():
                assert slot.ends_at > slot.starts_at

    def test_slot_capacity_positive(self, db: Session, clean_seed_state):
        seed(db)
        for rid in _DEMO_IDS:
            for slot in db.query(RestaurantSlot).filter(
                RestaurantSlot.restaurant_id == rid
            ).all():
                assert slot.capacity > 0
