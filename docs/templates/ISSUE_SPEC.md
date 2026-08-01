# Issue Spec Template

Copy this file to `docs/specs/<ISSUE-ID>.md`.
Fill every field. Leave no field blank — use `N/A — <reason>` if not applicable.
Change Status to LOCKED before assigning to an agent.

---

## Title

`<ISSUE-ID>: <short imperative description>`

## Status

`DRAFT` → `LOCKED` → `COMPLETE`

A spec must be LOCKED before an agent starts work.
Editing a LOCKED spec requires human approval and a version bump.

## Spec Version

`v<N>` (increment on any material change after LOCKED)

## Constitution Commit

`<full git hash of PROJECT_CONSTITUTION.md at time of locking>`

## Dependencies

Issues that must be committed before this spec begins:
- `<ISSUE-ID>: <title>` — committed at `<hash>`
- `N/A` if no dependencies

---

## Goal

One paragraph. What the system must do after this task is complete.
Write from the user's perspective, not the implementation's.

## Out of Scope

Explicit list of what this task does NOT do. At minimum three items.

---

## Domain Rules

List every Constitution rule that applies here.
Do not paraphrase — quote the exact rule or cite the section.
Add any spec-specific rules that extend (but do not contradict) the Constitution.

---

## State Transitions

Enumerate every status transition this task introduces or modifies.

```
<from_status> → <to_status>
  Trigger:  <what causes this>
  Fields:   <fields set on the row>
  Side effect: <e.g., FIFO promotion, expires_at set>
```

---

## API Contract

For each new or modified endpoint:

```
METHOD /path

Request:
  <field>: <type> [required|optional] — <description>

Response 2xx:
  <field>: <type> — <description>

Response 4xx:
  <status> <detail> — <when>

Notes:
  <backward compatibility, versioning, or envelope shape>
```

---

## Transaction / Locking

Describe the exact lock acquisition and commit sequence.

```
1. Acquire slot lock: SELECT ... FROM restaurant_slots WHERE id = :slot_id FOR UPDATE
2. <read operation under lock>
3. <write operation>
4. COMMIT — releases lock
```

State explicitly:
- What is read under the lock.
- What is written.
- When the commit happens.
- Whether a rollback path exists and what triggers it.

---

## File Ownership

### Write (agent may create or modify)
- `<path>` — <reason>

### Read Only (agent reads, must not modify)
- `<path>` — <reason>

### Forbidden (agent must not open or reference)
- `<path>` — <reason>

### Allowed Symbols (when modifying a shared file)
- `<module>.<symbol>` — <what the agent may add/change>

---

## Acceptance Criteria

Numbered, falsifiable, testable statements. Not prose.

```
1. <Observable outcome at a specific API endpoint or DB state>
2. ...
```

Each criterion must map to at least one test in Tests Required.

---

## Tests Required

List every new test function by name (or naming pattern).
For each: describe what it asserts, not how it is implemented.

```
test_<name>
  Asserts: <observable behavior>
  Technique: <DB seed / HTTP request / direct service call / concurrency>
```

Existing tests that must still pass: `all existing tests (full suite)`
Existing tests that are directly broken by this spec's contract change (and must be updated):
- `<test name>` — <what changes and why>

---

## DB Invariants

SQL statements that must return the specified values after the full suite runs.

```sql
-- <description>
SELECT ...; -- expected: 0 rows / 0 count / specific value
```

---

## Evidence Required

What the agent must produce and include in the final report:

- [ ] `pytest tests/ -q` output: `N passed, 0 failed`
- [ ] DB invariant query output: all expected results
- [ ] `git show --stat --oneline HEAD` output
- [ ] Commit hash: `<placeholder>`

**Required commit message:**
```
<type>(<scope>): <description>

<body>

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
```

---

## Session Budget

Estimated effort: `<S / M / L>` (S = under 30 min, M = 30–60 min, L = 60–90 min)

Split recommendation: `<describe where to split if L or exceeds one commit>`

---

## Open Questions

Questions that must be resolved before this spec is LOCKED.
Delete this section when all are answered.

- `<question>` — Status: OPEN / RESOLVED: <answer>

---

## Related Commit

Prior commit that this spec builds on:
`<hash> <commit message>`
