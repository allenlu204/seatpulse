# INT-BE-DEMO-01: Integrate BE-EXP-01 and Demo Runtime into Backend Integration Branch

## Status

`LOCKED`

## Spec Version

`v1`

## Constitution Commit

See `PROJECT_CONSTITUTION.md`.

## Dependencies

- BE-EXP-01 (`feat(reservations): expire pending confirmations safely`) — committed and
  passing on `feat/be-pending-confirmation`.
- Demo Runtime commits — the set of commits on the demo branch that add seed data,
  demo configuration, and Render deployment settings. These must be reviewed and
  individually approved before cherry-picking.

---

## Goal

Produce a single Backend integration branch that contains both the reservation
expiration logic from BE-EXP-01 and the deterministic Demo seed and configuration.
After this task, the integration branch can be deployed to Render without manual
intervention and will pass the full test suite with a single clean Alembic head.

---

## Out of Scope

- Frontend integration (separate integration task).
- Any new feature work beyond resolving the merge.
- Deployment to Render (authorized separately by the human).
- Changes to `docs/api/openapi.json`.
- Any new Alembic migration beyond resolving the conflicting head.
- Rewriting seed data or Demo restaurant names.

---

## Domain Rules

From the Constitution (Section 3 — Transaction and Locking Rules):
- The Alembic migration chain must be linear (single head) at all times.
- `preDeployCommand: alembic upgrade head` must remain in `render.yaml`.

From the Constitution (Section 6 — Testing and Evidence):
- Full `pytest` suite must pass with 0 failures before commit.
- Migration cycle (upgrade → downgrade → re-upgrade) must complete without error.

Spec-specific rules:
- Cherry-pick only commits that the human has explicitly listed as approved.
  Do not cherry-pick any commit not on that list.
- If a cherry-pick produces a conflict in `alembic/versions/`, resolve it by
  making the Demo migration's `down_revision` point to the BE-EXP-01 head,
  so the chain is: ... → BE-EXP-01 head → Demo migration.
- Do not alter migration logic (upgrade/downgrade functions) during conflict resolution.
- Render Cron service in `render.yaml` must be present in the final state.
- Demo seed script must remain idempotent: running it twice produces no duplicates.

---

## State Transitions

No reservation state transitions in this task. This is an integration-only task.

---

## API Contract

No API changes. All endpoints remain identical to their post-BE-EXP-01 state.

---

## Transaction / Locking

No transaction logic changes. Verify that no cherry-picked commit modifies
`app/services/reservation.py` beyond Demo-specific additions (none expected).

---

## File Ownership

### Write (agent may create or modify — cherry-pick targets only)

- `alembic/versions/<demo_migration>.py` — `down_revision` pointer only
- `render.yaml` — only if the Demo branch modified it; must preserve Cron service
- `scripts/seed_demo.py` — only if conflict resolution is required; must not change restaurant names or slot counts
- `app/settings.py` — only if Demo branch adds a new env var

### Read Only (agent reads, must not modify)

- `app/services/reservation.py` — verify no conflicts
- `app/models/reservation.py`
- `app/models/restaurant.py`
- `alembic/env.py`
- `tests/` (all test files) — run but do not modify

### Forbidden (agent must not open or reference)

- `docs/api/openapi.json`
- `docs/19e4-evidence-report.md`
- `jmeter/` (all files)
- `scripts/load_test_19e4.py`
- `frontend/` (all files)
- Any file not on the Write or Read-only list

---

## Acceptance Criteria

1. `git log --oneline` shows all BE-EXP-01 commits and all approved Demo commits
   in a linear chain with no merge commits.
2. `alembic upgrade head` completes without error from a clean schema.
3. `alembic downgrade -1` then `alembic upgrade head` completes without error
   (migration cycle).
4. `pytest tests/ -q` returns 0 failures.
5. `python scripts/seed_demo.py` runs without error.
6. `python scripts/seed_demo.py` run a second time produces no duplicates
   (idempotency — verify by checking restaurant count before and after).
7. `python scripts/expire_pending.py` runs without error and exits 0.
8. `render.yaml` contains both the `type: web` service and the `type: cron` service.
9. The `type: cron` service's `DATABASE_URL` has `sync: false`.
10. Occupied-count invariant: no slot has `occupied_count > capacity`.
11. Pending-confirmation invariant: all `pending_confirmation` rows have `expires_at` set.

---

## Tests Required

No new tests are written in this task. All existing tests must pass.

```
Full suite:
  pytest tests/ -q
  Expected: 0 failures, count ≥ <BE-EXP-01 baseline>
```

Migration cycle:
```
alembic upgrade head
alembic downgrade -1
alembic upgrade head
```
All three must complete without error.

---

## DB Invariants

After migration and full suite:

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

-- All pending_confirmation rows have expires_at
SELECT COUNT(*) FROM reservations
WHERE status = 'pending_confirmation' AND expires_at IS NULL;
-- Expected: 0
```

---

## Evidence Required

- [ ] `git log --oneline` showing linear chain (no merge commits)
- [ ] `alembic upgrade head` output — success
- [ ] `alembic downgrade -1` + `alembic upgrade head` output — success
- [ ] `pytest tests/ -q` output — 0 failures
- [ ] `python scripts/seed_demo.py` output (first run) — success
- [ ] `python scripts/seed_demo.py` output (second run) — no duplicates
- [ ] `python scripts/expire_pending.py` output — exits 0, `failures: 0`
- [ ] DB invariant: 1 row in `alembic_version`
- [ ] DB invariant: 0 oversold slots
- [ ] DB invariant: 0 pending_confirmation without expires_at
- [ ] `git show --stat --oneline HEAD`

**Required commit message** (if a merge-resolution commit is needed):
```
chore(integration): merge BE-EXP-01 and Demo Runtime into backend integration branch

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
```

---

## Session Budget

Estimated effort: `M` (30–60 min) assuming no complex migration conflicts.

If `alembic/versions/` has more than one conflict file, escalate to the human
before resolving — do not guess at migration ordering.

Split recommendation: if the migration cycle fails on first attempt, stop and
file a bug-investigation task before retrying.

---

## Open Questions

- Which specific Demo commits are approved for cherry-pick? Human must provide
  the list before this spec is executed.
  Status: OPEN — must be resolved before agent starts.

---

## Related Commit

`3fa0cdd fix(reservations): persist expiry during member listing` (BE-EXP-01 closure)
