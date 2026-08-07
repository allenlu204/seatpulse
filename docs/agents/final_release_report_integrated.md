# SeatPulse — Final Integrated Release Report

**Task:** FINAL-RELEASE-GATE — Evidence Consolidation and Demo Documentation Refresh
**Branch:** `release/seatpulse-demo-v1`
**Full HEAD:** `ce0dc1111f360467409de8d19a137d121eb8fc2a` (latest — Model B closure)
**Gate 2B HEAD:** `d5f10dcd5f86431b2f9978de74393729a107adb9`
**Rollback branch:** `backup/release-pre-final-ui-20260804` → `1ddc4392796e38ded7148952dba878282606de73`

---

## 1. Release Branch and Commit Chain

### Eight Integrated Feature Commits

| # | Short Hash | Full Hash | Message |
|---|-----------|-----------|---------|
| 1 | `1ddc439` | `1ddc4392796e38ded7148952dba878282606de73` | chore(release): assemble SeatPulse demo candidate |
| 2 | `0c32afd` | `0c32afd09ce84ce05a73e4f428228ea25e83b62a` | feat(frontend): refine reservation date and time selection |
| 3 | `79d4766` | `79d47662036bc2ae1a96f7e4dbee346042ff846a` | feat(reservations): expose and render slot availability |
| 4 | `7d39dc6` | `7d39dc66fa65cfe907954823596e49ef3cba5c7f` | feat(frontend): polish home image and reservation layout |
| 5 | `62e4e75` | `62e4e7515827a2d08b9063219b98bcf3d9d20502` | feat(frontend): complete about and future pages |
| 6 | `f98e071` | `f98e071a2006f3ec175090f359b0cea8648670f4` | feat(frontend): align navigation and confirmation states |
| 7 | `1d3c68c` | `1d3c68c9a8d441f9ce801ba54c16669bba8b7f18` | feat(frontend): connect live member waitlist |
| 8 | `834619a` | `834619a63e003f5c4b461885de7508b2c4e8fb84` | feat(frontend): integrate waitlist visual layout |
| 9 | `55bfa6a` | `55bfa6aafc8195ae0e2abb613d4112a82f0516cf` | feat(frontend): polish confirmation and account pages |

### Gate 2B Test-Only Closure Commit

| Short Hash | Full Hash | Message |
|-----------|-----------|---------|
| `d5f10dc` | `d5f10dcd5f86431b2f9978de74393729a107adb9` | test(e2e): align integrated selectors and API isolation |

Files in Gate 2B closure commit (test code only — no product source):
```
A  frontend/tests/e2e/support/apiTarget.js
M  frontend/tests/e2e/flow_functional_pages_polish.spec.js
M  frontend/tests/e2e/flow_header_and_confirmation_states.spec.js
M  frontend/tests/e2e/flow_member_reservation_pending.spec.js
M  frontend/tests/e2e/flow_member_waitlist_queue_position.spec.js
M  frontend/tests/e2e/flow_reservation_restaurant_date_time.spec.js
```

---

## 2. Backend Evidence

### Isolated pytest (Gate 2A — authoritative integrated release verification)

```
Branch:        release/seatpulse-demo-v1
HEAD at run:   1ddc4392796e38ded7148952dba878282606de73 (release assembly)
Isolated DB:   seatpulse_test_release_gate2
Isolated Redis: DB 2
API image:     project_seatpause_release-api (built from release branch)

Command:
  docker compose exec api pytest tests/ -q  (with DATABASE_URL overridden to isolated DB)

Result:
  397 passed, 0 failed, 2 warnings
```

#### How to reproduce isolated pytest

```bash
# 1. Create isolated DB
docker exec project_seatpause_release-db-1 \
  psql -U seatpulse -d postgres \
  -c "CREATE DATABASE seatpulse_test_release_gate2;"

# 2. Apply migrations to isolated DB
docker compose exec \
  -e DATABASE_URL="postgresql+psycopg2://seatpulse:seatpulse@db:5432/seatpulse_test_release_gate2" \
  api alembic upgrade head

# 3. Run tests against isolated DB (set Redis DB 2 for isolation)
docker compose exec \
  -e DATABASE_URL="postgresql+psycopg2://seatpulse:seatpulse@db:5432/seatpulse_test_release_gate2" \
  -e REDIS_URL="redis://redis:6379/2" \
  api pytest tests/ -q

# Expected: 397 passed, 0 failed, 2 warnings
```

### FINAL-BE-DEMO-02 baseline (pre-release integration)

```
Branch: int/final-backend-demo
Commit: ae50e8428c75f4b59c4eedffc837a1e63a05b0f5
Result: 386 passed, 0 failed
```

### Slot Availability Fields (Gate 2A verification)

Confirmed present in `GET /restaurants/{id}/slots` response per slot:
- `confirmed_remaining`
- `waitlist_remaining`
- `can_reserve`
- `can_join_waitlist`
- `is_waitlist_full`

---

## 3. Migration Evidence

```
Gate 2A verified:
  Single-head linear migration chain verified to f8a3b1c2d4e5.
  alembic current → f8a3b1c2d4e5 (head)
  Isolated databases (seatpulse_test_release_gate2) migrated to head successfully.

Full chain (7 migrations):
  0001 → 5c02afb5bf38 → a3f1e9d2c7b5 → c7d3e1f4a2b9
       → d5f2a3e1c4b8 → e6f2a3b1d9c4 → f8a3b1c2d4e5

Historical migration reversibility evidence (int/final-backend-demo, commit ae50e84):
  alembic upgrade head   → OK
  alembic downgrade -1   → OK (f8a3b1c2d4e5 → e6f2a3b1d9c4)
  alembic upgrade head   → OK
  Source: docs/evidence/FINAL_EVIDENCE_INDEX.md §Migration Cycle
  Gate 2A did not run downgrade/re-upgrade.
```

#### How to reproduce migration head check (Gate 2A pattern)

```bash
docker compose exec api alembic current
# Expected: f8a3b1c2d4e5 (head)
```

---

## 4. Release DB Snapshot (Gate 2B Closure — read-only query)

```
Database: seatpulse (release production DB)
Timestamp: 2026-08-04/05 (Gate 2B closure)

Query results:
  Active restaurants:              6
  E2E/TEST-prefixed restaurants:   0
  Slot rows (active restaurants): 288
  Model B capacity violations (pending_confirmation + confirmed > capacity): 0
  Model B duplicate-active violations (pending_confirmation + confirmed + waitlisted, same slot + customer): 0

Release API health: {"status": "ok"}  (port 8001, continuously running)
```

**Invariant definitions (permanent domain rules):**

```sql
-- Model B capacity invariant: pending_confirmation + confirmed <= capacity
SELECT rs.id, rs.capacity, COUNT(r.id) AS occupied
FROM restaurant_slots rs
LEFT JOIN reservations r ON r.slot_id = rs.id
  AND r.status IN ('pending_confirmation', 'confirmed')
GROUP BY rs.id, rs.capacity
HAVING COUNT(r.id) > rs.capacity;
-- Must return: 0 rows

-- Model B duplicate-active invariant: no customer holds two active reservations for the same slot
SELECT slot_id, customer_id FROM reservations
WHERE status IN ('pending_confirmation', 'confirmed', 'waitlisted')
GROUP BY slot_id, customer_id HAVING COUNT(*) > 1;
-- Must return: 0 rows
```

**Important caveats:**
- 288 is the current rolling-seed snapshot at time of Gate 2B closure, not a permanent fixed invariant.
- The slot count is time-relative (rolling Day 0–6 window). Reseeding after time elapses may produce a different count.
- Occupied capacity is defined as `pending_confirmation + confirmed` (Model B). A `pending_confirmation` row is a temporary seat hold — it occupies capacity immediately on creation and holds that seat until confirmed or expired. The invariant query counts both statuses.
- A clean invariant snapshot does not alone prove concurrency correctness. Broader correctness evidence comes from transaction design (`SELECT ... FOR UPDATE`), the idempotency triple-check, isolated pytest concurrency tests, and DB invariants run after every test suite.

---

## 5. Frontend / E2E Evidence

### Gate 2B Closure Playwright Run (authoritative)

```
Branch: release/seatpulse-demo-v1
HEAD: d5f10dcd5f86431b2f9978de74393729a107adb9
Isolated DB: seatpulse_test_release_gate2b_closure
Isolated Redis: DB 4
Closure API: port 8002
Vite: port 5173 (VITE_API_BASE_URL=http://localhost:8002)
E2E fixture target: E2E_API_BASE_URL=http://localhost:8002

Focused run (2 previously-failing specs):
  Total: 36 | Passed: 35 | Failed: 0 | Skipped: 1

Full 7-spec suite:
  Total: 70 | Passed: 67 | Failed: 0 | Skipped: 3

Skips (all expected):
  flow_guest_confirmation.spec.js × 2 — no safe guest fixture token (intentional)
  flow_header_and_confirmation_states.spec.js × 1 — desktop skip of mobile-only toggle test
```

Context for the 4 initially-failing Gate 2B tests: the failures exposed stale E2E selectors
(`'Availability checked at booking'` placeholder removed in commit `79d4766`) and hardcoded
test API targets — not product correctness failures. Fixed in test-only commit `d5f10dc`.

### External Evidence Directory

```
C:\Users\User\OneDrive\桌面\seatpulse_gate2b_closure_evidence_20260804\
  screenshots\  (144 files — 72 focused run + 72 full run)
  test-results\
  run_summary.txt
```

#### How to reproduce Playwright run

```bash
# Prerequisites: release API running on 8001, closure DB and Redis prepared

# 1. Create closure DB and apply migrations
docker exec <db-container> psql -U seatpulse -d postgres \
  -c "CREATE DATABASE seatpulse_test_release_gate2b_closure;"
docker compose exec \
  -e DATABASE_URL="postgresql+psycopg2://seatpulse:seatpulse@db:5432/seatpulse_test_release_gate2b_closure" \
  api alembic upgrade head

# 2. Seed twice (second run verifies idempotency)
docker compose exec \
  -e DATABASE_URL="postgresql+psycopg2://seatpulse:seatpulse@db:5432/seatpulse_test_release_gate2b_closure" \
  api python scripts/seed_demo.py

# 3. Start closure API on port 8002 (closure DB + Redis DB 4)
docker run -d --name seatpulse_closure_api \
  --network project_seatpause_release_default \
  -p 8002:8000 \
  -e DATABASE_URL="postgresql+psycopg2://seatpulse:seatpulse@db:5432/seatpulse_test_release_gate2b_closure" \
  -e REDIS_URL="redis://redis:6379/4" \
  -e JWT_SECRET_KEY="<same key as release API>" \
  -e ALLOWED_ORIGINS="http://localhost:5173" \
  project_seatpause_release-api:latest \
  uvicorn app.main:app --host 0.0.0.0 --port 8000

# 4. Start Vite on port 5173 pointed at closure API
cd frontend
VITE_API_BASE_URL=http://localhost:8002 VITE_API_MODE=live \
  npx vite --port 5173

# 5. Run Playwright with E2E_API_BASE_URL pointing at closure API
E2E_API_BASE_URL=http://localhost:8002 npx playwright test --workers=1

# Expected: 70 total | 67 passed | 0 failed | 3 skipped
```

---

## 6. Demo Feature Matrix

| Feature | Implemented | Evidence |
|---------|-------------|----------|
| Authenticated member reservation flow | Yes | `flow_member_reservation_pending.spec.js` |
| Guest public token reservation | Yes | `GET/POST /reservation-lookup/{token}` |
| Database-backed concurrency correctness | Yes | `test_reservation_concurrency.py`, `test_reservation_waitlist_concurrency.py` |
| Idempotency replay (pre-lock + post-lock + IntegrityError) | Yes | `test_reservation_idempotency.py` |
| Prevention of confirmed overselling | Yes | DB invariant: 0 capacity violations |
| Waitlist creation and capacity enforcement | Yes | `test_be_wait_02.py` |
| Live member Waitlist page with queue position | Yes | `flow_member_waitlist_queue_position.spec.js` |
| Waitlist cancellation | Yes | `flow_member_waitlist_queue_position.spec.js` |
| FIFO promotion to `pending_confirmation` | Yes | `test_be_wait_02.py`, `test_reservation_waitlist_concurrency.py` |
| Confirmation countdown and expiry | Yes | `flow_header_and_confirmation_states.spec.js` |
| Additive slot-availability read model (State A/B/C) | Yes | `79d4766`, `flow_reservation_restaurant_date_time.spec.js` |
| My Reservations page (active + history) | Yes | `flow_functional_pages_polish.spec.js` |
| Thanks page with restaurant summary | Yes | `flow_functional_pages_polish.spec.js` |
| About and Future portfolio pages | Yes | `flow_about_future_static_pages.spec.js` |
| Desktop + mobile Playwright coverage (1440×900 + 390×844) | Yes | 7-spec suite, both projects |
| JMeter load evidence (supplementary) | Yes | `docs/19e4-evidence-report.md` (positioned as throughput evidence, not correctness proof) |

---

## 7. Desktop / Mobile Route Matrix

| Route | Desktop tested | Mobile tested | Spec |
|-------|---------------|---------------|------|
| `/` (Home) | Yes | Yes | `flow_reservation_restaurant_date_time.spec.js` |
| `/reservation` | Yes | Yes | `flow_reservation_restaurant_date_time.spec.js`, `flow_member_reservation_pending.spec.js` |
| `/confirmation` | Yes | Yes | `flow_header_and_confirmation_states.spec.js`, `flow_functional_pages_polish.spec.js` |
| `/login` | Yes | Yes | `flow_functional_pages_polish.spec.js`, `flow_member_reservation_pending.spec.js` |
| `/register` | Yes | Yes | `flow_functional_pages_polish.spec.js` |
| `/waitlist` | Yes | Yes | `flow_member_waitlist_queue_position.spec.js` |
| `/account/reservations` | Yes | Yes | `flow_member_waitlist_queue_position.spec.js`, `flow_functional_pages_polish.spec.js` |
| `/thanks` | Yes | Yes | `flow_functional_pages_polish.spec.js` |
| `/about` | Yes | Yes | `flow_about_future_static_pages.spec.js` |
| `/future` | Yes | Yes | `flow_about_future_static_pages.spec.js` |
| Header nav (shared + Home) | Yes | Yes | `flow_header_and_confirmation_states.spec.js` |

---

## 8. Known Limitations

- **No real-time queue position push.** `queue_position` is computed on each GET — no WebSocket or SSE. Guests must refresh to see position changes after a promotion.
- **No email/SMS notifications.** Guests are not notified out-of-band when promoted from the waitlist. Deliberate out-of-scope decision.
- **Availability display is advisory.** State A/B/C UI reflects a read at page-load time. A concurrent booking between UI read and POST is correctly rejected by the row lock. The POST transaction is authoritative.
- **No admin mutation endpoints in demo mode.** `POST /restaurants` and slot creation endpoints return 404 when `PUBLIC_DEMO_MODE=true`.
- **No OAuth2 social login.** Auth is JWT HS256 only.
- **No CI/CD pipeline.** Tests run manually inside Docker Compose.
- **JMeter evidence is Neon free-tier hardware.** Throughput numbers are not representative of production capacity.
- **No Kafka, Kubernetes, microservices, chaos stack, hooks, MCP plugins, subagents, or Unsloth.** These are not implemented in v1 and are not claimed.
- **Production deployment pending.** `FINAL-RELEASE-01` not yet accepted. No live URL is available.

---

## 9. AI Collaboration Boundary

**Human-designed (not delegated):**
- `SELECT ... FOR UPDATE` serialization strategy
- Occupied-count formula (`pending_confirmation + confirmed`)
- FIFO promotion ordering (`created_at ASC, id ASC`)
- Idempotency key triple-check protocol
- Waitlist capacity invariant formula
- Expiry-triggers-promotion semantics
- All DB-invariant query assertions
- All concurrency test assertions

**Claude Code implemented under locked spec:**
- API router skeleton, Pydantic schema boilerplate
- Migration file scaffold (structure only; reviewed by human)
- Test file boilerplate and fixture setup
- `seed_demo.py` and `demo_spec.py` (deterministic UUID logic specified by human)
- Visual implementation (React components, CSS) under locked spec per round
- Documentation (README, demo script, demo deck, evidence index, this report)

**Core correctness claims depend on:** transaction design, pytest, concurrency tests, DB invariants, commits, and repeatable evidence — not on AI assistance. Claude Code assisted with scaffolding, visual implementation, tests, reports, and review. Claude Code did not guarantee correctness; humans verified each gate.

Governance: `PROJECT_CONSTITUTION.md` (canonical commit `ca0d7f4ffe17f927609bca473c6a06fc9c9becd7`).

---

## 10. Reproduction Commands Summary

### API startup (local Docker Compose)

```bash
docker compose up --build
docker compose exec api alembic upgrade head
docker compose exec api python scripts/seed_demo.py
# Verify: GET http://localhost:8001/health → {"status":"ok"}
```

### Frontend

```bash
cd frontend
npm install
# Create .env.local:
#   VITE_API_MODE=live
#   VITE_API_BASE_URL=http://localhost:8001
npm run dev
# Frontend: http://localhost:5173
```

### Isolated pytest (Gate 2A pattern)

```bash
docker exec <db-container> psql -U seatpulse -d postgres \
  -c "CREATE DATABASE seatpulse_test_isolated;"
docker compose exec \
  -e DATABASE_URL="postgresql+psycopg2://seatpulse:seatpulse@db:5432/seatpulse_test_isolated" \
  -e REDIS_URL="redis://redis:6379/2" \
  api pytest tests/ -q
# Expected: 397 passed, 0 failed, 2 warnings
```

### Isolated Playwright (Gate 2B pattern)

See Section 5 above for full step-by-step.

```bash
# Short form (assumes closure API and Vite running):
E2E_API_BASE_URL=http://localhost:8002 npx playwright test --workers=1
# Expected: 70 total | 67 passed | 0 failed | 3 skipped
```

---

## 11. Release Checklist

| Item | Status |
|------|--------|
| Branch: `release/seatpulse-demo-v1` | Confirmed |
| Gate 2B HEAD: `d5f10dcd5f86431b2f9978de74393729a107adb9` | Confirmed (historical) |
| Model B closure HEAD: `ce0dc1111f360467409de8d19a137d121eb8fc2a` | Confirmed |
| Rollback branch tagged: `backup/release-pre-final-ui-20260804` | Confirmed |
| Gate 2A: 397 passed, 0 failed, 2 warnings | Confirmed |
| Gate 2A: slot availability fields present | Confirmed |
| Gate 2A: release DB invariants clean | Confirmed |
| Gate 2B: 67 passed, 0 failed, 3 skipped | Confirmed |
| Gate 2B: release DB non-polluted (0 E2E/TEST) | Confirmed |
| Gate 2B closure commit: test-only files only | Confirmed |
| Alembic single head: `f8a3b1c2d4e5` | Confirmed |
| Release API healthy on port 8001 | Confirmed |
| Documentation updated (README, evidence index, demo deck, demo script) | Confirmed |
| No stale `386`/`4 passed`/`252 fixed` claims in final demo docs | Confirmed |
| Push to remote | **PENDING — human approval required** |
| Git tag `v1.0.0` | **PENDING — human approval required** |
| Production deployment (FINAL-RELEASE-01) | **PENDING — human approval required** |

---

## 12. External Evidence Directories

```
C:\Users\User\OneDrive\桌面\seatpulse_gate2b_closure_evidence_20260804\
  screenshots\     (144 PNG files)
  test-results\    (Playwright trace artifacts)
  run_summary.txt  (result totals, DB snapshot, infrastructure details)
```

---

## 13. Model B Concurrency Invariant Closure

**Commit:** `ce0dc1111f360467409de8d19a137d121eb8fc2a`
**Branch:** `release/seatpulse-demo-v1`
**Message:** `test: align concurrency invariants with Model B holds`

### Changes (test files only)

Two concurrency test DB invariant queries corrected from Model A (confirmed-only) to Model B (pending_confirmation + confirmed):

| File | Change |
|------|--------|
| `tests/test_reservation_concurrency.py` | Inline SQL: `AND r.status = 'confirmed'` → `AND r.status IN ('pending_confirmation', 'confirmed')`; column alias `confirmed_count` → `occupied_count` |
| `tests/test_reservation_waitlist_concurrency.py` | `_check_oversold` helper: same correction; column alias updated |

One regression proof added: `test_invariant_detects_pending_confirmation_oversell` in `tests/test_reservation_waitlist_concurrency.py`. This test inserts `capacity + 1` pending_confirmation rows directly and asserts the helper returns a non-empty violation list. The old confirmed-only filter would have returned `[]` for this scenario.

No application code, migrations, frontend, Docker, or seed files were modified.

### Full Suite Result

```
Isolated DB:    seatpulse_test_release_modelb_closure
Isolated Redis: DB 5
Command: docker compose exec api pytest tests/ -q (with DATABASE_URL and REDIS_URL overridden)
Result:  398 passed, 0 failed, 2 warnings
```

Historical Gate 2A result (preserved, not relabelled): 397 passed, 0 failed, 2 warnings (isolated DB `seatpulse_test_release_gate2`, Redis DB 2).

### Release DB Model B Invariant Results (post-closure, read-only)

```
Active restaurants:                     6
E2E/TEST-prefixed active restaurants:   0
Rolling-seed slot rows:               288
Model B capacity violations:             0  (query: status IN ('pending_confirmation', 'confirmed'))
Model B duplicate-active violations:     0  (query: status IN ('pending_confirmation', 'confirmed', 'waitlisted'), grouped by slot_id + customer_id)
```

Release database (`seatpulse`) was not seeded or mutated during the closure run.

---

*This report covers completed evidence only. Commands marked as reproduction steps have not been re-executed in this documentation session — they describe the exact procedure that was run in the Gate 2A, Gate 2B, and Model B closure sessions. Future runs should produce the same results as the domain invariants and test suite are deterministic against a clean isolated DB.*
