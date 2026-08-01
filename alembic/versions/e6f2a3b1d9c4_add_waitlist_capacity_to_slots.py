"""add waitlist_capacity to restaurant_slots

Revision ID: e6f2a3b1d9c4
Revises: d5f2a3e1c4b8
Create Date: 2026-08-01
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "e6f2a3b1d9c4"
down_revision: Union[str, None] = "d5f2a3e1c4b8"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "restaurant_slots",
        sa.Column("waitlist_capacity", sa.Integer, nullable=False, server_default="4"),
    )
    op.create_check_constraint(
        "ck_restaurant_slots_waitlist_capacity_positive",
        "restaurant_slots",
        "waitlist_capacity > 0",
    )


def downgrade() -> None:
    op.drop_constraint(
        "ck_restaurant_slots_waitlist_capacity_positive",
        "restaurant_slots",
        type_="check",
    )
    op.drop_column("restaurant_slots", "waitlist_capacity")
