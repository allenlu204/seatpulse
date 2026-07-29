"""
Focused schema tests for BE-STATE-01A.

Verifies: new columns, updated CHECK constraints, confirmed_at backfill,
and that uniq_active_reservation_per_customer_slot now covers pending_confirmation.
"""
import uuid

import pytest
import sqlalchemy as sa
from sqlalchemy.exc import IntegrityError

from app.models.reservation import Reservation


def test_new_columns_exist_on_orm():
    cols = {c.key for c in Reservation.__table__.columns}
    assert "expires_at" in cols
    assert "confirmed_at" in cols
    assert "promoted_from_waitlist_at" in cols
    assert "cancellation_reason" in cols


def test_pending_confirmation_status_accepted(db, slot):
    res = Reservation(slot_id=slot.id, customer_id=uuid.uuid4(), status="pending_confirmation")
    db.add(res)
    db.commit()
    db.refresh(res)
    assert res.status == "pending_confirmation"
    # slot fixture cleans up reservations for this slot


def test_invalid_status_still_rejected(db, slot):
    res = Reservation(slot_id=slot.id, customer_id=uuid.uuid4(), status="no_such_status")
    db.add(res)
    with pytest.raises(IntegrityError):
        db.commit()
    db.rollback()


@pytest.mark.parametrize("reason", ["user_cancelled", "confirmation_expired"])
def test_valid_cancellation_reason_accepted(db, slot, reason):
    res = Reservation(
        slot_id=slot.id,
        customer_id=uuid.uuid4(),
        status="cancelled",
        cancellation_reason=reason,
    )
    db.add(res)
    db.commit()
    db.refresh(res)
    assert res.cancellation_reason == reason


def test_invalid_cancellation_reason_rejected(db, slot):
    res = Reservation(
        slot_id=slot.id,
        customer_id=uuid.uuid4(),
        status="confirmed",
        cancellation_reason="invalid_reason",
    )
    db.add(res)
    with pytest.raises(IntegrityError):
        db.commit()
    db.rollback()


def test_confirmed_at_backfill_complete(db):
    # All confirmed rows created before this migration (> 5 min ago) must have confirmed_at set.
    # New rows created during the test run are excluded to avoid coupling with service logic.
    result = db.execute(
        sa.text(
            """
            SELECT COUNT(*) FROM reservations
            WHERE status = 'confirmed'
              AND confirmed_at IS NULL
              AND created_at < NOW() - INTERVAL '5 minutes'
            """
        )
    ).scalar()
    assert result == 0, f"{result} pre-migration confirmed row(s) missing confirmed_at"


def test_pending_confirmation_blocked_by_active_unique_index(db, slot):
    customer_id = uuid.uuid4()
    res1 = Reservation(slot_id=slot.id, customer_id=customer_id, status="pending_confirmation")
    db.add(res1)
    db.commit()

    res2 = Reservation(slot_id=slot.id, customer_id=customer_id, status="pending_confirmation")
    db.add(res2)
    with pytest.raises(IntegrityError):
        db.commit()
    db.rollback()
    # res1 is committed; slot fixture will delete it during teardown
