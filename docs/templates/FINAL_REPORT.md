# Final Report Template

Target length: 40–60 lines unless BLOCKED.
Use evidence (hashes, counts, SQL output), not narrative.
Never report an unexecuted test as PASS.

---

## 1. Identity

```
Agent:     implementation-agent / review-agent / bug-investigation-agent
Task:      <ISSUE-ID>: <title>
Branch:    <name>
Starting HEAD: <full hash>
```

---

## 2. Result

```
COMPLETE / BLOCKED / PARTIAL
```

If BLOCKED, describe the blocker in one sentence and skip to Section 8.

---

## 3. Scope

Files changed (from `git diff --name-status HEAD~1`):

```
M  <path>
A  <path>
...
```

Files explicitly NOT changed (confirm evidence paths are clean):

```
<evidence path 1>  — NOT STAGED
<evidence path 2>  — NOT STAGED
```

---

## 4. Acceptance Criteria

One line per criterion. Use PASS / FAIL / NOT APPLICABLE — reason.
Never use NOT APPLICABLE to skip a criterion that should apply.

```
[1] PASS / FAIL — <criterion text>
[2] PASS / FAIL — ...
```

---

## 5. Verification

### Test Results

```
pytest tests/ -q
Result: <N> passed, 0 failed   ← copy exact output
```

If a focused test was run separately:
```
pytest tests/<file>.py -k <pattern> -v
Result: <N> passed
```

If not run (docs-only task):
```
Tests: NOT EXECUTED — docs-only task, no runtime code changed
```

### DB Invariants

For each invariant query, paste exact output:

```sql
-- <description>
<query>
-- Result: <actual output>
```

If not run:
```
DB invariants: NOT EXECUTED — <reason>
```

---

## 6. Review

```
Review: NOT REQUIRED — self-review / PASS — reviewed by <agent> / BLOCKED — see findings
```

---

## 7. Git Evidence

```
git show --stat --oneline HEAD:
<paste output>

git status --short --branch:
<paste output>
```

Commit hash: `<full hash>`
Commit message first line: `<text>`

---

## 8. Session Handoff

```
SESSION HANDOFF
---------------
Branch:              <name>
HEAD:                <full hash>
Phase completed:     <phase>
Modified files:      <list or NONE>
Tests already run:   <file(s) and result, or NOT RUN>
First remaining action: <next step if incomplete, or DONE>
Do not repeat:       <completed steps>
```

---

## Allowed Placeholders

- `NOT APPLICABLE — <reason>` for criteria that genuinely do not apply.
- `NOT EXECUTED — <reason>` for tests that were not run due to a documented constraint.

## Forbidden Placeholders

- Do not write `PASS` for any test that was not actually executed.
- Do not write `N/A` without a reason.
- Do not omit Section 7 (Git Evidence) for any task that produced a commit.
