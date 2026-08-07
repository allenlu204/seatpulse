# FE-UI-02: Frontend Visual, Responsive, Accessibility, and Browser-Flow Evidence

## Status

`LOCKED`

## Spec Version

`v1`

## Constitution Commit

See `PROJECT_CONSTITUTION.md` (canonical commit `ca0d7f4`).

## Dependencies

- BE-WAIT-03: `queue_position` field in API response — committed at
  `b95d21a9c958014fc2d6c351c127803f48fafd52`.
- FE-MEMBER-01B: Waitlist page and Ready-to-Confirm presentation — committed
  at `b289e38` on branch `feat/fe-reservation-flow-v2`.
- FINAL-BE-DEMO-02: Backend/Demo integration branch — must be accepted before
  Playwright flows are tested against the API (may run UI build in parallel).

---

## Goal

Produce visual, responsive, accessibility, and browser-flow evidence for the
existing SeatPulse frontend across all required routes and visual states. The
frontend already exists on `feat/fe-reservation-flow-v2` (`b289e38`). This task
closes any visual/responsive/a11y gaps, adds a minimal Playwright setup if absent,
captures three core automated flows, and produces a screenshot set suitable for
Demo evidence. After this task the frontend branch is ready for release assembly
by FINAL-RELEASE-01.

---

## Out of Scope

- Redesigning the Home page from scratch.
- Adding any animation framework.
- Adding WebSocket or SSE real-time updates.
- Adding email, SMS, or push notification.
- Changing backend code, migrations, or API contracts.
- Adding broad new dependencies beyond minimal Playwright.
- Creating a second frontend architecture or bundler.
- Guest waitlist display (out of scope per FE-MEMBER-01B).
- Client-computed `queue_position` (always read from API).
- Client-computed confirmation deadline (always read `expires_at` from API).

---

## Domain Rules

From Constitution Section 1:
- Frontend specs govern `frontend/` exclusively.
- No spec may write across the domain boundary without an explicit Integration task.

From Constitution Section 2 (UI rendering rules derived from lifecycle):
- `queue_position` is trusted server state; never compute it locally.
- `expires_at` is the authoritative deadline; never compute it from client time.
- `promoted_from_waitlist_at != null` distinguishes a promoted pending from a
  direct-create pending reservation.

From Constitution Section 6 (evidence hierarchy):
- Playwright proves visual and UX correctness; it does NOT replace backend
  transaction tests.
- Browser screenshots are required as evidence artifacts.

Spec-specific UI rules:
- No raw backend error codes or JSON blobs may be visible to the user.
- No member auth token (`access_token`, `Authorization`) may appear in the UI.
- `queue_position` displayed on screen must come from `GET /me/reservations`
  response; the field must not be computed by the frontend.
- Confirmation deadline (`expires_at`) must be rendered from the API field;
  no `Date.now()` arithmetic for deadline display.
- All interactive controls reachable by keyboard; focus ring must be visible.
- Accessible labels: all form inputs have associated `<label>` or `aria-label`.

---

## Required Routes

Every route must render without JavaScript error in both Desktop and Mobile viewports:

| Route | Description |
|---|---|
| `/` | Home page |
| `/register` | Member registration |
| `/login` | Member login |
| `/reservation` | Slot selection / reservation creation |
| `/confirmation` | Pending confirmation + countdown display |
| `/account/reservations` | Member reservation list |
| `/thanks` | Post-confirmation / post-cancellation thanks |
| `/about` | About page (if implemented) |
| `/future` | Future features page (if implemented) |

For routes that are not yet implemented, the agent must document them in evidence
as `NOT IMPLEMENTED — <reason>` rather than creating stub pages outside this spec.

---

## Required Visual States

Each state must appear in at least one screenshot:

| State | Trigger condition |
|---|---|
| Available reservation | Slot with capacity > occupied |
| Pending confirmation | `status == "pending_confirmation"` |
| Countdown | `expires_at` displayed as readable time |
| Expired confirmation | `status == "cancelled"`, `cancellation_reason == "confirmation_expired"` |
| Confirmed | `status == "confirmed"` |
| Waitlisted with queue position | `status == "waitlisted"`, `queue_position` shown from API |
| Promoted Ready to Confirm | `status == "pending_confirmation"`, `promoted_from_waitlist_at != null` |
| Cancelled history | `status == "cancelled"` in reservation history |
| Member Thanks | Post-confirmation thanks for authenticated member |
| Guest Thanks | Post-confirmation thanks for guest token holder |
| Loading | Async data fetch in progress |
| Empty | List with no reservations |
| Friendly error | API failure surfaced without raw JSON or stack trace |

---

## Required Viewports

| Viewport | Width × Height |
|---|---|
| Desktop | 1440 × 900 |
| Mobile | 390 × 844 |

Screenshots must be captured at both viewports for each core flow.

---

## Visual Acceptance Dimensions

1. **Visual consistency**: status badges, typography, spacing are consistent
   across all routes.
2. **Responsive correctness**: no horizontal scroll, no overlapping elements,
   no truncated content at Mobile 390 × 844.
3. **Readable status hierarchy**: current status (pending/waitlisted/confirmed/cancelled)
   is visually dominant and unambiguous.
4. **Accessible labels and focus behavior**: all interactive elements are reachable
   by keyboard; focus ring is visible; form inputs have associated labels.
5. **No raw backend errors**: network/API errors surface as user-friendly messages.
6. **No visible auth token**: `access_token` or `Authorization` header value must
   not appear in any rendered output.
7. **No client-computed queue position**: `queue_position` in UI comes from API.
8. **No client-created expiration deadline**: `expires_at` in UI comes from API.

---

## Playwright Setup

If Playwright is absent from `frontend/`:

- Add `@playwright/test` as a devDependency.
- Add `playwright.config.ts` with two projects: Desktop (1440 × 900) and Mobile
  (390 × 844).
- Add `frontend/tests/e2e/` directory for test files.
- Add `npx playwright install --with-deps chromium` to local setup instructions
  (do not run this in a Docker container for this task).

If Playwright is already present, use the existing configuration. Do not change
the existing `playwright.config.ts` unless it lacks the two required viewports.

---

## Core Playwright Flows (maximum three)

### Flow 1: Member reservation → pending confirmation view

```
1. Navigate to /register; register a new test member.
2. Navigate to /login; authenticate.
3. Navigate to /reservation; select an available slot; submit.
4. Assert: route is /confirmation or contains pending confirmation UI.
5. Assert: expires_at countdown or deadline is visible.
6. Capture screenshots (Desktop + Mobile).
```

### Flow 2: Member waitlist / queue position → Ready to Confirm

```
Pre-condition: a slot with capacity=1 is already occupied (seed data or API setup).

1. Authenticate as a test member.
2. Navigate to /reservation; select the full slot with allow_waitlist=true.
3. Assert: reservation list shows "waitlisted" status with queue_position from API.
4. Assert: queue_position displayed matches value from GET /me/reservations.
5. (Optional if safely automatable) Trigger promotion by cancelling the occupying
   reservation via API; refresh; assert Ready-to-Confirm state.
6. Capture screenshots (Desktop + Mobile).
```

### Flow 3: Guest token confirmation / Thanks flow (safely testable only)

```
Pre-condition: a guest reservation exists with a known public_lookup_token.

1. Navigate to /confirmation?token=<token> or equivalent guest confirm route.
2. Submit confirmation.
3. Assert: Thanks page renders (status == "confirmed").
4. Assert: no auth token visible in rendered output.
5. Capture screenshots (Desktop + Mobile).

Note: if the guest flow requires a live backend that is not available in the test
environment, mark this flow as SKIPPED in evidence and explain why.
```

Playwright does NOT replace backend transaction tests. Three flows are the maximum.

---

## Transaction / Locking

All mutations go through the backend. The frontend makes no assumptions about
atomicity. It reloads state from the API after every mutating request.

No frontend state management changes that affect transaction behavior are permitted.

---

## File Ownership

### Write (agent may create or modify)

All paths are relative to `frontend/`:

- `src/pages/` or `src/routes/` — fix visual/responsive/a11y gaps in existing pages
- `src/components/` — fix gaps in existing components; add only components
  directly required for missing visual states
- `src/api/` — ensure `queue_position`, `promoted_from_waitlist_at`, `expires_at`
  are correctly typed; no new endpoints
- `tests/e2e/` — Playwright test files for the three core flows
- `playwright.config.ts` — add if absent; update viewport config if incomplete
- `package.json`, `package-lock.json` — add `@playwright/test` devDependency if absent
- `tailwind.config.js` — only if a responsive breakpoint fix is required

### Read Only (agent reads, must not modify)

- `frontend/src/api/auth.ts` or equivalent — reference for auth header usage
- `frontend/src/hooks/` — read existing hooks before adding new ones
- `docs/specs/BE-WAIT-03.md` — API field definitions
- `docs/specs/FE-MEMBER-01B.md` — waitlist UI spec already implemented
- `app/schemas/reservation.py` — verify field names

### Forbidden (agent must not open or reference)

- `app/` (all backend files)
- `alembic/`
- `tests/` (backend tests)
- `docs/api/openapi.json`
- `docs/19e4-evidence-report.md`
- `jmeter/` (all files)
- `scripts/load_test_19e4.py`

---

## Acceptance Criteria

```
1.  All required routes render without JavaScript console error at Desktop 1440×900.
2.  All required routes render without JavaScript console error at Mobile 390×844.
3.  No horizontal scroll on any route at Mobile 390×844.
4.  All 13 required visual states are captured in at least one screenshot each.
5.  queue_position in the UI matches the value from GET /me/reservations (Flow 2).
6.  expires_at deadline is visible in the pending confirmation view (Flow 1).
7.  No auth token appears in any rendered UI output.
8.  All form inputs on /register and /login have associated labels or aria-labels.
9.  All interactive controls are keyboard-reachable; focus ring is visible.
10. API errors surface as user-friendly messages (no raw JSON or HTTP status codes visible).
11. Playwright Flow 1 passes (member reservation → pending confirmation view).
12. Playwright Flow 2 passes (waitlist queue position display; promotion optional).
13. Playwright Flow 3 passes or is documented as SKIPPED with reason.
14. npm run build completes without error.
15. git show --stat --oneline HEAD shows only frontend/ and playwright config changes.
```

---

## Tests Required

Playwright tests (in `frontend/tests/e2e/`):

```
flow_member_reservation_pending.spec.ts
  Asserts: register → login → select slot → /confirmation shows expires_at
  Viewports: Desktop 1440×900, Mobile 390×844

flow_member_waitlist_queue_position.spec.ts
  Asserts: waitlisted reservation shows queue_position from API response;
           value matches GET /me/reservations item
  Viewports: Desktop 1440×900, Mobile 390×844

flow_guest_confirmation.spec.ts
  Asserts: guest token confirmation → Thanks renders, no auth token visible
  Viewports: Desktop 1440×900, Mobile 390×844
  Note: may be SKIPPED with documented reason if live backend unavailable
```

Frontend component/unit tests (if the project already has a test runner):
- Existing tests must still pass.
- Add tests only for new or significantly modified components.

---

## DB Invariants

Not applicable — frontend-only task; no database writes.

```
DB invariants: NOT APPLICABLE — frontend task, no database writes.
```

---

## Evidence Required

- [ ] Screenshots: each required visual state captured (Desktop + Mobile)
- [ ] `npx playwright test --reporter=list` output — Flow 1 and Flow 2 pass;
      Flow 3 passes or SKIPPED with reason
- [ ] `npm run build` output — success, no errors
- [ ] No console errors on any required route (document in report)
- [ ] `git show --stat --oneline HEAD` — only frontend/ files changed
- [ ] `git status --short --branch` — clean working tree

**Required commit message:**
```
feat(frontend): visual polish, responsive fixes, and Playwright evidence

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
```

---

## Session Budget

Estimated effort: `L` (60–90 min)

Split recommendation: complete visual/responsive/a11y fixes and `npm run build`
in one sub-session; add Playwright setup and capture screenshots in a second
sub-session. Use one commit per sub-session if necessary, but prefer one commit
total if the full scope fits.

Do not split across two separate branch commits if all work lands on the same
frontend branch — prefer one focused commit.

---

## Open Questions

None — spec is LOCKED.

---

## Related Commit

`b289e38 feat(frontend): add waitlist page and ready-to-confirm presentation`
`b95d21a feat(reservations): expose trusted FIFO queue_position for waitlisted rows`
