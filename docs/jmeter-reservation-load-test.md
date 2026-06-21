# JMeter Reservation Load Test Guide

SPS-10 — load test evidence for the SeatPulse reservation API.

---

## Purpose

JMeter is used as **demo evidence only**, not as a correctness proof.

| Evidence type | Tool |
|---|---|
| Correctness proof | `pytest` concurrency tests + DB invariant query |
| Load / demo evidence | JMeter (this doc) |

Running 100 concurrent users through the API demonstrates that the anti-oversell
`SELECT ... FOR UPDATE` and waitlist promotion logic hold under realistic HTTP load,
not just in a test-process ThreadPoolExecutor.

---

## Test Scenarios

### Scenario A — Anti-oversell (`allow_waitlist=false`)

| Parameter | Value |
|---|---|
| Slot capacity | 1 |
| Concurrent users | 100 |
| `allow_waitlist` | `false` (omitted) |
| Expected 201 count | exactly 1 (`status: "confirmed"`) |
| Expected 409 count | 99 (`detail: "slot_full"`) |
| Expected 5xx count | 0 |

Validates that the slot-level `SELECT ... FOR UPDATE` prevents overselling under
full HTTP concurrency. At most one request wins the lock and creates a confirmed
reservation; all others receive `409 slot_full`.

### Scenario B — Waitlist (`allow_waitlist=true`)

| Parameter | Value |
|---|---|
| Slot capacity | 1 |
| Concurrent users | 100 |
| `allow_waitlist` | `true` |
| Expected 201 confirmed | exactly 1 |
| Expected 201 waitlisted | ≤ 20 (`DEFAULT_WAITLIST_CAPACITY`) |
| Expected 409 count | ≥ 79 (`detail: "waitlist_full"`) |
| Expected 5xx count | 0 |

Validates that the waitlist capacity guard correctly caps the queue and rejects
overflow requests with `409 waitlist_full`.

---

## Prerequisites

1. Start the stack:

```bash
docker compose up -d
```

2. Apply migrations (first run only):

```bash
docker compose exec api alembic upgrade head
```

3. Confirm the API is healthy:

```bash
curl http://localhost:8001/health
# {"status":"ok"}
```

4. Install [JMeter 5.6+](https://jmeter.apache.org/download_jmeter.cgi) on your local machine.
   - No extra plugins required (Groovy/JSR223 is bundled).

---

## Running JMeter

### Headless (recommended for evidence collection)

```bash
# Create output directories
mkdir -p jmeter/results/html-report

# Run both scenarios sequentially
jmeter -n \
  -t jmeter/reservation-load-test.jmx \
  -l jmeter/results/raw.jtl \
  -e -o jmeter/results/html-report

# Per-scenario CSV files are written automatically:
#   jmeter/results/scenario_a.csv
#   jmeter/results/scenario_b.csv
```

### GUI mode (for debugging / parameter tuning)

```bash
jmeter -t jmeter/reservation-load-test.jmx
```

Enable **View Results Tree** listeners (currently disabled) in the GUI to inspect
individual request/response bodies.

### Changing concurrent user count

Edit `CONCURRENT_USERS` in **User Defined Variables** at the top of the test plan,
or override on the command line:

```bash
jmeter -n -t jmeter/reservation-load-test.jmx \
  -JCONCURRENT_USERS=50 \
  -l jmeter/results/raw.jtl \
  -e -o jmeter/results/html-report
```

---

## Generating the HTML Report

If `-e -o` was used during the run, the report is already generated at
`jmeter/results/html-report/index.html`.

To regenerate from an existing `.jtl`:

```bash
jmeter -g jmeter/results/raw.jtl -o jmeter/results/html-report
```

Open `jmeter/results/html-report/index.html` in a browser.

Key metrics to capture:
- **Throughput** (requests/sec)
- **Average / 90th / 99th percentile response time**
- **Error rate** (must be 0% for 5xx; 409s are expected and counted as "errors"
  by JMeter by default — verify this is only 409, not 5xx)

---

## Saving Screenshots for Portfolio Evidence

After running, capture the following for your portfolio / README:

1. **JMeter Summary Report** (GUI or `html-report/index.html`)
   - Save as `jmeter/results/screenshot-summary.png`

2. **Response time graph** (`html-report` → Over Time → Response Times Over Time)
   - Save as `jmeter/results/screenshot-response-time.png`

3. **Status code distribution** (from GUI or the CSV analysis below)
   - Save as `jmeter/results/screenshot-status-codes.png`

Quick CSV analysis (count 201 vs 409 per scenario):

```bash
# Scenario A — expected: 1×201, 99×409
awk -F',' 'NR>1 {print $4}' jmeter/results/scenario_a.csv | sort | uniq -c

# Scenario B — expected: ≤21×201, ≥79×409
awk -F',' 'NR>1 {print $4}' jmeter/results/scenario_b.csv | sort | uniq -c
```

---

## DB Invariant Query (mandatory after every run)

**This query must return 0 rows.** If any rows are returned, the anti-oversell
invariant has been violated and is a critical bug.

Connect to the DB:

```bash
docker compose exec db psql -U seatpulse -d seatpulse
```

Run:

```sql
-- Confirmed count must never exceed slot capacity.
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
```

**Expected result: 0 rows.**

Additionally, verify Scenario B waitlist cap:

```sql
-- Waitlisted count must not exceed 20 (DEFAULT_WAITLIST_CAPACITY) for any slot.
SELECT
    slot_id,
    COUNT(*) AS waitlisted_count
FROM reservations
WHERE status = 'waitlisted'
GROUP BY slot_id
HAVING COUNT(*) > 20;
```

**Expected result: 0 rows.**

---

## What JMeter Does NOT Prove

JMeter measures throughput, latency, and error rates under load.  
It **does not** prove reservation correctness in isolation:

- JMeter does not assert the exact number of `201` vs `409` responses
  (only that no `5xx` occurs and the regex `201|409` matches).
- JMeter does not check `status` field values in the response body.
- JMeter does not assert the DB invariant itself.

**Correctness proof** lives in:

```bash
docker compose exec api pytest -v
```

Specifically:
- `tests/test_reservation_concurrency.py` — anti-oversell under Python-level concurrency
- `tests/test_reservation_waitlist_concurrency.py` — waitlist promotion race conditions
- DB invariant query (above)

JMeter is supplementary evidence that the same correctness holds at the HTTP layer
with real network I/O and DB connection pooling.

---

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| setUp sampler fails with 422 | API not running or wrong port | `curl http://localhost:8001/health` |
| `NOT_FOUND` in slot_id variable | Restaurant creation returned non-JSON | Check API logs: `docker compose logs api` |
| SyncTimer timeout (>10s) | Some threads didn't start | Increase `timeoutInMs` or reduce `CONCURRENT_USERS` |
| All 100 requests return 201 | New slot created per run but old data not cleaned | Truncate reservations table between runs |
| JMeter reports 5xx errors | DB connection pool exhausted | Increase pool size or reduce concurrency |
