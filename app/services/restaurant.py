from uuid import UUID

from sqlalchemy.orm import Session

from app.models.restaurant import Restaurant, RestaurantSlot
from app.schemas.restaurant import RestaurantCreate, SlotCreate


def create_restaurant(db: Session, data: RestaurantCreate) -> Restaurant:
    restaurant = Restaurant(name=data.name)
    db.add(restaurant)
    db.commit()
    db.refresh(restaurant)
    return restaurant


def get_restaurants(db: Session) -> list[Restaurant]:
    return db.query(Restaurant).filter(Restaurant.is_active == True).all()  # noqa: E712


def get_restaurant(db: Session, restaurant_id: UUID) -> Restaurant | None:
    return db.get(Restaurant, restaurant_id)


def create_slot(db: Session, restaurant_id: UUID, data: SlotCreate) -> RestaurantSlot:
    slot = RestaurantSlot(
        restaurant_id=restaurant_id,
        starts_at=data.starts_at,
        ends_at=data.ends_at,
        capacity=data.capacity,
    )
    db.add(slot)
    db.commit()
    db.refresh(slot)
    return slot


def get_slots_by_restaurant(db: Session, restaurant_id: UUID) -> list[RestaurantSlot]:
    return db.query(RestaurantSlot).filter(RestaurantSlot.restaurant_id == restaurant_id).all()


def get_slot(db: Session, slot_id: UUID) -> RestaurantSlot | None:
    return db.get(RestaurantSlot, slot_id)
