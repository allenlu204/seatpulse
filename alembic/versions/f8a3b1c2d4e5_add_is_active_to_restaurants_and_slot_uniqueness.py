"""add is_active to restaurants and slot uniqueness constraint

Revision ID: f8a3b1c2d4e5
Revises: e6f2a3b1d9c4
Create Date: 2026-08-01

Design decisions:
- is_active: NOT NULL, server_default='true' (all pre-existing restaurants remain active).
  The seed later sets exactly the six demo restaurants active and all others inactive.
  Public API filtering uses `== True` (no null handling needed — column is NOT NULL).
- slot uniqueness: UNIQUE (restaurant_id, starts_at) makes the domain natural key
  explicit in the schema. The seed already produces deterministic slot IDs that
  prevent PK conflicts; this constraint is a belt-and-suspenders guard.
  Before creating the index, a duplicate detection query runs.  If any duplicates
  are found the migration aborts with a clear error — it never silently deletes,
  merges, or rewrites existing rows.
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "f8a3b1c2d4e5"
down_revision: Union[str, None] = "e6f2a3b1d9c4"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _check_no_duplicate_slots(conn: sa.engine.Connection) -> None:
    result = conn.execute(sa.text("""
        SELECT restaurant_id, starts_at, COUNT(*) AS cnt
        FROM restaurant_slots
        GROUP BY restaurant_id, starts_at
        HAVING COUNT(*) > 1
        LIMIT 5
    """))
    duplicates = result.fetchall()
    if duplicates:
        detail = "; ".join(
            f"restaurant_id={r[0]} starts_at={r[1]} count={r[2]}" for r in duplicates
        )
        raise RuntimeError(
            "Duplicate (restaurant_id, starts_at) pairs found in restaurant_slots. "
            "Resolve or remove duplicates before applying this migration. "
            f"First offenders: {detail}"
        )


def upgrade() -> None:
    conn = op.get_bind()

    # Guard: abort if slot duplicates exist — do NOT silently delete or merge.
    _check_no_duplicate_slots(conn)

    # Add is_active column.
    # server_default='true' backfills all existing rows atomically at ADD COLUMN time.
    # PostgreSQL evaluates a constant default without rewriting rows (metadata-only change).
    op.add_column(
        "restaurants",
        sa.Column(
            "is_active",
            sa.Boolean(),
            nullable=False,
            server_default=sa.text("true"),
        ),
    )
    op.create_index("idx_restaurants_is_active", "restaurants", ["is_active"])

    # Unique constraint on natural slot key.
    op.create_unique_constraint(
        "uq_restaurant_slots_restaurant_starts",
        "restaurant_slots",
        ["restaurant_id", "starts_at"],
    )


def downgrade() -> None:
    op.drop_constraint(
        "uq_restaurant_slots_restaurant_starts",
        "restaurant_slots",
        type_="unique",
    )
    op.drop_index("idx_restaurants_is_active", table_name="restaurants")
    op.drop_column("restaurants", "is_active")
