import json
import logging
from typing import Any

import redis as redis_lib

_client: redis_lib.Redis | None = None
logger = logging.getLogger(__name__)


def get_redis_client() -> redis_lib.Redis | None:
    """Return the shared Redis client, or None if not initialized."""
    return _client


def init_redis(client: redis_lib.Redis | None) -> None:
    global _client
    _client = client


def close_redis() -> None:
    global _client
    if _client is not None:
        try:
            _client.close()
        except Exception:
            pass
        _client = None


def cache_get(key: str) -> Any:
    if _client is None:
        return None
    try:
        raw = _client.get(key)
        if raw is None:
            return None
        return json.loads(raw)
    except Exception as exc:
        logger.warning(
            "restaurant_cache_error event=get cache_key=%s error_type=%s",
            key,
            type(exc).__name__,
        )
        return None


def cache_set(key: str, value: Any, ttl: int) -> None:
    if _client is None:
        return
    try:
        _client.setex(key, ttl, json.dumps(value))
    except Exception as exc:
        logger.warning(
            "restaurant_cache_error event=set cache_key=%s error_type=%s",
            key,
            type(exc).__name__,
        )


def cache_delete(key: str) -> None:
    if _client is None:
        return
    try:
        _client.delete(key)
        logger.info("restaurant_cache_invalidated cache_key=%s", key)
    except Exception as exc:
        logger.warning(
            "restaurant_cache_error event=delete cache_key=%s error_type=%s",
            key,
            type(exc).__name__,
        )
