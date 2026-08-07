# SeatPulse Demo Deck Outline

Text-based slide outline. H2 = slide title; bullets = talking points.
Talking points cite actual evidence from accepted test runs.

---

## Slide 1: Problem — What Makes Reservations Hard?

- Two guests click "Book" at the same instant for the last seat. Who wins, and how do you prove neither was double-booked?
- A guest confirms, then cancels. The first person waiting must be notified — but the promotion must happen exactly once, not zero or two times.
- A guest never confirms. The seat must be released automatically, and the next waitlisted guest must be offered it within 5 minutes.
- This project exists to answer: **how do you prove a system handles all three correctly — not just in tests, but by design?**

---

## Slide 2: Architecture

```mermaid
flowchart TB
    SPA["React 18 + Vite\nFrontend (localhost:5173)"] -->|REST| API
    API["FastAPI + Uvicorn\nBackend (Render Singapore)"] --> PG
    API --> RD
    CRON["Render Cron\n*/5 * * * *"] --> PG
    PG[("Neon PostgreSQL\nSource of Truth")]
    RD[("Upstash Redis\nCache + Rate-limit\nfail-open")]
```

- PostgreSQL is the **sole arbiter** of seat availability — Redis is cache-only and never participates in capacity decisions.
- Render Cron configuration prepared: `*/5 * * * *`, `scripts/expire_pending.py` — production deployment pending; local demo uses manual or request-driven cleanup.
- `preDeployCommand: alembic upgrade head` — migrations run automatically on every deploy.
- Alembic migration head: `f8a3b1c2d4e5` (7-step linear chain, single head verified).

---

## Slide 3: Reservation Lifecycle

```mermaid
stateDiagram-v2
    [*] --> pending_confirmation : POST /reservations\n(capacity available)
    [*] --> waitlisted : POST /reservations\n(full + allow_waitlist)
    pending_confirmation --> confirmed : POST confirm (within 30 min)
    pending_confirmation --> cancelled : expired or user cancel
    confirmed --> cancelled : POST cancel → FIFO promotion
    waitlisted --> pending_confirmation : FIFO promotion\n(expires_at = now+180 min)
    waitlisted --> cancelled : user cancel
    cancelled --> [*]
```

- Four statuses: `pending_confirmation`, `confirmed`, `waitlisted`, `cancelled`.
- Only `pending_confirmation` and `confirmed` occupy a seat.
- `cancelled` rows are never deleted — they are permanent audit records.
- Full state machine tested in `test_be_state_01b_envelopes.py`, `test_be_state_01c_pending_creation.py`, `test_be_state_01d_confirm.py`.

---

## Slide 4: Transaction Safety — The Row Lock

- **The only serialization primitive:** `SELECT ... FROM restaurant_slots WHERE id = :slot_id FOR UPDATE`
- Acquired **before** any capacity read or write — no exceptions.
- No optimistic locking, no application-level mutexes, no sleep-based retry.
- One slot lock = one bounded transaction. Multiple slots = multiple transactions acquired in ascending UUID order (deadlock prevention).

**Three-layer idempotency guard on every CREATE:**
1. Pre-lock read (fast path — avoids unnecessary lock for replays).
2. Post-lock re-read (race-safe — covers the window between 1 and 2).
3. `IntegrityError` catch on INSERT (last-resort guard).

---

## Slide 5: Capacity Invariant — How It Is Proved

```
occupied_count = COUNT(status IN ('pending_confirmation', 'confirmed'))
Invariant: occupied_count <= slot.capacity   (at every commit boundary)
```

- `waitlisted` does NOT count — a waitlisted customer holds a queue position, not a seat.
- **Concurrency test:** `ThreadPoolExecutor` sends 20 simultaneous requests for 1 available seat. Exactly 1 succeeds. Verified by `tests/test_reservation_concurrency.py`.
- **DB invariant query after full test suite (FINAL-BE-DEMO-02, commit `ae50e84`):** returned **0 rows** — no oversold slot.
- Waitlist capacity invariant also returned **0 rows**.

---

## Slide 6: Waitlist, Expiration, and Queue Position

**Waitlist FIFO:**
- Promotion order: `created_at ASC, id ASC` — strictly fair, oldest first.
- Promoted row: `status → pending_confirmation`, `expires_at = now + 180 min`.
- Exactly one promotion per freed seat (within the cancel transaction).

**Expiration:**
- Local demo cleanup: run `docker compose exec api python scripts/expire_pending.py` manually, or trigger request-driven lazy expiry via `GET /reservation-lookup/{token}` on an expired pending row. Render Cron (`*/5 * * * *`) is configured but not yet deployed.
- `expire_pending.py` output: `{"failures": 0}` — verified in INT-BE-DEMO-01 evidence.

**Queue position:**
- `queue_position` is **computed at query time** via SQL window function — not stored as a DB column.
- Ordering matches FIFO promotion order exactly.
- `queue_position = null` for all non-waitlisted rows.
- Tested by `tests/test_be_wait_02.py` and displayed in the Waitlist frontend route.

---

## Slide 7: Demo Data — Six Deterministic Restaurants

- Six restaurants: 松 竹 梅 雪 月 花 (pine, bamboo, plum, snow, moon, flower).
- 252 deterministic slots: rolling Day 0–6 window, 6 time ranges/day (09:00–21:00), Asia/Taipei timezone.
- 1218 fake reservations: **756 confirmed** + **462 waitlisted** (DB-verified, INT-BE-DEMO-01).
- All IDs are `uuid5(NAMESPACE_URL, "seatpulse:demo-seed:v1")` — rerunning seed produces zero new rows.
- Non-demo restaurants: `is_active = False` — hidden from `GET /restaurants`, never deleted.
- Second-run idempotency: `restaurants_created=0, slots_created=0, reservations_created=0` (verified).

---

## Slide 8: Testing Evidence

| Suite | Count | Environment |
|-------|-------|-------------|
| BE-WAIT-03 baseline | 357 passed | Docker Compose + PostgreSQL 16 |
| INT-BE-DEMO-01 (with Demo tests) | 373 passed | Docker Compose + PostgreSQL 16 |
| FINAL-BE-DEMO-02 (release candidate) | **386 passed** | Docker Compose + PostgreSQL 16 |
| Gate 2A — integrated release (historical) | **397 passed, 0 failed** | Isolated DB `seatpulse_test_release_gate2`, Redis DB 2 |
| Model B concurrency closure (latest) | **398 passed, 0 failed** | Isolated DB `seatpulse_test_release_modelb_closure`, Redis DB 5 |

**Key backend test files:**
- `test_reservation_concurrency.py` — oversell prevention under parallel load
- `test_reservation_waitlist_concurrency.py` — concurrent cancel + promotion
- `test_demo_data_01.py` — 18 runtime tests covering all Demo invariants
- `test_demo_spec.py` — 12 pure unit tests; no DB required

**DB invariants after integrated release suite:**
- Oversold slots: 0 rows
- Waitlist overflow slots: 0 rows
- `pending_confirmation` without `expires_at`: 0 rows
- Alembic: exactly 1 head (`f8a3b1c2d4e5`)

**Playwright browser automation (Gate 2B, 7 specs, desktop + mobile):**
- Total: 70 | **Passed: 67** | Failed: **0** | Skipped: 3 (intentional — no safe guest token × 2, desktop skip of mobile toggle test × 1)
- API isolation: `E2E_API_BASE_URL` targets isolated DB; release DB confirmed unpolluted after run
- Coverage: all frontend routes including State A/B/C reservation, Waitlist, Confirmation, My Reservations, Thanks, About, Future

---

## Slide 9: Claude Code Workflow — What Was Human-Designed vs Implemented

**Human-designed (not delegated to AI):**
- `SELECT ... FOR UPDATE` serialization strategy
- Occupied-count formula (`pending_confirmation + confirmed`)
- FIFO promotion order
- Idempotency key triple-check protocol
- DB-invariant assertions
- Concurrency test assertions

**Claude Code implemented under locked spec:**
- Router skeleton, Pydantic schemas, migration scaffolds
- `seed_demo.py` and `demo_spec.py` (deterministic UUID logic specified by human)
- Test boilerplate and fixture setup
- Documentation

**Governance:** `PROJECT_CONSTITUTION.md` (canonical commit `ca0d7f4`) + `docs/agents/implementation-agent.md`. One session = one task = at most one commit. Evidence-gated: no commit without 0-failure `pytest` + DB-invariant query results.

---

## Slide 10: Live Demo Flow + Known Limitations

**Live demo path** (see `docs/demo/SEATPULSE_DEMO_SCRIPT.md` for full steps):
1. `/health` → `{"status": "ok"}` — backend alive
2. Home (`/`) → hero section, navigation
3. Register / Login (`/register`, `/login`) → JWT-based member auth
4. Reservation (`/reservation`) → restaurant → date → time slot
   - State A: direct reservation → `pending_confirmation`
   - State B: waitlist → `waitlisted` + `queue_position`
   - State C: waitlist full → button disabled
5. Confirmation (`/confirmation`) → countdown, Confirm / Cancel
6. My Reservations (`/account/reservations`) → live status cards
7. Waitlist (`/waitlist`) → FIFO queue position
8. Cancel seat → FIFO promotion → `pending_confirmation` (180-min window)
9. `expire_pending.py` → `failures: 0`
10. About / Future (`/about`, `/future`) — portfolio context

**Known limitations:**
- No real-time push: `queue_position` requires manual refresh (no WebSocket/SSE)
- No email/SMS notifications on promotion
- No OAuth2 social login
- No admin mutation endpoints in demo mode (`PUBLIC_DEMO_MODE=true`)
- Availability display (State A/B/C) is advisory — POST transaction is authoritative
- Production deployment pending (`FINAL-RELEASE-01` not yet accepted) — [PENDING]
- Playwright: 67 passed, 0 failed, 3 expected skips (Gate 2B integrated run, 7 specs)
