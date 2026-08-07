# FINAL-BE-DEMO-02: Final Backend/Demo Integration Branch

## Status

`LOCKED`

## Spec Version

`v1`

## Constitution Commit

See `PROJECT_CONSTITUTION.md` (canonical commit `ca0d7f4`).

## Dependencies

- INT-BE-DEMO-01: Backend + six-restaurant Demo integration — verified at
  `77de276f054a849579b1a3be2fa419a23a494fc6` on branch `int/be-demo-round6`.
- BE-WAIT-03: Trusted FIFO `queue_position` for waitlisted rows — committed at
  `b95d21a9c958014fc2d6c351c127803f48fafd52` on branch `feat/be-pending-confirmation`.
- FINAL-BE-DEMO-02 spec commit: the docs-only commit produced by the spec-authoring
  task (`docs(specs): define final demo completion round`) on `feat/be-pending-confirmation`.

---

## Goal

Produce a single, clean Backend/Demo integration branch that incorporates the
verified INT-BE-DEMO-01 state, the BE-WAIT-03 trusted queue position, and the
final specification set. After this task the branch must be deployable to Render
without manual intervention: one Alembic head, full test suite passing, seed
idempotent, all invariants clean, and all prior behavior preserved.

---

## Out of Scope

- Frontend integration (covered by FINAL-RELEASE-01).
- Deployment to Render (human-authorized separately).
- Any new product behavior or feature additions.
- Performance refactoring.
- Changes to `docs/api/openapi.json`.
- New Alembic migrations beyond resolving any conflicting head.
- Rewriting seed data or Demo restaurant names.
- Any change to the reservation core transaction logic, capacity calculation,
  idempotency, row-locking, waitlist promotion, or expiration logic.

---

## Domain Rules

From Constitution Section 2:
- `occupied_count = COUNT(status IN ('pending_confirmation', 'confirmed'))`.
  `waitlisted` does NOT occupy capacity.
- FIFO promotion order: `created_at ASC, id ASC`. One promotion per freed seat.
  Promoted row: `status = 'pending_confirmation'`, `expires_at = now + 180 min`.
- Expiry: `pending_confirmation` with `expires_at <= now` → cancelled with
  `cancellation_reason = 'confirmation_expired'`; one FIFO promotion follows.

From Constitution Section 3:
- The Alembic migration chain must be linear (single head) at all times.
- `preDeployCommand: alembic upgrade head` must remain in `render.yaml`.

From Constitution Section 8 (git rules):
- One session = one task = at most one integration-fix commit (if needed).
- Stage files by explicit path only.

Spec-specific rules:
- Create a new worktree from `int/be-demo-round6` HEAD (`77de276`).
- Cherry-pick BE-WAIT-03 (`b95d21a`) and then the final-spec commit.
- If a cherry-pick produces a conflict in `alembic/versions/`, resolve only the
  `down_revision` pointer so the chain is:
  `... → INT-BE-DEMO-01 head → BE-WAIT-03 schema-affecting change (if any)`.
- If BE-WAIT-03 adds no Alembic migration (expected: it does not — `queue_position`
  is computed, not stored), no migration conflict is possible.
- Do not alter migration upgrade/downgrade function bodies during conflict resolution.
- Cherry-pick only commits that are explicitly listed in this spec.
  Do not cherry-pick commits not on this list.
- Render Cron `*/5 * * * *` must be present and unchanged in `render.yaml`.
- `waitlist_capacity = 4` default must be preserved.

---

## State Transitions

No new state transitions. This is an integration-only task.

All state-transition logic was established in prior specs:
- Pending confirmation expiry: BE-EXP-01 (`e207557`)
- Waitlist capacity and FIFO promotion: BE-WAIT-02 (`105f728`)
- Trusted queue position: BE-WAIT-03 (`b95d21a`)

---

## API Contract

No API changes. All endpoints remain identical to the post-BE-WAIT-03 state:

```
GET  /reservation-lookup/{token}    — returns queue_position: int|null
GET  /me/reservations               — returns queue_position per item
POST /reservations                  — unchanged
POST /reservations/{id}/cancel      — unchanged
POST /reservation-lookup/{token}/confirm  — unchanged
POST /me/reservations               — unchanged
POST /me/reservations/{id}/cancel   — unchanged
POST /me/reservations/{id}/confirm  — unchanged
GET  /restaurants                   — unchanged (is_active filter)
```

---

## Transaction / Locking

No transaction logic changes. Verify that no cherry-picked commit modifies
`app/services/reservation.py` beyond what BE-WAIT-03 already establishes
(queue-position helpers only; no lock-path changes).

---

## File Ownership

### Write (agent may create or modify — cherry-pick targets only)

- `alembic/versions/<migration>.py` — `down_revision` pointer only, if a
  conflict arises (not expected for BE-WAIT-03 since it adds no migration)
- `render.yaml` — only if a cherry-pick produces a conflict; must preserve Cron

### Read Only (agent reads, must not modify)

- `app/services/reservation.py` — verify no transaction-path conflicts
- `app/schemas/reservation.py`
- `app/schemas/me_reservation.py`
- `app/models/reservation.py`
- `app/models/restaurant.py`
- `alembic/env.py`
- `scripts/seed_demo.py`
- `tests/` (all test files — run but do not modify)

### Forbidden (agent must not open or reference)

- `docs/api/openapi.json`
- `docs/19e4-evidence-report.md`
- `jmeter/` (all files)
- `scripts/load_test_19e4.py`
- `frontend/` (all frontend files)
- Any file not on the Write or Read-only list

---

## Acceptance Criteria

```
1.  git log --oneline shows INT-BE-DEMO-01 commits, BE-WAIT-03, and the final-spec
    commit in a linear chain with no merge commits.
2.  alembic upgrade head completes without error from a clean schema.
3.  alembic downgrade -1 followed by alembic upgrade head completes without error.
4.  pytest tests/ -q returns 0 failures (count ≥ 357 — post-BE-WAIT-03 baseline).
5.  python scripts/seed_demo.py first run completes without error.
6.  python scripts/seed_demo.py second run creates zero new rows
    (restaurant count before == restaurant count after).
7.  python scripts/expire_pending.py exits 0 with failures: 0.
8.  render.yaml contains both the type: web service and the type: cron service.
9.  The type: cron service DATABASE_URL has sync: false.
10. Occupied-count invariant: no slot has occupied_count > capacity (0 rows).
11. Waitlist invariant: no slot has waitlisted_count > waitlist_capacity (0 rows).
12. Pending-confirmation invariant: all pending_confirmation rows have expires_at set (0 rows missing).
13. Single Alembic head: SELECT version_num FROM alembic_version returns exactly 1 row.
14. GET /reservation-lookup/{token} for a waitlisted row returns queue_position >= 1.
15. Working tree is clean after commit (no staged or unstaged changes to tracked files).
```

---

## Tests Required

No new tests are written in this task.

```
All existing tests must pass:
  pytest tests/ -q
  Expected: 0 failures, count ≥ 357
```

Migration cycle (must complete without error):
```
alembic upgrade head
alembic downgrade -1
alembic upgrade head
```

---

## DB Invariants

```sql
-- Single Alembic head
SELECT version_num FROM alembic_version;
-- Expected: exactly 1 row

-- No slot oversold
SELECT rs.id, rs.capacity, COUNT(r.id) AS occupied
FROM restaurant_slots rs
LEFT JOIN reservations r ON r.slot_id = rs.id
  AND r.status IN ('pending_confirmation', 'confirmed')
GROUP BY rs.id, rs.capacity
HAVING COUNT(r.id) > rs.capacity;
-- Expected: 0 rows

-- No slot over-waitlisted
SELECT rs.id, rs.waitlist_capacity, COUNT(r.id) AS waitlisted
FROM restaurant_slots rs
LEFT JOIN reservations r ON r.slot_id = rs.id
  AND r.status = 'waitlisted'
GROUP BY rs.id, rs.waitlist_capacity
HAVING COUNT(r.id) > rs.waitlist_capacity;
-- Expected: 0 rows

-- All pending_confirmation rows have expires_at
SELECT COUNT(*) FROM reservations
WHERE status = 'pending_confirmation' AND expires_at IS NULL;
-- Expected: 0

-- No queue_position column in reservations table
SELECT column_name FROM information_schema.columns
WHERE table_name = 'reservations' AND column_name = 'queue_position';
-- Expected: 0 rows
```

---

## Evidence Required

- [ ] `git log --oneline` — linear chain, no merge commits
- [ ] `alembic upgrade head` output — success
- [ ] `alembic downgrade -1` + `alembic upgrade head` — success (migration cycle)
- [ ] `pytest tests/ -q` — 0 failures, count ≥ 357
- [ ] `python scripts/seed_demo.py` first run — success
- [ ] `python scripts/seed_demo.py` second run — 0 new rows (idempotency)
- [ ] `python scripts/expire_pending.py` — exits 0, `failures: 0`
- [ ] DB invariant: 1 row in `alembic_version`
- [ ] DB invariant: 0 oversold slots
- [ ] DB invariant: 0 over-waitlisted slots
- [ ] DB invariant: 0 pending_confirmation without expires_at
- [ ] DB invariant: 0 rows for queue_position column
- [ ] `git show --stat --oneline HEAD`
- [ ] `git status --short --branch` — clean working tree

**Required commit message** (if an integration-fix commit is needed):
```
chore(integration): merge BE-WAIT-03 into backend demo integration branch

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
```

If cherry-picks apply cleanly with no conflict, no additional commit is required
beyond the cherry-picked commits themselves.

---

## Session Budget

Estimated effort: `S` (under 30 min) — BE-WAIT-03 adds no migration, so
conflicts in `alembic/versions/` are not expected.

Split recommendation: if the migration cycle fails on the first attempt, stop and
file a bug-investigation task before retrying.

If `alembic/versions/` has more than one conflict file, escalate to the human
before resolving — do not guess at migration ordering.

---

## Open Questions

None — spec is LOCKED.

---

## Related Commit

`b95d21a feat(reservations): expose trusted FIFO queue_position for waitlisted rows`
`77de276 feat(demo): add six-restaurant seed data`
