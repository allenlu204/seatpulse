# FE-MEMBER-01B: Waitlist Page and Ready-to-Confirm Presentation

## Status

`LOCKED`

## Spec Version

`v1`

## Constitution Commit

See `PROJECT_CONSTITUTION.md`.

## Dependencies

- BE-WAIT-03: Trusted `queue_position` field in API response — must be committed
  before the frontend consumes this value.
- BE-EXP-01: `expires_at` and `promoted_from_waitlist_at` fields in API response
  — must be committed and available on the deployed backend.

---

## Goal

A logged-in member who is waitlisted can see their queue position and cancel
their waitlist entry. When they are promoted to `pending_confirmation`, the
UI presents a clear "Ready to Confirm" state with the authoritative server
deadline and a direct path to the confirmation step.

---

## Out of Scope

- Calculating queue position on the client (always read `queue_position` from API).
- Computing the confirmation deadline on the client (always read `expires_at` from API).
- WebSocket, SSE, or any push/polling mechanism for position updates.
- Email or SMS notifications.
- Redesigning any page not listed in the File Ownership section.
- Any change to backend code, migrations, or API contracts.
- Guest (unauthenticated) waitlist display.

---

## Domain Rules

From the Constitution (Section 2):
- `queue_position` is trusted server state; never compute it locally.
- `expires_at` is the authoritative deadline; never compute it from client time.
- `promoted_from_waitlist_at` is non-null only for waitlisted rows that have
  been promoted to `pending_confirmation`.

Spec-specific UI rules:
- **Waiting state**: display when `status == "waitlisted"`.
  Show `queue_position` from API. Offer a "Cancel Waitlist" action.
- **Ready-to-Confirm state**: display when `status == "pending_confirmation"`
  AND `promoted_from_waitlist_at != null`.
  Show the deadline from `expires_at` (format: human-readable countdown
  or absolute time — do not recompute from `promoted_from_waitlist_at`).
  Offer a "View Confirmation" action that navigates to the confirmation step.
- A `pending_confirmation` row with `promoted_from_waitlist_at == null` is
  a direct-create pending reservation and is handled by the existing flow;
  do not route it through the Waitlist page UI.

---

## State Transitions (UI only — no backend changes)

```
waitlisted → (user clicks Cancel Waitlist) → cancelled
  UI: call POST /me/reservations/{id}/cancel
  On success: remove row from Waiting list; show cancellation confirmation

waitlisted → (API returns status=pending_confirmation, promoted_from_waitlist_at!=null)
  UI: move row from Waiting section to Ready-to-Confirm section on next poll/refresh

pending_confirmation (promoted) → (user clicks View Confirmation)
  UI: navigate to confirmation page; no API call here
```

---

## API Contract

This task consumes existing backend API; no new backend endpoints.

Fields consumed:

| Field | Source | Usage |
|-------|--------|-------|
| `status` | `MemberReservationRead` | Determines which UI section to show |
| `queue_position` | `MemberReservationRead` | Displayed in Waiting state |
| `promoted_from_waitlist_at` | `MemberReservationRead` | Distinguishes promoted pending from direct-create pending |
| `expires_at` | `MemberReservationRead` | Displays confirmation deadline in Ready-to-Confirm state |

The frontend must not fall back to local computation if any of these fields
is null when not expected. Show an error state instead.

---

## UI Behavior

### Waiting Section

Shown when `status == "waitlisted"`.

Displays per row:
- Slot date/time (from `starts_at`, `ends_at`).
- Restaurant name (from slot context, already in API response).
- Queue position: `"Position #<queue_position> in line"`.
  If `queue_position` is null, show `"Position unavailable"` (not an error).
- Cancel Waitlist button.

### Ready-to-Confirm Section

Shown when `status == "pending_confirmation"` AND `promoted_from_waitlist_at != null`.

Displays per row:
- Slot date/time.
- Restaurant name.
- Deadline: display `expires_at` as a human-readable string (e.g., "Confirm by 3:45 PM").
  Do not count down in real time without backend refresh.
- View Confirmation button → navigates to `/me/reservations/{id}/confirm` or equivalent page.

### Error Handling

- API call failure (network error, 5xx): show inline error message; do not crash the page.
- 404 on cancel: refresh the list (reservation may have been auto-expired).
- 409 on cancel: refresh the list and display the updated status.

---

## Transaction / Locking

All mutations go through the backend. The frontend makes no assumptions about
atomicity. It reloads state from the API after every mutating request.

---

## File Ownership

### Write (agent may create or modify)

All paths are relative to `frontend/`:

- `src/pages/MyReservationsPage.tsx` (or equivalent) — add Waiting and Ready-to-Confirm sections
- `src/components/WaitingCard.tsx` — new component for waitlisted row display
- `src/components/ReadyToConfirmCard.tsx` — new component for promoted pending display
- `src/api/reservations.ts` (or equivalent) — ensure `queue_position`,
  `promoted_from_waitlist_at`, `expires_at` are typed in the API client

### Read Only (agent reads, must not modify)

- `frontend/src/api/auth.ts` (or equivalent auth client)
- `frontend/src/hooks/` (existing hooks — may add new ones)
- `frontend/package.json`, `frontend/package-lock.json`
- `docs/specs/BE-WAIT-03.md`
- `docs/api/openapi.json`

### Forbidden (agent must not open or reference)

- `app/` (all backend files)
- `alembic/`
- `tests/`
- `docs/19e4-evidence-report.md`

---

## Acceptance Criteria

1. A logged-in member with a `waitlisted` reservation sees a Waiting section
   showing the correct `queue_position` from the API.
2. The position displayed matches the value returned by
   `GET /me/reservations?status=waitlisted`.
3. Clicking "Cancel Waitlist" calls `POST /me/reservations/{id}/cancel`
   and removes the row from the list on success.
4. A member with `status=pending_confirmation` and `promoted_from_waitlist_at!=null`
   sees a Ready-to-Confirm section with the server-provided `expires_at` deadline.
5. The deadline displayed is derived from `expires_at`, not computed locally.
6. Clicking "View Confirmation" navigates to the confirmation step.
7. A member with `status=pending_confirmation` and `promoted_from_waitlist_at==null`
   is NOT shown in the Waiting or Ready-to-Confirm section.
8. No other existing page layout is broken (regression: visit Home, My Reservations
   list, and Confirmation page; all render without error).

---

## Tests Required

Frontend integration / component tests:

```
test_waiting_section_shows_queue_position
  Asserts: WaitingCard renders queue_position value from API response

test_waiting_section_null_queue_position_shows_unavailable
  Asserts: when queue_position is null, fallback text renders

test_cancel_waitlist_calls_correct_endpoint
  Asserts: button triggers POST /me/reservations/{id}/cancel

test_ready_to_confirm_shown_for_promoted_pending
  Asserts: promoted_from_waitlist_at != null triggers ReadyToConfirmCard

test_ready_to_confirm_not_shown_for_direct_pending
  Asserts: promoted_from_waitlist_at == null does not render ReadyToConfirmCard

test_deadline_rendered_from_expires_at
  Asserts: expires_at value is displayed; no local date arithmetic used

test_view_confirmation_navigates_correctly
  Asserts: button navigates to confirmation route for the correct reservation id
```

---

## DB Invariants

Not applicable — frontend task; no database writes.

---

## Evidence Required

- [ ] Browser screenshot: Waiting section with `queue_position` visible.
- [ ] Browser screenshot: Ready-to-Confirm section with `expires_at` deadline visible.
- [ ] All focused frontend tests pass.
- [ ] No console errors on Waiting or Ready-to-Confirm states.
- [ ] `git show --stat --oneline HEAD`

**Required commit message:**
```
feat(frontend): add waitlist page and ready-to-confirm presentation

Co-Authored-By: Claude Sonnet 4.6 <noreply@anthropic.com>
```

---

## Session Budget

Estimated effort: `M` (30–60 min)

Frontend only; no backend, migration, or seed changes.
Skip `npm ci` if `node_modules/` is present and `package-lock.json` is unchanged.

---

## Open Questions

None — spec is LOCKED.

---

## Related Commit

`3fa0cdd fix(reservations): persist expiry during member listing` (backend base)
