# SeatPulse Final Evidence Index

Master index of all verified, pending, and placeholder evidence.

Evidence hierarchy (from `PROJECT_CONSTITUTION.md` §6):
1. `pytest` — state-machine correctness
2. DB-invariant queries — no data corruption persisted
3. JMeter — throughput (supplementary only)

Placeholders for evidence not yet collected are marked `[PENDING: <description>]`.

---

## Backend Evidence

### Key Commit Hashes

| Spec / Milestone | Commit | Message |
|------------------|--------|---------|
| BE-EXP-01 | `e207557f420d06b9b3c67a9ba1bdcc15658ae179` | feat(reservations): expire pending confirmations safely |
| BE-WAIT-02 | `105f728d2bbf0edab44aa98d83be0eea052bcc13` | feat(reservations): enforce waitlist capacity and promotion |
| BE-WAIT-03 | `b95d21a9c958014fc2d6c351c127803f48fafd52` | feat(reservations): expose trusted FIFO queue_position for waitlisted rows |
| INT-BE-DEMO-01 | `77de276f054a849579b1a3be2fa419a23a494fc6` | feat(demo): add six-restaurant seed data |
| FINAL-BE-DEMO-02 | `ae50e8428c75f4b59c4eedffc837a1e63a05b0f5` | docs(specs): define final demo completion round |
| Release assembly | `1ddc4392796e38ded7148952dba878282606de73` | chore(release): assemble SeatPulse demo candidate |
| Date/time selection | `0c32afd09ce84ce05a73e4f428228ea25e83b62a` | feat(frontend): refine reservation date and time selection |
| Slot availability (State A/B/C) | `79d47662036bc2ae1a96f7e4dbee346042ff846a` | feat(reservations): expose and render slot availability |
| Home + reservation layout | `7d39dc66fa65cfe907954823596e49ef3cba5c7f` | feat(frontend): polish home image and reservation layout |
| About + Future pages | `62e4e7515827a2d08b9063219b98bcf3d9d20502` | feat(frontend): complete about and future pages |
| Navigation + confirmation | `f98e071a2006f3ec175090f359b0cea8648670f4` | feat(frontend): align navigation and confirmation states |
| Live member Waitlist | `1d3c68c9a8d441f9ce801ba54c16669bba8b7f18` | feat(frontend): connect live member waitlist |
| Waitlist visual layout | `834619a63e003f5c4b461885de7508b2c4e8fb84` | feat(frontend): integrate waitlist visual layout |
| Confirmation + account pages | `55bfa6aafc8195ae0e2abb613d4112a82f0516cf` | feat(frontend): polish confirmation and account pages |
| Gate 2B E2E closure | `d5f10dcd5f86431b2f9978de74393729a107adb9` | test(e2e): align integrated selectors and API isolation |

Constitution canonical commit: `ca0d7f4ffe17f927609bca473c6a06fc9c9becd7`

### Targeted Test Files and Counts

| Test File | Spec | Focus | Count (from suite) |
|-----------|------|-------|-------------------|
| `tests/test_auth.py` | — | Password hash, JWT claims, concurrent register | included in 386 |
| `tests/test_be_exp_01.py` | BE-EXP-01 | Expiry lifecycle, Cron script, promotion-on-expiry | included in 386 |
| `tests/test_be_state_01b_envelopes.py` | — | Response envelopes, `server_now` field | included in 386 |
| `tests/test_be_state_01c_pending_creation.py` | — | pending_confirmation creation path | included in 386 |
| `tests/test_be_state_01d_confirm.py` | — | Confirmation endpoint | included in 386 |
| `tests/test_be_wait_02.py` | BE-WAIT-02 | Waitlist capacity, FIFO promotion, queue_position | included in 386 |
| `tests/test_be_wait_03.py` | BE-WAIT-03 | Trusted FIFO queue_position for waitlisted rows; null for non-waitlisted | 13 |
| `tests/test_demo_spec.py` | DEMO-DATA-01A | 12 pure unit tests — no DB required | 12 |
| `tests/test_demo_data_01.py` | DEMO-DATA-01 | 18 runtime Demo invariant tests | 18 |
| `tests/test_demo_seed.py` | DEMO-DATA-01 | 7 structural seed tests | 7 |
| `tests/test_reservation_concurrency.py` | — | ThreadPoolExecutor oversell prevention | included in 386 |
| `tests/test_reservation_waitlist_concurrency.py` | — | Concurrent cancel + FIFO promotion | included in 386 |
| `tests/test_reservation_idempotency.py` | — | Idempotency replay, key conflict | included in 386 |
| `tests/test_me_reservations.py` | — | Member flow end-to-end | included in 386 |
| `tests/test_reservation_waitlist.py` | — | Waitlist creation, capacity, promotion | included in 386 |
| `tests/test_restaurant_cache.py` | — | Cache-Aside hit/miss, Redis fail-open | included in 386 |
| `tests/test_rate_limit.py` | — | HMAC hash, threshold, 429, fail-open | included in 386 |
| `tests/test_public_demo_guards.py` | — | Demo mode endpoint guards | included in 386 |
| `tests/test_deployment_settings.py` | — | JWT_SECRET_KEY, ALLOWED_ORIGINS parsing | included in 386 |
| `tests/test_pending_confirmation_schema.py` | — | Pydantic schema for pending confirmation | included in 386 |
| `tests/test_reservation_cancellation.py` | — | Cancel confirmed/waitlisted/cancelled | included in 386 |
| `tests/test_reservation_lookup_token.py` | — | Public token lookup and cancel | included in 386 |

### Full Suite Result

```
FINAL-BE-DEMO-02 (pre-release integration baseline):
Branch: int/final-backend-demo
Commit: ae50e8428c75f4b59c4eedffc837a1e63a05b0f5
pytest tests/ -q
Result: 386 passed, 0 failed
Environment: Docker Compose, PostgreSQL 16-alpine, Python 3.12.13
```

```
Gate 2A — Integrated release verification (historical):
Branch: release/seatpulse-demo-v1
Commit: 1ddc4392796e38ded7148952dba878282606de73 (release assembly HEAD)
Isolated DB: seatpulse_test_release_gate2
Isolated Redis: DB 2
pytest tests/ -q
Result: 397 passed, 0 failed, 2 warnings
Environment: release API image project_seatpause_release-api, PostgreSQL 16-alpine, Python 3.12.13
```

```
Model B Concurrency Invariant Closure (latest):
Branch: release/seatpulse-demo-v1
Commit: ce0dc1111f360467409de8d19a137d121eb8fc2a (test: align concurrency invariants with Model B holds)
Isolated DB: seatpulse_test_release_modelb_closure
Isolated Redis: DB 5
pytest tests/ -q
Result: 398 passed, 0 failed, 2 warnings
Environment: Docker Compose, PostgreSQL 16-alpine, Python 3.12.13
Changes: two concurrency invariant queries corrected (confirmed-only → pending_confirmation + confirmed);
         one regression proof added (test_invariant_detects_pending_confirmation_oversell)
Capacity query:        status IN ('pending_confirmation', 'confirmed')
Duplicate-active query: status IN ('pending_confirmation', 'confirmed', 'waitlisted'), grouped by slot_id + customer_id
```

BE-WAIT-03 baseline (before Demo tests):
```
Branch: feat/be-pending-confirmation
Commit: b95d21a9c958014fc2d6c351c127803f48fafd52

pytest tests/ -q
Result: 357 passed, 0 failed
```

### Migration Cycle

```
Branch: int/final-backend-demo (ae50e84)

alembic upgrade head     → OK (7 migrations applied: 0001 → f8a3b1c2d4e5)
alembic downgrade -1     → OK (f8a3b1c2d4e5 → e6f2a3b1d9c4)
alembic upgrade head     → OK (e6f2a3b1d9c4 → f8a3b1c2d4e5)
```

Full migration chain (linear, single head):
```
0001 → 5c02afb5bf38 → a3f1e9d2c7b5 → c7d3e1f4a2b9
     → d5f2a3e1c4b8 → e6f2a3b1d9c4 → f8a3b1c2d4e5
```

### DB Invariants (after INT-BE-DEMO-01 full suite)

```sql
-- Single Alembic head
SELECT version_num FROM alembic_version;
-- Result: f8a3b1c2d4e5 (1 row)

-- No slot oversold
SELECT rs.id, rs.capacity, COUNT(r.id) AS occupied
FROM restaurant_slots rs
LEFT JOIN reservations r ON r.slot_id = rs.id
  AND r.status IN ('pending_confirmation', 'confirmed')
GROUP BY rs.id, rs.capacity
HAVING COUNT(r.id) > rs.capacity;
-- Result: 0 rows

-- No waitlist overflow
SELECT rs.id, rs.waitlist_capacity,
       COUNT(r.id) FILTER (WHERE r.status = 'waitlisted') AS waitlisted_count
FROM restaurant_slots rs
LEFT JOIN reservations r ON r.slot_id = rs.id
GROUP BY rs.id, rs.waitlist_capacity
HAVING COUNT(r.id) FILTER (WHERE r.status = 'waitlisted') > rs.waitlist_capacity;
-- Result: 0 rows

-- No pending_confirmation without expires_at
SELECT COUNT(*) FROM reservations
WHERE status = 'pending_confirmation' AND expires_at IS NULL;
-- Result: 0
```

### Seed Evidence

```
scripts/seed_demo.py — first run:
  restaurants_created:     6
  restaurants_deactivated: 2
  slots_created:           252
  reservations_created:    1218

scripts/seed_demo.py — second run (idempotency):
  restaurants_created:     0
  restaurants_deactivated: 0
  slots_created:           0
  reservations_created:    0
```

Deterministic scope (6 demo restaurant UUIDs):
```
847ee783-21d0-513b-b412-b77533c370af  (松 pine)
38d760e1-821a-5544-bb1e-877ce319e596  (竹 bamboo)
95e876b0-c0ac-57cb-a10f-ad6dc458141d  (梅 plum)
2857a8fe-8507-5625-b766-3d2ebaba6dd8  (雪 snow)
cce3b406-d841-5ccc-942c-f77c74097a20  (月 moon)
477fa926-44a1-54f7-96bd-12f4749560b8  (花 flower)
```

Scoped counts (INT-BE-DEMO-01 evidence database):
```
confirmed:   756
waitlisted:  462
total:       1218
756 + 462 = 1218 ✓
```

### expire_pending.py

```
python scripts/expire_pending.py
Output: {"scanned_slots": 0, "expired_reservations": 0, "promoted_reservations": 0, "skipped_candidates": 0, "failures": 0}
Exit code: 0
```

---

## Frontend Evidence

### Key Commits

| Spec / Milestone | Commit | Message |
|------------------|--------|---------|
| FE-MEMBER-01B | `b289e38ed39fdf33cff522066bffac021ea49187` | feat(frontend): add waitlist page and ready-to-confirm presentation |
| FE-UI-02 | `ea90daa576379553371a9ccd4d7be980f0ffe63a` | feat(frontend): visual polish, responsive fixes, and Playwright evidence |
| Release assembly | `1ddc4392796e38ded7148952dba878282606de73` | chore(release): assemble SeatPulse demo candidate |
| Date/time selection | `0c32afd09ce84ce05a73e4f428228ea25e83b62a` | feat(frontend): refine reservation date and time selection |
| Slot availability (State A/B/C) | `79d47662036bc2ae1a96f7e4dbee346042ff846a` | feat(reservations): expose and render slot availability |
| Home + reservation layout | `7d39dc66fa65cfe907954823596e49ef3cba5c7f` | feat(frontend): polish home image and reservation layout |
| About + Future pages | `62e4e7515827a2d08b9063219b98bcf3d9d20502` | feat(frontend): complete about and future pages |
| Navigation + confirmation | `f98e071a2006f3ec175090f359b0cea8648670f4` | feat(frontend): align navigation and confirmation states |
| Live member Waitlist | `1d3c68c9a8d441f9ce801ba54c16669bba8b7f18` | feat(frontend): connect live member waitlist |
| Waitlist visual layout | `834619a63e003f5c4b461885de7508b2c4e8fb84` | feat(frontend): integrate waitlist visual layout |
| Confirmation + account pages | `55bfa6aafc8195ae0e2abb613d4112a82f0516cf` | feat(frontend): polish confirmation and account pages |
| Gate 2B E2E closure | `d5f10dcd5f86431b2f9978de74393729a107adb9` | test(e2e): align integrated selectors and API isolation |

### Build Evidence

```
npm run build — PASS
Modules built: 108
Source commit: ea90daa576379553371a9ccd4d7be980f0ffe63a (FE-UI-02 baseline)
```

### Playwright / Browser Automation

```
Gate 2B — Integrated Playwright run (authoritative, full 7-spec suite):
Branch: release/seatpulse-demo-v1
HEAD at run: d5f10dcd5f86431b2f9978de74393729a107adb9
Isolated DB: seatpulse_test_release_gate2b_closure
Isolated Redis: DB 4
Closure API: port 8002
Vite: port 5173 (VITE_API_BASE_URL=http://localhost:8002)
E2E fixture target: E2E_API_BASE_URL=http://localhost:8002
Release API (port 8001): not polluted — 0 E2E/TEST restaurants after run

Focused run (2 previously-failing specs — Gate 2B closure validation):
  flow_functional_pages_polish.spec.js
  flow_header_and_confirmation_states.spec.js
  Total: 36 | Passed: 35 | Failed: 0 | Skipped: 1 (desktop-only mobile toggle skip)

Full 7-spec suite result:
  Total: 70 | Passed: 67 | Failed: 0 | Skipped: 3

Spec-by-spec breakdown:
  flow_about_future_static_pages.spec.js          PASS (desktop + mobile)
  flow_functional_pages_polish.spec.js            PASS (desktop + mobile)
  flow_guest_confirmation.spec.js                 SKIPPED × 2 (no safe fixture token — intentional)
  flow_header_and_confirmation_states.spec.js     PASS (desktop + mobile; 1 desktop skip for mobile toggle test)
  flow_member_reservation_pending.spec.js         PASS (desktop + mobile)
  flow_member_waitlist_queue_position.spec.js     PASS (desktop + mobile)
  flow_reservation_restaurant_date_time.spec.js   PASS (desktop + mobile)

Note: The 4 initially-failing tests in Gate 2B exposed stale E2E selectors and hardcoded
test API targets — not product correctness failures. These were corrected in the test-only
commit d5f10dc without modifying any product code.
```

### Screenshot File Paths

```
Screenshots in frontend/e2e/screenshots/ (committed, updated by Gate 2B closure run):

Flow 1: flow1-desktop-*.png, flow1-mobile-*.png (3 screenshots × 2 viewports = 6)
Flow 2: flow2-desktop-*.png, flow2-mobile-*.png (2 screenshots × 2 viewports = 4)
Flow 4: flow4-desktop-*.png, flow4-mobile-*.png (header/confirmation states)
Flow 5-6: flow5-*, flow6-* (waitlist member card, waitlist visual integration)
Flow 7: flow7-*.png (reservation layout, home sashimi, date/slot state A/B/C)
Flow 8: flow8-*.png (confirmation, my-reservations, login, register, thanks)
Flow 9: flow9-about-desktop.png, flow9-future-desktop.png

External evidence: C:\Users\User\OneDrive\桌面\seatpulse_gate2b_closure_evidence_20260804\
  144 screenshots + test-results + run_summary.txt
```

---

## Deployment Evidence

All deployment evidence requires `FINAL-RELEASE-01` to be accepted first.

```
[PENDING: deployed commit hash — deploy/render-interactive branch]
[PENDING: Render backend health URL response (https://seatpulse-api.onrender.com/health)]
[PENDING: Swagger UI URL accessible (https://seatpulse-api.onrender.com/docs)]
[PENDING: production DB invariants — occupied, waitlist, pending-expiry after live seed]
[PENDING: Cron execution log entry from Render dashboard]
[PENDING: Frontend deployed URL and health check]
```

---

## Summary of Evidence Status

| Category | Status |
|----------|--------|
| Backend pytest — FINAL-BE-DEMO-02 (386 passed) | Verified (ae50e84) |
| Backend pytest — Gate 2A integrated release (397 passed, 0 failed) | Verified (historical — 1ddc439, isolated DB `seatpulse_test_release_gate2`) |
| Backend pytest — Model B concurrency closure (398 passed, 0 failed) | Verified (latest — ce0dc11, isolated DB `seatpulse_test_release_modelb_closure`, Redis DB 5) |
| DB invariants (all 0 rows) | Verified |
| Release DB snapshot (6 active, 0 E2E/TEST, 288 slots, 0 violations) | Verified (Gate 2B closure) |
| Migration cycle | Verified |
| Seed first run (756+462=1218) | Verified |
| Seed second run (all zeros) | Verified |
| expire_pending.py (failures=0) | Verified |
| Alembic single head (f8a3b1c2d4e5) | Verified |
| Waitlist invariant | Verified |
| queue_position (BE-WAIT-03) | Verified |
| Frontend build (108 modules) | Verified (FE-UI-02, ea90daa) |
| Playwright — Gate 2B integrated (67 passed, 0 failed, 3 skipped) | Verified (d5f10dc, 7 specs, desktop + mobile) |
| Screenshots (frontend/e2e/screenshots/) | Verified (Gate 2B closure run) |
| External evidence directory | seatpulse_gate2b_closure_evidence_20260804 |
| Production deployment | PENDING (FINAL-RELEASE-01) |
| Production DB invariants | PENDING (FINAL-RELEASE-01) |
| Render Cron log | PENDING (FINAL-RELEASE-01) |
