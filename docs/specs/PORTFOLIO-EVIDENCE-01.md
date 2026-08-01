# PORTFOLIO-EVIDENCE-01: Final Portfolio Documentation

## Status

`LOCKED`

## Spec Version

`v1`

## Constitution Commit

See `PROJECT_CONSTITUTION.md` (canonical commit `ca0d7f4`).

## Dependencies

- FINAL-BE-DEMO-02: Backend/Demo integration — must be accepted with all
  DB invariants passing before evidence commit hashes can be recorded.
- FE-UI-02: Frontend visual/responsive/Playwright evidence — must be accepted
  before Playwright results and build evidence can be cited.
- All prior specs listed below must be committed and passing:
  - BE-EXP-01 (`e207557`) — expiration
  - BE-WAIT-02 (`105f728`) — waitlist capacity and FIFO
  - BE-WAIT-03 (`b95d21a`) — trusted queue position
  - INT-BE-DEMO-01 (`77de276`) — Backend + Demo integration
  - FE-MEMBER-01B (`b289e38`) — waitlist UI

---

## Goal

Produce the final portfolio documentation for SeatPulse using only verified
repository evidence. A recruiter, hiring manager, or senior engineer should be
able to read the README, skim the demo script, and immediately understand what
the system does, why it is correct, and how to run it — without requiring any
context from conversation history.

---

## Out of Scope

- Runtime code changes of any kind.
- Frontend changes (covered by FE-UI-02).
- Backend changes (covered by FINAL-BE-DEMO-02).
- Claims about features that have not been implemented.
- Claims about production deployment before it is verified.
- Claims about zero-downtime guarantees.
- References to hooks, MCP, subagents, or Claude Code plugins.
- AI correctness guarantees ("Claude guarantees no bugs").
- JMeter result claims not backed by the existing `docs/19e4-evidence-report.md`.

---

## Domain Rules

From Constitution Section 6 (evidence hierarchy):
- Evidence must be actual output from verified runs — not narrative or estimates.
- Commit hashes must be real hashes from this repository.
- Test counts must be actual `pytest` output totals.
- DB invariant results must be actual SQL output.

From Constitution Section 7 (file ownership):
- This task may not write to `app/`, `alembic/`, `tests/`, `frontend/`,
  `scripts/`, `render.yaml`, `docker-compose.yml`, or `Dockerfile`.
- This task may write to `README.md`, `docs/demo/`, and `docs/evidence/`.
- `docs/api/openapi.json` is forbidden — do not reference its internal structure.
- `docs/19e4-evidence-report.md` is an evidence path — do not modify it.

Spec-specific rules:
- All commit hashes in deliverables must be verified by `git rev-parse <hash>^{commit}`.
- Test counts cited must be the actual counts from the accepted FINAL-BE-DEMO-02
  `pytest` run — do not estimate.
- Screenshot file paths in FINAL_EVIDENCE_INDEX.md must point to real files that
  exist after FE-UI-02 is accepted.
- Pending placeholders (deployment hash, production DB invariant results) must be
  clearly marked as `[PENDING: <description>]` — do not fabricate values.

---

## State Transitions

Not applicable — documentation task; no reservation state changes.

---

## API Contract

Not applicable — no endpoint changes.

---

## Transaction / Locking

Not applicable — no database writes.

---

## File Ownership

### Write (agent may create or modify)

- `README.md` — full rewrite; must cover all sections listed in Required README Sections
- `docs/demo/SEATPULSE_DEMO_SCRIPT.md` — new file; step-by-step demo walkthrough
- `docs/demo/SEATPULSE_DEMO_DECK.md` — new file; slide-outline form for presentation
- `docs/evidence/FINAL_EVIDENCE_INDEX.md` — new file; master evidence index

### Read Only (agent reads, must not modify)

- All files in `app/`, `alembic/`, `tests/`, `scripts/` — for accuracy of citations
- `docs/specs/` (all specs) — for architecture description accuracy
- `docs/19e4-evidence-report.md` — for JMeter reference
- `docs/agents/implementation-agent.md` — for Claude Code collaboration section
- `render.yaml` — for Cron and deployment section accuracy
- `frontend/src/` — for frontend feature description accuracy
- `frontend/package.json` — for tech-stack section

### Forbidden (agent must not open or reference)

- `docs/api/openapi.json` — internal structure must not be cited
- `jmeter/` (all files)
- `scripts/load_test_19e4.py`
- `docs/report-source/`, `docs/report-source.zip`
- Any file under `docs/references/wix-home/`
- Any file under `ppt/`

---

## Required README Sections

The updated `README.md` must contain all of the following sections in order:

1. **Project Purpose** — one paragraph; what SeatPulse demonstrates and why.
2. **Architecture** — layers, tech stack, deployment topology; include a Mermaid
   architecture diagram (simple box-and-arrow, no K8s or queue symbols).
3. **Reservation Lifecycle** — all four statuses with allowed transitions; include
   a Mermaid state diagram.
4. **Transaction and Row-Lock Strategy** — slot-level `SELECT ... FOR UPDATE`,
   idempotency key triple-check, one bounded transaction per slot.
5. **Occupied-Capacity Invariant** — formula, why `waitlisted` does not count,
   how it is verified.
6. **Idempotency Precedence** — the four-step order from the Constitution.
7. **Waitlist FIFO and Queue Position** — promotion order, `queue_position`
   computed-not-stored, `expires_at = now + 180 min` on promotion.
8. **Expiration and Render Cron** — `*/5 * * * *`, `expire_pending.py`,
   request-driven expiry on GET lookup.
9. **Six-Restaurant Demo Seed** — what `seed_demo.py` produces, idempotency,
   `is_active` filtering.
10. **Testing Strategy** — three tiers (unit/integration/concurrency),
    total test count (actual from FINAL-BE-DEMO-02 evidence), key focused files.
11. **Claude Code Collaboration Boundary** — what was human-designed vs.
    what Claude Code implemented; cite `PROJECT_CONSTITUTION.md` and
    `docs/agents/implementation-agent.md`.
12. **Local Setup** — prerequisites, `docker-compose up`, `alembic upgrade head`,
    `seed_demo.py`, `uvicorn`, and frontend `npm run dev`.
13. **Demo Flow** — numbered steps a live demo observer would follow;
    reference `docs/demo/SEATPULSE_DEMO_SCRIPT.md`.
14. **Known Limitations** — at minimum: no real-time push for queue position updates,
    no email/SMS, no admin mutation endpoints, no OAuth2 social login,
    JMeter evidence on Neon free-tier hardware only.

The README must not contain:
- Raw SQL schema dumps.
- Internal commit hashes for every trivial change.
- Narrative about Claude Code conversation history.
- Claims about features not yet shipped.

---

## Required Demo Deliverables

### docs/demo/SEATPULSE_DEMO_SCRIPT.md

A numbered, step-by-step walkthrough a human presenter can follow live.
Sections:
1. Setup check (seed data present, Cron active, backend healthy).
2. Guest reservation → pending → confirm → Thanks.
3. Member registration + login → reservation list.
4. Member waitlist → queue position display.
5. Promotion demonstration (cancel occupying seat → refresh → Ready to Confirm).
6. Expiration demonstration (if a controlled expired reservation exists).
7. Six-restaurant browsing (is_active filter in action).

Each step must specify: which URL to navigate to, what action to take, what to
observe, and what the expected DB state is.

### docs/demo/SEATPULSE_DEMO_DECK.md

A text-based slide outline (Markdown H2 = slide title, bullet points = talking
points). Sections:
- Project overview (1 slide)
- Architecture diagram (1 slide — embed Mermaid or reference README)
- Reservation lifecycle (1 slide)
- Transaction safety highlights (2 slides)
- Live demo flow (2–3 slides)
- Testing evidence (1 slide)
- Known limitations and next steps (1 slide)

Talking-point bullets must be factual and cite actual evidence (test counts,
commit hashes, invariant query results).

### docs/evidence/FINAL_EVIDENCE_INDEX.md

A master index with the following sections:

**Backend Evidence:**
- Key commit hashes (BE-EXP-01, BE-WAIT-02, BE-WAIT-03, INT-BE-DEMO-01, FINAL-BE-DEMO-02)
- Targeted test file names and final test counts per file
- Full suite: `pytest tests/ -q` — total count, 0 failures
- Migration cycle: upgrade → downgrade → re-upgrade — result
- DB invariants: occupied, waitlist, pending-expiry, queue_position column, Alembic head — results
- Seed first run and second run — results
- `expire_pending.py` — result

**Frontend Evidence:**
- `npm run build` — result
- Playwright: Flow 1 result, Flow 2 result, Flow 3 result or SKIPPED reason
- Screenshot list: file paths for each required visual state

**Deployment Evidence (placeholders — fill after FINAL-RELEASE-01 is accepted):**
- `[PENDING: deployed commit hash]`
- `[PENDING: Render backend health URL response]`
- `[PENDING: Swagger/OpenAPI URL accessible]`
- `[PENDING: production DB invariants]`
- `[PENDING: Cron execution log entry]`

Pending placeholders are required — they signal what remains to be filled, not
what should be fabricated.

---

## Acceptance Criteria

```
1.  README.md contains all 14 required sections in order.
2.  README.md contains a Mermaid architecture diagram.
3.  README.md contains a Mermaid reservation lifecycle state diagram.
4.  README.md cites actual test counts from FINAL-BE-DEMO-02 evidence (not estimates).
5.  README.md Claude Code section references PROJECT_CONSTITUTION.md.
6.  README.md Known Limitations lists at minimum the four specified items.
7.  README.md contains no claims about production deployment before it is verified.
8.  README.md contains no references to hooks, MCP, subagents, or Claude plugins.
9.  docs/demo/SEATPULSE_DEMO_SCRIPT.md exists with all seven sections.
10. docs/demo/SEATPULSE_DEMO_DECK.md exists with all required slides.
11. docs/evidence/FINAL_EVIDENCE_INDEX.md exists with all required sections.
12. FINAL_EVIDENCE_INDEX.md deployment section uses [PENDING: ...] placeholders.
13. All commit hashes cited in deliverables are verifiable via git rev-parse.
14. No evidence claims are fabricated (test counts, DB results, screenshot paths).
15. Working tree is clean after commit (no staged or unstaged changes to tracked files).
```

---

## Tests Required

No test code changes.

```
Tests: NOT APPLICABLE — docs-only task, no runtime code changed.
```

Evidence correctness check (not a test — human review):
- Cross-reference every cited commit hash with `git log --oneline`.
- Cross-reference every cited test count with the FINAL-BE-DEMO-02 `pytest` output.
- Verify every screenshot path exists in the FE-UI-02 accepted state.

---

## DB Invariants

Not applicable — documentation task; no database writes.

```
DB invariants: NOT APPLICABLE — docs-only task.
```

---

## Evidence Required

- [ ] `git show --stat --oneline HEAD` — shows only README.md, docs/demo/, docs/evidence/
- [ ] `git status --short --branch` — clean working tree
- [ ] README.md rendered preview (agent confirms all 14 sections present)
- [ ] SEATPULSE_DEMO_SCRIPT.md confirmed: 7 sections present
- [ ] SEATPULSE_DEMO_DECK.md confirmed: all required slides present
- [ ] FINAL_EVIDENCE_INDEX.md confirmed: all sections present, placeholders for deployment

**Required commit message:**
```
docs(portfolio): add final README, demo script, demo deck, and evidence index

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
```

---

## Session Budget

Estimated effort: `L` (60–90 min)

Split recommendation: write README.md first (most critical path); commit it
separately if the full scope would exceed one session. Demo script and evidence
index can follow in a second docs commit on the same branch.

The evidence index's deployment section will remain partially `[PENDING]` until
FINAL-RELEASE-01 is accepted and Render deployment is verified — this is expected
and correct.

---

## Open Questions

None — spec is LOCKED.

---

## Related Commit

`b95d21a feat(reservations): expose trusted FIFO queue_position for waitlisted rows`
`77de276 feat(demo): add six-restaurant seed data`
`b289e38 feat(frontend): add waitlist page and ready-to-confirm presentation`
