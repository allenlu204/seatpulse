# SeatPulse Demo Script & Evidence Package

SPS-11 — portfolio demo guide and interview reference.

---

## 1. Demo Goal

SeatPulse is **not** a CRUD tutorial project.

The goal is to demonstrate **reservation correctness under concurrency** — specifically:

- A capacity=1 slot must never be double-booked, even when 100 requests arrive simultaneously.
- The waitlist queue must be capped and promoted in deterministic FIFO order.
- Cancellation and promotion must be atomic and race-free.

The techniques that make this work:

| Technique | Where |
|---|---|
| `SELECT ... FOR UPDATE` on `restaurant_slots` | `app/services/reservation.py` |
| Idempotency pre-check before acquiring lock | `create_reservation()` |
| Slot-level lock shared by create, cancel, and promote | `cancel_reservation()` |
| `db.refresh()` after lock acquisition (race guard) | `cancel_reservation()` |
| DB invariant query (`confirmed_count ≤ capacity`) | post-test verification |

---

## 2. Environment Startup

```bash
# Start PostgreSQL + API
docker compose up -d

# Verify the API is healthy
curl http://localhost:8001/health
# {"status":"ok"}

# Apply migrations (first run only)
docker compose exec api alembic upgrade head
```

---

## 3. Test Evidence

### Run the full pytest suite

```bash
docker compose exec api pytest -v
```

**Current result:**

```
tests/test_reservation_concurrency.py          1 passed
tests/test_reservation_cancellation.py         4 passed
tests/test_reservation_idempotency.py          3 passed
tests/test_reservation_waitlist.py             9 passed
tests/test_reservation_waitlist_concurrency.py 2 passed

19 passed, 1 warning
```

### Run the DB invariant query

```bash
docker compose exec db psql -U seatpulse -d seatpulse -c "
SELECT rs.id, rs.capacity, COUNT(r.id) AS confirmed_count
FROM restaurant_slots rs
LEFT JOIN reservations r ON r.slot_id = rs.id AND r.status = 'confirmed'
GROUP BY rs.id, rs.capacity
HAVING COUNT(r.id) > rs.capacity;
"
```

**Expected result: `(0 rows)`**

Any row returned means a slot's confirmed reservations exceed its capacity — a critical correctness bug.

---

## 4. Demo Flow

### Setup: create a restaurant and a capacity=1 slot

```bash
# Create restaurant
RESTAURANT=$(curl -s -X POST http://localhost:8001/restaurants \
  -H "Content-Type: application/json" \
  -d '{"name": "Demo Restaurant"}')
RESTAURANT_ID=$(echo $RESTAURANT | python3 -c "import sys,json; print(json.load(sys.stdin)['id'])")

# Create a capacity=1 slot (adjust the date to be in the future)
SLOT=$(curl -s -X POST http://localhost:8001/restaurants/$RESTAURANT_ID/slots \
  -H "Content-Type: application/json" \
  -d '{"starts_at": "2027-01-01T19:00:00+00:00", "ends_at": "2027-01-01T21:00:00+00:00", "capacity": 1}')
SLOT_ID=$(echo $SLOT | python3 -c "import sys,json; print(json.load(sys.stdin)['id'])")

CUSTOMER_A=$(python3 -c "import uuid; print(uuid.uuid4())")
CUSTOMER_B=$(python3 -c "import uuid; print(uuid.uuid4())")
```

---

### Scenario 1 — Create a confirmed reservation

```bash
curl -s -X POST http://localhost:8001/reservations \
  -H "Content-Type: application/json" \
  -d "{\"slot_id\": \"$SLOT_ID\", \"customer_id\": \"$CUSTOMER_A\"}"
```

**Expected — HTTP 201:**
```json
{"id": "...", "status": "confirmed", "slot_id": "...", ...}
```

---

### Scenario 2 — Anti-oversell: second request to a full slot

```bash
curl -s -X POST http://localhost:8001/reservations \
  -H "Content-Type: application/json" \
  -d "{\"slot_id\": \"$SLOT_ID\", \"customer_id\": \"$CUSTOMER_B\"}"
```

**Expected — HTTP 409:**
```json
{"detail": "slot_full"}
```

The slot-level `SELECT ... FOR UPDATE` ensures that even if 100 requests arrive simultaneously, only the first one wins. The anti-oversell test fires 5 concurrent requests and asserts `confirmed_count ≤ capacity`:

```bash
docker compose exec api pytest tests/test_reservation_concurrency.py -v
```

---

### Scenario 3 — Idempotency replay

```bash
IDEM_KEY=$(python3 -c "import uuid; print(uuid.uuid4())")

# First call → HTTP 201 Created
curl -s -X POST http://localhost:8001/reservations \
  -H "Content-Type: application/json" \
  -d "{\"slot_id\": \"$SLOT_ID\", \"customer_id\": \"$CUSTOMER_A\", \"idempotency_key\": \"$IDEM_KEY\"}"

# Exact same call → HTTP 200 OK, same reservation ID
curl -s -X POST http://localhost:8001/reservations \
  -H "Content-Type: application/json" \
  -d "{\"slot_id\": \"$SLOT_ID\", \"customer_id\": \"$CUSTOMER_A\", \"idempotency_key\": \"$IDEM_KEY\"}"
```

**Expected:** both calls return the same `id`. The second call returns HTTP 200 instead of 201.

The idempotency check fires **before** acquiring the slot lock, so replays are cheap and never contend with concurrent bookings.

---

### Scenario 4 — Cancellation frees slot capacity

```bash
# Substitute the reservation id from Scenario 1
RESERVATION_A_ID="<id from Scenario 1>"

curl -s -X POST http://localhost:8001/reservations/$RESERVATION_A_ID/cancel
```

**Expected — HTTP 200:**
```json
{"id": "...", "status": "cancelled", "cancelled_at": "...", ...}
```

```bash
# Slot is now free — Customer B can book
curl -s -X POST http://localhost:8001/reservations \
  -H "Content-Type: application/json" \
  -d "{\"slot_id\": \"$SLOT_ID\", \"customer_id\": \"$CUSTOMER_B\"}"
```

**Expected — HTTP 201:**
```json
{"status": "confirmed", ...}
```

---

### Scenario 5 — Waitlist creation

```bash
CUSTOMER_W1=$(python3 -c "import uuid; print(uuid.uuid4())")

# Slot is full (Customer B is confirmed); W1 requests with allow_waitlist=true
curl -s -X POST http://localhost:8001/reservations \
  -H "Content-Type: application/json" \
  -d "{\"slot_id\": \"$SLOT_ID\", \"customer_id\": \"$CUSTOMER_W1\", \"allow_waitlist\": true}"
```

**Expected — HTTP 201:**
```json
{"status": "waitlisted", ...}
```

Waitlisted reservations do **not** consume confirmed capacity. The `confirmed_count` stays at 1.

---

### Scenario 6 — Waitlist capacity limit

After 20 customers are on the waitlist, the 21st is rejected:

```bash
# (After 20 waitlisted entries exist for the slot)
curl -s -X POST http://localhost:8001/reservations \
  -H "Content-Type: application/json" \
  -d "{\"slot_id\": \"$SLOT_ID\", \"customer_id\": \"$(python3 -c 'import uuid; print(uuid.uuid4())')\", \"allow_waitlist\": true}"
```

**Expected — HTTP 409:**
```json
{"detail": "waitlist_full"}
```

The `DEFAULT_WAITLIST_CAPACITY = 20` constant is defined in `app/services/reservation.py`. No per-slot schema migration was needed.

---

### Scenario 7 — Cancel confirmed → promotes oldest waitlisted (FIFO)

```bash
# Assumes: Customer B is confirmed, W1 and W2 are waitlisted (W1 was created first)
RESERVATION_B_ID="<Customer B's reservation id>"

curl -s -X POST http://localhost:8001/reservations/$RESERVATION_B_ID/cancel
```

**Expected:** W1 (the oldest waitlisted) is atomically promoted to `confirmed` in the same transaction that cancels B. W2 remains `waitlisted`.

Promotion query ordering: `ORDER BY created_at ASC, id ASC` — deterministic FIFO.

The service re-checks `candidate.status == "waitlisted"` after acquiring the lock, so a candidate that was concurrently cancelled is skipped rather than promoted.

```bash
docker compose exec api pytest tests/test_reservation_waitlist.py::test_cancel_confirmed_promotes_oldest_waitlisted -v
```

---

### Scenario 8 — Concurrent cancellation / promotion race

Both concurrency tests fire cancel requests simultaneously via `ThreadPoolExecutor`:

```bash
# 10 confirmed reservations cancelled in parallel — no double-decrement
docker compose exec api pytest tests/test_reservation_waitlist_concurrency.py::test_concurrent_cancel_multiple_confirmed_reservations -v

# 1 confirmed + 5 waitlisted cancelled in parallel — no double-promotion, no phantom rows
docker compose exec api pytest tests/test_reservation_waitlist_concurrency.py::test_concurrent_cancel_confirmed_and_waitlisted_reservations -v
```

The slot lock (`SELECT ... FOR UPDATE` on `restaurant_slots`) serializes all cancel operations. After acquiring the lock, `db.refresh(reservation)` re-reads the latest committed DB state, so a concurrent cancel that already committed is visible before any promotion decision.

---

### Full suite verification (after all demo steps)

```bash
docker compose exec api pytest -v

docker compose exec db psql -U seatpulse -d seatpulse -c "
SELECT rs.id, rs.capacity, COUNT(r.id) AS confirmed_count
FROM restaurant_slots rs
LEFT JOIN reservations r ON r.slot_id = rs.id AND r.status = 'confirmed'
GROUP BY rs.id, rs.capacity
HAVING COUNT(r.id) > rs.capacity;
"
# Expected: (0 rows)
```

---

## 5. JMeter Evidence

JMeter is **supplementary load evidence**, not a correctness proof. See the full guide at [docs/jmeter-reservation-load-test.md](jmeter-reservation-load-test.md).

| Artifact | Path |
|---|---|
| Test plan | `jmeter/reservation-load-test.jmx` |
| HTML report (after run) | `jmeter/results/html-report/index.html` |
| Raw results | `jmeter/results/raw.jtl` |
| Per-scenario CSVs | `jmeter/results/scenario_a.csv`, `scenario_b.csv` |
| Summary screenshot | `jmeter/results/screenshot-summary.png` |

```bash
mkdir -p jmeter/results/html-report
jmeter -n \
  -t jmeter/reservation-load-test.jmx \
  -l jmeter/results/raw.jtl \
  -e -o jmeter/results/html-report
```

**Scenario A (anti-oversell):** 100 concurrent users against a capacity=1 slot with `allow_waitlist=false` → at most 1×201 `confirmed`, 99×409 `slot_full`.

**Scenario B (waitlist):** 100 concurrent users with `allow_waitlist=true` → 1×201 `confirmed`, ≤20×201 `waitlisted`, ≥79×409 `waitlist_full`.

What JMeter shows: throughput, response time distribution (avg / p90 / p99), error rate, status code counts.

What JMeter does **not** show: the exact `confirmed_count` in the DB, promotion FIFO order, or whether cancelled rows are truly inactive. Those are verified by pytest + the DB invariant query.

---

## 6. Interview Talking Points

### Why lock `restaurant_slots` instead of the `reservations` table?

Locking an individual reservation row would not prevent two concurrent _new_ inserts from both reading `confirmed_count = 0` and both deciding they can proceed. The slot row is the shared resource that all concurrent requests compete over. `SELECT ... FOR UPDATE` on the slot row forces every request to queue before any of them reads the count — so the capacity check and the insert are atomic within the same lock window.

### Why does `waitlisted` not count toward confirmed capacity?

By design: a waitlisted customer has not been given a seat. Only `confirmed` reservations represent a committed seat allocation. If waitlisted rows were counted, the first waitlisted customer would prevent any future confirmed booking even after a cancellation frees a slot, because the count would still appear "full." The DB invariant is `confirmed_count ≤ slot.capacity`; waitlisted rows are excluded from both the capacity check and the `confirmed_count` query.

### Why does the idempotency replay happen before the slot lock?

Replay is the cheapest, most common "retry" path. If a client retries a request they already made (network error, timeout), they don't need to compete for the slot lock — they just need their existing record back. Acquiring the lock before checking idempotency would mean every retry serializes behind every new booking, adding unnecessary contention. The pre-lock check is safe because: (1) the idempotency key uniqueness index prevents silent duplicates at the DB level, and (2) if a concurrent first request is still in-flight when the retry arrives, the `IntegrityError` fallback handler covers the race.

### Why can't JMeter replace pytest + DB invariant?

JMeter checks HTTP status codes and measures latency. It cannot:

- Assert that `confirmed_count ≤ capacity` after all 100 requests committed.
- Assert that exactly one reservation has `status = "confirmed"`.
- Detect a silent oversell where two requests both returned `201`.
- Verify promotion order (FIFO) after cancellation.

The DB invariant query is the ground truth. JMeter is demo evidence that the system handles HTTP-layer concurrency without 5xx errors, not proof that the correctness invariants hold.

### What did Claude Code help with vs. what was manually reviewed?

**Claude Code generated:**
- Boilerplate FastAPI routers, Pydantic schemas, SQLAlchemy models
- Initial service function structure and idempotency pattern
- pytest fixtures and test scaffolding
- JMeter JMX structure and Groovy setup script
- All documentation (README, waitlist-design.md, this file)

**Manually reviewed and verified:**
- The `SELECT ... FOR UPDATE` placement and scope — that the same slot lock is shared by `create_reservation` and `cancel_reservation`, not just one of them
- The `db.refresh(reservation)` call after acquiring the lock — a critical race guard that is easy to omit
- The `candidate.status == "waitlisted"` re-check before promotion — prevents double-promotion in the edge case where a waitlisted candidate was concurrently cancelled
- Idempotency pre-check ordering — must fire before the lock, but the `IntegrityError` fallback must also exist for the concurrent first-request race
- DB index decisions — partial unique index on active reservations, waitlist ordering index on `(slot_id, created_at, id)`

The rule of thumb: Claude Code handles the shape of the code; the correctness of concurrent state transitions requires human review of every lock boundary and every status re-check.

---

## 7. File Index

| File | Purpose |
|---|---|
| `app/services/reservation.py` | Core create + cancel service with lock logic |
| `app/schemas/reservation.py` | Request/response schemas (`allow_waitlist` field) |
| `alembic/versions/` | Schema with `waitlisted` status, partial unique index, waitlist ordering index |
| `tests/test_reservation_concurrency.py` | Anti-oversell concurrency test (5 threads) |
| `tests/test_reservation_cancellation.py` | Cancellation + capacity-free tests |
| `tests/test_reservation_idempotency.py` | Idempotency key behavior tests |
| `tests/test_reservation_waitlist.py` | Waitlist creation, promotion, duplicate, idempotency (9 tests) |
| `tests/test_reservation_waitlist_concurrency.py` | Concurrent cancel + promotion race tests |
| `jmeter/reservation-load-test.jmx` | JMeter test plan (vanilla 5.6.3, no plugins) |
| `docs/waitlist-design.md` | Waitlist design decisions and DB invariants |
| `docs/jmeter-reservation-load-test.md` | JMeter run guide and screenshot instructions |
| `docs/demo-script.md` | This file |
