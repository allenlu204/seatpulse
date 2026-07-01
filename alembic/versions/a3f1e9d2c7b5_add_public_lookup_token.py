"""add public_lookup_token to reservations

Revision ID: a3f1e9d2c7b5
Revises: 5c02afb5bf38
Create Date: 2026-07-01 00:00:00.000000

"""
import secrets
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = 'a3f1e9d2c7b5'
down_revision: Union[str, None] = '5c02afb5bf38'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Add column nullable first so existing rows can be backfilled.
    op.add_column(
        'reservations',
        sa.Column('public_lookup_token', sa.String(64), nullable=True),
    )

    # Backfill each existing row with its own unique token.
    # Using raw SQL via execute so we can iterate without loading all rows into Python.
    conn = op.get_bind()
    rows = conn.execute(sa.text("SELECT id FROM reservations")).fetchall()
    for (row_id,) in rows:
        token = secrets.token_urlsafe(32)
        conn.execute(
            sa.text(
                "UPDATE reservations SET public_lookup_token = :token WHERE id = :id"
            ),
            {"token": token, "id": row_id},
        )

    # Make non-null now that all rows have a value.
    op.alter_column('reservations', 'public_lookup_token', nullable=False)

    # Unique index for lookup performance and uniqueness enforcement.
    op.create_index(
        'ix_reservations_public_lookup_token',
        'reservations',
        ['public_lookup_token'],
        unique=True,
    )


def downgrade() -> None:
    op.drop_index('ix_reservations_public_lookup_token', table_name='reservations')
    op.drop_column('reservations', 'public_lookup_token')
