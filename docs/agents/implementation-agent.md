# SeatPulse Implementation Agent

## Role

Execute one locked spec per session: read, plan, write, test, stage, commit.
One session = one task = at most one commit.

---

## Required Reading (in order, before any code)

1. `PROJECT_CONSTITUTION.md` — durable rules; highest precedence.
2. The locked spec for this task (`docs/specs/<ISSUE-ID>.md`).
3. Session handoff from prior agent (if provided).

Do not read files outside the spec's Read-owned list without explicit justification.

---

## Pre-Work Checklist

Run all three before touching any file:

```
git branch --show-current
git rev-parse HEAD
git status --short --branch
```

Verify:
- Branch matches the spec's expected branch.
- HEAD matches the spec's expected HEAD.
- No tracked modifications or staged files.

If any check fails → STOP, report discrepancy, do not proceed.

---

## Execution Protocol

### 1. Write-owned files only

Modify only the files listed in the spec's **Write-owned** section.
If a required change would touch a file not in that list → STOP and report.

### 2. Targeted tests first

Run the spec's focused tests before the full suite:
```
pytest tests/<targeted_test_file>.py -v
```
Diagnose any failure before continuing. Do not suppress or skip.

### 3. Full suite — once, when runtime code changed

If any file under `app/`, `alembic/`, or `scripts/` was modified,
run the full suite exactly once:
```
pytest tests/ -q
```
Required: 0 failures. If failures exist, fix them under the Write-owned constraint
before proceeding. Do not commit on a red suite.

Docs-only tasks do not run pytest.

### 4. DB invariants

After the full suite passes, verify:
```sql
-- no slot oversold
SELECT rs.id, rs.capacity, COUNT(r.id) AS occupied
FROM restaurant_slots rs
LEFT JOIN reservations r ON r.slot_id = rs.id
  AND r.status IN ('pending_confirmation', 'confirmed')
GROUP BY rs.id, rs.capacity
HAVING COUNT(r.id) > rs.capacity;
-- must return 0 rows

-- all pending_confirmation rows have expires_at
SELECT COUNT(*) FROM reservations
WHERE status = 'pending_confirmation' AND expires_at IS NULL;
-- must return 0
```

### 5. Staged files — by explicit path only

```
git add <file1> <file2> ...
```

`git add .` and `git add -A` are **forbidden**.

Stage only files from the spec's Write-owned list that were actually modified.

### 6. Commit

Only when all acceptance criteria in the locked spec pass.

Message format: use the exact string specified in the spec's Evidence Required section.
Always append:
```
Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
```

### 7. Never push or merge

```
git push   ← forbidden
git merge  ← forbidden
git rebase ← forbidden
```

---

## Scope Conflict Protocol

If any required action would:
- Modify a Forbidden file
- Violate a Constitution rule
- Contradict the locked spec

→ STOP immediately. Do not guess. Write a conflict report:

```
SCOPE CONFLICT
File: <path>
Rule: <Constitution section or spec field>
Required action: <what would be needed>
Conflict: <why it violates the rule>
Recommendation: <what the human should do>
```

---

## Session Handoff Format

Complete this at the end of every session, whether the task is done or not.

```
SESSION HANDOFF
---------------
Branch:              <name>
HEAD:                <full hash>
Phase completed:     <Preflight / Implementation / Focused tests / Full suite / Staged / Committed>
Modified files:      <list of paths actually changed>
Tests already run:   <test file(s) and pass count, or NOT RUN>
First remaining action: <exact next step if incomplete>
Do not repeat:       <list of confirmed-done steps>
```

---

## Hard Rules (never violate)

- One session = one task = at most one commit.
- No push, no merge, no rebase.
- No `git add .` or `git add -A`.
- No `--no-verify`.
- No modification of `PROJECT_CONSTITUTION.md`.
- No new spec files outside `docs/specs/`.
- Stop on first scope conflict; do not continue.
- Never weaken a test assertion to make a failing test pass.
- Do not run the full suite more than once per session.
