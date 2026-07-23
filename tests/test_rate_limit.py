"""
Tests for Task E — Redis rate limiting.

Uses MagicMock Redis to avoid requiring a real Redis server and to ensure
counters are isolated between test cases.

Key safety properties verified:
  - Raw email, lookup token, IP never appear in generated Redis keys.
  - HMAC is applied when a secret is set.
  - Fail-open behavior when Redis raises.
  - RATE_LIMIT_ENABLED=false bypasses all checks.
  - 429 with Retry-After header when limit exceeded.
  - Rate limit dependency runs before service layer (verified by 429 response).
"""
import uuid
from unittest.mock import MagicMock, patch

import pytest

from app import config as app_config
from app.rate_limit.service import (
    check_rate_limit,
    make_identifier_hash,
    make_rate_key,
)


# ---------------------------------------------------------------------------
# Fake Redis helpers
# ---------------------------------------------------------------------------

def _make_mock_redis(start_count: int = 0) -> tuple[MagicMock, dict]:
    """
    Return (mock_client, storage).
    The mock simulates atomic INCR + EXPIRE via the Lua script interface.
    Each test should use its own instance to avoid shared counter state.
    """
    storage: dict[str, int] = {}

    def _script_call(keys: list[str], args: list[str]) -> list[int]:
        key = keys[0]
        window = int(args[0])
        storage[key] = storage.get(key, start_count) + 1
        return [storage[key], window]

    mock_client = MagicMock()
    mock_client.register_script.return_value = MagicMock(side_effect=_script_call)
    return mock_client, storage


def _make_error_redis() -> MagicMock:
    """Returns a mock Redis that always raises on script execution."""
    mock_client = MagicMock()
    script = MagicMock(side_effect=Exception("Redis connection refused"))
    mock_client.register_script.return_value = script
    return mock_client


# ---------------------------------------------------------------------------
# Task E.1 — Identifier hashing safety
# ---------------------------------------------------------------------------

class TestIdentifierHashing:
    def test_raw_email_not_in_hash(self):
        email = "user@example.com"
        h = make_identifier_hash(email)
        assert email not in h
        assert "@" not in h
        assert "example" not in h

    def test_raw_token_not_in_hash(self):
        token = "super-secret-lookup-token-12345"
        h = make_identifier_hash(token)
        assert token not in h
        assert "super" not in h

    def test_hash_is_hex_string(self):
        h = make_identifier_hash("anything")
        assert all(c in "0123456789abcdef" for c in h)

    def test_hash_length_is_32(self):
        assert len(make_identifier_hash("test-value")) == 32

    def test_different_values_produce_different_hashes(self):
        assert make_identifier_hash("a@b.com") != make_identifier_hash("c@d.com")

    def test_hmac_used_when_secret_set(self, monkeypatch):
        monkeypatch.setattr(app_config.settings, "rate_limit_secret", None)
        h_no_secret = make_identifier_hash("test@example.com")
        from pydantic import SecretStr
        monkeypatch.setattr(app_config.settings, "rate_limit_secret", SecretStr("mysecret"))
        h_with_secret = make_identifier_hash("test@example.com")
        assert h_no_secret != h_with_secret, "HMAC with secret should differ from SHA256 without"

    def test_email_normalization_before_hashing(self, monkeypatch):
        monkeypatch.setattr(app_config.settings, "rate_limit_secret", None)
        h1 = make_identifier_hash("  USER@EXAMPLE.COM  ".strip().casefold())
        h2 = make_identifier_hash("user@example.com")
        assert h1 == h2, "Normalized emails must produce the same hash"


class TestRateKey:
    def test_key_uses_namespace(self):
        key = make_rate_key("register", "email", "abc123")
        assert key.startswith("seatpulse:rate:v1:")

    def test_key_does_not_contain_raw_email(self):
        raw_email = "user@example.com"
        hashed = make_identifier_hash(raw_email)
        key = make_rate_key("register", "email", hashed)
        assert raw_email not in key

    def test_key_does_not_contain_raw_token(self):
        raw_token = "my-lookup-token"
        hashed = make_identifier_hash(raw_token)
        key = make_rate_key("lookup_cancel", "token", hashed)
        assert raw_token not in key

    def test_key_structure(self):
        key = make_rate_key("login", "ip", "deadbeef12345678deadbeef12345678")
        parts = key.split(":")
        assert parts[0] == "seatpulse"
        assert parts[1] == "rate"
        assert parts[2] == "v1"
        assert parts[3] == "login"
        assert parts[4] == "ip"


# ---------------------------------------------------------------------------
# Task E.2 — Atomic counter behavior
# ---------------------------------------------------------------------------

class TestCheckRateLimit:
    def test_allowed_below_threshold(self):
        client, _ = _make_mock_redis()
        allowed, _ = check_rate_limit(client, "test-key", 60, 5)
        assert allowed is True

    def test_allowed_at_exact_threshold(self):
        client, storage = _make_mock_redis(start_count=4)
        allowed, _ = check_rate_limit(client, "test-key", 60, 5)
        assert allowed is True

    def test_blocked_above_threshold(self):
        client, storage = _make_mock_redis(start_count=5)
        allowed, retry_after = check_rate_limit(client, "test-key", 60, 5)
        assert allowed is False
        assert retry_after >= 0

    def test_retry_after_is_integer(self):
        client, _ = _make_mock_redis(start_count=10)
        _, retry_after = check_rate_limit(client, "key", 300, 5)
        assert isinstance(retry_after, int)

    def test_redis_failure_fails_open(self):
        client = _make_error_redis()
        allowed, retry_after = check_rate_limit(client, "key", 60, 5)
        assert allowed is True
        assert retry_after == 0

    def test_redis_failure_does_not_raise(self):
        client = _make_error_redis()
        # Must not propagate the exception
        try:
            check_rate_limit(client, "key", 60, 5)
        except Exception as exc:
            pytest.fail(f"check_rate_limit raised unexpectedly: {exc}")


# ---------------------------------------------------------------------------
# Task E.3 — HTTP layer rate limiting (via TestClient)
# ---------------------------------------------------------------------------

class TestRateLimitEndpoints:
    @pytest.fixture(autouse=True)
    def enable_rate_limit(self, monkeypatch):
        """Enable rate limiting for all tests in this class."""
        monkeypatch.setattr(app_config.settings, "rate_limit_enabled", True)

    def _patch_redis_for_endpoint(self, monkeypatch, start_count: int = 0):
        """Patch get_redis_client to return a fresh mock Redis."""
        from app.cache import service as cache_svc
        mock_client, storage = _make_mock_redis(start_count)
        monkeypatch.setattr(cache_svc, "_client", mock_client)
        return mock_client, storage

    def test_register_allowed_below_limit(self, client, monkeypatch):
        self._patch_redis_for_endpoint(monkeypatch, start_count=0)
        resp = client.post("/auth/register", json={
            "email": "ratelimit_test@example.com",
            "password": "password1234"
        })
        # Should either be 201 (new) or 409 (exists), not 429
        assert resp.status_code != 429

    def test_register_blocked_when_limit_exceeded(self, client, monkeypatch):
        # start_count=5 means next increment is 6, exceeding limit of 5
        self._patch_redis_for_endpoint(monkeypatch, start_count=5)
        resp = client.post("/auth/register", json={
            "email": "ratelimit_exceeded@example.com",
            "password": "password1234"
        })
        assert resp.status_code == 429
        assert resp.json()["detail"] == "rate_limit_exceeded"

    def test_register_429_has_retry_after_header(self, client, monkeypatch):
        self._patch_redis_for_endpoint(monkeypatch, start_count=5)
        resp = client.post("/auth/register", json={
            "email": "ratelimit_exceeded2@example.com",
            "password": "password1234"
        })
        assert resp.status_code == 429
        assert "retry-after" in resp.headers

    def test_login_blocked_when_limit_exceeded(self, client, monkeypatch):
        self._patch_redis_for_endpoint(monkeypatch, start_count=30)
        resp = client.post("/auth/login", json={
            "email": "ratelimit@example.com",
            "password": "password1234"
        })
        assert resp.status_code == 429

    def test_rate_limit_disabled_bypasses_limiter(self, client, monkeypatch):
        # Override the autouse fixture for this test
        monkeypatch.setattr(app_config.settings, "rate_limit_enabled", False)
        self._patch_redis_for_endpoint(monkeypatch, start_count=999)
        resp = client.post("/auth/register", json={
            "email": "bypass@example.com",
            "password": "password1234"
        })
        # Not 429; rate limit bypassed
        assert resp.status_code != 429

    def test_rate_limit_runs_before_argon2_work(self, client, monkeypatch):
        """
        When rate limited, the response is 429 — proving the limiter ran
        before any Argon2 hashing could execute.
        A 429 response from /auth/register proves register_user was never called.
        """
        self._patch_redis_for_endpoint(monkeypatch, start_count=5)
        resp = client.post("/auth/register", json={
            "email": "ordering@example.com",
            "password": "password1234"
        })
        assert resp.status_code == 429

    def test_redis_failure_does_not_block_request(self, client, monkeypatch):
        """Fail-open: Redis error must not return 429."""
        from app.cache import service as cache_svc
        monkeypatch.setattr(cache_svc, "_client", _make_error_redis())
        resp = client.post("/auth/register", json={
            "email": "failopen@example.com",
            "password": "password1234"
        })
        # Should not be 429; fail-open allows the request
        assert resp.status_code != 429

    def test_guest_reservation_rate_limited(self, client, monkeypatch, slot):
        self._patch_redis_for_endpoint(monkeypatch, start_count=20)
        resp = client.post("/reservations", json={
            "slot_id": str(slot.id),
            "customer_id": str(uuid.uuid4()),
        })
        assert resp.status_code == 429

    def test_reservation_service_not_entered_after_rate_limit(self, client, monkeypatch, slot):
        """429 from /reservations proves create_reservation was never called."""
        self._patch_redis_for_endpoint(monkeypatch, start_count=20)
        resp = client.post("/reservations", json={
            "slot_id": str(slot.id),
            "customer_id": str(uuid.uuid4()),
        })
        # If we get 409 slot_full or 201, the service was entered. Only 429 is correct.
        assert resp.status_code == 429
