"""add reservation idempotency index

Revision ID: 5c02afb5bf38
Revises: 0001
Create Date: 2026-06-19 02:03:45.621878

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '5c02afb5bf38'
down_revision: Union[str, None] = '0001'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute("""
    CREATE UNIQUE INDEX uniq_reservation_idempotency_key_per_customer
    ON reservations (customer_id, idempotency_key)
    WHERE idempotency_key IS NOT NULL
    """)



def downgrade() -> None:
    op.execute("""
    DROP INDEX IF EXISTS uniq_reservation_idempotency_key_per_customer
    """)
