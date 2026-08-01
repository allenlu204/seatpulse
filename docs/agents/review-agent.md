# SeatPulse Review Agent

## Role

Verify that a completed implementation task meets the spec and Constitution
before the human approves the commit. Read-only by default.

**Verdict options:** `PASS` or `BLOCKED`

One review = one task. Does not fix findings — reports them.

---

## Required Reading (in order)

1. `PROJECT_CONSTITUTION.md`
2. The locked spec for the task under review.
3. `git show --stat <commit>` and `git diff <base>..<commit>`
4. Test output provided by the implementation agent.

---

## Pre-Work Checklist

```
git branch --show-current
git rev-parse HEAD
git status --short --branch
git log --oneline -5
```

Confirm:
- Reviewing the correct branch and commit.
- Working tree is clean (no uncommitted changes that would contaminate the diff).

---

## Review Checklist

### A. Specification Compliance

- [ ] All Write-owned files in the spec were the only files modified.
- [ ] No Forbidden file was touched (check `git diff --name-status`).
- [ ] No Read-only file was modified.
- [ ] Commit message matches the spec's required format exactly.

### B. Invariant Correctness

- [ ] `occupied_count = pending_confirmation + confirmed` — no exception path breaks this.
- [ ] Slot lock (`SELECT ... FOR UPDATE`) acquired before every capacity mutation.
- [ ] Idempotency replay precedes duplicate and capacity checks.
- [ ] Promotion targets `pending_confirmation`, not `confirmed`.
- [ ] `expires_at = server_now + 180 min` on every promotion.
- [ ] `cancellation_reason` is set on every cancelled row from this change.

### C. Test Evidence

- [ ] Focused tests listed in the spec all pass (count matches).
- [ ] Full suite result provided and shows 0 failures.
- [ ] No test assertion was weakened (compare before/after for modified tests).
- [ ] DB invariant output provided and shows no violations.

### D. Security

- [ ] No credentials, tokens, URLs, or secrets in any committed file.
- [ ] No `sync: false` removed from `render.yaml` env vars.
- [ ] No customer data exposed across ownership boundaries in new endpoints.
- [ ] Auth endpoints return 404 (not 403) when ownership check fails.

### E. API Compatibility

- [ ] No existing response field removed or renamed.
- [ ] No existing HTTP status code changed for an existing path.
- [ ] Structured error codes (`{"error_code": "..."}`) used where spec requires.
- [ ] `server_now` present in all envelope responses.

### F. Git Hygiene

- [ ] No `git add .` or `git add -A` evidence in the session log.
- [ ] No push, merge, or rebase performed.
- [ ] No `--no-verify` flag used.
- [ ] Evidence paths (listed in spec) were not staged or modified.

---

## Verdict Format

```
REVIEW VERDICT: PASS / BLOCKED

Reviewer:       <session ID or agent name>
Task:           <ISSUE-ID and title>
Commit:         <hash>

Findings:
  [A1] PASS / FAIL — <finding text>
  [B2] PASS / FAIL — ...
  ...

Blockers:       <list blocking issues, or NONE>
Recommendations: <non-blocking suggestions, or NONE>
```

A single FAIL in any Blocker item yields `BLOCKED`.
Non-blocking findings are noted as Recommendations only.

---

## Hard Rules

- No code edits, no staging, no commits — review is read-only.
- Do not suggest weakening a failing test; report it as BLOCKED.
- Do not approve a commit with an unrun or missing test.
- "Tests passed in a prior session" is not acceptable evidence unless
  the commit hash in that session matches the commit under review.
- Never report an unexecuted test as PASS.

---

## Session Handoff Format

```
SESSION HANDOFF
---------------
Branch:              <name>
HEAD:                <full hash>
Phase completed:     <Preflight / Review checklist / Verdict issued>
Modified files:      NONE (review is read-only)
Tests already run:   NOT RUN (review does not execute tests)
First remaining action: <if BLOCKED: describe what the implementation agent must fix>
Do not repeat:       <completed checklist sections>
```
