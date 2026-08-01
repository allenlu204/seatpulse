"""
One-shot pending-confirmation expiration command.

Usage (from the repo root or Docker WORKDIR /app):
    python scripts/expire_pending.py

Exits 0 on success (including the no-op case where nothing has expired).
Exits 1 if any slot processing failed — partial progress is still committed.

The command does not loop; schedule it externally (e.g., Render Cron every 5 min).
"""
import json
import os
import sys

# Allow running from the project root without installing the package.
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.db import SessionLocal
from app.services.reservation import run_expiration_batch


def main() -> int:
    db = SessionLocal()
    try:
        result = run_expiration_batch(db)
    finally:
        db.close()

    print(json.dumps({
        "scanned_slots": result.scanned_slots,
        "expired_reservations": result.expired_reservations,
        "promoted_reservations": result.promoted_reservations,
        "skipped_candidates": result.skipped_candidates,
        "failures": result.failures,
    }))

    return 1 if result.failures > 0 else 0


if __name__ == "__main__":
    sys.exit(main())
