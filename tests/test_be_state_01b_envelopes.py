"""
BE-STATE-01B focused tests: response envelope contract, member status filter,
server_now timezone, and OpenAPI documentation.
"""
import uuid
from datetime import datetime, timedelta, timezone

import pytest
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
    email = email or f"env_{uuid.uuid4().hex[:8]}@example.com"
    client.post("/auth/register", json={"email": email, "password": "validpass1"})
    resp = client.post("/auth/login", json={"email": email, "password": "validpass1"})
    return email, resp.json()["access_token"]


def _auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def _cleanup_user(email: str) -> None:
    with Session(engine) as db:
        db.query(User).filter(User.email == email.strip().casefold()).delete()
        db.commit()


def _make_slot(db: Session, capacity: int = 5) -> tuple[RestaurantSlot, Restaurant]:
    now = datetime.now(timezone.utc)
    restaurant = Restaurant(name=f"env_{uuid.uuid4().hex[:6]}")
    db.add(restaurant)
    db.flush()
    slot = RestaurantSlot(
        restaurant_id=restaurant.id,
        starts_at=now + timedelta(hours=1),
        ends_at=now + timedelta(hours=2),
        capacity=capacity,
    )
    db.add(slot)
    db.commit()
    return slot, restaurant


def _drop_slot(db: Session, slot: RestaurantSlot, restaurant: Restaurant) -> None:
    db.query(Reservation).filter(Reservation.slot_id == slot.id).delete()
    db.delete(db.merge(slot))
    db.delete(db.merge(restaurant))
    db.commit()


# ---------------------------------------------------------------------------
# 1–2. List envelope shape and server_now
# ---------------------------------------------------------------------------

def test_member_list_returns_envelope(client: TestClient, slot: RestaurantSlot):
    email, token = _register_and_login(client)
    try:
        resp = client.get("/me/reservations", headers=_auth(token))
        assert resp.status_code == 200
        body = resp.json()
        assert "server_now" in body
        assert "items" in body
        assert isinstance(body["items"], list)
    finally:
        _cleanup_user(email)


def test_server_now_is_timezone_aware_utc(client: TestClient, slot: RestaurantSlot):
    email, token = _register_and_login(client)
    try:
        resp = client.get("/me/reservations", headers=_auth(token))
        assert resp.status_code == 200
        raw = resp.json()["server_now"]
        dt = datetime.fromisoformat(raw)
        # Must have timezone info
        assert dt.tzinfo is not None, f"server_now is naive: {raw}"
        # Must represent UTC (offset 0 or explicit Z/+00:00)
        assert dt.utcoffset().total_seconds() == 0, f"server_now is not UTC: {raw}"
    finally:
        _cleanup_user(email)


# ---------------------------------------------------------------------------
# 3. Member list without status preserves existing selection
# ---------------------------------------------------------------------------

def test_member_list_no_filter_returns_all_own(client: TestClient, slot: RestaurantSlot):
    email, token = _register_and_login(client)
    try:
        # Create one reservation
        client.post("/me/reservations", json={"slot_id": str(slot.id)}, headers=_auth(token))
        resp = client.get("/me/reservations", headers=_auth(token))
        assert resp.status_code == 200
        body = resp.json()
        assert len(body["items"]) >= 1
        for item in body["items"]:
            assert "id" in item
            assert "status" in item
    finally:
        _cleanup_user(email)


# ---------------------------------------------------------------------------
# 4–8. Status filter correctness and ownership
# ---------------------------------------------------------------------------

def test_status_filter_pending_confirmation(client: TestClient, db: Session):
    email, token = _register_and_login(client)
    slot, restaurant = _make_slot(db)
    user = db.query(User).filter(User.email == email).first()
    try:
        # Insert a pending_confirmation row directly (service not yet updated)
        pending = Reservation(
            slot_id=slot.id,
            customer_id=user.id,
            status="pending_confirmation",
            expires_at=datetime.now(timezone.utc) + timedelta(minutes=30),
        )
        db.add(pending)
        db.commit()

        resp = client.get("/me/reservations?status=pending_confirmation", headers=_auth(token))
        assert resp.status_code == 200
        items = resp.json()["items"]
        assert all(item["status"] == "pending_confirmation" for item in items)
        assert any(item["id"] == str(pending.id) for item in items)
    finally:
        _drop_slot(db, slot, restaurant)
        _cleanup_user(email)


def test_status_filter_confirmed(client: TestClient, slot: RestaurantSlot):
    email, token = _register_and_login(client)
    try:
        client.post("/me/reservations", json={"slot_id": str(slot.id)}, headers=_auth(token))
        resp = client.get("/me/reservations?status=confirmed", headers=_auth(token))
        assert resp.status_code == 200
        items = resp.json()["items"]
        assert all(item["status"] == "confirmed" for item in items)
    finally:
        _cleanup_user(email)


def test_status_filter_waitlisted(client: TestClient, slot: RestaurantSlot, db: Session):
    email_fill, token_fill = _register_and_login(client)
    email, token = _register_and_login(client)
    try:
        client.post("/me/reservations", json={"slot_id": str(slot.id)}, headers=_auth(token_fill))
        client.post(
            "/me/reservations",
            json={"slot_id": str(slot.id), "allow_waitlist": True},
            headers=_auth(token),
        )
        resp = client.get("/me/reservations?status=waitlisted", headers=_auth(token))
        assert resp.status_code == 200
        items = resp.json()["items"]
        assert len(items) == 1
        assert items[0]["status"] == "waitlisted"
    finally:
        _cleanup_user(email)
        _cleanup_user(email_fill)


def test_status_filter_cancelled(client: TestClient, slot: RestaurantSlot, db: Session):
    email, token = _register_and_login(client)
    try:
        r = client.post("/me/reservations", json={"slot_id": str(slot.id)}, headers=_auth(token))
        rid = r.json()["reservation"]["id"]
        client.post(f"/me/reservations/{rid}/cancel", headers=_auth(token))

        resp = client.get("/me/reservations?status=cancelled", headers=_auth(token))
        assert resp.status_code == 200
        items = resp.json()["items"]
        assert len(items) == 1
        assert items[0]["status"] == "cancelled"
    finally:
        _cleanup_user(email)


def test_status_filter_ownership_isolation(client: TestClient, db: Session):
    """Member A's filtered list never contains Member B's reservations."""
    slot, restaurant = _make_slot(db)
    email_a, token_a = _register_and_login(client)
    email_b, token_b = _register_and_login(client)
    try:
        client.post("/me/reservations", json={"slot_id": str(slot.id)}, headers=_auth(token_a))
        client.post(
            "/me/reservations",
            json={"slot_id": str(slot.id), "allow_waitlist": True},
            headers=_auth(token_b),
        )
        user_a = db.query(User).filter(User.email == email_a).first()

        resp = client.get("/me/reservations?status=confirmed", headers=_auth(token_a))
        assert resp.status_code == 200
        for item in resp.json()["items"]:
            # Items must all belong to user A — verified by cross-checking DB
            db_row = db.query(Reservation).filter(
                Reservation.id == uuid.UUID(item["id"])
            ).first()
            assert db_row.customer_id == user_a.id
    finally:
        _drop_slot(db, slot, restaurant)
        _cleanup_user(email_a)
        _cleanup_user(email_b)


def test_invalid_status_returns_422(client: TestClient, slot: RestaurantSlot):
    email, token = _register_and_login(client)
    try:
        resp = client.get("/me/reservations?status=not_a_real_status", headers=_auth(token))
        assert resp.status_code == 422
    finally:
        _cleanup_user(email)


# ---------------------------------------------------------------------------
# 10. pending_confirmation orders by expires_at ASC
# ---------------------------------------------------------------------------

def test_pending_filter_orders_by_expires_at_asc(client: TestClient, db: Session):
    slot_a, rest_a = _make_slot(db)
    slot_b, rest_b = _make_slot(db)
    email, token = _register_and_login(client)
    user = db.query(User).filter(User.email == email).first()
    now = datetime.now(timezone.utc)
    try:
        # r1 expires later, r2 expires earlier — r2 should appear first in ASC order
        r1 = Reservation(
            slot_id=slot_a.id,
            customer_id=user.id,
            status="pending_confirmation",
            expires_at=now + timedelta(hours=2),
        )
        r2 = Reservation(
            slot_id=slot_b.id,
            customer_id=user.id,
            status="pending_confirmation",
            expires_at=now + timedelta(hours=1),
        )
        db.add_all([r1, r2])
        db.commit()

        resp = client.get("/me/reservations?status=pending_confirmation", headers=_auth(token))
        assert resp.status_code == 200
        items = resp.json()["items"]
        assert len(items) == 2
        assert items[0]["id"] == str(r2.id), "Earlier expires_at should appear first"
        assert items[1]["id"] == str(r1.id)
    finally:
        _drop_slot(db, slot_a, rest_a)
        _drop_slot(db, slot_b, rest_b)
        _cleanup_user(email)


# ---------------------------------------------------------------------------
# 11. Member create envelope
# ---------------------------------------------------------------------------

def test_member_create_returns_single_envelope(client: TestClient, slot: RestaurantSlot):
    email, token = _register_and_login(client)
    try:
        resp = client.post("/me/reservations", json={"slot_id": str(slot.id)}, headers=_auth(token))
        assert resp.status_code == 201
        body = resp.json()
        assert "server_now" in body
        assert "reservation" in body
        assert "id" in body["reservation"]
        assert "status" in body["reservation"]
        # server_now is timezone-aware
        dt = datetime.fromisoformat(body["server_now"])
        assert dt.tzinfo is not None
    finally:
        _cleanup_user(email)


def test_member_response_does_not_expose_public_lookup_token(client: TestClient, slot: RestaurantSlot):
    email, token = _register_and_login(client)
    try:
        resp = client.post("/me/reservations", json={"slot_id": str(slot.id)}, headers=_auth(token))
        assert resp.status_code == 201
        res = resp.json()["reservation"]
        assert "public_lookup_token" not in res
        assert "customer_id" not in res
        assert "idempotency_key" not in res
    finally:
        _cleanup_user(email)


# ---------------------------------------------------------------------------
# 12. Guest create envelope and public token security
# ---------------------------------------------------------------------------

def test_guest_create_returns_single_envelope(client: TestClient, slot: RestaurantSlot):
    resp = client.post(
        "/reservations",
        json={"slot_id": str(slot.id), "customer_id": str(uuid.uuid4())},
    )
    assert resp.status_code == 201
    body = resp.json()
    assert "server_now" in body
    assert "reservation" in body
    assert "public_lookup_token" in body["reservation"]
    dt = datetime.fromisoformat(body["server_now"])
    assert dt.tzinfo is not None


# ---------------------------------------------------------------------------
# 13. Guest lookup envelope
# ---------------------------------------------------------------------------

def test_guest_lookup_returns_single_envelope(client: TestClient, slot: RestaurantSlot):
    create_resp = client.post(
        "/reservations",
        json={"slot_id": str(slot.id), "customer_id": str(uuid.uuid4())},
    )
    token = create_resp.json()["reservation"]["public_lookup_token"]

    resp = client.get(f"/reservation-lookup/{token}")
    assert resp.status_code == 200
    body = resp.json()
    assert "server_now" in body
    assert "reservation" in body
    assert body["reservation"]["public_lookup_token"] == token
    dt = datetime.fromisoformat(body["server_now"])
    assert dt.tzinfo is not None


def test_guest_lookup_invalid_token_still_404(client: TestClient):
    resp = client.get("/reservation-lookup/nonexistent-token-xyz")
    assert resp.status_code == 404


# ---------------------------------------------------------------------------
# 14. Member cancel envelope
# ---------------------------------------------------------------------------

def test_member_cancel_returns_single_envelope(client: TestClient, slot: RestaurantSlot):
    email, token = _register_and_login(client)
    try:
        r = client.post("/me/reservations", json={"slot_id": str(slot.id)}, headers=_auth(token))
        rid = r.json()["reservation"]["id"]

        resp = client.post(f"/me/reservations/{rid}/cancel", headers=_auth(token))
        assert resp.status_code == 200
        body = resp.json()
        assert "server_now" in body
        assert "reservation" in body
        assert body["reservation"]["status"] == "cancelled"
        dt = datetime.fromisoformat(body["server_now"])
        assert dt.tzinfo is not None
    finally:
        _cleanup_user(email)


# ---------------------------------------------------------------------------
# 15. Guest token cancel envelope and invalid token rejection
# ---------------------------------------------------------------------------

def test_guest_token_cancel_returns_single_envelope(client: TestClient, slot: RestaurantSlot):
    create_resp = client.post(
        "/reservations",
        json={"slot_id": str(slot.id), "customer_id": str(uuid.uuid4())},
    )
    token = create_resp.json()["reservation"]["public_lookup_token"]

    resp = client.post(f"/reservation-lookup/{token}/cancel")
    assert resp.status_code == 200
    body = resp.json()
    assert "server_now" in body
    assert "reservation" in body
    assert body["reservation"]["status"] == "cancelled"


def test_guest_token_cancel_invalid_token_still_404(client: TestClient):
    resp = client.post("/reservation-lookup/nonexistent-token-xyz/cancel")
    assert resp.status_code == 404


# ---------------------------------------------------------------------------
# 16. Legacy ID cancel keeps its original response shape
# ---------------------------------------------------------------------------

def test_legacy_cancel_retains_original_shape(client: TestClient, slot: RestaurantSlot):
    create_resp = client.post(
        "/reservations",
        json={"slot_id": str(slot.id), "customer_id": str(uuid.uuid4())},
    )
    rid = create_resp.json()["reservation"]["id"]

    resp = client.post(f"/reservations/{rid}/cancel")
    assert resp.status_code == 200
    body = resp.json()
    # Legacy response: flat object, no server_now wrapper
    assert "server_now" not in body
    assert "reservation" not in body
    assert body["status"] == "cancelled"
    assert "id" in body


# ---------------------------------------------------------------------------
# 18. Idempotency replay in new envelope
# ---------------------------------------------------------------------------

def test_idempotency_replay_in_envelope(client: TestClient, slot: RestaurantSlot):
    key = str(uuid.uuid4())
    customer_id = str(uuid.uuid4())
    payload = {"slot_id": str(slot.id), "customer_id": customer_id, "idempotency_key": key}

    r1 = client.post("/reservations", json=payload)
    assert r1.status_code == 201

    r2 = client.post("/reservations", json=payload)
    assert r2.status_code == 200
    assert "reservation" in r2.json()
    assert "server_now" in r2.json()
    assert r2.json()["reservation"]["id"] == r1.json()["reservation"]["id"]


# ---------------------------------------------------------------------------
# 19. New nullable lifecycle fields serialize correctly
# ---------------------------------------------------------------------------

def test_lifecycle_fields_in_member_create_response(client: TestClient, slot: RestaurantSlot):
    email, token = _register_and_login(client)
    try:
        resp = client.post("/me/reservations", json={"slot_id": str(slot.id)}, headers=_auth(token))
        assert resp.status_code == 201
        res = resp.json()["reservation"]
        # All new lifecycle fields must be present (null is fine at this stage)
        assert "expires_at" in res
        assert "confirmed_at" in res
        assert "promoted_from_waitlist_at" in res
        assert "cancellation_reason" in res
    finally:
        _cleanup_user(email)


def test_lifecycle_fields_in_guest_create_response(client: TestClient, slot: RestaurantSlot):
    resp = client.post(
        "/reservations",
        json={"slot_id": str(slot.id), "customer_id": str(uuid.uuid4())},
    )
    assert resp.status_code == 201
    res = resp.json()["reservation"]
    assert "expires_at" in res
    assert "confirmed_at" in res
    assert "promoted_from_waitlist_at" in res
    assert "cancellation_reason" in res


# ---------------------------------------------------------------------------
# 20. OpenAPI documents envelopes and status parameter
# ---------------------------------------------------------------------------

def test_openapi_member_list_has_status_query_param(client: TestClient):
    schema = client.get("/openapi.json").json()
    params = schema["paths"]["/me/reservations"]["get"].get("parameters", [])
    param_names = [p["name"] for p in params]
    assert "status" in param_names


def test_openapi_status_param_has_enum_values(client: TestClient):
    schema = client.get("/openapi.json").json()
    params = schema["paths"]["/me/reservations"]["get"]["parameters"]
    status_param = next(p for p in params if p["name"] == "status")
    # FastAPI puts enum in schema
    enum_values = status_param.get("schema", {}).get("anyOf", [{}])[0].get("enum", [])
    expected = {"pending_confirmation", "confirmed", "waitlisted", "cancelled"}
    assert expected == set(enum_values), f"Unexpected enum values: {enum_values}"


def test_openapi_member_list_response_references_list_envelope(client: TestClient):
    schema = client.get("/openapi.json").json()
    responses = schema["paths"]["/me/reservations"]["get"]["responses"]
    assert "200" in responses
    # Check that the 200 response references our envelope schema (not a plain array)
    content = responses["200"].get("content", {}).get("application/json", {})
    ref = content.get("schema", {}).get("$ref", "")
    assert "MemberReservationListResponse" in ref, f"Expected list envelope, got: {ref}"


def test_openapi_member_create_response_references_envelope(client: TestClient):
    schema = client.get("/openapi.json").json()
    responses = schema["paths"]["/me/reservations"]["post"]["responses"]
    content = responses.get("201", {}).get("content", {}).get("application/json", {})
    ref = content.get("schema", {}).get("$ref", "")
    assert "MemberReservationEnvelopeResponse" in ref, f"Expected member envelope, got: {ref}"


def test_openapi_legacy_cancel_uses_flat_schema(client: TestClient):
    schema = client.get("/openapi.json").json()
    path = "/reservations/{reservation_id}/cancel"
    if path not in schema["paths"]:
        pytest.skip("Legacy cancel hidden in current demo mode")
    responses = schema["paths"][path]["post"]["responses"]
    content = responses.get("200", {}).get("content", {}).get("application/json", {})
    ref = content.get("schema", {}).get("$ref", "")
    # Legacy must NOT reference an envelope — it should reference ReservationRead directly
    assert "Envelope" not in ref, f"Legacy cancel must not use envelope: {ref}"
