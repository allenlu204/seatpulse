# SeatPulse Backend

SeatPulse 是一個後端作品集專案，核心目標是展示訂位系統在高併發情境下的資料一致性設計。

## 專案重點

本專案不以漂亮前端為主，而是聚焦在：

- reservation correctness
- concurrency control
- anti-overselling transaction design
- DB invariant check
- integration test
- concurrency correctness test
- JMeter load test evidence

## MVP 功能

- restaurant slot
- reservation create
- reservation cancel
- basic waitlist flow
- concurrency correctness test
- DB invariant check
- JMeter evidence

## Current Backend Correctness Features

SeatPulse currently implements the core reservation correctness flow:

- Restaurant and slot management
- Reservation create API
- Slot-level capacity model
- Transaction-safe anti-oversell logic
- `SELECT ... FOR UPDATE` on `restaurant_slots`
- Concurrency correctness test
- Reservation cancellation
- Idempotency handling for safe request retry

## Correctness Evidence

Reservation correctness is proven by pytest integration tests running against a
real PostgreSQL instance inside Docker:

```bash
docker compose exec api pytest -v
```

### Current test results

```
tests/test_reservation_concurrency.py          1 passed
tests/test_reservation_cancellation.py         4 passed
tests/test_reservation_idempotency.py          3 passed
tests/test_reservation_waitlist.py             9 passed
tests/test_reservation_waitlist_concurrency.py 2 passed

19 passed, 1 warning
```

### DB invariant result

```bash
docker compose exec db psql -U seatpulse -d seatpulse -c "
SELECT rs.id, rs.capacity, COUNT(r.id) AS confirmed_count
FROM restaurant_slots rs
LEFT JOIN reservations r ON r.slot_id = rs.id AND r.status = 'confirmed'
GROUP BY rs.id, rs.capacity
HAVING COUNT(r.id) > rs.capacity;
"
```

```
(0 rows)
```

### Core tested scenarios

- Concurrent reservation requests do not oversell (SELECT ... FOR UPDATE)
- Cancellation releases slot capacity for new bookings
- Cancelled reservations do not count toward capacity
- Idempotency replay returns the existing reservation (confirmed and waitlisted)
- Idempotency key conflict returns 409
- Full slot + allow_waitlist=true creates waitlisted reservation
- Waitlist capacity capped at DEFAULT_WAITLIST_CAPACITY=20
- Waitlisted reservations do not consume confirmed capacity
- Cancel confirmed → promotes oldest waitlisted to confirmed (FIFO)
- Cancel waitlisted → no promotion triggered
- Concurrent cancel of confirmed + waitlisted reservations: no double-promotion

---

## JMeter Load Test Evidence

JMeter is used as **supplementary load evidence**, not as a correctness proof.
Correctness is guaranteed by the pytest suite and the DB invariant query above.

See full usage guide: [docs/jmeter-reservation-load-test.md](docs/jmeter-reservation-load-test.md)

### Scenarios

| Scenario | Users | allow_waitlist | Slot capacity | Expected |
|---|---|---|---|---|
| A – Anti-oversell | 100 | `false` | 1 | 1×201 confirmed, 99×409 slot_full |
| B – Waitlist | 100 | `true` | 1 | 1×201 confirmed, ≤20×201 waitlisted, ≥79×409 waitlist_full |

### How to run

```bash
# Start the stack
docker compose up -d

# Run both scenarios headless
mkdir -p jmeter/results/html-report
jmeter -n \
  -t jmeter/reservation-load-test.jmx \
  -l jmeter/results/raw.jtl \
  -e -o jmeter/results/html-report
```

### Report / screenshot paths (fill in after running)

| Artifact | Path |
|---|---|
| Raw JTL results | `jmeter/results/raw.jtl` |
| Per-scenario CSV (A) | `jmeter/results/scenario_a.csv` |
| Per-scenario CSV (B) | `jmeter/results/scenario_b.csv` |
| HTML report | `jmeter/results/html-report/index.html` |
| Summary screenshot | `jmeter/results/screenshot-summary.png` |
| Response-time graph | `jmeter/results/screenshot-response-time.png` |
| Status-code breakdown | `jmeter/results/screenshot-status-codes.png` |

### DB invariant query (run after every JMeter test)

```bash
docker compose exec db psql -U seatpulse -d seatpulse -c "
SELECT
    rs.id        AS slot_id,
    rs.capacity,
    COUNT(r.id)  AS confirmed_count
FROM restaurant_slots rs
LEFT JOIN reservations r
    ON  r.slot_id = rs.id
    AND r.status  = 'confirmed'
GROUP BY rs.id, rs.capacity
HAVING COUNT(r.id) > rs.capacity;
"
```

**Expected result: 0 rows.**
Any row returned means the anti-oversell invariant was violated.

---

## Demo Script

Step-by-step walkthrough of all 8 correctness scenarios with curl commands,
expected responses, and interview talking points:

[docs/demo-script.md](docs/demo-script.md)