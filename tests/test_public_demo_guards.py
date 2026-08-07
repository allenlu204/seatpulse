"""
Tests for Task D — public demo guards.

Verifies:
  - Defaults preserve all existing routes (local dev behavior unchanged).
  - PUBLIC_DEMO_MODE=true removes admin/legacy-cancel operations from OpenAPI schema.
  - ADMIN_MUTATIONS_ENABLED=false → POST /restaurants returns 404.
  - ADMIN_MUTATIONS_ENABLED=false → POST /restaurants/{id}/slots returns 404.
  - LEGACY_ID_CANCEL_ENABLED=false → POST /reservations/{id}/cancel returns 404.
  - Safe guest cancellation via token still works.
  - Safe member cancellation via /me/reservations still works.
"""
import uuid
from datetime import datetime, timedelta, timezone

import pytest

from app import config as app_config


# ---------------------------------------------------------------------------
# Default mode: all routes present and accessible
# ---------------------------------------------------------------------------

class TestDefaultModePreservesRoutes:
    def test_post_restaurants_in_openapi(self, client):
        schema = client.get("/openapi.json").json()
        paths = schema["paths"]
        assert "post" in paths.get("/restaurants", {}), \
            "POST /restaurants must be in OpenAPI by default"

    def test_post_slots_in_openapi(self, client):
        schema = client.get("/openapi.json").json()
        paths = schema["paths"]
        assert "post" in paths.get("/restaurants/{restaurant_id}/slots", {}), \
            "POST /restaurants/{id}/slots must be in OpenAPI by default"

    def test_post_legacy_cancel_in_openapi(self, client):
        schema = client.get("/openapi.json").json()
        paths = schema["paths"]
        assert "/reservations/{reservation_id}/cancel" in paths, \
            "POST /reservations/{id}/cancel must be in OpenAPI by default"

    def test_create_restaurant_accessible_by_default(self, client):
        resp = client.post("/restaurants", json={"name": "Guard Test Restaurant"})
        assert resp.status_code == 201

    def test_legacy_cancel_accessible_by_default(self, client, slot):
        reservation_resp = client.post("/reservations", json={
            "slot_id": str(slot.id),
            "customer_id": str(uuid.uuid4()),
        })
        assert reservation_resp.status_code == 201
        rid = reservation_resp.json()["reservation"]["id"]
        cancel_resp = client.post(f"/reservations/{rid}/cancel")
        assert cancel_resp.status_code == 200


# ---------------------------------------------------------------------------
# Public demo mode: schema filtering
# ---------------------------------------------------------------------------

class TestPublicDemoModeHidesRoutes:
    def test_post_restaurants_hidden_from_openapi(self, client, monkeypatch):
        monkeypatch.setattr(app_config.settings, "public_demo_mode", True)
        schema = client.get("/openapi.json").json()
        paths = schema["paths"]
        assert "post" not in paths.get("/restaurants", {}), \
            "POST /restaurants must be absent from OpenAPI in public demo mode"

    def test_post_slots_hidden_from_openapi(self, client, monkeypatch):
        monkeypatch.setattr(app_config.settings, "public_demo_mode", True)
        schema = client.get("/openapi.json").json()
        paths = schema["paths"]
        assert "post" not in paths.get("/restaurants/{restaurant_id}/slots", {}), \
            "POST /restaurants/{id}/slots must be absent in public demo mode"

    def test_legacy_cancel_hidden_from_openapi(self, client, monkeypatch):
        monkeypatch.setattr(app_config.settings, "public_demo_mode", True)
        schema = client.get("/openapi.json").json()
        paths = schema["paths"]
        assert "/reservations/{reservation_id}/cancel" not in paths, \
            "POST /reservations/{id}/cancel must be absent in public demo mode"

    def test_get_restaurants_still_in_openapi(self, client, monkeypatch):
        monkeypatch.setattr(app_config.settings, "public_demo_mode", True)
        schema = client.get("/openapi.json").json()
        paths = schema["paths"]
        assert "get" in paths.get("/restaurants", {}), \
            "GET /restaurants must remain visible in public demo mode"

    def test_member_routes_still_in_openapi(self, client, monkeypatch):
        monkeypatch.setattr(app_config.settings, "public_demo_mode", True)
        schema = client.get("/openapi.json").json()
        paths = schema["paths"]
        assert "/me/reservations" in paths
        assert "/me/reservations/{reservation_id}/cancel" in paths

    def test_lookup_routes_still_in_openapi(self, client, monkeypatch):
        monkeypatch.setattr(app_config.settings, "public_demo_mode", True)
        schema = client.get("/openapi.json").json()
        paths = schema["paths"]
        assert "/reservation-lookup/{public_lookup_token}" in paths
        assert "/reservation-lookup/{public_lookup_token}/cancel" in paths

    def test_bearer_scheme_present_in_demo_mode(self, client, monkeypatch):
        monkeypatch.setattr(app_config.settings, "public_demo_mode", True)
        schema = client.get("/openapi.json").json()
        assert "HTTPBearer" in schema.get("components", {}).get("securitySchemes", {})


# ---------------------------------------------------------------------------
# Runtime guards: 404 enforcement
# ---------------------------------------------------------------------------

class TestRuntimeGuards:
    def test_create_restaurant_returns_404_when_admin_disabled(self, client, monkeypatch):
        monkeypatch.setattr(app_config.settings, "admin_mutations_enabled", False)
        resp = client.post("/restaurants", json={"name": "Should Fail"})
        assert resp.status_code == 404

    def test_create_slot_returns_404_when_admin_disabled(self, client, monkeypatch):
        # Create a restaurant while mutations are still enabled.
        rest_resp = client.post("/restaurants", json={"name": "Slot Guard Test"})
        assert rest_resp.status_code == 201
        restaurant_id = rest_resp.json()["id"]
        # Now disable admin mutations.
        monkeypatch.setattr(app_config.settings, "admin_mutations_enabled", False)
        now = datetime.now(timezone.utc)
        resp = client.post(
            f"/restaurants/{restaurant_id}/slots",
            json={
                "starts_at": (now + timedelta(days=1)).isoformat(),
                "ends_at": (now + timedelta(days=1, hours=2)).isoformat(),
                "capacity": 2,
            },
        )
        assert resp.status_code == 404

    def test_legacy_cancel_returns_404_when_disabled(self, client, monkeypatch, slot):
        reservation_resp = client.post("/reservations", json={
            "slot_id": str(slot.id),
            "customer_id": str(uuid.uuid4()),
        })
        assert reservation_resp.status_code == 201
        rid = reservation_resp.json()["reservation"]["id"]
        monkeypatch.setattr(app_config.settings, "legacy_id_cancel_enabled", False)
        cancel_resp = client.post(f"/reservations/{rid}/cancel")
        assert cancel_resp.status_code == 404

    def test_token_cancel_unaffected_by_legacy_guard(self, client, monkeypatch, slot):
        reservation_resp = client.post("/reservations", json={
            "slot_id": str(slot.id),
            "customer_id": str(uuid.uuid4()),
        })
        assert reservation_resp.status_code == 201
        token = reservation_resp.json()["reservation"]["public_lookup_token"]
        monkeypatch.setattr(app_config.settings, "legacy_id_cancel_enabled", False)
        cancel_resp = client.post(f"/reservation-lookup/{token}/cancel")
        assert cancel_resp.status_code == 200
