"""
Prompt 19D — Redis Cache-Aside tests for GET /restaurants, GET /restaurants/{id},
and POST /restaurants list-cache invalidation.

All Redis interactions are mocked. No real Redis server required.
PostgreSQL calls are patched via unittest.mock to keep tests isolated.
"""

import json
from datetime import datetime, timezone
from types import SimpleNamespace
from unittest.mock import MagicMock, patch
from uuid import uuid4

import pytest
from starlette.testclient import TestClient

from app.api.routers.restaurants import (
    create_restaurant as router_create_restaurant,
    list_restaurants as router_list_restaurants,
)
from app.cache import service as cache_svc
from app.cache.keys import RESTAURANT_LIST_KEY, restaurant_detail_key
from app.config import settings
from app.main import app
from app.schemas.restaurant import RestaurantCreate, RestaurantRead


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------


def _fake_orm(name: str = "Test Bistro") -> SimpleNamespace:
    """SimpleNamespace that satisfies RestaurantRead.model_validate (from_attributes)."""
    return SimpleNamespace(
        id=uuid4(),
        name=name,
        created_at=datetime.now(timezone.utc),
        updated_at=datetime.now(timezone.utc),
    )


def _serialized(orm_obj: SimpleNamespace) -> dict:
    """Produce the JSON-safe dict that would be stored in Redis."""
    return RestaurantRead.model_validate(orm_obj).model_dump(mode="json")


# ---------------------------------------------------------------------------
# Fixtures
# ---------------------------------------------------------------------------


@pytest.fixture(autouse=True)
def reset_cache_client():
    """Ensure every test starts and ends with no Redis client installed."""
    cache_svc.init_redis(None)
    yield
    cache_svc.init_redis(None)


@pytest.fixture()
def mock_redis() -> MagicMock:
    """Install a MagicMock as the Redis client; default GET → cache miss (None)."""
    m = MagicMock()
    m.get.return_value = None
    cache_svc.init_redis(m)
    return m


@pytest.fixture(scope="module")
def http_client():
    """Module-scoped TestClient. Lifespan creates a lazy Redis pool (no connect attempted)."""
    with TestClient(app) as c:
        yield c


# ---------------------------------------------------------------------------
# Test 1 — List Cache Miss: DB called, result stored with TTL
# ---------------------------------------------------------------------------


def test_list_cache_miss_stores_result(mock_redis, http_client):
    fake = _fake_orm("Bistro A")
    with patch("app.api.routers.restaurants.svc.get_restaurants", return_value=[fake]) as mock_db:
        resp = http_client.get("/restaurants")

    assert resp.status_code == 200
    data = resp.json()
    assert len(data) == 1
    assert data[0]["name"] == "Bistro A"

    # Redis GET was attempted (cache miss)
    mock_redis.get.assert_called_once_with(RESTAURANT_LIST_KEY)
    # DB was called once
    mock_db.assert_called_once()
    # Result was stored via SETEX
    mock_redis.setex.assert_called_once()
    call_args = mock_redis.setex.call_args[0]
    assert call_args[0] == RESTAURANT_LIST_KEY
    assert call_args[1] == settings.restaurant_cache_ttl_seconds
    stored = json.loads(call_args[2])
    assert isinstance(stored, list)
    assert stored[0]["name"] == "Bistro A"


# ---------------------------------------------------------------------------
# Test 2 — List Cache Hit: DB bypassed, schema preserved
# ---------------------------------------------------------------------------


def test_list_cache_hit_bypasses_db(mock_redis, http_client):
    fake = _fake_orm("Cached Bistro")
    cached_payload = json.dumps([_serialized(fake)])
    mock_redis.get.return_value = cached_payload.encode()

    with patch("app.api.routers.restaurants.svc.get_restaurants") as mock_db:
        resp = http_client.get("/restaurants")

    assert resp.status_code == 200
    data = resp.json()
    assert data[0]["name"] == "Cached Bistro"
    assert "id" in data[0]
    assert "created_at" in data[0]
    # DB must NOT have been called
    mock_db.assert_not_called()


# ---------------------------------------------------------------------------
# Test 3 — Detail Cache Miss: DB called, result stored with TTL
# ---------------------------------------------------------------------------


def test_detail_cache_miss_stores_result(mock_redis, http_client):
    fake = _fake_orm("Detail Place")
    rid = str(fake.id)
    expected_key = restaurant_detail_key(rid)

    with patch("app.api.routers.restaurants.svc.get_restaurant", return_value=fake) as mock_db:
        resp = http_client.get(f"/restaurants/{rid}")

    assert resp.status_code == 200
    assert resp.json()["name"] == "Detail Place"

    mock_redis.get.assert_called_once_with(expected_key)
    mock_db.assert_called_once()
    mock_redis.setex.assert_called_once()
    call_args = mock_redis.setex.call_args[0]
    assert call_args[0] == expected_key
    assert call_args[1] == settings.restaurant_cache_ttl_seconds
    stored = json.loads(call_args[2])
    assert stored["name"] == "Detail Place"


# ---------------------------------------------------------------------------
# Test 4 — Detail Cache Hit: DB bypassed
# ---------------------------------------------------------------------------


def test_detail_cache_hit_bypasses_db(mock_redis, http_client):
    fake = _fake_orm("Cached Detail")
    rid = str(fake.id)
    cached_payload = json.dumps(_serialized(fake))
    mock_redis.get.return_value = cached_payload.encode()

    with patch("app.api.routers.restaurants.svc.get_restaurant") as mock_db:
        resp = http_client.get(f"/restaurants/{rid}")

    assert resp.status_code == 200
    assert resp.json()["name"] == "Cached Detail"
    mock_db.assert_not_called()


# ---------------------------------------------------------------------------
# Test 5 — 404 preserved; no negative cache entry written
# ---------------------------------------------------------------------------


def test_detail_404_not_cached(mock_redis, http_client):
    rid = str(uuid4())
    expected_key = restaurant_detail_key(rid)

    with patch("app.api.routers.restaurants.svc.get_restaurant", return_value=None):
        resp = http_client.get(f"/restaurants/{rid}")

    assert resp.status_code == 404
    # Cache lookup was attempted
    mock_redis.get.assert_called_once_with(expected_key)
    # Nothing was stored for the 404
    mock_redis.setex.assert_not_called()


# ---------------------------------------------------------------------------
# Test 6 — POST /restaurants invalidates list cache after DB success
# ---------------------------------------------------------------------------


def test_post_restaurant_invalidates_list_cache(mock_redis, http_client):
    fake = _fake_orm("New Place")
    with patch("app.api.routers.restaurants.svc.create_restaurant", return_value=fake):
        resp = http_client.post("/restaurants", json={"name": "New Place"})

    assert resp.status_code == 201
    mock_redis.delete.assert_called_once_with(RESTAURANT_LIST_KEY)


# ---------------------------------------------------------------------------
# Test 7 — DB create failure: no cache invalidation, error propagates
# ---------------------------------------------------------------------------


def test_db_create_failure_skips_invalidation(mock_redis):
    mock_db = MagicMock()
    body = RestaurantCreate(name="Fail")

    with patch(
        "app.api.routers.restaurants.svc.create_restaurant",
        side_effect=Exception("DB down"),
    ):
        with pytest.raises(Exception, match="DB down"):
            router_create_restaurant(body=body, db=mock_db)

    mock_redis.delete.assert_not_called()


# ---------------------------------------------------------------------------
# Test 8 — Redis GET failure: PostgreSQL fallback succeeds
# ---------------------------------------------------------------------------


def test_redis_get_failure_falls_back_to_db(mock_redis, http_client):
    mock_redis.get.side_effect = ConnectionError("Redis unavailable")
    fake = _fake_orm("Fallback Place")

    with patch("app.api.routers.restaurants.svc.get_restaurants", return_value=[fake]) as mock_db:
        resp = http_client.get("/restaurants")

    assert resp.status_code == 200
    assert resp.json()[0]["name"] == "Fallback Place"
    mock_db.assert_called_once()


# ---------------------------------------------------------------------------
# Test 9 — Redis SET failure: DB response still returned successfully
# ---------------------------------------------------------------------------


def test_redis_set_failure_still_returns_db_result(mock_redis, http_client):
    mock_redis.setex.side_effect = ConnectionError("Redis write failed")
    fake = _fake_orm("Set Failure Place")

    with patch("app.api.routers.restaurants.svc.get_restaurants", return_value=[fake]):
        resp = http_client.get("/restaurants")

    assert resp.status_code == 200
    assert resp.json()[0]["name"] == "Set Failure Place"


# ---------------------------------------------------------------------------
# Test 10 — Redis DEL failure: restaurant creation still succeeds
# ---------------------------------------------------------------------------


def test_redis_del_failure_does_not_fail_create(mock_redis, http_client):
    mock_redis.delete.side_effect = ConnectionError("Redis delete failed")
    fake = _fake_orm("Del Failure Place")

    with patch("app.api.routers.restaurants.svc.create_restaurant", return_value=fake):
        resp = http_client.post("/restaurants", json={"name": "Del Failure Place"})

    assert resp.status_code == 201
    assert resp.json()["name"] == "Del Failure Place"


# ---------------------------------------------------------------------------
# Test 11 — Malformed cached JSON treated as cache miss; DB fallback succeeds
# ---------------------------------------------------------------------------


def test_list_malformed_json_treated_as_miss(mock_redis, http_client):
    mock_redis.get.return_value = b"not-valid-json{{{"
    fake = _fake_orm("After Malformed Cache")

    with patch(
        "app.api.routers.restaurants.svc.get_restaurants", return_value=[fake]
    ) as mock_db:
        resp = http_client.get("/restaurants")

    assert resp.status_code == 200
    assert resp.json()[0]["name"] == "After Malformed Cache"
    # DB was called because malformed JSON was treated as miss
    mock_db.assert_called_once()


# ---------------------------------------------------------------------------
# Test 12 — CACHE_ENABLED=False: Redis never touched, DB called normally
# ---------------------------------------------------------------------------


def test_cache_disabled_bypasses_redis(monkeypatch, mock_redis, http_client):
    monkeypatch.setattr(settings, "cache_enabled", False)
    fake = _fake_orm("Disabled Cache Place")

    with patch(
        "app.api.routers.restaurants.svc.get_restaurants", return_value=[fake]
    ) as mock_db:
        resp = http_client.get("/restaurants")

    assert resp.status_code == 200
    assert resp.json()[0]["name"] == "Disabled Cache Place"
    mock_db.assert_called_once()
    mock_redis.get.assert_not_called()
    mock_redis.setex.assert_not_called()
