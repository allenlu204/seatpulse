from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy.orm import Session
from starlette.testclient import TestClient

from app.db import engine
from app.main import app
from app.models.reservation import Reservation
from app.models.restaurant import Restaurant, RestaurantSlot


@pytest.fixture(scope="session")
def client():
    """Shared TestClient for the session. httpx.Client is thread-safe."""
    with TestClient(app) as c:
        yield c


@pytest.fixture
def db():
    """SQLAlchemy session for fixture setup and DB assertions."""
    with Session(engine) as session:
        yield session


@pytest.fixture
def slot(db: Session):
    """
    Create one restaurant + one slot (capacity=1) and clean up after the test.
    Deletes reservations before the slot/restaurant to respect FK constraints.
    """
    now = datetime.now(timezone.utc)
    restaurant = Restaurant(name="Test Restaurant")
    db.add(restaurant)
    db.flush()

    test_slot = RestaurantSlot(
        restaurant_id=restaurant.id,
        starts_at=now + timedelta(hours=1),
        ends_at=now + timedelta(hours=2),
        capacity=1,
    )
    db.add(test_slot)
    db.commit()

    yield test_slot

    db.query(Reservation).filter(Reservation.slot_id == test_slot.id).delete()
    db.delete(db.merge(test_slot))
    db.delete(db.merge(restaurant))
    db.commit()
