from contextlib import asynccontextmanager

import redis as redis_lib
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routers import auth, me_reservations, reservation_lookup, reservations, restaurants, slots
from app.cache import service as cache_svc
from app.config import settings


@asynccontextmanager
async def lifespan(app: FastAPI):
    if settings.cache_enabled:
        client = redis_lib.Redis.from_url(settings.redis_url)
        cache_svc.init_redis(client)
    yield
    cache_svc.close_redis()


app = FastAPI(title="SeatPulse", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:5174",
    ],
    allow_methods=["*"],
    allow_headers=["*"],
    allow_credentials=False,
)

app.include_router(auth.router)
app.include_router(restaurants.router)
app.include_router(slots.router)
app.include_router(reservations.router)
app.include_router(me_reservations.router)
app.include_router(reservation_lookup.router)


@app.get("/health")
def health():
    return {"status": "ok"}
