# SeatPulse Demo Script

Target duration: 5–8 minutes.
Audience: recruiter, hiring manager, or senior engineer unfamiliar with the codebase.

**Before the demo:** confirm seed data is present and Docker stack is healthy.

---

## Section 1: Setup Check

**Estimated time: 30 seconds**

### 1.1 Backend health

Navigate to: `http://localhost:8001/health`

Expected response:
```json
{"status": "ok"}
```

If the backend is not responding, run:
```bash
docker compose up -d
docker compose exec api alembic upgrade head
docker compose exec api python scripts/seed_demo.py
```

Expected seed output:
```
restaurants_created:    6
restaurants_deactivated:2
slots_created:          252
reservations_created:   1218
```

### 1.2 DB state check

```bash
docker compose exec db psql -U seatpulse -d seatpulse \
  -c "SELECT COUNT(*) FROM restaurants WHERE is_active = TRUE;"
# Expected: 6

docker compose exec db psql -U seatpulse -d seatpulse \
  -c "SELECT COUNT(*) FROM restaurant_slots;"
# Expected: 252
```

### 1.3 Cron active

`render.yaml` contains:
```yaml
- type: cron
  schedule: "*/5 * * * *"
  startCommand: python scripts/expire_pending.py
```

Demonstrate locally:
```bash
docker compose exec api python scripts/expire_pending.py
# Expected: {"scanned_slots": N, "expired_reservations": 0, "promoted_reservations": 0, "failures": 0}
```

---

## Section 2: Six-Restaurant Browsing (is_active filter)

**Estimated time: 45 seconds**

Navigate to: `http://localhost:8001/restaurants`

Expected: exactly 6 restaurants returned — 松 竹 梅 雪 月 花.

**Talking point:** two legacy restaurants exist in the DB but have `is_active = False`. The `GET /restaurants` query filters to `is_active = TRUE` only. Non-demo restaurants are never deleted — only deactivated. This is verified by `tests/test_demo_data_01.py::test_non_demo_restaurants_inactive_not_deleted`.

Open the Swagger UI: `http://localhost:8001/docs` → GET /restaurants → Execute.

DB verification (optional):
```sql
SELECT name, is_active FROM restaurants ORDER BY is_active DESC;
-- 6 active (demo), 2 inactive (legacy)
```

---

## Section 3: Guest Reservation Flow — Pending → Confirm → Thanks

**Estimated time: 90 seconds**

### 3.1 Pick a slot

Navigate to: `http://localhost:5173` (or the Swagger UI)

In Swagger UI:
- `GET /restaurants` — pick a restaurant `id`
- `GET /restaurants/{id}/slots` — pick a slot `id` with available capacity

### 3.2 Create a guest reservation

`POST /reservations`
```json
{
  "slot_id": "<slot_id>",
  "customer_id": "<any UUID>",
  "allow_waitlist": false
}
```

Expected response: `HTTP 201 Created`
```json
{
  "server_now": "...",
  "reservation": {
    "id": "...",
    "status": "pending_confirmation",
    "expires_at": "...",
    "public_lookup_token": "..."
  }
}
```

**Talking point:** the guest receives a `public_lookup_token` — a `secrets.token_urlsafe(32)` string. This is the only way a guest can look up or cancel their reservation without an account. The token is generated once on insert and never re-derived.

**DB state at this point:** `status = 'pending_confirmation'`, `expires_at = created_at + 30 min`.

### 3.3 Confirm the reservation

`POST /reservation-lookup/{public_lookup_token}/confirm` (or frontend Confirmation page)

Expected response: `HTTP 200`
```json
{
  "reservation": { "status": "confirmed", "confirmed_at": "..." }
}
```

**DB state:** `status = 'confirmed'`, slot `occupied_count` includes this row.

---

## Section 4: Member Registration + Login + Reservation List

**Estimated time: 60 seconds**

### 4.1 Register

`POST /auth/register`
```json
{"email": "demo@example.com", "password": "DemoPass123!"}
```

### 4.2 Login

`POST /auth/login`
```json
{"email": "demo@example.com", "password": "DemoPass123!"}
```

Save the `access_token`.

### 4.3 Create a member reservation

`POST /me/reservations` (Bearer token required)
```json
{
  "slot_id": "<slot_id with remaining capacity>",
  "allow_waitlist": true
}
```

### 4.4 View reservation list

`GET /me/reservations` (Bearer token required)

**Talking point:** if the slot was full and `allow_waitlist=true`, the reservation has `status = 'waitlisted'` and a `queue_position` field showing the FIFO position. `queue_position` is computed at query time from a window function — it is not stored in the DB column.

---

## Section 5: Promotion Demonstration

**Estimated time: 90 seconds**

**Setup:** ensure at least one `waitlisted` reservation exists for a full slot.

### 5.1 Cancel an occupying confirmed reservation

`POST /me/reservations/{id}/cancel` (or `POST /reservation-lookup/{token}/cancel`)

Expected: `HTTP 200`, `status = 'cancelled'`

**What happens in the DB (one bounded transaction):**
1. `SELECT ... FOR UPDATE` on the slot row.
2. The cancelled reservation's status → `'cancelled'`.
3. Because `was_occupied = True`, call `_promote_one_waitlisted()`.
4. Oldest `waitlisted` row by `(created_at ASC, id ASC)` → `status = 'pending_confirmation'`, `expires_at = now + 180 min`.

### 5.2 Observe the promoted reservation

`GET /me/reservations` — the previously `waitlisted` row now shows `status = 'pending_confirmation'` and `queue_position = null` (it left the queue).

Frontend Waitlist page (if running): refresh to see status update.

**DB verification:**
```sql
SELECT id, status, expires_at, promoted_from_waitlist_at
FROM reservations
WHERE status = 'pending_confirmation'
ORDER BY promoted_from_waitlist_at DESC NULLS LAST
LIMIT 3;
```

**Talking point:** exactly one promotion per freed seat — this is enforced by the transaction boundary. The FIFO order guarantees fairness. The promoted row has 180 minutes to confirm.

---

## Section 6: Expiration Demonstration

**Estimated time: 45 seconds**

*(This section requires a `pending_confirmation` row with `expires_at` in the past. In a live demo this is easiest to show by injecting a backdated row in the DB or using the Cron output.)*

### 6.1 Manual expiry trigger

```bash
docker compose exec api python scripts/expire_pending.py
```

Output shows: `expired_reservations: N, promoted_reservations: N, failures: 0`

### 6.2 Request-driven expiry

`GET /reservation-lookup/{token}` on a `pending_confirmation` row with `expires_at` in the past.

The response returns `status = 'cancelled'`, `cancellation_reason = 'confirmation_expired'`. The expiry and any FIFO promotion happened inline within that GET request.

---

## Section 7: Six-Restaurant Data Profile

**Estimated time: 60 seconds**

Show the occupancy profile from `scripts/demo_spec.py`:

| Restaurant | Capacity | Confirmed/slot | Waitlisted/slot |
|------------|---------|----------------|-----------------|
| 松 (pine) | 4 | 4 | 4 |
| 竹 (bamboo) | 4 | 2 | 0 |
| 梅 (plum) | 4 | 0 | 0 |
| 雪 (snow) | 4 | 4 | 0 |
| 月 (moon) | 4 | 4 | 3 |
| 花 (flower) | 4 | 4 | 4 |

**Aggregate counts (252 slots × 7-day window):**

```bash
docker compose exec db psql -U seatpulse -d seatpulse -c "
SELECT status, COUNT(*) FROM reservations
WHERE slot_id IN (
  SELECT id FROM restaurant_slots
  WHERE restaurant_id IN (
    SELECT id FROM restaurants WHERE is_active = TRUE
  )
)
GROUP BY status;"
# Expected: confirmed=756, waitlisted=462
```

**Second-run idempotency:**

```bash
docker compose exec api python scripts/seed_demo.py
# Expected: all counts = 0 (already seeded, deterministic PKs hit existing rows)
```

---

## Post-Demo: DB Invariant Verification

These queries confirm no corruption occurred:

```sql
-- No slot oversold
SELECT rs.id, rs.capacity, COUNT(r.id) AS occupied
FROM restaurant_slots rs
LEFT JOIN reservations r ON r.slot_id = rs.id
  AND r.status IN ('pending_confirmation', 'confirmed')
GROUP BY rs.id, rs.capacity
HAVING COUNT(r.id) > rs.capacity;
-- Must return 0 rows

-- No waitlist overflow
SELECT rs.id, rs.waitlist_capacity,
       COUNT(r.id) FILTER (WHERE r.status = 'waitlisted') AS wl_count
FROM restaurant_slots rs
LEFT JOIN reservations r ON r.slot_id = rs.id
GROUP BY rs.id, rs.waitlist_capacity
HAVING COUNT(r.id) FILTER (WHERE r.status = 'waitlisted') > rs.waitlist_capacity;
-- Must return 0 rows

-- No pending_confirmation without expires_at
SELECT COUNT(*) FROM reservations
WHERE status = 'pending_confirmation' AND expires_at IS NULL;
-- Must return 0
```
