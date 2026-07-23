"""
Rate-limit counter service.

Namespace: seatpulse:rate:v1:
Separate from cache namespace: seatpulse:cache:v1:

Identifiers are hashed with HMAC-SHA256 (or SHA256 when no secret is set).
Raw email, JWT, IP, password, and lookup tokens must never appear in Redis keys or logs.

Redis failure is fail-open: allow the request through and log one warning.
Rate limiting is unavailable during Redis/Valkey outages.
"""
import hashlib
import hmac as _hmac_lib
import logging
from typing import Any

from app.config import settings

logger = logging.getLogger(__name__)

_NAMESPACE = "seatpulse:rate:v1"

# Atomic fixed-window counter.
# Increments the key and sets TTL on the first increment only.
# Returns [count, ttl_seconds].
_LUA_INCR_EXPIRE = """
local key = KEYS[1]
local window = tonumber(ARGV[1])
local current = redis.call('INCR', key)
if current == 1 then
    redis.call('EXPIRE', key, window)
end
local ttl = redis.call('TTL', key)
return {current, ttl}
"""


def make_identifier_hash(value: str) -> str:
    """
    Hash an identifier string.

    With RATE_LIMIT_SECRET: HMAC-SHA256 (keyed, prevents key derivation attacks).
    Without RATE_LIMIT_SECRET: SHA256 (still opaque; acceptable for local dev).
    Truncated to 32 hex characters to keep keys readable.
    """
    secret = settings.rate_limit_secret
    if secret:
        h = _hmac_lib.new(
            secret.get_secret_value().encode("utf-8"),
            value.encode("utf-8"),
            hashlib.sha256,
        )
    else:
        h = hashlib.sha256(value.encode("utf-8"))
    return h.hexdigest()[:32]


def make_rate_key(endpoint_tag: str, id_type: str, id_hash: str) -> str:
    """Build a Redis key in the rate-limit namespace."""
    return f"{_NAMESPACE}:{endpoint_tag}:{id_type}:{id_hash}"


def check_rate_limit(
    client: Any,
    key: str,
    window_seconds: int,
    max_requests: int,
) -> tuple[bool, int]:
    """
    Atomically increment the counter for `key` and check against `max_requests`.

    Returns:
        (allowed, retry_after_seconds)
        allowed=True  → request is within limit
        allowed=False → limit exceeded; retry_after_seconds > 0

    On Redis failure: logs one warning and returns (True, 0) — fail open.
    """
    try:
        script = client.register_script(_LUA_INCR_EXPIRE)
        result = script(keys=[key], args=[window_seconds])
        count = int(result[0])
        ttl = int(result[1])
        retry_after = max(ttl, 0)
        return count <= max_requests, retry_after
    except Exception as exc:
        logger.warning(
            "rate_limit_redis_error error_type=%s",
            type(exc).__name__,
        )
        return True, 0
