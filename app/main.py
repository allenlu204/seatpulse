from fastapi import FastAPI

from app.api.routers import reservations, restaurants, slots

app = FastAPI(title="SeatPulse", version="0.1.0")

app.include_router(restaurants.router)
app.include_router(slots.router)
app.include_router(reservations.router)


@app.get("/health")
def health():
    return {"status": "ok"}
