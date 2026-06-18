from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field, model_validator


class RestaurantCreate(BaseModel):
    name: str


class RestaurantRead(BaseModel):
    id: UUID
    name: str
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class SlotCreate(BaseModel):
    starts_at: datetime
    ends_at: datetime
    capacity: int = Field(gt=0)

    @model_validator(mode="after")
    def ends_after_starts(self) -> "SlotCreate":
        if self.ends_at <= self.starts_at:
            raise ValueError("ends_at must be after starts_at")
        return self


class SlotRead(BaseModel):
    id: UUID
    restaurant_id: UUID
    starts_at: datetime
    ends_at: datetime
    capacity: int
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}
