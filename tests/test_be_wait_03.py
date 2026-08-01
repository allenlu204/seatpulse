"""
BE-WAIT-03 focused tests: trusted FIFO queue_position for waitlisted reservations.

Required (spec §Tests Required):
  test_queue_position_1_when_only_waitlisted
  test_queue_position_increases_with_fifo_order
  test_queue_position_null_for_pending_confirmation
  test_queue_position_null_for_confirmed
  test_queue_position_null_for_cancelled
  test_queue_position_updates_after_cancel
  test_queue_position_matches_promotion_target
  test_member_list_includes_queue_position
  test_guest_lookup_does_not_expose_other_customer_position

Additional (task-spec verification):
  test_queue_position_id_tiebreak
  test_queue_position_independent_per_slot
  test_queue_position_updates_after_promotion
  test_queue_position_no_column_in_db
"""
import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import text
from sqlalchemy.orm import Session
from starlette.testclient import TestClient

from app.db import engine
from app.models.reservation import Reservation
from app.models.restaurant import Restaurant, RestaurantSlot


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _make_slot(db: Session, capacity: int = 1, waitlist_capacity: int = 10) -> tuple[RestaurantSlot, Restaurant]:
    now = datetime.now(timezone.utc)
    restaurant = Restaurant(name=f"wt03_{uuid.uuid4().hex[:6]}")
    db.add(restaurant)
    db.flush()
    slot = RestaurantSlot(
        restaurant_id=restaurant.id,
        starts_at=now + timedelta(hours=1),
        ends_at=now + timedelta(hours=2),
        capacity=capacity,
        waitlist_capacity=waitlist_capacity,
    )
    db.add(slot)
    db.commit()
    db.refresh(slot)
    return slot, restaurant


def _drop_slot(db: Session, slot: RestaurantSlot, restaurant: Restaurant) -> None:
    db.query(Reservation).filter(Reservation.slot_id == slot.id).delete()
    db.delete(db.merge(slot))
    db.delete(db.merge(restaurant))
    db.commit()


def _reserve(client: TestClient, slot_id, *, allow_waitlist: bool = False) -> dict:
    resp = client.post("/reservations", json={
        "slot_id": str(slot_id),
        "customer_id": str(uuid.uuid4()),
        "allow_waitlist": allow_waitlist,
    })
    assert resp.status_code == 201, f"reserve failed: {resp.json()}"
    return resp.json()["reservation"]


def _seed_confirmed(db: Session, slot_id) -> Reservation:
    r = Reservation(slot_id=slot_id, customer_id=uuid.uuid4(), status="confirmed")
    db.add(r)
    db.commit()
    db.refresh(r)
    return r


def _lookup(client: TestClient, token: str) -> dict:
    resp = client.get(f"/reservation-lookup/{token}")
    assert resp.status_code == 200, f"lookup failed: {resp.json()}"
    return resp.json()["reservation"]


def _cancel(client: TestClient, reservation_id: str) -> None:
    resp = client.post(f"/reservations/{reservation_id}/cancel")
    assert resp.status_code == 200


# ---------------------------------------------------------------------------
# Required: spec §Tests Required
# ---------------------------------------------------------------------------

def test_queue_position_1_when_only_waitlisted(client: TestClient, db: Session):
    """Single waitlisted row returns queue_position=1 via the guest lookup endpoint."""
    slot, restaurant = _make_slot(db)
    try:
        _seed_confirmed(db, slot.id)
        w = _reserve(client, slot.id, allow_waitlist=True)

        body = _lookup(client, w["public_lookup_token"])
        assert body["queue_position"] == 1
    finally:
        _drop_slot(db, slot, restaurant)


def test_queue_position_increases_with_fifo_order(client: TestClient, db: Session):
    """Three waitlisted rows return positions 1, 2, 3 in FIFO (created_at ASC, id ASC) order."""
    slot, restaurant = _make_slot(db, waitlist_capacity=10)
    try:
        _seed_confirmed(db, slot.id)
        w1 = _reserve(client, slot.id, allow_waitlist=True)
        w2 = _reserve(client, slot.id, allow_waitlist=True)
        w3 = _reserve(client, slot.id, allow_waitlist=True)

        assert _lookup(client, w1["public_lookup_token"])["queue_position"] == 1
        assert _lookup(client, w2["public_lookup_token"])["queue_position"] == 2
        assert _lookup(client, w3["public_lookup_token"])["queue_position"] == 3
    finally:
        _drop_slot(db, slot, restaurant)


def test_queue_position_null_for_pending_confirmation(client: TestClient, db: Session):
    """pending_confirmation row returns queue_position=null via guest lookup."""
    slot, restaurant = _make_slot(db)
    try:
        pending = _reserve(client, slot.id)
        body = _lookup(client, pending["public_lookup_token"])
        assert body["status"] == "pending_confirmation"
        assert body["queue_position"] is None
    finally:
        _drop_slot(db, slot, restaurant)


def test_queue_position_null_for_confirmed(client: TestClient, db: Session):
    """confirmed row returns queue_position=null via guest lookup."""
    slot, restaurant = _make_slot(db, capacity=2)
    try:
        p1 = _reserve(client, slot.id)
        resp = client.post(
            f"/reservation-lookup/{p1['public_lookup_token']}/confirm"
        )
        assert resp.status_code == 200
        body = _lookup(client, p1["public_lookup_token"])
        assert body["status"] == "confirmed"
        assert body["queue_position"] is None
    finally:
        _drop_slot(db, slot, restaurant)


def test_queue_position_null_for_cancelled(client: TestClient, db: Session):
    """cancelled row returns queue_position=null via guest lookup."""
    slot, restaurant = _make_slot(db)
    try:
        p = _reserve(client, slot.id)
        _cancel(client, p["id"])
        body = _lookup(client, p["public_lookup_token"])
        assert body["status"] == "cancelled"
        assert body["queue_position"] is None
    finally:
        _drop_slot(db, slot, restaurant)


def test_queue_position_updates_after_cancel(client: TestClient, db: Session):
    """After cancelling the position-1 row, the former position-2 row becomes position-1."""
    slot, restaurant = _make_slot(db, waitlist_capacity=10)
    try:
        _seed_confirmed(db, slot.id)
        w1 = _reserve(client, slot.id, allow_waitlist=True)
        w2 = _reserve(client, slot.id, allow_waitlist=True)

        assert _lookup(client, w1["public_lookup_token"])["queue_position"] == 1
        assert _lookup(client, w2["public_lookup_token"])["queue_position"] == 2

        # Cancel w1 (position 1).
        _cancel(client, w1["id"])

        # w1 is now cancelled — position is null.
        assert _lookup(client, w1["public_lookup_token"])["queue_position"] is None
        # w2 is now the only waitlisted row — position 1.
        assert _lookup(client, w2["public_lookup_token"])["queue_position"] == 1
    finally:
        _drop_slot(db, slot, restaurant)


def test_queue_position_matches_promotion_target(client: TestClient, db: Session):
    """The row at queue_position=1 is the same row that _promote_one_waitlisted selects."""
    slot, restaurant = _make_slot(db, waitlist_capacity=10)
    try:
        occupied = _seed_confirmed(db, slot.id)
        w1 = _reserve(client, slot.id, allow_waitlist=True)
        w2 = _reserve(client, slot.id, allow_waitlist=True)

        # Confirm w1 is at position 1.
        assert _lookup(client, w1["public_lookup_token"])["queue_position"] == 1

        # Cancel the occupied seat — triggers promotion of position-1 (w1).
        _cancel(client, str(occupied.id))

        # w1 should now be pending_confirmation (promoted) — position null.
        db.expire_all()
        w1_db = db.get(Reservation, uuid.UUID(w1["id"]))
        assert w1_db.status == "pending_confirmation"
        assert _lookup(client, w1["public_lookup_token"])["queue_position"] is None

        # w2 should now be at position 1.
        w2_db = db.get(Reservation, uuid.UUID(w2["id"]))
        assert w2_db.status == "waitlisted"
        assert _lookup(client, w2["public_lookup_token"])["queue_position"] == 1
    finally:
        _drop_slot(db, slot, restaurant)


def test_member_list_includes_queue_position(client: TestClient, db: Session):
    """GET /me/reservations returns correct queue_position in items for waitlisted rows."""
    from app.models.user import User

    slot, restaurant = _make_slot(db, waitlist_capacity=10)
    email = f"wt03_{uuid.uuid4().hex[:8]}@test.com"
    try:
        # Register + login as a member.
        client.post("/auth/register", json={"email": email, "password": "validpass1"})
        resp = client.post("/auth/login", json={"email": email, "password": "validpass1"})
        token = resp.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # Fill the seat so the member lands on the waitlist.
        _seed_confirmed(db, slot.id)

        # Seed one waitlisted row ahead of the member.
        _reserve(client, slot.id, allow_waitlist=True)  # position 1 (other customer)

        # Member's reservation — should be position 2.
        r = client.post(
            "/me/reservations",
            json={"slot_id": str(slot.id), "allow_waitlist": True},
            headers=headers,
        )
        assert r.status_code == 201
        member_id = r.json()["reservation"]["id"]

        # Fetch member's reservation list.
        list_resp = client.get("/me/reservations", headers=headers)
        assert list_resp.status_code == 200
        items = list_resp.json()["items"]

        member_item = next((i for i in items if i["id"] == member_id), None)
        assert member_item is not None
        assert member_item["status"] == "waitlisted"
        assert member_item["queue_position"] == 2
    finally:
        _drop_slot(db, slot, restaurant)
        with Session(engine) as cleanup_db:
            cleanup_db.query(User).filter(User.email == email.casefold()).delete()
            cleanup_db.commit()


def test_guest_lookup_does_not_expose_other_customer_position(client: TestClient, db: Session):
    """Two different lookup tokens return only the requesting reservation's own position."""
    slot, restaurant = _make_slot(db, waitlist_capacity=10)
    try:
        _seed_confirmed(db, slot.id)
        w1 = _reserve(client, slot.id, allow_waitlist=True)
        w2 = _reserve(client, slot.id, allow_waitlist=True)

        body1 = _lookup(client, w1["public_lookup_token"])
        body2 = _lookup(client, w2["public_lookup_token"])

        # Each response contains only its own reservation.
        assert body1["id"] == w1["id"]
        assert body2["id"] == w2["id"]
        # Positions are correct for each.
        assert body1["queue_position"] == 1
        assert body2["queue_position"] == 2
        # The other customer's data does not appear in the response.
        assert "items" not in body1
        assert "items" not in body2
    finally:
        _drop_slot(db, slot, restaurant)


# ---------------------------------------------------------------------------
# Additional: task-spec verification
# ---------------------------------------------------------------------------

def test_queue_position_id_tiebreak(db: Session):
    """When two rows share the same created_at, the lower UUID id gets the lower position."""
    from app.services.reservation import _compute_queue_position

    slot, restaurant = _make_slot(db)
    try:
        now = datetime.now(timezone.utc)
        # Insert two waitlisted rows with the same created_at timestamp.
        r1 = Reservation(slot_id=slot.id, customer_id=uuid.uuid4(), status="waitlisted")
        r2 = Reservation(slot_id=slot.id, customer_id=uuid.uuid4(), status="waitlisted")
        db.add_all([r1, r2])
        db.commit()
        # Force identical created_at via direct update.
        shared_ts = datetime.now(timezone.utc)
        db.execute(
            text("UPDATE reservations SET created_at = :ts WHERE id IN :ids"),
            {"ts": shared_ts, "ids": (r1.id, r2.id)},
        )
        db.commit()
        db.refresh(r1)
        db.refresh(r2)

        # Sort by id to determine expected order.
        lower, higher = (r1, r2) if r1.id < r2.id else (r2, r1)

        pos_lower = _compute_queue_position(db, lower)
        pos_higher = _compute_queue_position(db, higher)

        assert pos_lower == 1, f"lower-id row should be position 1, got {pos_lower}"
        assert pos_higher == 2, f"higher-id row should be position 2, got {pos_higher}"
    finally:
        _drop_slot(db, slot, restaurant)


def test_queue_position_independent_per_slot(client: TestClient, db: Session):
    """Waitlisted rows on different slots have independent positions starting at 1."""
    slot_a, rest_a = _make_slot(db, waitlist_capacity=5)
    slot_b, rest_b = _make_slot(db, waitlist_capacity=5)
    try:
        _seed_confirmed(db, slot_a.id)
        _seed_confirmed(db, slot_b.id)

        # Add two waitlisted to slot A.
        wa1 = _reserve(client, slot_a.id, allow_waitlist=True)
        wa2 = _reserve(client, slot_a.id, allow_waitlist=True)
        # Add one waitlisted to slot B.
        wb1 = _reserve(client, slot_b.id, allow_waitlist=True)

        assert _lookup(client, wa1["public_lookup_token"])["queue_position"] == 1
        assert _lookup(client, wa2["public_lookup_token"])["queue_position"] == 2
        # Slot B is independent — wb1 is position 1 despite wa1/wa2 existing on slot A.
        assert _lookup(client, wb1["public_lookup_token"])["queue_position"] == 1
    finally:
        _drop_slot(db, slot_a, rest_a)
        _drop_slot(db, slot_b, rest_b)


def test_queue_position_updates_after_promotion(client: TestClient, db: Session):
    """After a promotion from the front of the queue, remaining rows shift positions down."""
    slot, restaurant = _make_slot(db, waitlist_capacity=10)
    try:
        occupied = _seed_confirmed(db, slot.id)
        w1 = _reserve(client, slot.id, allow_waitlist=True)
        w2 = _reserve(client, slot.id, allow_waitlist=True)
        w3 = _reserve(client, slot.id, allow_waitlist=True)

        # Pre-cancel state: w1=1, w2=2, w3=3.
        assert _lookup(client, w1["public_lookup_token"])["queue_position"] == 1
        assert _lookup(client, w3["public_lookup_token"])["queue_position"] == 3

        # Cancel occupied → promotes w1 to pending_confirmation.
        _cancel(client, str(occupied.id))

        db.expire_all()
        # w1 is now promoted — no longer waitlisted.
        assert _lookup(client, w1["public_lookup_token"])["queue_position"] is None
        # w2 is now position 1, w3 is now position 2.
        assert _lookup(client, w2["public_lookup_token"])["queue_position"] == 1
        assert _lookup(client, w3["public_lookup_token"])["queue_position"] == 2
    finally:
        _drop_slot(db, slot, restaurant)


def test_queue_position_no_column_in_db(db: Session):
    """No queue_position column exists in the reservations table (computed only)."""
    result = db.execute(text(
        "SELECT column_name FROM information_schema.columns "
        "WHERE table_name = 'reservations' AND column_name = 'queue_position'"
    )).fetchall()
    assert result == [], (
        f"queue_position column must not be persisted; found: {result}"
    )
