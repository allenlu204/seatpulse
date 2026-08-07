"""
FastAPI dependency functions for rate limiting.

Each dependency corresponds to one or more rate-limit rules for a specific endpoint.
All identifier hashing is done here before keys are constructed.

Identifier safety rules:
  - email  → strip + casefold + make_identifier_hash  (never raw email in key)
  - IP     → make_identifier_hash when trust_proxy_headers=False (direct host)
  - user UUID → make_identifier_hash (non-secret UUID, still hashed for uniformity)
  - lookup token → make_identifier_hash (full token, never abbreviated raw)

Redis failure → fail open (see rate_limit.service.check_rate_limit).
"""
import logging

from fastapi import HTTPException, Request, status

from app.cache.service import get_redis_client
from app.config import settings
from app.rate_limit.service import check_rate_limit, make_identifier_hash, make_rate_key
from app.schemas.user import UserCreate

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Client IP helper
# ---------------------------------------------------------------------------

def _get_client_ip(request: Request) -> str:
    """
    Return the client IP address.

    When TRUST_PROXY_HEADERS=false (default): uses request.client.host directly.
    When TRUST_PROXY_HEADERS=true: reads x-real-ip or the first x-forwarded-for value.

    Do not enable TRUST_PROXY_HEADERS until Render staging verification confirms
    the header is injected exclusively by Render's edge.
    """
    if settings.trust_proxy_headers:
        real_ip = (
            request.headers.get("x-real-ip")
            or request.headers.get("x-forwarded-for", "").split(",")[0].strip()
        )
        if real_ip:
            return real_ip
    if request.client:
        return request.client.host
    return "unknown"


# ---------------------------------------------------------------------------
# Core enforcement
# ---------------------------------------------------------------------------

def _enforce(key: str, window: int, limit: int) -> None:
    """
    Check one rate-limit rule.  Raises HTTP 429 if the counter exceeds `limit`.
    Falls through silently if Redis is unavailable (fail-open).
    """
    client = get_redis_client()
    if client is None:
        return
    allowed, retry_after = check_rate_limit(client, key, window, limit)
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="rate_limit_exceeded",
            headers={"Retry-After": str(retry_after)},
        )


# ---------------------------------------------------------------------------
# Key builders
# ---------------------------------------------------------------------------

def _email_key(endpoint_tag: str, raw_email: str) -> str:
    normalized = raw_email.strip().casefold()
    return make_rate_key(endpoint_tag, "email", make_identifier_hash(normalized))


def _ip_key(endpoint_tag: str, ip: str) -> str:
    return make_rate_key(endpoint_tag, "ip", make_identifier_hash(ip))


def _user_key(endpoint_tag: str, user_id: str) -> str:
    return make_rate_key(endpoint_tag, "user", make_identifier_hash(user_id))


def _token_key(endpoint_tag: str, raw_token: str) -> str:
    return make_rate_key(endpoint_tag, "token", make_identifier_hash(raw_token))


# ---------------------------------------------------------------------------
# Auth: POST /auth/register
#   5 per normalized-email per hour
#   20 per client-IP per hour
# ---------------------------------------------------------------------------

def register_rate_limit(body: UserCreate, request: Request) -> None:
    if not settings.rate_limit_enabled:
        return
    _enforce(_email_key("register", body.email), 3600, 5)
    _enforce(_ip_key("register", _get_client_ip(request)), 3600, 20)


# ---------------------------------------------------------------------------
# Auth: POST /auth/login
#   10 per normalized-email per 15 minutes
#   30 per client-IP per 15 minutes
# ---------------------------------------------------------------------------

def login_rate_limit(body: UserCreate, request: Request) -> None:
    if not settings.rate_limit_enabled:
        return
    _enforce(_email_key("login", body.email), 900, 10)
    _enforce(_ip_key("login", _get_client_ip(request)), 900, 30)


# ---------------------------------------------------------------------------
# Guest reservation: POST /reservations
#   20 per client-IP per minute
# ---------------------------------------------------------------------------

def guest_reservation_rate_limit(request: Request) -> None:
    if not settings.rate_limit_enabled:
        return
    _enforce(_ip_key("guest_reserve", _get_client_ip(request)), 60, 20)


# ---------------------------------------------------------------------------
# Member reservation: POST /me/reservations
#   10 per authenticated user per minute
# (user_id is available after get_current_user; injected via Depends chain)
# ---------------------------------------------------------------------------

def member_reservation_rate_limit(request: Request) -> None:
    """
    Rate-limit by the JWT user-id extracted from the Authorization header.
    We do not re-decode the JWT here; instead we use the raw header value
    (hashed) as a proxy — the actual ownership check is in get_current_user.
    """
    if not settings.rate_limit_enabled:
        return
    auth_header = request.headers.get("authorization", "")
    if not auth_header:
        return
    _enforce(_user_key("member_reserve", auth_header), 60, 10)


# ---------------------------------------------------------------------------
# Lookup: GET /reservation-lookup/{token}
#   30 per token fingerprint per 5 minutes
# ---------------------------------------------------------------------------

def lookup_read_rate_limit(public_lookup_token: str, request: Request) -> None:
    if not settings.rate_limit_enabled:
        return
    _enforce(_token_key("lookup_read", public_lookup_token), 300, 30)


# ---------------------------------------------------------------------------
# Lookup cancel: POST /reservation-lookup/{token}/cancel
#   5 per token fingerprint per 5 minutes
# ---------------------------------------------------------------------------

def lookup_cancel_rate_limit(public_lookup_token: str, request: Request) -> None:
    if not settings.rate_limit_enabled:
        return
    _enforce(_token_key("lookup_cancel", public_lookup_token), 300, 5)


# ---------------------------------------------------------------------------
# Member cancel: POST /me/reservations/{id}/cancel
#   10 per authenticated user per minute
# ---------------------------------------------------------------------------

def member_cancel_rate_limit(request: Request) -> None:
    if not settings.rate_limit_enabled:
        return
    auth_header = request.headers.get("authorization", "")
    if not auth_header:
        return
    _enforce(_user_key("member_cancel", auth_header), 60, 10)


# ---------------------------------------------------------------------------
# Member confirm: POST /me/reservations/{id}/confirm
#   10 per authenticated user per minute  (mirrors Member Cancel policy)
# ---------------------------------------------------------------------------

def member_confirm_rate_limit(request: Request) -> None:
    if not settings.rate_limit_enabled:
        return
    auth_header = request.headers.get("authorization", "")
    if not auth_header:
        return
    _enforce(_user_key("member_confirm", auth_header), 60, 10)


# ---------------------------------------------------------------------------
# Lookup confirm: POST /reservation-lookup/{token}/confirm
#   5 per token fingerprint per 5 minutes  (mirrors Lookup Cancel policy)
# ---------------------------------------------------------------------------

def lookup_confirm_rate_limit(public_lookup_token: str, request: Request) -> None:
    if not settings.rate_limit_enabled:
        return
    _enforce(_token_key("lookup_confirm", public_lookup_token), 300, 5)
