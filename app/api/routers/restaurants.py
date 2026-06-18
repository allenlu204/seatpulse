from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

import app.services.restaurant as svc
from app.db import get_db
from app.schemas.restaurant import RestaurantCreate, RestaurantRead, SlotCreate, SlotRead

router = APIRouter(prefix="/restaurants", tags=["restaurants"])


@router.post("", response_model=RestaurantRead, status_code=status.HTTP_201_CREATED)
def create_restaurant(body: RestaurantCreate, db: Session = Depends(get_db)):
    return svc.create_restaurant(db, body)


@router.get("", response_model=list[RestaurantRead])
def list_restaurants(db: Session = Depends(get_db)):
    return svc.get_restaurants(db)


@router.get("/{restaurant_id}", response_model=RestaurantRead)
def get_restaurant(restaurant_id: UUID, db: Session = Depends(get_db)):
    restaurant = svc.get_restaurant(db, restaurant_id)
    if not restaurant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurant not found")
    return restaurant


@router.post(
    "/{restaurant_id}/slots",
    response_model=SlotRead,
    status_code=status.HTTP_201_CREATED,
)
def create_slot(restaurant_id: UUID, body: SlotCreate, db: Session = Depends(get_db)):
    if not svc.get_restaurant(db, restaurant_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurant not found")
    return svc.create_slot(db, restaurant_id, body)


@router.get("/{restaurant_id}/slots", response_model=list[SlotRead])
def list_slots(restaurant_id: UUID, db: Session = Depends(get_db)):
    if not svc.get_restaurant(db, restaurant_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurant not found")
    return svc.get_slots_by_restaurant(db, restaurant_id)
