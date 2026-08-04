# SeatPulse

A backend portfolio project demonstrating reservation correctness, concurrency control, and anti-overselling transaction design in a restaurant reservation system.

The core claim: **the system never oversells seats and never leaves orphaned capacity** — verified by integration tests against a real PostgreSQL instance and by DB-invariant queries after every test run, not by assertion alone.

---

## 1. Project Purpose

SeatPulse models the hard part of a restaurant reservation system: what happens when two guests try to book the last seat at the same moment, when a confirmed guest cancels and the first person on the waitlist must be promoted exactly once, or when a guest fails to confirm and the seat must be released and re-offered.

The portfolio goal is to show:
- How `SELECT ... FOR UPDATE` eliminates seat overselling without application-level mutexes.
- How idempotency keys prevent double-booking from network retries.
- How a FIFO waitlist promotion is triggered correctly on every cancellation.
- How expiration is handled by both a Render Cron job and request-driven lazy expiry.
- How a deterministic six-restaurant seed enables a reproducible live demo.
- How a spec-driven, evidence-gated development workflow (SeatPulse Workflow v0.1) keeps AI-assisted implementation honest.

This is a portfolio project, not a production deployment. No zero-downtime guarantees are made.

---

## 2. Architecture

```mermaid
flowchart TB
    subgraph FE ["Frontend (Vite + React 18 + Tailwind)"]
        SPA["React SPA\nreact-router-dom v6\nnpm run dev → :5173"]
    end

    subgraph BE ["Backend (Render Web Service — Singapore)"]
        API["FastAPI + Uvicorn\npreDeployCommand: alembic upgrade head\n:8000 (local :8001)"]
        CRON["Render Cron\n*/5 * * * *\nscripts/expire_pending.py"]
    end

    subgraph EXT ["External Services"]
        PG[("Neon PostgreSQL\nap-southeast-1\nSource of truth")]
        RD[("Upstash Redis\nSingapore\nCache + Rate-limit")]
    end

    SPA -->|"HTTPS REST"| API
    API -->|"psycopg2 + SQLAlchemy 2.x"| PG
    API -->|"redis-py 5 (fail-open)"| RD
    CRON -->|"direct DB connection"| PG
```

**Layer responsibilities:**

| Layer | Technology | Role |
|-------|-----------|------|
| API | FastAPI 0.115+, Uvicorn, Python 3.12 | Request handling, auth, transaction orchestration |
| ORM | SQLAlchemy 2.x sync + psycopg2-binary | Row-level locking, session lifecycle |
| Database | PostgreSQL 16 (Neon managed) | Capacity, reservations, users — sole source of truth |
| Cache | Redis via Upstash | Cache-Aside for restaurant list/detail; Rate limiting. Both fail-open — Redis never participates in reservation correctness. |
| Migration | Alembic (linear, single head) | `preDeployCommand` runs on every Render deploy |
| Frontend | React 18, Vite, Tailwind CSS | Guest flow, member dashboard, waitlist queue display |
| Scheduling | Render Cron (`*/5 * * * *`) | `scripts/expire_pending.py` — batch expiry of overdue `pending_confirmation` rows |

---

## 3. Reservation Lifecycle

```mermaid
stateDiagram-v2
    [*] --> pending_confirmation : POST /reservations\n(slot has capacity)
    [*] --> waitlisted : POST /reservations\n(slot full + allow_waitlist=true)
    pending_confirmation --> confirmed : POST confirm\n(within deadline)
    pending_confirmation --> cancelled : deadline exceeded\nor user cancel
    confirmed --> cancelled : POST cancel\n→ triggers FIFO promotion
    waitlisted --> pending_confirmation : FIFO promotion\n(on seat freed)\nexpires_at = now + 180 min
    waitlisted --> cancelled : user cancel
    cancelled --> [*]
```

**Status semantics:**

| Status | Occupies a seat | Active (duplicate-check) | Terminal |
|--------|-----------------|--------------------------|----------|
| `pending_confirmation` | Yes | Yes | No |
| `confirmed` | Yes | Yes | No |
| `waitlisted` | No | Yes | No |
| `cancelled` | No | No | Yes |

Key rules from `PROJECT_CONSTITUTION.md`:
- A customer may not hold two active reservations for the same slot.
- `cancelled` rows are inert and never deleted.
- `waitlisted` rows do **not** occupy capacity.

---

## 4. Transaction and Row-Lock Strategy

Every mutation that reads or writes capacity-affecting state acquires a slot-level row lock before any check:

```sql
SELECT * FROM restaurant_slots WHERE id = :slot_id FOR UPDATE
```

This is the **only** permitted serialization primitive. No optimistic locking, no application-level mutexes, no sleep-based retry.

**Create path — three-layer idempotency guard:**

1. Pre-lock read for existing idempotency key (fast path, avoids unnecessary lock).
2. Acquire `FOR UPDATE` lock on the slot row.
3. Post-lock re-read of idempotency key (race-safe, covers the window between 1 and 2).
4. `IntegrityError` catch on INSERT (last-resort concurrency guard).

All three checks are present in `app/services/reservation.py`.

**Lock acquisition order:** when multiple slots would be locked in one operation, acquire locks in ascending `slot_id` UUID order to prevent deadlock. One slot lock = one bounded transaction.

**Concurrency test evidence:** `tests/test_reservation_concurrency.py` and `tests/test_reservation_waitlist_concurrency.py` verify no oversell occurs under `ThreadPoolExecutor` load against a live PostgreSQL instance.

---

## 5. Occupied-Capacity Invariant

```
occupied_count = COUNT(status IN ('pending_confirmation', 'confirmed'))
occupied_count <= slot.capacity   at every commit boundary
```

`waitlisted` does NOT count toward occupancy — a waitlisted customer holds a queue position, not a seat.

**Verified by DB-invariant query after every full test run:**

```sql
SELECT rs.id, rs.capacity, COUNT(r.id) AS occupied
FROM restaurant_slots rs
LEFT JOIN reservations r ON r.slot_id = rs.id
  AND r.status IN ('pending_confirmation', 'confirmed')
GROUP BY rs.id, rs.capacity
HAVING COUNT(r.id) > rs.capacity;
-- INT-BE-DEMO-01 result: 0 rows
```

**Waitlist capacity invariant** (separately verified):

```sql
SELECT rs.id, rs.waitlist_capacity,
       COUNT(r.id) FILTER (WHERE r.status = 'waitlisted') AS waitlisted_count
FROM restaurant_slots rs
LEFT JOIN reservations r ON r.slot_id = rs.id
GROUP BY rs.id, rs.waitlist_capacity
HAVING COUNT(r.id) FILTER (WHERE r.status = 'waitlisted') > rs.waitlist_capacity;
-- INT-BE-DEMO-01 result: 0 rows
```

---

## 6. Idempotency Precedence

Idempotency replay precedes all other checks, in this exact order (from `PROJECT_CONSTITUTION.md` §4):

1. **Idempotency key match** → return existing row (HTTP 200), never 4xx/5xx.
2. **Duplicate active reservation check** — same `(slot_id, customer_id)` already active.
3. **Capacity check** — `occupied_count < slot.capacity`.
4. **Waitlist capacity check** — `waitlisted_count < slot.waitlist_capacity`.

An idempotency match with a mismatched `slot_id` returns `409 idempotency_key_conflict`. An idempotency match never triggers promotion or expiry.

---

## 7. Waitlist FIFO and Queue Position

**Promotion order:** oldest waitlisted reservation per slot, ordered by `created_at ASC, id ASC`. Exactly one promotion per freed seat. Promotion sets:
- `status → pending_confirmation`
- `expires_at = server_now + 180 minutes`
- `promoted_from_waitlist_at = server_now`

**`queue_position` is computed at query time** — it is not stored as a database column. A window function or correlated subquery counts how many `waitlisted` rows for the same slot have an earlier `(created_at, id)`. This ensures the displayed position always reflects the current queue state without any write operation.

`queue_position` is `null` for all non-waitlisted rows.

**Frontend integration:** `FE-MEMBER-01B` (`b289e38`) renders `queue_position` on the Waitlist page and the Ready-to-Confirm state after promotion. Queue position display tested in `tests/test_be_wait_02.py` and `tests/test_demo_data_01.py`.

---

## 8. Expiration and Render Cron

**Two expiry paths:**

| Path | Trigger | Implementation |
|------|---------|---------------|
| Batch | Render Cron `*/5 * * * *` | `scripts/expire_pending.py` — scans all `pending_confirmation` rows with `expires_at <= now`, cancels and promotes in one bounded transaction per slot |
| Request-driven | Any GET lookup of a `pending_confirmation` row | `app/services/reservation.py` — expiry check inline before response; triggers one FIFO promotion attempt |

**Initial booking deadline:** `expires_at = created_at + 30 minutes` (guest must confirm within 30 min).
**Promoted-from-waitlist deadline:** `expires_at = server_now + 180 minutes` (longer window for returning customers).

`scripts/expire_pending.py` exits 0 with a JSON summary: `{"scanned_slots": N, "expired_reservations": N, "promoted_reservations": N, "skipped_candidates": N, "failures": 0}`.

Tested by: `tests/test_be_exp_01.py`.

---

## 9. Six-Restaurant Demo Seed

`scripts/seed_demo.py` creates a fully deterministic, reproducible demo dataset:

**Six restaurants** (松 竹 梅 雪 月 花 — Chinese characters for pine, bamboo, plum, snow, moon, flower), each with a distinct capacity and occupancy profile.

**252 time slots:** rolling Day 0–6 window in Asia/Taipei timezone, 6 time ranges per day (09:00–11:00, 11:00–13:00, 13:00–15:00, 15:00–17:00, 17:00–19:00, 19:00–21:00), 6 restaurants × 7 days × 6 ranges = 252 slots.

**1218 fake reservations:** 756 `confirmed` + 462 `waitlisted`, locked to per-restaurant capacity and occupancy profiles from `scripts/demo_spec.py`.

**Deterministic IDs:** all restaurant, slot, customer, and reservation UUIDs are derived from `uuid5(NAMESPACE_URL, "seatpulse:demo-seed:v1")` — rerunning seed produces the same PKs and hits the existing rows rather than inserting duplicates.

**`is_active` filter:** all non-demo restaurants are set `is_active = False` (never deleted). `GET /restaurants` returns only active restaurants (migration `f8a3b1c2d4e5`).

**Idempotency verified:**
- First run: `restaurants_created=6, slots_created=252, reservations_created=1218`
- Second run: `restaurants_created=0, slots_created=0, reservations_created=0`

Tested by: `tests/test_demo_spec.py` (12 pure unit tests), `tests/test_demo_data_01.py` (18 runtime tests), `tests/test_demo_seed.py` (7 structural tests).

---

## 10. Testing Strategy

**Three test tiers:**

| Tier | Files | What it proves |
|------|-------|----------------|
| Unit (pure) | `test_demo_spec.py` | Deterministic ID generation; no DB required |
| Integration (single-session) | `test_auth.py`, `test_me_reservations.py`, `test_reservation_cancellation.py`, `test_reservation_idempotency.py`, `test_reservation_lookup_token.py`, `test_reservation_waitlist.py`, `test_restaurant_cache.py`, `test_rate_limit.py`, `test_public_demo_guards.py`, `test_deployment_settings.py`, `test_demo_seed.py`, `test_be_exp_01.py`, `test_be_state_01b_envelopes.py`, `test_be_state_01c_pending_creation.py`, `test_be_state_01d_confirm.py`, `test_be_wait_02.py`, `test_be_wait_03.py`, `test_pending_confirmation_schema.py`, `test_demo_data_01.py` | State machine correctness, API contract, idempotency replay, cache behaviour |
| Concurrency | `test_reservation_concurrency.py`, `test_reservation_waitlist_concurrency.py` | No oversell under `ThreadPoolExecutor` parallel load against real PostgreSQL |

**FINAL-BE-DEMO-02 (integration branch `ae50e84`):** `386 passed, 0 failed`

**Integrated release verification (Gate 2A, isolated DB `seatpulse_test_release_gate2b`, Redis DB 2, branch `release/seatpulse-demo-v1`):** `397 passed, 0 failed, 2 warnings`

**Playwright integrated run (Gate 2B closure, 7 specs, desktop + mobile, branch `release/seatpulse-demo-v1`):** `67 passed, 0 failed, 3 expected skips`

Tests run inside Docker Compose against a real PostgreSQL 16 instance — no mocked DB.

**Evidence hierarchy (from `PROJECT_CONSTITUTION.md` §6):**
- `pytest` — proves state-machine correctness
- DB-invariant queries — proves no data corruption persisted across test lifecycle
- JMeter — throughput evidence (supplementary; does not prove no oversell)

---

## 11. Claude Code Collaboration Boundary

This project uses **SeatPulse Workflow v0.1** — a spec-driven development protocol where each feature is implemented by Claude Code under a locked spec and verified by the human before commit.

**Human-designed (not delegated):**
- `SELECT ... FOR UPDATE` serialization strategy
- Occupied-count formula (`pending_confirmation + confirmed`, not `confirmed` alone)
- FIFO promotion ordering (`created_at ASC, id ASC`)
- Idempotency key triple-check protocol
- Waitlist capacity invariant formula
- Expiry-triggers-promotion semantics
- All DB-invariant query assertions
- All concurrency test assertions

**Claude Code implemented under spec:**
- API router skeleton, Pydantic schema boilerplate
- Migration file scaffold (structure only; upgrade/downgrade functions reviewed by human)
- Test file boilerplate and fixture setup
- `seed_demo.py` and `demo_spec.py` implementation (deterministic UUID logic specified by human)
- Documentation (this README and `docs/demo/`)

**Governance:** `PROJECT_CONSTITUTION.md` (canonical commit `ca0d7f4`) defines what Claude Code may and may not decide. `docs/agents/implementation-agent.md` defines the per-session execution protocol: read spec → implement write-owned files → run tests → DB invariants → stage exact paths → commit. One session = one task = at most one commit.

---

## 12. Local Setup

**Prerequisites:** Docker, Docker Compose, Python 3.12, Node.js 18+

```bash
git clone https://github.com/allenlu204/seatpulse.git
cd seatpulse
cp .env.example .env
# Edit .env: set JWT_SECRET_KEY (at least 32 bytes)
# generate: python -c "import secrets; print(secrets.token_hex(32))"
```

**Start all services:**

```bash
docker compose up --build
```

| Service | URL |
|---------|-----|
| API | http://localhost:8001 |
| Swagger UI | http://localhost:8001/docs |
| PostgreSQL | localhost:5432 |

**Run migrations:**

```bash
docker compose exec api alembic upgrade head
docker compose exec api alembic current
# Expected head: f8a3b1c2d4e5
```

**Load demo data:**

```bash
docker compose exec api python scripts/seed_demo.py
# Expected: restaurants_created=6, slots_created=252, reservations_created=1218
```

**Run tests:**

```bash
docker compose exec api pytest tests/ -q
# Expected: 397 passed, 0 failed
```

**Frontend (separate terminal):**

```bash
cd frontend
npm install
npm run dev
# Frontend: http://localhost:5173
```

**Stop:**

```bash
docker compose down          # keep volumes
docker compose down -v       # drop volumes (fresh DB on next up)
```

---

## 13. Demo Flow

A live demo runs in approximately 5–8 minutes. Full step-by-step instructions with URLs, expected DB states, and observation notes are in [`docs/demo/SEATPULSE_DEMO_SCRIPT.md`](docs/demo/SEATPULSE_DEMO_SCRIPT.md).

**Summary path:**
1. Backend health check: `GET /health` → `{"status":"ok"}`.
2. Home page (`/`) — six-restaurant hero, navigation.
3. Register / Login (`/register`, `/login`) — JWT-based member auth.
4. Reservation flow (`/reservation`) — restaurant → date → time slot.
   - State A: slot has confirmed capacity → direct reservation → `pending_confirmation`.
   - State B: slot full, waitlist available → join Waitlist → `waitlisted` + `queue_position`.
   - State C: waitlist also full → Reserve button disabled.
5. Confirmation page (`/confirmation`) — countdown to deadline, Confirm / Cancel.
6. My Reservations (`/account/reservations`) — active + waitlisted cards with `queue_position`.
7. Waitlist page (`/waitlist`) — own position in live FIFO queue.
8. Cancel an occupying reservation → waitlisted row promoted to `pending_confirmation` (FIFO).
9. Thanks page (`/thanks`) — post-confirm success with restaurant name.
10. About / Future (`/about`, `/future`) — portfolio context.
11. DB invariant queries + `expire_pending.py` output (failures: 0) — correctness evidence.

---

## 14. Known Limitations

- **No real-time queue position updates.** `queue_position` is computed on each GET request. There is no WebSocket or SSE push — a guest must refresh to see their position change after a promotion.
- **No email/SMS notifications.** Guests receive no out-of-band notification when promoted from the waitlist. This is a deliberate out-of-scope decision for this portfolio project.
- **No admin mutation endpoints in demo mode.** `POST /restaurants` and `POST /restaurants/{id}/slots` are hidden and return 404 when `PUBLIC_DEMO_MODE=true`.
- **No OAuth2 social login.** Auth is JWT-only (HS256). No social provider integration.
- **No CI/CD pipeline.** Tests must be run manually inside Docker Compose.
- **JMeter evidence is Neon free-tier hardware only.** Throughput numbers reflect the free tier and are not representative of production load capacity.
- **Production deployment pending.** Render deployment to `deploy/render-interactive` branch is authorized by `FINAL-RELEASE-01`, which has not yet been executed. Live URLs in this README are placeholders until that task is accepted.

---

## Key Commit References

| Milestone | Commit | Description |
|-----------|--------|-------------|
| BE-EXP-01 | `e207557` | Expiry of pending confirmations |
| BE-WAIT-02 | `105f728` | Waitlist capacity enforcement + FIFO promotion |
| BE-WAIT-03 | `b95d21a` | Trusted `queue_position` (computed, not stored) |
| FE-MEMBER-01B | `b289e38` | Waitlist page + Ready-to-Confirm UI |
| INT-BE-DEMO-01 | `77de276` | Backend + Demo integration (373 passed) |
| FINAL-BE-DEMO-02 | `ae50e84` | Release integration: BE-WAIT-03 + final specs (386 passed) |
| Release assembly | `1ddc439` | Assemble SeatPulse demo candidate |
| Date/time selection | `0c32afd` | Refine reservation date and time selection |
| Slot availability (State A/B/C) | `79d4766` | Expose and render slot availability read model |
| Home + reservation layout | `7d39dc6` | Polish home image and reservation layout |
| About + Future pages | `62e4e75` | Complete About and Future portfolio pages |
| Navigation + confirmation | `f98e071` | Align navigation and confirmation states |
| Live member Waitlist | `1d3c68c` | Connect live member Waitlist (BE-WAIT-03) |
| Waitlist visual layout | `834619a` | Integrate waitlist visual layout |
| Confirmation + account pages | `55bfa6a` | Polish confirmation and account pages |
| Gate 2B E2E closure | `d5f10dc` | Align integrated selectors and API isolation |

Alembic migration head: `f8a3b1c2d4e5` (`add_is_active_to_restaurants_and_slot_uniqueness`)
