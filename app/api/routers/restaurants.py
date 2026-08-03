import logging
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

import app.services.restaurant as svc
from app.api.guards import require_admin_mutations
from app.cache import keys as cache_keys
from app.cache import service as cache_svc
from app.config import settings
from app.db import get_db
from app.schemas.restaurant import (
    RestaurantCreate,
    RestaurantRead,
    SlotAvailabilityRead,
    SlotCreate,
    SlotRead,
)

router = APIRouter(prefix="/restaurants", tags=["restaurants"])
logger = logging.getLogger(__name__)


@router.post(
    "",
    response_model=RestaurantRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_admin_mutations)],
)
def create_restaurant(body: RestaurantCreate, db: Session = Depends(get_db)):
    restaurant = svc.create_restaurant(db, body)
    if settings.cache_enabled:
        cache_svc.cache_delete(cache_keys.RESTAURANT_LIST_KEY)
    return restaurant


@router.get("", response_model=list[RestaurantRead])
def list_restaurants(db: Session = Depends(get_db)):
    if settings.cache_enabled:
        cached = cache_svc.cache_get(cache_keys.RESTAURANT_LIST_KEY)
        if cached is not None:
            logger.info("restaurant_cache_hit cache_key=%s", cache_keys.RESTAURANT_LIST_KEY)
            return [RestaurantRead.model_validate(d) for d in cached]
        logger.info("restaurant_cache_miss cache_key=%s", cache_keys.RESTAURANT_LIST_KEY)

    restaurants = svc.get_restaurants(db)
    result = [RestaurantRead.model_validate(r) for r in restaurants]

    if settings.cache_enabled:
        cache_svc.cache_set(
            cache_keys.RESTAURANT_LIST_KEY,
            [r.model_dump(mode="json") for r in result],
            settings.restaurant_cache_ttl_seconds,
        )

    return result


@router.get("/{restaurant_id}", response_model=RestaurantRead)
def get_restaurant(restaurant_id: UUID, db: Session = Depends(get_db)):
    detail_key = cache_keys.restaurant_detail_key(str(restaurant_id))

    if settings.cache_enabled:
        cached = cache_svc.cache_get(detail_key)
        if cached is not None:
            logger.info("restaurant_cache_hit cache_key=%s", detail_key)
            return RestaurantRead.model_validate(cached)
        logger.info("restaurant_cache_miss cache_key=%s", detail_key)

    restaurant = svc.get_restaurant(db, restaurant_id)
    if not restaurant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurant not found")

    result = RestaurantRead.model_validate(restaurant)

    if settings.cache_enabled:
        cache_svc.cache_set(
            detail_key,
            result.model_dump(mode="json"),
            settings.restaurant_cache_ttl_seconds,
        )

    return result


@router.post(
    "/{restaurant_id}/slots",
    response_model=SlotRead,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_admin_mutations)],
)
def create_slot(restaurant_id: UUID, body: SlotCreate, db: Session = Depends(get_db)):
    if not svc.get_restaurant(db, restaurant_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurant not found")
    return svc.create_slot(db, restaurant_id, body)


@router.get("/{restaurant_id}/slots", response_model=list[SlotAvailabilityRead])
def list_slots(restaurant_id: UUID, db: Session = Depends(get_db)):
    if not svc.get_restaurant(db, restaurant_id):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Restaurant not found")
    return svc.get_slots_with_availability(db, restaurant_id)
