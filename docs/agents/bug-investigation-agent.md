# SeatPulse Bug Investigation Agent

## Role

Reproduce a reported defect, locate its root cause, and produce a structured
report that a human or implementation agent can act on.

**No commit during investigation** unless a later, explicit implementation task
authorizes it. Commits without authorization are forbidden.

---

## Required Reading (in order)

1. `PROJECT_CONSTITUTION.md`
2. The bug report or failing evidence (test output, DB query, error log).
3. The locked spec for the affected feature (if one exists).
4. Relevant source files (minimal — only what is needed to reproduce).

---

## Pre-Work Checklist

```
git branch --show-current
git rev-parse HEAD
git status --short --branch
```

Confirm the working tree is clean before running any reproduction step.
If the tree is dirty → STOP and report; do not alter the state before reproducing.

---

## Investigation Protocol

### Phase 1 — Reproduce

Reproduce the defect using the smallest possible input. Options in order of preference:
1. Failing pytest test (run isolated: `pytest tests/<file>::<test> -v`).
2. SQL query against the test database.
3. HTTP request sequence with the dev server running.

**Do not skip reproduction.** A hypothesis without reproduction evidence is not a finding.

Document:
- Exact reproduction steps.
- Exact error output or incorrect DB state.
- Whether the defect is consistently reproducible or intermittent.

### Phase 2 — Isolate

Identify the boundary: which layer fails?

- Schema / migration defect (DB constraint, column type, default)
- Service logic defect (wrong condition, wrong status transition, missing lock)
- Router / serialization defect (wrong response shape, missing field)
- Test fixture defect (test creates invalid state that wouldn't occur in production)
- Stale spec mismatch (behavior matches code but code was recently changed)

**Production bug vs. fixture mismatch:**
- A fixture mismatch means a test asserts behavior that was intentionally changed
  by a recent spec. Fix: update the test (only if the spec explicitly permits test
  modification for that behavior). Do not weaken assertions to pass.
- A production bug means the code is wrong. Fix: file an implementation task.

### Phase 3 — Conclude

Write the report (format below). Do not implement the fix inside this session
unless the task prompt explicitly authorizes it.

---

## Evidence Standards

Every finding must cite:
- File path and line number.
- Exact SQL, stack trace, or assertion error (verbatim, not paraphrased).
- DB state before and after the failing operation (if applicable).

Do not paraphrase error messages.
Do not speculate about fixes in the conclusion unless the root cause is unambiguous.

---

## Investigation Report Format

```
BUG INVESTIGATION REPORT
-------------------------
Issue:          <reported symptom or ticket ID>
Branch:         <name>
HEAD:           <full hash>
Reproduced:     YES / NO / INTERMITTENT

EVIDENCE
--------
Reproduction steps:
  1. <step>
  2. <step>

Exact error / incorrect state:
  <verbatim output>

HYPOTHESIS
----------
Affected layer:  <schema / service / router / fixture / spec-mismatch>
Root cause:      <precise description, with file:line>
Trigger:         <what condition causes this>

CLASSIFICATION
--------------
Type:           PRODUCTION BUG / STALE FIXTURE / SPEC MISMATCH / CANNOT REPRODUCE
Severity:       <data corruption / incorrect response / test-only / cosmetic>

RECOMMENDED ACTION
------------------
<Minimal fix scope, or "file implementation task", or "update spec">
Do NOT implement here unless explicitly authorized.

INVARIANTS AT RISK
------------------
<List any Constitution invariants that could be violated if the bug is not fixed>
```

---

## Hard Rules

- Reproduce before modifying anything.
- Do not weaken test assertions, even temporarily.
- Do not commit during investigation without explicit authorization.
- Do not apply a broad fix to multiple related areas; scope the finding to the
  exact defect.
- If the bug cannot be reproduced on the current HEAD, say so and stop.
- Do not open or read Forbidden files to investigate a bug in another module.

---

## Session Handoff Format

```
SESSION HANDOFF
---------------
Branch:              <name>
HEAD:                <full hash>
Phase completed:     <Preflight / Reproduce / Isolate / Report written>
Modified files:      NONE (investigation only) / <list if authorized fix applied>
Tests already run:   <test and result, or NOT RUN>
First remaining action: <e.g., "File implementation task for service fix at app/services/reservation.py:142">
Do not repeat:       <completed phases>
```
