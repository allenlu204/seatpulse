"""create core tables

Revision ID: 0001
Revises:
Create Date: 2026-06-18

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0001"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # --- restaurants ---
    op.create_table(
        "restaurants",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column(
            "created_at",
            sa.TIMESTAMP(timezone=True),
            server_default=sa.text("NOW()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.TIMESTAMP(timezone=True),
            server_default=sa.text("NOW()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id", name="pk_restaurants"),
    )

    # --- restaurant_slots ---
    op.create_table(
        "restaurant_slots",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("restaurant_id", sa.UUID(), nullable=False),
        sa.Column("starts_at", sa.TIMESTAMP(timezone=True), nullable=False),
        sa.Column("ends_at", sa.TIMESTAMP(timezone=True), nullable=False),
        sa.Column("capacity", sa.Integer(), nullable=False),
        sa.Column(
            "created_at",
            sa.TIMESTAMP(timezone=True),
            server_default=sa.text("NOW()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.TIMESTAMP(timezone=True),
            server_default=sa.text("NOW()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id", name="pk_restaurant_slots"),
        sa.ForeignKeyConstraint(
            ["restaurant_id"],
            ["restaurants.id"],
            name="fk_restaurant_slots_restaurant_id",
        ),
        sa.CheckConstraint("capacity > 0", name="ck_restaurant_slots_capacity_positive"),
        sa.CheckConstraint("ends_at > starts_at", name="ck_restaurant_slots_ends_after_starts"),
    )

    # --- reservations ---
    op.create_table(
        "reservations",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("slot_id", sa.UUID(), nullable=False),
        sa.Column("customer_id", sa.UUID(), nullable=False),
        sa.Column("status", sa.String(20), nullable=False),
        sa.Column("idempotency_key", sa.String(255), nullable=True),
        sa.Column(
            "created_at",
            sa.TIMESTAMP(timezone=True),
            server_default=sa.text("NOW()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.TIMESTAMP(timezone=True),
            server_default=sa.text("NOW()"),
            nullable=False,
        ),
        sa.Column("cancelled_at", sa.TIMESTAMP(timezone=True), nullable=True),
        sa.PrimaryKeyConstraint("id", name="pk_reservations"),
        sa.ForeignKeyConstraint(
            ["slot_id"],
            ["restaurant_slots.id"],
            name="fk_reservations_slot_id",
        ),
        sa.CheckConstraint(
            "status IN ('confirmed', 'cancelled', 'waitlisted')",
            name="ck_reservations_status_valid",
        ),
    )

    # --- indexes ---
    op.create_index(
        "idx_reservations_slot_status",
        "reservations",
        ["slot_id", "status"],
    )

    op.create_index(
        "idx_reservations_waitlist_order",
        "reservations",
        ["slot_id", "status", "created_at", "id"],
    )

    # Partial unique index: one active reservation per (slot, customer).
    # "active" = confirmed or waitlisted; cancelled rows are excluded.
    op.execute(
        """
        CREATE UNIQUE INDEX uniq_active_reservation_per_customer_slot
        ON reservations (slot_id, customer_id)
        WHERE status IN ('confirmed', 'waitlisted')
        """
    )


def downgrade() -> None:
    op.execute("DROP INDEX IF EXISTS uniq_active_reservation_per_customer_slot")
    op.drop_index("idx_reservations_waitlist_order", table_name="reservations")
    op.drop_index("idx_reservations_slot_status", table_name="reservations")
    op.drop_table("reservations")
    op.drop_table("restaurant_slots")
    op.drop_table("restaurants")
