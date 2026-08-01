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

| Spec | Commit | Message |
|------|--------|---------|
| BE-EXP-01 | `e207557f420d06b9b3c67a9ba1bdcc15658ae179` | feat(reservations): expire pending confirmations safely |
| BE-WAIT-02 | `105f728d2bbf0edab44aa98d83be0eea052bcc13` | feat(reservations): enforce waitlist capacity and promotion |
| BE-WAIT-03 | `b95d21a9c958014fc2d6c351c127803f48fafd52` | feat(reservations): expose trusted FIFO queue_position for waitlisted rows |
| INT-BE-DEMO-01 | `77de276f054a849579b1a3be2fa419a23a494fc6` | feat(demo): add six-restaurant seed data |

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
Branch: int/final-backend-demo
Commit: ae50e8428c75f4b59c4eedffc837a1e63a05b0f5

pytest tests/ -q
Result: 386 passed, 0 failed
Environment: Docker Compose, PostgreSQL 16-alpine, Python 3.12.13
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

| Spec | Commit | Message |
|------|--------|---------|
| FE-MEMBER-01B | `b289e38ed39fdf33cff522066bffac021ea49187` | feat(frontend): add waitlist page and ready-to-confirm presentation |
| FE-UI-02 | `ea90daa576379553371a9ccd4d7be980f0ffe63a` | feat(frontend): visual polish, responsive fixes, and Playwright evidence |

### Build Evidence

```
npm run build — PASS
Modules built: 108
Source commit: ea90daa576379553371a9ccd4d7be980f0ffe63a
```

### Playwright / Browser Automation

```
Playwright test suite — FE-UI-02 accepted evidence:
Commit: ea90daa576379553371a9ccd4d7be980f0ffe63a

Flow 1 (member reservation → pending_confirmation):
  flow_member_reservation_pending.spec.js
  Desktop (1440×900) and Mobile (390×844): PASS — 4 screenshots captured

Flow 2 (waitlist queue_position display):
  flow_member_waitlist_queue_position.spec.js
  Desktop (1440×900) and Mobile (390×844): PASS — 4 screenshots captured

Flow 3 (guest confirmation):
  flow_guest_confirmation.spec.js
  Status: SKIPPED — exact skip reason: no safe guest fixture token
  NOT EXECUTED — do not report as PASS

Suite result: 4 passed, 2 skipped
```

### Screenshot File Paths

```
10 screenshots captured in frontend/e2e/screenshots/ at FE-UI-02 commit ea90daa:

Flow 1 (member reservation → pending_confirmation):
  frontend/e2e/screenshots/flow1-desktop-login.png
  frontend/e2e/screenshots/flow1-desktop-reservation-step3.png
  frontend/e2e/screenshots/flow1-desktop-confirmation.png
  frontend/e2e/screenshots/flow1-mobile-login.png
  frontend/e2e/screenshots/flow1-mobile-reservation-step3.png
  frontend/e2e/screenshots/flow1-mobile-confirmation.png

Flow 2 (waitlist queue_position):
  frontend/e2e/screenshots/flow2-desktop-reservation-page.png
  frontend/e2e/screenshots/flow2-desktop-waitlist.png
  frontend/e2e/screenshots/flow2-mobile-reservation-page.png
  frontend/e2e/screenshots/flow2-mobile-waitlist.png

Flow 3: no screenshots — SKIPPED (no safe guest fixture token)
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
| Backend pytest (386 passed) | Verified (FINAL-BE-DEMO-02, ae50e84) |
| DB invariants (all 0 rows) | Verified |
| Migration cycle | Verified |
| Seed first run (756+462=1218) | Verified |
| Seed second run (all zeros) | Verified |
| expire_pending.py (failures=0) | Verified |
| Alembic single head | Verified |
| Waitlist invariant | Verified |
| queue_position (BE-WAIT-03) | Verified |
| Frontend build (108 modules) | Verified (FE-UI-02, ea90daa) |
| Playwright (4 passed, 2 skipped) | Verified (FE-UI-02, ea90daa) |
| Screenshots (10) | Verified (FE-UI-02, ea90daa) |
| Production deployment | PENDING (FINAL-RELEASE-01) |
| Production DB invariants | PENDING (FINAL-RELEASE-01) |
| Render Cron log | PENDING (FINAL-RELEASE-01) |
