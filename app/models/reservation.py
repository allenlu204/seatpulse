import secrets
import uuid

from sqlalchemy import TIMESTAMP, Column, ForeignKey, String, text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship

from app.db import Base


def _generate_lookup_token() -> str:
    return secrets.token_urlsafe(32)


class Reservation(Base):
    __tablename__ = "reservations"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    slot_id = Column(UUID(as_uuid=True), ForeignKey("restaurant_slots.id"), nullable=False)
    customer_id = Column(UUID(as_uuid=True), nullable=False)
    status = Column(String(20), nullable=False)
    idempotency_key = Column(String(255), nullable=True)
    public_lookup_token = Column(
        String(64),
        nullable=False,
        unique=True,
        default=_generate_lookup_token,
    )
    expires_at = Column(TIMESTAMP(timezone=True), nullable=True)
    confirmed_at = Column(TIMESTAMP(timezone=True), nullable=True)
    promoted_from_waitlist_at = Column(TIMESTAMP(timezone=True), nullable=True)
    cancellation_reason = Column(String(64), nullable=True)
    created_at = Column(TIMESTAMP(timezone=True), server_default=text("NOW()"), nullable=False)
    updated_at = Column(TIMESTAMP(timezone=True), server_default=text("NOW()"), nullable=False)
    cancelled_at = Column(TIMESTAMP(timezone=True), nullable=True)

    slot = relationship("RestaurantSlot")

    # Derived from slot — used by ReservationRead response schema.
    @property
    def restaurant_id(self):
        return self.slot.restaurant_id

    @property
    def starts_at(self):
        return self.slot.starts_at

    @property
    def ends_at(self):
        return self.slot.ends_at
