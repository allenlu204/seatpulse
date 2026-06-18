from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

import app.services.restaurant as svc
from app.db import get_db
from app.schemas.restaurant import SlotRead

router = APIRouter(prefix="/slots", tags=["slots"])


@router.get("/{slot_id}", response_model=SlotRead)
def get_slot(slot_id: UUID, db: Session = Depends(get_db)):
    slot = svc.get_slot(db, slot_id)
    if not slot:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Slot not found")
    return slot
