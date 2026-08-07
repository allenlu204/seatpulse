from contextlib import asynccontextmanager

import redis as redis_lib
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.openapi.utils import get_openapi

from app.api.routers import auth, me_reservations, reservation_lookup, reservations, restaurants, slots
from app.cache import service as cache_svc
from app.config import settings

# Paths hidden from OpenAPI schema when PUBLIC_DEMO_MODE=true.
# The corresponding runtime guards (app/api/guards.py) enforce 404 on direct calls.
_DEMO_HIDDEN_OPERATIONS: list[tuple[str, str]] = [
    ("/restaurants", "post"),
    ("/restaurants/{restaurant_id}/slots", "post"),
    ("/reservations/{reservation_id}/cancel", "post"),
]


@asynccontextmanager
async def lifespan(app: FastAPI):
    if settings.cache_enabled:
        client = redis_lib.Redis.from_url(
            settings.redis_url,
            socket_connect_timeout=5,
            socket_timeout=5,
        )
        cache_svc.init_redis(client)
    yield
    cache_svc.close_redis()


app = FastAPI(title="SeatPulse", version="0.1.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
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


def _custom_openapi() -> dict:
    """
    Generate OpenAPI schema, optionally filtering demo-unsafe operations.

    When PUBLIC_DEMO_MODE=true, removes POST /restaurants, POST /restaurants/{id}/slots,
    and POST /reservations/{id}/cancel from the published schema.

    This is a schema-visibility control only.  Runtime 404 guards (app/api/guards.py)
    enforce access independently.
    """
    schema = get_openapi(
        title=app.title,
        version=app.version,
        routes=app.routes,
    )
    if settings.public_demo_mode:
        paths = schema.get("paths", {})
        for path, method in _DEMO_HIDDEN_OPERATIONS:
            if path in paths:
                paths[path].pop(method, None)
                if not paths[path]:
                    paths.pop(path)
    return schema


app.openapi = _custom_openapi
