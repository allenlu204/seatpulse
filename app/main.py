from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routers import reservation_lookup, reservations, restaurants, slots

app = FastAPI(title="SeatPulse", version="0.1.0")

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

app.include_router(restaurants.router)
app.include_router(slots.router)
app.include_router(reservations.router)
app.include_router(reservation_lookup.router)


@app.get("/health")
def health():
    return {"status": "ok"}
