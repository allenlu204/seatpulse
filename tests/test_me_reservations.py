"""
Prompt 19E.2 — Authenticated reservation ownership tests.

Covers:
 1. JWT auth required for all /me endpoints
 2. Authenticated create (customer identity, schema enforcement, response schema)
 3. Member list (isolation, all statuses, ordering, response schema, N+1 prevention)
 4. Cross-user cancellation returns 404
 5. Own cancellation (confirmed, waitlisted, idempotent)
 6. Waitlist promotion via authenticated cancel
 7. Duplicate active reservation
 8. Idempotency replay
 9. Idempotency conflict (same key, different slot)
10. Different users same slot not treated as duplicates
11. Concurrent same-user create
12. Concurrent different-user contention
"""

import threading
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timedelta, timezone
from uuid import UUID, uuid4

import pytest
from sqlalchemy import event as sa_event
from sqlalchemy.orm import Session
from starlette.testclient import TestClient

from app.db import engine
from app.models.reservation import Reservation
from app.models.restaurant import Restaurant, RestaurantSlot
from app.models.user import User


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _register_and_login(client: TestClient, email: str | None = None) -> tuple[str, str]:
    email = email or f"me_{uuid4().hex[:8]}@example.com"
    client.post("/auth/register", json={"email": email, "password": "validpass1"})
    resp = client.post("/auth/login", json={"email": email, "password": "validpass1"})
    return email, resp.json()["access_token"]


def _auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def _me_create(client: TestClient, token: str, slot_id, **kwargs) -> object:
    payload = {"slot_id": str(slot_id), **kwargs}
    return client.post("/me/reservations", json=payload, headers=_auth(token))


def _me_list(client: TestClient, token: str) -> object:
    return client.get("/me/reservations", headers=_auth(token))


def _me_cancel(client: TestClient, token: str, reservation_id: str) -> object:
    return client.post(f"/me/reservations/{reservation_id}/cancel", headers=_auth(token))


def _cleanup_user(email: str) -> None:
    with Session(engine) as db:
        db.query(User).filter(User.email == email.strip().casefold()).delete()
        db.commit()


def _make_slot(db: Session, capacity: int = 1, waitlist_capacity: int | None = None) -> tuple[RestaurantSlot, Restaurant]:
    now = datetime.now(timezone.utc)
    restaurant = Restaurant(name=f"aux_{uuid4().hex[:6]}")
    db.add(restaurant)
    db.flush()
    kwargs: dict = {
        "restaurant_id": restaurant.id,
        "starts_at": now + timedelta(hours=1),
        "ends_at": now + timedelta(hours=2),
        "capacity": capacity,
    }
    if waitlist_capacity is not None:
        kwargs["waitlist_capacity"] = waitlist_capacity
    slot = RestaurantSlot(**kwargs)
    db.add(slot)
    db.commit()
    return slot, restaurant


def _drop_slot(db: Session, slot: RestaurantSlot, restaurant: Restaurant) -> None:
    db.query(Reservation).filter(Reservation.slot_id == slot.id).delete()
    db.delete(db.merge(slot))
    db.delete(db.merge(restaurant))
    db.commit()


# ---------------------------------------------------------------------------
# 1. JWT auth required
# ---------------------------------------------------------------------------


def test_me_endpoints_require_bearer_token(client: TestClient, slot: RestaurantSlot):
    fake_id = str(uuid4())
    assert client.post("/me/reservations", json={"slot_id": str(slot.id)}).status_code == 401
    assert client.get("/me/reservations").status_code == 401
    assert client.post(f"/me/reservations/{fake_id}/cancel").status_code == 401


def test_invalid_token_returns_401_on_all_me_endpoints(client: TestClient, slot: RestaurantSlot):
    bad = {"Authorization": "Bearer not.a.jwt.token"}
    fake_id = str(uuid4())
    assert client.post("/me/reservations", json={"slot_id": str(slot.id)}, headers=bad).status_code == 401
    assert client.get("/me/reservations", headers=bad).status_code == 401
    assert client.post(f"/me/reservations/{fake_id}/cancel", headers=bad).status_code == 401


# ---------------------------------------------------------------------------
# 2. Authenticated create
# ---------------------------------------------------------------------------


def test_authenticated_create_returns_201(client: TestClient, slot: RestaurantSlot):
    email, token = _register_and_login(client)
    try:
        resp = _me_create(client, token, slot.id)
        assert resp.status_code == 201
        body = resp.json()["reservation"]
        assert body["status"] == "pending_confirmation"
        assert "id" in body
        assert "slot_id" in body
    finally:
        _cleanup_user(email)


def test_authenticated_create_injects_customer_id_from_token(client: TestClient, slot: RestaurantSlot, db: Session):
    email, token = _register_and_login(client)
    try:
        resp = _me_create(client, token, slot.id)
        assert resp.status_code == 201
        user = db.query(User).filter(User.email == email).first()
        reservation = db.get(Reservation, UUID(resp.json()["reservation"]["id"]))
        assert reservation.customer_id == user.id
    finally:
        _cleanup_user(email)


def test_customer_id_in_body_returns_422(client: TestClient, slot: RestaurantSlot):
    email, token = _register_and_login(client)
    try:
        resp = client.post(
            "/me/reservations",
            json={"slot_id": str(slot.id), "customer_id": str(uuid4())},
            headers=_auth(token),
        )
        assert resp.status_code == 422
    finally:
        _cleanup_user(email)


def test_create_response_omits_sensitive_fields(client: TestClient, slot: RestaurantSlot):
    email, token = _register_and_login(client)
    try:
        resp = _me_create(client, token, slot.id)
        assert resp.status_code == 201
        body = resp.json()["reservation"]
        assert "public_lookup_token" not in body
        assert "customer_id" not in body
        assert "idempotency_key" not in body
    finally:
        _cleanup_user(email)


# ---------------------------------------------------------------------------
# 3. Member list
# ---------------------------------------------------------------------------


def test_member_list_user_sees_only_own_reservations(client: TestClient, slot: RestaurantSlot):
    email_a, token_a = _register_and_login(client)
    email_b, token_b = _register_and_login(client)
    try:
        assert _me_create(client, token_a, slot.id).status_code == 201

        list_a = _me_list(client, token_a)
        assert list_a.status_code == 200
        assert len(list_a.json()["items"]) == 1

        list_b = _me_list(client, token_b)
        assert list_b.status_code == 200
        assert len(list_b.json()["items"]) == 0
    finally:
        _cleanup_user(email_a)
        _cleanup_user(email_b)


def test_member_list_includes_all_statuses(client: TestClient, slot: RestaurantSlot, db: Session):
    email_a, token_a = _register_and_login(client)
    email_b, token_b = _register_and_login(client)
    slot2, rest2 = _make_slot(db, capacity=1)
    slot3, rest3 = _make_slot(db, capacity=1)
    try:
        # pending_confirmation: User A on slot2
        rc = _me_create(client, token_a, slot2.id)
        assert rc.json()["reservation"]["status"] == "pending_confirmation"

        # cancelled: User A on slot3 → create → cancel
        rx = _me_create(client, token_a, slot3.id)
        assert rx.json()["reservation"]["status"] == "pending_confirmation"
        _me_cancel(client, token_a, rx.json()["reservation"]["id"])

        # waitlisted: User B fills fixture slot; User A joins
        _me_create(client, token_b, slot.id)
        rw = _me_create(client, token_a, slot.id, allow_waitlist=True)
        assert rw.json()["reservation"]["status"] == "waitlisted"

        resp = _me_list(client, token_a)
        assert resp.status_code == 200
        statuses = {item["status"] for item in resp.json()["items"]}
        assert statuses == {"pending_confirmation", "waitlisted", "cancelled"}
        assert len(resp.json()["items"]) == 3
    finally:
        _drop_slot(db, slot2, rest2)
        _drop_slot(db, slot3, rest3)
        _cleanup_user(email_a)
        _cleanup_user(email_b)


def test_list_response_omits_sensitive_fields(client: TestClient, slot: RestaurantSlot):
    email, token = _register_and_login(client)
    try:
        _me_create(client, token, slot.id)
        resp = _me_list(client, token)
        assert resp.status_code == 200
        for item in resp.json()["items"]:
            assert "public_lookup_token" not in item
            assert "customer_id" not in item
            assert "idempotency_key" not in item
    finally:
        _cleanup_user(email)


def test_list_ordering_newest_first(client: TestClient, slot: RestaurantSlot):
    email, token = _register_and_login(client)
    try:
        # r1: create then cancel (frees the slot)
        r1 = _me_create(client, token, slot.id)
        assert r1.status_code == 201
        _me_cancel(client, token, r1.json()["reservation"]["id"])

        # r2: create again (slot is free after cancel)
        r2 = _me_create(client, token, slot.id)
        assert r2.status_code == 201

        resp = _me_list(client, token)
        assert resp.status_code == 200
        items = resp.json()["items"]
        assert len(items) == 2

        timestamps = [datetime.fromisoformat(item["created_at"]) for item in items]
        assert timestamps == sorted(timestamps, reverse=True), "List not in newest-first order"
        # r2 was created last so appears first
        assert items[0]["id"] == r2.json()["reservation"]["id"]
    finally:
        _cleanup_user(email)


def test_member_list_no_n_plus_1_query(client: TestClient, db: Session):
    """
    With joinedload(Reservation.slot), listing N reservations issues 2 queries:
    one user lookup + one reservation+slot JOIN.
    Without joinedload it would issue N+2 queries (N lazy slot fetches).
    Assert query_count < N + 2 to prove O(1) query behavior.
    """
    n = 3
    email, token = _register_and_login(client)
    slots_and_rests = [_make_slot(db) for _ in range(n)]
    try:
        for s, _ in slots_and_rests:
            assert _me_create(client, token, s.id).status_code == 201

        query_count = [0]

        def _count(conn, cursor, statement, params, context, executemany):
            query_count[0] += 1

        sa_event.listen(engine, "before_cursor_execute", _count)
        try:
            resp = _me_list(client, token)
        finally:
            sa_event.remove(engine, "before_cursor_execute", _count)

        assert resp.status_code == 200
        assert len(resp.json()["items"]) == n
        # joinedload path: 2 queries (user lookup + reservation JOIN slot)
        # N+1 path:       n+2 queries (user + reservations + n slot selects)
        assert query_count[0] < n + 2, (
            f"Possible N+1: {query_count[0]} SQL statements for {n} reservations "
            f"(joinedload expected ≤ 2, N+1 would be {n + 2})"
        )
    finally:
        for s, r in slots_and_rests:
            _drop_slot(db, s, r)
        _cleanup_user(email)


# ---------------------------------------------------------------------------
# 4. Cross-user cancellation
# ---------------------------------------------------------------------------


def test_cross_user_cancel_returns_404(client: TestClient, slot: RestaurantSlot):
    email_a, token_a = _register_and_login(client)
    email_b, token_b = _register_and_login(client)
    try:
        ra = _me_create(client, token_a, slot.id)
        assert ra.status_code == 201
        rid = ra.json()["reservation"]["id"]

        resp = _me_cancel(client, token_b, rid)
        assert resp.status_code == 404

        # User A's reservation is unchanged
        list_a = _me_list(client, token_a)
        assert list_a.json()["items"][0]["status"] == "pending_confirmation"
    finally:
        _cleanup_user(email_a)
        _cleanup_user(email_b)


def test_nonexistent_reservation_cancel_returns_404(client: TestClient):
    email, token = _register_and_login(client)
    try:
        resp = _me_cancel(client, token, str(uuid4()))
        assert resp.status_code == 404
    finally:
        _cleanup_user(email)


# ---------------------------------------------------------------------------
# 5. Own cancellation
# ---------------------------------------------------------------------------


def test_own_confirmed_cancel(client: TestClient, slot: RestaurantSlot):
    email, token = _register_and_login(client)
    try:
        rid = _me_create(client, token, slot.id).json()["reservation"]["id"]
        resp = _me_cancel(client, token, rid)
        assert resp.status_code == 200
        assert resp.json()["reservation"]["status"] == "cancelled"
        assert resp.json()["reservation"]["cancelled_at"] is not None
    finally:
        _cleanup_user(email)


def test_own_waitlisted_cancel(client: TestClient, slot: RestaurantSlot):
    email_fill, token_fill = _register_and_login(client)
    email, token = _register_and_login(client)
    try:
        _me_create(client, token_fill, slot.id)
        r = _me_create(client, token, slot.id, allow_waitlist=True)
        assert r.json()["reservation"]["status"] == "waitlisted"

        resp = _me_cancel(client, token, r.json()["reservation"]["id"])
        assert resp.status_code == 200
        assert resp.json()["reservation"]["status"] == "cancelled"
    finally:
        _cleanup_user(email)
        _cleanup_user(email_fill)


def test_own_cancel_is_idempotent(client: TestClient, slot: RestaurantSlot):
    email, token = _register_and_login(client)
    try:
        rid = _me_create(client, token, slot.id).json()["reservation"]["id"]
        r1 = _me_cancel(client, token, rid)
        assert r1.status_code == 200
        r2 = _me_cancel(client, token, rid)
        assert r2.status_code == 200
        assert r2.json()["reservation"]["status"] == "cancelled"
    finally:
        _cleanup_user(email)


# ---------------------------------------------------------------------------
# 6. Waitlist promotion via authenticated cancel
# ---------------------------------------------------------------------------


def test_cancel_confirmed_promotes_waitlisted(client: TestClient, slot: RestaurantSlot, db: Session):
    email_a, token_a = _register_and_login(client)
    email_b, token_b = _register_and_login(client)
    try:
        # Seed a confirmed reservation owned by user A directly — creation API returns pending_confirmation.
        user_a = db.query(User).filter(User.email == email_a).first()
        confirmed_ra = Reservation(
            slot_id=slot.id,
            customer_id=user_a.id,
            status="confirmed",
        )
        db.add(confirmed_ra)
        db.commit()
        db.refresh(confirmed_ra)

        rb = _me_create(client, token_b, slot.id, allow_waitlist=True)
        assert rb.json()["reservation"]["status"] == "waitlisted"

        _me_cancel(client, token_a, str(confirmed_ra.id))

        rb_db = db.get(Reservation, UUID(rb.json()["reservation"]["id"]))
        db.refresh(rb_db)
        assert rb_db.status == "pending_confirmation"

        occupied_count = (
            db.query(Reservation)
            .filter(Reservation.slot_id == slot.id, Reservation.status.in_(["pending_confirmation", "confirmed"]))
            .count()
        )
        assert occupied_count == 1
    finally:
        _cleanup_user(email_a)
        _cleanup_user(email_b)


# ---------------------------------------------------------------------------
# 7. Duplicate active reservation
# ---------------------------------------------------------------------------


def test_same_user_same_slot_duplicate_returns_409(client: TestClient, slot: RestaurantSlot):
    email, token = _register_and_login(client)
    try:
        r1 = _me_create(client, token, slot.id)
        assert r1.status_code == 201

        r2 = _me_create(client, token, slot.id)
        assert r2.status_code == 409
        assert r2.json()["detail"] == "duplicate_active_reservation"
    finally:
        _cleanup_user(email)


# ---------------------------------------------------------------------------
# 8. Idempotency replay
# ---------------------------------------------------------------------------


def test_idempotency_replay_returns_same_reservation(client: TestClient, slot: RestaurantSlot):
    email, token = _register_and_login(client)
    try:
        r1 = _me_create(client, token, slot.id, idempotency_key="idem-abc")
        assert r1.status_code == 201

        r2 = _me_create(client, token, slot.id, idempotency_key="idem-abc")
        assert r2.status_code == 200
        assert r2.json()["reservation"]["id"] == r1.json()["reservation"]["id"]
        assert r2.json()["reservation"]["status"] == r1.json()["reservation"]["status"]
    finally:
        _cleanup_user(email)


def test_idempotency_replay_precedes_duplicate_active_check(client: TestClient, slot: RestaurantSlot):
    """A replay must return the existing reservation, not 409 duplicate_active."""
    email, token = _register_and_login(client)
    try:
        r1 = _me_create(client, token, slot.id, idempotency_key="pre-check-key")
        assert r1.status_code == 201

        # Without idempotency key this would be 409 duplicate_active.
        # With the same key it must be 200 replay.
        r2 = _me_create(client, token, slot.id, idempotency_key="pre-check-key")
        assert r2.status_code == 200
        assert r2.json()["reservation"]["id"] == r1.json()["reservation"]["id"]
    finally:
        _cleanup_user(email)


# ---------------------------------------------------------------------------
# 9. Idempotency conflict
# ---------------------------------------------------------------------------


def test_idempotency_conflict_different_slot(client: TestClient, slot: RestaurantSlot, db: Session):
    slot2, rest2 = _make_slot(db, capacity=5)
    email, token = _register_and_login(client)
    try:
        r1 = _me_create(client, token, slot.id, idempotency_key="conflict-key")
        assert r1.status_code == 201

        r2 = _me_create(client, token, slot2.id, idempotency_key="conflict-key")
        assert r2.status_code == 409
        assert r2.json()["detail"] == "idempotency_key_conflict"
    finally:
        _drop_slot(db, slot2, rest2)
        _cleanup_user(email)


# ---------------------------------------------------------------------------
# 10. Different users, same slot → not duplicates
# ---------------------------------------------------------------------------


def test_different_users_same_slot_not_treated_as_duplicates(client: TestClient, slot: RestaurantSlot):
    email_a, token_a = _register_and_login(client)
    email_b, token_b = _register_and_login(client)
    try:
        ra = _me_create(client, token_a, slot.id)
        assert ra.status_code == 201
        assert ra.json()["reservation"]["status"] == "pending_confirmation"

        # B is a different customer — not a duplicate; slot is full so B is waitlisted
        rb = _me_create(client, token_b, slot.id, allow_waitlist=True)
        assert rb.status_code == 201
        assert rb.json()["reservation"]["status"] == "waitlisted"
    finally:
        _cleanup_user(email_a)
        _cleanup_user(email_b)


# ---------------------------------------------------------------------------
# 11. Concurrent same-user create
# ---------------------------------------------------------------------------


def test_concurrent_same_user_create(client: TestClient, slot: RestaurantSlot, db: Session):
    """
    15 concurrent requests, same user, same slot, no idempotency key.
    The duplicate-active guard (and DB partial unique index) ensures at most
    1 active reservation ends up in the database.
    All responses must be controlled (201 or 409); no 500.
    """
    email, token = _register_and_login(client)
    n = 15

    def do_create():
        return client.post(
            "/me/reservations",
            json={"slot_id": str(slot.id), "allow_waitlist": True},
            headers=_auth(token),
        )

    try:
        with ThreadPoolExecutor(max_workers=n) as pool:
            futures = [pool.submit(do_create) for _ in range(n)]
            results = [f.result() for f in as_completed(futures)]

        codes = [r.status_code for r in results]
        unexpected = [c for c in codes if c not in (201, 409)]
        assert not unexpected, f"Unexpected status codes: {unexpected}"

        successes = codes.count(201)
        assert successes == 1, f"Expected exactly 1 success, got {successes}"

        with Session(engine) as check_db:
            user = check_db.query(User).filter(User.email == email).first()
            active = (
                check_db.query(Reservation)
                .filter(
                    Reservation.slot_id == slot.id,
                    Reservation.customer_id == user.id,
                    Reservation.status.in_(["pending_confirmation", "confirmed", "waitlisted"]),
                )
                .count()
            )
        assert active == 1, f"Expected exactly 1 active reservation, found {active}"
    finally:
        _cleanup_user(email)


# ---------------------------------------------------------------------------
# 12. Concurrent different-user contention
# ---------------------------------------------------------------------------


def test_concurrent_different_user_contention(client: TestClient, db: Session):
    """
    8 users each submit 1 request to a capacity-3 slot with allow_waitlist=True.
    Expected: all get 201 (3 confirmed + 5 waitlisted).
    Confirmed count must not exceed capacity=3.
    No unexpected 500.
    """
    capacity = 3
    n_users = 8
    slot, restaurant = _make_slot(db, capacity=capacity, waitlist_capacity=n_users - capacity)
    users = [_register_and_login(client) for _ in range(n_users)]

    def do_create(token: str):
        return client.post(
            "/me/reservations",
            json={"slot_id": str(slot.id), "allow_waitlist": True},
            headers=_auth(token),
        )

    try:
        with ThreadPoolExecutor(max_workers=n_users) as pool:
            futures = [pool.submit(do_create, tok) for _, tok in users]
            results = [f.result() for f in as_completed(futures)]

        codes = [r.status_code for r in results]
        unexpected_500 = [c for c in codes if c == 500]
        assert not unexpected_500, f"Got unexpected 500s: {unexpected_500}"

        controlled = [c for c in codes if c in (201, 409)]
        assert len(controlled) == n_users, f"Uncontrolled codes: {codes}"

        with Session(engine) as check_db:
            occupied_count = (
                check_db.query(Reservation)
                .filter(
                    Reservation.slot_id == slot.id,
                    Reservation.status.in_(["pending_confirmation", "confirmed"]),
                )
                .count()
            )
            waitlisted_count = (
                check_db.query(Reservation)
                .filter(Reservation.slot_id == slot.id, Reservation.status == "waitlisted")
                .count()
            )

        assert occupied_count <= capacity, (
            f"Occupied count {occupied_count} exceeds capacity {capacity}"
        )
        assert occupied_count + waitlisted_count == n_users, (
            f"Total active {occupied_count + waitlisted_count} != {n_users}"
        )
    finally:
        _drop_slot(db, slot, restaurant)
        for email, _ in users:
            _cleanup_user(email)


# ---------------------------------------------------------------------------
# 13. Deterministic concurrent idempotency regression (BUG-19E4-01)
# ---------------------------------------------------------------------------


def test_concurrent_identical_idempotency_replay_deterministic(
    client: TestClient, db: Session, monkeypatch
):
    """
    Regression test for BUG-19E4-01.

    A threading.Barrier ensures every worker completes its initial idempotency
    pre-check (all see no existing row) before any worker proceeds to the slot
    lock.  This deterministically reproduces the race that produced spurious
    409 duplicate_active_reservation responses for identical idempotent
    requests.

    Expected after the fix:
        10 total   1 × 201   9 × 200   0 × 409   0 × 5xx   one shared id
    """
    import app.services.reservation as svc_module

    n = 10
    barrier = threading.Barrier(n)
    _tlocal = threading.local()
    original_find = svc_module._find_by_idempotency_key

    def _patched_find(db_session, customer_id, idempotency_key):
        result = original_find(db_session, customer_id, idempotency_key)
        # First call per thread is the pre-check (step 0).  Hold here until
        # all n workers have finished their lookup, then release together.
        # The second call (post-lock re-check, step 2) passes straight through.
        if not getattr(_tlocal, "past_barrier", False):
            _tlocal.past_barrier = True
            barrier.wait(timeout=30)
        return result

    slot2, restaurant2 = _make_slot(db, capacity=5)
    email, token = _register_and_login(client)
    shared_key = f"det-idem-{uuid4().hex}"

    monkeypatch.setattr(svc_module, "_find_by_idempotency_key", _patched_find)

    def do_create():
        return client.post(
            "/me/reservations",
            json={"slot_id": str(slot2.id), "idempotency_key": shared_key},
            headers=_auth(token),
        )

    try:
        with ThreadPoolExecutor(max_workers=n) as pool:
            futures = [pool.submit(do_create) for _ in range(n)]
            results = [f.result(timeout=60) for f in as_completed(futures, timeout=60)]

        codes = [r.status_code for r in results]

        assert codes.count(409) == 0, (
            f"Identical idempotent requests must not return 409; got: {codes}"
        )
        assert not [c for c in codes if c >= 500], (
            f"Unexpected 5xx responses: {codes}"
        )
        assert codes.count(201) == 1, (
            f"Expected exactly 1 × 201 (creation); got: {codes}"
        )
        assert codes.count(200) == n - 1, (
            f"Expected {n - 1} × 200 (replay); got: {codes}"
        )

        ids = {r.json()["reservation"]["id"] for r in results}
        assert len(ids) == 1, (
            f"All responses must share the same reservation id; got {len(ids)}: {ids}"
        )

        with Session(engine) as check_db:
            user = check_db.query(User).filter(User.email == email).first()
            row_count = (
                check_db.query(Reservation)
                .filter(
                    Reservation.customer_id == user.id,
                    Reservation.slot_id == slot2.id,
                )
                .count()
            )
        assert row_count == 1, f"Expected exactly 1 DB row, found {row_count}"

    finally:
        _drop_slot(db, slot2, restaurant2)
        _cleanup_user(email)
