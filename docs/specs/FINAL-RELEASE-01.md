# FINAL-RELEASE-01: Release Candidate Assembly

## Status

`LOCKED`

## Spec Version

`v1`

## Constitution Commit

See `PROJECT_CONSTITUTION.md` (canonical commit `ca0d7f4`).

## Dependencies

All three of the following must be accepted before this spec begins:

- FINAL-BE-DEMO-02: Backend/Demo integration — accepted HEAD hash recorded in
  FINAL_EVIDENCE_INDEX.md.
- FE-UI-02: Frontend visual/responsive/Playwright evidence — accepted HEAD hash
  recorded in FINAL_EVIDENCE_INDEX.md.
- PORTFOLIO-EVIDENCE-01: README, demo script, demo deck, evidence index —
  accepted HEAD hash recorded in FINAL_EVIDENCE_INDEX.md.

The agent must verify all three dependency hashes via `git rev-parse <hash>^{commit}`
before starting assembly.

---

## Goal

Assemble the accepted Backend/Demo integration, the final Frontend snapshot, and
the portfolio documentation into one release candidate branch. After this task
the release branch is ready for human review, final approval, and deployment
to Render. The agent does not push or deploy — the human holds that gate.

---

## Out of Scope

- Pushing or deploying to Render (human-authorized gate — see Human Deployment Gate).
- Any new product features.
- Any new API endpoints or schema changes.
- Any new Alembic migrations.
- Modifying seed data or Demo restaurant names.
- Any change to the reservation core transaction logic.
- Rewriting tests.
- Modifying `docs/api/openapi.json`.
- Post-deployment evidence collection (documented here as placeholders; filled
  after human completes deployment).

---

## Domain Rules

From Constitution Section 3:
- The Alembic migration chain must be linear (single head) at all times.
- `preDeployCommand: alembic upgrade head` must remain in `render.yaml`.

From Constitution Section 7:
- Integration specs are the only permitted cross-domain tasks and must enumerate
  every modified file explicitly.
- Backend specs may not write to `frontend/`; frontend specs may not write to
  `app/`, `alembic/`, or `tests/`. This release integration task is the exception
  that bridges the two domains.

From Constitution Section 8 (git rules):
- `git push` is forbidden for the agent. The human pushes after review.
- `git merge` is forbidden. The integration approach is cherry-pick or direct
  `git checkout <branch> -- frontend/` tree import.
- Stage files by explicit path only.
- One integration commit is the target. A second commit is permitted only if
  conflict resolution requires it and is explicitly documented.

Spec-specific rules:
- Import the exact approved `frontend/` tree from the FE-UI-02 accepted HEAD using
  `git checkout <fe-ui-02-hash> -- frontend/`.
  Do not rewrite, merge, or rebase frontend history.
- Verify that only `frontend/` differs between the release branch and the
  FINAL-BE-DEMO-02 accepted HEAD before committing.
- Preserve the source Frontend branch (`feat/fe-reservation-flow-v2`) separately
  — do not delete or rebase it.
- The portfolio docs committed by PORTFOLIO-EVIDENCE-01 must be cherry-picked
  onto the release branch (or committed directly if the docs commit is already
  reachable from FINAL-BE-DEMO-02).
- The release branch name is `release/seatpulse-demo-v1`.
- The release branch must be created from the FINAL-BE-DEMO-02 accepted HEAD.

---

## State Transitions

No reservation state transitions. Integration-only task.

---

## API Contract

No API changes. All endpoints remain identical to the post-FINAL-BE-DEMO-02 state.

---

## Transaction / Locking

No transaction logic changes.

---

## Human Deployment Gate

The agent completes all steps up to and including the release commit and the
pre-deployment evidence checklist. The agent does not push.

Human steps (not agent steps):
1. Review `git diff FINAL-BE-DEMO-02-HEAD release/seatpulse-demo-v1` — verify
   only `frontend/` and docs changed.
2. Push the release branch to origin: `git push origin release/seatpulse-demo-v1`.
3. Trigger or approve Render deployment (manual deploy or auto-deploy from branch).
4. Collect post-deployment evidence (see Post-Deployment Evidence section).
5. Fill deployment placeholders in `docs/evidence/FINAL_EVIDENCE_INDEX.md`.

---

## Integration Approach

```
Step 1: Create release branch from FINAL-BE-DEMO-02 accepted HEAD.
  git checkout -b release/seatpulse-demo-v1 <final-be-demo-02-hash>

Step 2: Import FE-UI-02 frontend tree.
  git checkout <fe-ui-02-hash> -- frontend/
  git diff --stat HEAD -- frontend/   (verify only frontend/ changed)

Step 3: Cherry-pick PORTFOLIO-EVIDENCE-01 docs commit if not already reachable.
  git cherry-pick <portfolio-evidence-01-hash>

Step 4: Verify release diff.
  git diff <final-be-demo-02-hash> HEAD --name-only
  (Expected: only frontend/ and docs/ files differ)

Step 5: Run pre-deployment evidence checks (see Acceptance Criteria).

Step 6: Stage and commit.
  git add frontend/ docs/demo/ docs/evidence/ README.md
  git commit -m "chore(release): assemble release candidate seatpulse-demo-v1 ..."

Step 7: Stop. Do not push.
```

If Step 2 produces unexpected diffs outside `frontend/` (e.g., lock file conflicts
or node_modules), stop and report before proceeding. Do not commit files outside
the explicit stage list.

---

## File Ownership

### Write (agent may create or modify — assembly only)

- `frontend/` — entire tree from FE-UI-02 accepted HEAD (via `git checkout <hash> -- frontend/`)
- `docs/demo/` — from PORTFOLIO-EVIDENCE-01 (cherry-pick or already reachable)
- `docs/evidence/FINAL_EVIDENCE_INDEX.md` — from PORTFOLIO-EVIDENCE-01; deployment
  placeholders remain `[PENDING]` until human completes deployment
- `README.md` — from PORTFOLIO-EVIDENCE-01

### Read Only (agent reads, must not modify)

- `app/` — verify no cross-domain diff
- `alembic/` — verify single head unchanged
- `tests/` — run but do not modify
- `render.yaml` — verify Cron retained
- `scripts/seed_demo.py` — verify unchanged
- `docs/specs/` — all specs (read for accuracy checks)

### Forbidden (agent must not open or reference)

- `docs/api/openapi.json`
- `docs/19e4-evidence-report.md`
- `jmeter/` (all files)
- `scripts/load_test_19e4.py`

### Allowed Symbols

N/A — assembly task; no source-level symbol changes.

---

## Pre-Deployment Evidence Checklist

The agent must verify and record each item before the release commit:

```
1.  git diff <final-be-demo-02-hash> HEAD --name-only
    Expected: only frontend/ and docs/ paths; 0 app/ or alembic/ files

2.  Single Alembic head:
    SELECT version_num FROM alembic_version;
    Expected: 1 row (same head as FINAL-BE-DEMO-02)

3.  pytest tests/ -q (run against FINAL-BE-DEMO-02 accepted DB — not re-run here
    unless the agent introduced a new test; cite FINAL-BE-DEMO-02 evidence)
    Expected: 0 failures, count ≥ 357

4.  npm run build (in frontend/):
    Expected: success, dist/ produced

5.  Playwright flows (from FE-UI-02 evidence):
    Expected: Flow 1 pass, Flow 2 pass, Flow 3 pass or SKIPPED with reason

6.  seed_demo.py rerun (from FINAL-BE-DEMO-02 evidence):
    Expected: 0 new rows

7.  Occupied invariant (from FINAL-BE-DEMO-02 evidence):
    Expected: 0 oversold slots

8.  Waitlist invariant (from FINAL-BE-DEMO-02 evidence):
    Expected: 0 over-waitlisted slots

9.  render.yaml Cron service:
    Expected: type: cron present, schedule: */5 * * * *

10. Clean working tree after commit:
    git status --short
    Expected: no tracked files with changes
```

Items 3, 6, 7, 8 may cite prior evidence from FINAL-BE-DEMO-02 if no runtime
code has changed between FINAL-BE-DEMO-02 acceptance and this release commit.
The agent must confirm no `app/` or `alembic/` files differ before citing
prior evidence.

---

## Post-Deployment Evidence (human-collected, after push and Render deploy)

The following items must be filled in `docs/evidence/FINAL_EVIDENCE_INDEX.md`
by the human after deployment. The agent records them as `[PENDING]` in the
pre-release commit:

```
[PENDING: deployed commit hash from Render dashboard]
[PENDING: GET /health or GET / — HTTP 200 from production URL]
[PENDING: GET /docs or Swagger UI accessible at production URL]
[PENDING: GET /restaurants — returns 6 restaurants, is_active filter working]
[PENDING: frontend route / accessible from production URL]
[PENDING: reservation pending → confirm → thanks flow completed on production]
[PENDING: waitlist queue_position visible on production member reservations page]
[PENDING: GET /account/reservations waitlisted item shows queue_position from API]
[PENDING: Render Cron execution log — at least one run since deployment]
[PENDING: production SELECT version_num FROM alembic_version — 1 row]
[PENDING: production occupied invariant — 0 oversold slots]
[PENDING: production waitlist invariant — 0 over-waitlisted slots]
[PENDING: confirmation that no secrets appear in any evidence artifact]
```

No secrets — never record JWT tokens, database URLs, Redis URLs, or API keys
in any evidence document. Only record: HTTP response bodies, status codes,
DB query results (not connection strings), and commit hashes.

---

## Acceptance Criteria

```
1.  release/seatpulse-demo-v1 branch created from FINAL-BE-DEMO-02 accepted HEAD.
2.  git diff <final-be-demo-02-hash> HEAD --name-only shows only frontend/ and docs/ paths.
3.  No app/, alembic/, tests/, scripts/, render.yaml, or Dockerfile files differ.
4.  npm run build in frontend/ completes without error.
5.  Playwright Flow 1 and Flow 2 pass (cite FE-UI-02 evidence).
6.  Single Alembic head confirmed (1 row in alembic_version).
7.  render.yaml Cron service present (schedule: */5 * * * *).
8.  Pre-deployment evidence checklist all items resolved or cited.
9.  docs/evidence/FINAL_EVIDENCE_INDEX.md deployment section uses [PENDING] placeholders.
10. No secrets in any evidence artifact committed to the release branch.
11. git show --stat --oneline HEAD — only frontend/ and docs/ files.
12. git status --short — clean working tree after commit.
13. Agent has NOT pushed to remote (human gate not bypassed).
```

---

## Tests Required

No new tests. Cite FINAL-BE-DEMO-02 backend evidence and FE-UI-02 Playwright evidence.

```
Backend tests: NOT RE-RUN — cite FINAL-BE-DEMO-02 pytest evidence (0 failures, ≥357)
Frontend tests: NOT APPLICABLE — cite FE-UI-02 npm run build and Playwright evidence
```

---

## DB Invariants

All backend invariants come from FINAL-BE-DEMO-02 evidence. Cite them; do not re-run
unless `app/` or `alembic/` files have changed (they must not have).

```sql
-- Single Alembic head (verify on release DB)
SELECT version_num FROM alembic_version;
-- Expected: 1 row (same as FINAL-BE-DEMO-02)
```

---

## Evidence Required

- [ ] `git log --oneline -5` — release branch tip shows correct assembly
- [ ] `git diff <final-be-demo-02-hash> HEAD --name-only` — only frontend/ and docs/
- [ ] `npm run build` output (or cite FE-UI-02 evidence)
- [ ] Playwright Flow 1 and Flow 2 result (cite FE-UI-02 evidence)
- [ ] Single Alembic head confirmed
- [ ] render.yaml Cron service confirmed
- [ ] `git show --stat --oneline HEAD`
- [ ] `git status --short --branch` — clean working tree
- [ ] FINAL_EVIDENCE_INDEX.md deployment section contains [PENDING] placeholders
- [ ] Confirmation that no secrets are in any evidence artifact

**Required commit message:**
```
chore(release): assemble release candidate seatpulse-demo-v1

Frontend from feat/fe-reservation-flow-v2 <fe-ui-02-hash>.
Backend from int/be-demo integration <final-be-demo-02-hash>.
Portfolio docs from docs commit <portfolio-evidence-01-hash>.
No runtime code changes. Pre-deployment checklist complete.

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
```

(Fill in the three hash placeholders with actual accepted hashes before committing.)

---

## Session Budget

Estimated effort: `M` (30–60 min)

The assembly steps (branch creation, `git checkout <hash> -- frontend/`, cherry-pick,
diff verification, build, pre-deployment checklist) are mechanical. Complexity
arises only if unexpected diffs appear outside `frontend/` — stop and report if so.

Split recommendation: not expected to require splitting. If `npm run build` fails
after frontend import, stop and escalate to FE-UI-02 with the error before retrying.

---

## Open Questions

None — spec is LOCKED. Deployment evidence items are `[PENDING]` by design.

---

## Related Commit

`77de276 feat(demo): add six-restaurant seed data` (FINAL-BE-DEMO-02 base)
`b289e38 feat(frontend): add waitlist page and ready-to-confirm presentation` (FE-UI-02 base)
`b95d21a feat(reservations): expose trusted FIFO queue_position for waitlisted rows`
