from fastapi import FastAPI

app = FastAPI(title="SeatPulse", version="0.1.0")

# TODO: register routers (restaurants, reservations, waitlist)


@app.get("/health")
def health():
    return {"status": "ok"}
