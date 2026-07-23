"""
Runtime guards for endpoints that are hidden in public demo mode.

These guards return HTTP 404 when the corresponding feature flag is disabled.
They are NOT authorization controls — authenticated access to admin endpoints
requires a separate admin authentication mechanism (future scope).

Two-layer protection (both required per DEPLOY-B1 audit):
  1. Schema layer: app.openapi() filters paths when PUBLIC_DEMO_MODE=true.
  2. Runtime layer: these guards return 404 for direct calls.
"""
from fastapi import HTTPException, status

from app.config import settings


def require_admin_mutations() -> None:
    """
    Blocks POST /restaurants and POST /restaurants/{id}/slots.
    Raises 404 when ADMIN_MUTATIONS_ENABLED=false.
    Returns without error when enabled (default: True).
    """
    if not settings.admin_mutations_enabled:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Not found",
        )


def require_legacy_id_cancel() -> None:
    """
    Blocks POST /reservations/{reservation_id}/cancel.
    Raises 404 when LEGACY_ID_CANCEL_ENABLED=false.
    Returns without error when enabled (default: True).
    """
    if not settings.legacy_id_cancel_enabled:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Not found",
        )
