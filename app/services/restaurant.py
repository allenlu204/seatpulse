from uuid import UUID

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.reservation import Reservation
from app.models.restaurant import Restaurant, RestaurantSlot
from app.schemas.restaurant import RestaurantCreate, SlotCreate

# Confirmed-capacity statuses — must mirror create_reservation's own count
# filter exactly (app/services/reservation.py, step 4). Defined once here so
# the read model can never silently drift from the write path's rule.
_OCCUPIED_STATUSES = ("pending_confirmation", "confirmed")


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


def get_slots_with_availability(db: Session, restaurant_id: UUID) -> list[RestaurantSlot]:
    """
    Same rows as get_slots_by_restaurant, with 5 read-only availability
    attributes attached to each ORM instance (confirmed_remaining,
    waitlist_remaining, can_reserve, can_join_waitlist, is_waitlist_full) so
    SlotAvailabilityRead can serialize them via from_attributes.

    N+1 avoidance: exactly 2 additional queries are issued for the whole
    list, regardless of slot count — one GROUP BY for confirmed-capacity
    occupancy across all of this restaurant's slot ids, one GROUP BY for
    waitlist occupancy. Slots are never queried one at a time. This matters
    because a single restaurant can have ~42 slots (demo seed: 7 days × 6
    daily ranges), which would be 42+ extra queries under a naive per-slot
    approach.

    No row lock is taken — this is a read-only snapshot, advisory only.
    POST /reservations remains the sole authority on whether a create will
    actually succeed (see SlotAvailabilityRead's docstring).
    """
    slots = get_slots_by_restaurant(db, restaurant_id)
    if not slots:
        return slots

    slot_ids = [s.id for s in slots]

    occupied_map = dict(
        db.query(Reservation.slot_id, func.count(Reservation.id))
        .filter(
            Reservation.slot_id.in_(slot_ids),
            Reservation.status.in_(_OCCUPIED_STATUSES),
        )
        .group_by(Reservation.slot_id)
        .all()
    )
    waitlist_map = dict(
        db.query(Reservation.slot_id, func.count(Reservation.id))
        .filter(
            Reservation.slot_id.in_(slot_ids),
            Reservation.status == "waitlisted",
        )
        .group_by(Reservation.slot_id)
        .all()
    )

    for s in slots:
        occupied_count = occupied_map.get(s.id, 0)
        waitlist_count = waitlist_map.get(s.id, 0)

        can_reserve = occupied_count < s.capacity
        can_join_waitlist = (not can_reserve) and waitlist_count < s.waitlist_capacity
        is_waitlist_full = (not can_reserve) and not can_join_waitlist

        s.confirmed_remaining = max(s.capacity - occupied_count, 0)
        s.waitlist_remaining = max(s.waitlist_capacity - waitlist_count, 0)
        s.can_reserve = can_reserve
        s.can_join_waitlist = can_join_waitlist
        s.is_waitlist_full = is_waitlist_full

    return slots
