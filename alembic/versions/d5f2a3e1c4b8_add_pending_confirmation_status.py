"""add pending_confirmation status and confirmation lifecycle columns

Revision ID: d5f2a3e1c4b8
Revises: c7d3e1f4a2b9
Create Date: 2026-07-29

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "d5f2a3e1c4b8"
down_revision: Union[str, None] = "c7d3e1f4a2b9"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # --- add nullable lifecycle columns ---
    op.add_column("reservations", sa.Column("expires_at", sa.TIMESTAMP(timezone=True), nullable=True))
    op.add_column("reservations", sa.Column("confirmed_at", sa.TIMESTAMP(timezone=True), nullable=True))
    op.add_column(
        "reservations",
        sa.Column("promoted_from_waitlist_at", sa.TIMESTAMP(timezone=True), nullable=True),
    )
    op.add_column("reservations", sa.Column("cancellation_reason", sa.String(64), nullable=True))

    # --- expand status CHECK to include pending_confirmation ---
    op.drop_constraint("ck_reservations_status_valid", "reservations", type_="check")
    op.create_check_constraint(
        "ck_reservations_status_valid",
        "reservations",
        "status IN ('confirmed', 'cancelled', 'waitlisted', 'pending_confirmation')",
    )

    # --- cancellation_reason domain constraint ---
    op.create_check_constraint(
        "ck_reservations_cancellation_reason_valid",
        "reservations",
        "cancellation_reason IS NULL OR cancellation_reason IN ('user_cancelled', 'confirmation_expired')",
    )

    # --- backfill: existing confirmed rows get confirmed_at = created_at ---
    op.execute("UPDATE reservations SET confirmed_at = created_at WHERE status = 'confirmed'")

    # --- update active-reservation unique index to include pending_confirmation ---
    # Drop old index (predicate covered only 'confirmed', 'waitlisted').
    op.execute("DROP INDEX IF EXISTS uniq_active_reservation_per_customer_slot")
    op.execute(
        """
        CREATE UNIQUE INDEX uniq_active_reservation_per_customer_slot
        ON reservations (slot_id, customer_id)
        WHERE status IN ('pending_confirmation', 'confirmed', 'waitlisted')
        """
    )


def downgrade() -> None:
    # Guard: pending_confirmation rows would violate the restored CHECK constraint.
    conn = op.get_bind()
    pending_count = conn.execute(
        sa.text("SELECT COUNT(*) FROM reservations WHERE status = 'pending_confirmation'")
    ).scalar()
    if pending_count > 0:
        raise RuntimeError(
            f"Downgrade blocked: {pending_count} row(s) with status='pending_confirmation' exist. "
            "Cancel or resolve these reservations before downgrading."
        )

    # --- restore active-reservation unique index (without pending_confirmation) ---
    op.execute("DROP INDEX IF EXISTS uniq_active_reservation_per_customer_slot")
    op.execute(
        """
        CREATE UNIQUE INDEX uniq_active_reservation_per_customer_slot
        ON reservations (slot_id, customer_id)
        WHERE status IN ('confirmed', 'waitlisted')
        """
    )

    # --- remove cancellation_reason CHECK before dropping the column ---
    op.drop_constraint("ck_reservations_cancellation_reason_valid", "reservations", type_="check")

    # --- restore status CHECK (without pending_confirmation) ---
    op.drop_constraint("ck_reservations_status_valid", "reservations", type_="check")
    op.create_check_constraint(
        "ck_reservations_status_valid",
        "reservations",
        "status IN ('confirmed', 'cancelled', 'waitlisted')",
    )

    # --- drop lifecycle columns ---
    op.drop_column("reservations", "cancellation_reason")
    op.drop_column("reservations", "promoted_from_waitlist_at")
    op.drop_column("reservations", "confirmed_at")
    op.drop_column("reservations", "expires_at")
