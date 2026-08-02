# SeatPulse Final UI Functional Audit

## 1. Audit Metadata

- **Branch**: `feat/final-ui-functional`
- **HEAD**: `1ddc4392796e38ded7148952dba878282606de73`
- **Worktree status**: clean (`git status --short --branch` → only `## feat/final-ui-functional`, no changes; `git diff --stat` → empty)
- **Recent commit history** (`git log --oneline -5`):
  ```
  1ddc439 chore(release): assemble SeatPulse demo candidate
  b246e84 docs(portfolio): add final README, demo script, demo deck, and evidence index
  ae50e84 docs(specs): define final demo completion round
  ed0cf52 feat(reservations): expose trusted FIFO queue_position for waitlisted rows
  77de276 feat(demo): add six-restaurant seed data
  ```
- **Commands executed**: `git branch --show-current`, `git rev-parse HEAD`, `git status --short --branch`, `git diff --stat`, `git log --oneline -5`, plus read-only `Glob`/`Grep`/`Read` across `app/`, `frontend/`, `tests/`, `docs/`. No write/mutating git commands were run.
- **Files modified by this audit**: None (report file only) — `docs/agents/final_ui_audit_functional_01.md` was created; no other file was written, edited, or deleted.

---

## 2. Executive Summary

The repository is much further along than a "blank scaffold" audit would assume. Backend read models for the member-facing reservation lifecycle (pending → confirmed / waitlisted / cancelled, FIFO `queue_position`, `promoted_from_waitlist_at`) are **already implemented, already exposed over the API, and already covered by backend pytest suites** (`tests/test_be_wait_03.py`, `tests/test_be_wait_02.py`, `tests/test_be_exp_01.py`). The frontend `Reservation.jsx`, `Confirmation.jsx` (member/guest branches), `MemberReservations.jsx`, and `Thanks.jsx` routes already consume this live data end-to-end when `VITE_API_MODE=live`, and two Playwright flows (`flow_member_reservation_pending.spec.js`, `flow_member_waitlist_queue_position.spec.js`) exercise this against a real backend at `http://localhost:8001`.

**Frontend-only work scope**: The two concrete, evidenced gaps for a future "Window A" pass are (1) the **header/nav component** (`frontend/src/components/layout/Header.jsx`), which is missing WAITLIST and CONFIRMATION links, uses different label text than the locked spec ("Sign in"/"Sign out" vs. LOGIN/LOGOUT), and shows THANKS unconditionally to guests (not in the locked guest set); and (2) the **`/waitlist` route** (`frontend/src/routes/Waitlist.jsx` and its child components), which is 100% mock data with no `API_MODE` branch at all — unlike every other route, which already has a live/mock split.

**Potential backend read-model gaps**: none found for the member path. `MemberReservationRead` (`app/schemas/me_reservation.py:15-31`) and `ReservationRead` (`app/schemas/reservation.py:14-33`) both already carry `queue_position`, `promoted_from_waitlist_at`, `expires_at`, `created_at`. The one possible gap is that there is **no backend endpoint that returns the full multi-customer waitlist queue for a slot** (only a caller's own reservation, via `/me/reservations` or `/reservation-lookup/{token}`) — relevant only if a future Window A wants the `/waitlist` page to show a live "who else is waiting" list. Per `docs/specs/FE-UI-02.md:47` ("Guest waitlist display... out of scope per FE-MEMBER-01B"), this was a **known, documented, prior scope decision**, not an oversight.

**High-risk areas**: (a) any change to `Header.jsx` risks breaking route guard expectations already tested for `/login`/`Sign in` button text by `flow_member_reservation_pending.spec.js:71` (`getByRole('button', { name: 'Sign in' })`); (b) any attempt to make `/waitlist` "live" without an explicit backend list-by-slot endpoint would either require exposing other customers' reservation data (privacy risk) or silently reusing the current user's own single entry (functionally different from the current mock UI, which shows 4 other named people).

**Protected/locked behavior that must not change** (per repo evidence, not to be touched by a future Window A without a separate spec): reservation transaction/locking logic in `app/services/reservation.py` (`_promote_one_waitlisted`, `_expire_if_overdue`, `_compute_queue_position`), the `queue_position`/`expires_at`/`promoted_from_waitlist_at` field semantics, the `.claude/CLAUDE.md` prohibition on Claude Code deciding reservation-core logic, and the FE-UI-02 "Out of Scope" list (animation frameworks, WebSocket/SSE, email/SMS, backend contract changes).

---

## 3. Route and Header Map

| User type | Header label | Current route | Route exists? | Currently visible? | Route guard | Required future behavior | Evidence |
|---|---|---|---|---|---|---|---|
| Guest | HOME | `/` | Yes | Yes (CORE_NAV) | none | keep | `frontend/src/components/layout/Header.jsx:5-11`, `frontend/src/App.jsx:22` |
| Guest | RESERVATION | `/reservation` | Yes | Yes (CORE_NAV) | none | keep | `Header.jsx:7`, `App.jsx:23` |
| Guest | WAITLIST | `/waitlist` | Yes (route exists) | **No — not in nav at all** | none | add nav link | `App.jsx:24` (route registered); `Header.jsx:5-11` (`CORE_NAV` has no `/waitlist` entry) |
| Guest | CONFIRMATION | `/confirmation` | Yes | **No — not in nav** | none (guest reaches it only via redirect from Reservation submit or a `?token=` link) | add nav link or confirm intentional omission | `App.jsx:25`; `Header.jsx:5-11` (absent) |
| Guest | ABOUT | `/about` | Yes | Yes | none | keep | `Header.jsx:8`, `App.jsx:26` |
| Guest | FUTURE | `/future` | Yes | Yes | none | keep | `Header.jsx:9`, `App.jsx:27` |
| Guest | REGISTER | `/register` | Yes | Yes, label = "Register" (matches) | none | keep | `Header.jsx:92-98` |
| Guest | LOGIN | `/login` | Yes | Yes, but label = **"Sign in"**, not "LOGIN" | none | rename label (careful: e2e test asserts on this text, see §8) | `Header.jsx:99-105`; `frontend/tests/e2e/flow_member_reservation_pending.spec.js:71` |
| Guest (extra, not in locked set) | THANKS | `/thanks` | Yes | **Yes, unconditionally** — locked spec has THANKS only in the Member header | none | remove from guest nav or gate behind auth | `Header.jsx:10` (`CORE_NAV`, rendered for both auth states) |
| Member | HOME | `/` | Yes | Yes | none | keep | same as guest |
| Member | RESERVATION | `/reservation` | Yes | Yes | none | keep | same as guest |
| Member | WAITLIST | `/waitlist` | Yes | **No — missing** | none | add | same as guest row |
| Member | CONFIRMATION | `/confirmation` | Yes | **No — missing** | none for `?token=`; auth-gated only via `?id=` param logic inside `Confirmation.jsx`, not a router guard | add nav link | `frontend/src/routes/Confirmation.jsx:51-100` |
| Member | MY RESERVATIONS | `/account/reservations` | Yes | Yes, label = "My Reservations" (matches) | **Yes — `RequireAuth` wrapper** | keep | `App.jsx:31-38`; `Header.jsx:52-58`; `AuthContext.jsx:136-218` |
| Member | THANKS | `/thanks` | Yes | Yes (present, but shown to guests too — see above) | none | keep for member, but currently shared with guest nav | `Header.jsx:10` |
| Member | ABOUT | `/about` | Yes | Yes | none | keep | — |
| Member | FUTURE | `/future` | Yes | Yes | none | keep | — |
| Member | LOGOUT | n/a (button) | Yes | Yes, but label = **"Sign out"**, not "LOGOUT" | n/a | rename label | `Header.jsx:74-85` |

**Route existence vs. nav visibility summary (repository evidence)**:
- All 10 routes referenced by the locked labels (`/`, `/reservation`, `/waitlist`, `/confirmation`, `/about`, `/future`, `/register`, `/login`, `/account/reservations`, `/thanks`) are registered in `App.jsx:22-38` and are directly reachable by URL (no route-level guard except `/account/reservations`).
- `Header.jsx`'s `CORE_NAV` constant (lines 5-11) renders only Home, Reservation, About, Future, Thanks for **everyone**, plus conditionally Register/Sign-in (guest) or My Reservations/email/Sign-out (member) via `renderAuthLinks()` (lines 46-108).
- **Missing from nav for both guest and member**: WAITLIST, CONFIRMATION.
- **Extra vs. locked guest spec**: THANKS is shown to guests (locked guest header list does not include THANKS).
- **Label mismatches vs. locked spec**: "Sign in" vs. LOGIN, "Sign out" vs. LOGOUT (case/wording only — functionally correct routes).
- Route guard: only `RequireAuth` (`App.jsx:31-38`, defined in `AuthContext.jsx:136-218`) protects `/account/reservations`; it redirects unauthenticated users to `/login` (`AuthContext.jsx:213-215`) after resolving loading/retryable/inactive states.
- `/confirmation` and `/thanks` are **not** router-guarded; they self-branch internally based on `useAuth()` and URL params (`Confirmation.jsx:36-100`, `Thanks.jsx:136-259`) — direct URL access always works, but content differs by auth/param state.

---

## 4. User Flow Preservation Map

| Lifecycle step | Current route/component | API call | Status transition | Required change? | Risk | Evidence |
|---|---|---|---|---|---|---|
| Register → Login → Home | `Register.jsx` → `Login.jsx` → `/` | `POST /auth/register`, `POST /auth/login`, `GET /auth/me` | n/a (user account, not reservation) | No functional change found necessary; nav label only | Low | `Register.jsx:44-67`, `Login.jsx:43-65`, `app/api/routers/auth.py:20-54` |
| Reservation → pending_confirmation → Confirmation | `Reservation.jsx` (guest: `POST /reservations`; member: `POST /me/reservations`) → navigates to `/confirmation?token=` or `/confirmation?id=` | `createReservation()` / `createMemberReservation()` | `pending_confirmation` created with `expires_at` | No — already live-wired | Low | `Reservation.jsx:83-181`; `app/api/routers/reservations.py:16-31`; `app/api/routers/me_reservations.py:24-48` |
| Confirm → My Reservations | `PendingConfirmationView` (`mode="member"`) → `handleConfirm()` → navigate `/account/reservations` | `POST /me/reservations/{id}/confirm` | `pending_confirmation` → `confirmed` | No — already live-wired | Low | `PendingConfirmationView.jsx:152-183`; `app/api/routers/me_reservations.py:81-95` |
| Waitlisted → Waitlist page / My Reservations | Backend creates `waitlisted` row on full slot; **My Reservations already displays it** with `queue_position`; the dedicated `/waitlist` page shows **only static mock data**, unrelated to the user's real entry | `POST /reservations` or `/me/reservations` with `allow_waitlist=true`; read via `GET /me/reservations` | `waitlisted` | **Yes** — `/waitlist` page has no live branch; either wire it to real data or explicitly scope it as demo-only in nav/labeling | Medium (mock page could mislead a user who reaches `/waitlist` expecting to see their real position) | `Waitlist.jsx:1-65` (no `API_MODE` import/branch); `MemberReservations.jsx:152-159` (real `queue_position` display); `app/schemas/me_reservation.py:29` |
| Waitlist promotion → pending_confirmation → Confirmation | Backend `_promote_one_waitlisted` sets `pending_confirmation` + `expires_at` + `promoted_from_waitlist_at`; `MemberReservations.jsx` shows an "⚠ ACTION REQUIRED" banner and 候補名額已釋出 message when `promoted_from_waitlist_at != null`; user can click "View Confirmation" → `/confirmation?id=` | promotion happens server-side during `cancel`/`confirm`/expiry-scan calls, no dedicated endpoint | `waitlisted` → `pending_confirmation` | No — already implemented and tested | Low | `app/services/reservation.py:45-65` (`_promote_one_waitlisted`); `MemberReservations.jsx:93-135,170-187`; `tests/test_be_wait_02.py:257-336` |
| Confirmed (latest) → Thanks | `MemberReservations.jsx` "View Thanks" link (only on `isLatestConfirmed`) → `/thanks` with `location.state`; `Thanks.jsx` also independently re-fetches via `GET /me/reservations?status=confirmed` on refresh | `GET /me/reservations?status=confirmed` | `confirmed` (terminal, non-mutating) | No — already implemented | Low | `MemberReservations.jsx:189-207`; `Thanks.jsx:174-259` |
| Cancel → History | `MemberReservations.jsx` `handleCancel()` → cancel button on `ActiveCard` | `POST /me/reservations/{id}/cancel` | any active status → `cancelled` (with `cancellation_reason`) | No — already implemented | Low | `MemberReservations.jsx:322-356`; `app/api/routers/me_reservations.py:64-78`; `tests/test_me_reservations.py:355-389` |

---

## 5. Waitlist Audit

**Page/component files**:
- `frontend/src/routes/Waitlist.jsx` (route, 65 lines) — no `API_MODE` import, no live branch (contrast with `Reservation.jsx:3,16` and `Confirmation.jsx:3,51`).
- Child components (all presentation-only, driven by props from mock data): `frontend/src/components/waitlist/WaitlistHero.jsx`, `SlotFullPanel.jsx`, `WaitlistForm.jsx`, `WaitlistQueue.jsx`, `PromotionExplanation.jsx`, `WaitlistRulesCard.jsx`, `WaitlistCancellationCard.jsx`.

**Fake-data location** (repository evidence, exact citation):
- `frontend/src/data/mockWaitlistQueue.js:1-50` — exports `mockWaitlistQueue` (4 hard-coded entries: `wq-1`..`wq-4`, names "Jordan M.", "Sam T.", "Riley K.", "Morgan L.", each with `position`, `status: 'waitlisted'`, `queuedAtLabel`), plus `DEMO_SLOT_ID = 'ct-lunch-sat'` and `DEMO_RESTAURANT_ID = 'courtyard-table'` pinned to a specific mock restaurant/slot.
- Consumed directly in `Waitlist.jsx:4-8,17-18,51-56` (imported unconditionally, not behind any mode check).
- Also re-exported/reused from `frontend/src/api/reservations.js:27-32,373-384` (`listWaitlistQueue()`, guarded by `assertMockMode()` at line 381) and referenced by the mock branch of `cancelReservation()` (lines 273-289) for the "promoted guest" explanation text shown after a mock cancel.

**Member behavior on `/waitlist`**: identical to guest — the page ignores `useAuth()` entirely (no import of `AuthContext` in `Waitlist.jsx`). A logged-in member sees the exact same 4 fake names and can "join" the mock queue by filling the form (`WaitlistForm.jsx:9-22`, explicitly labeled "Mock only — no API call is made" at lines 96-108 and "This form is mock-only. No data is sent anywhere." at line 39).

**Guest behavior on `/waitlist`**: same mock experience; `WaitlistForm` submit just calls local `setSubmitted(true)` (`Waitlist.jsx:28-30`), no network call, no auth check.

**My Reservations relationship** (real data, contrast with the mock `/waitlist` page): `frontend/src/routes/MemberReservations.jsx` already renders real waitlisted entries returned by `GET /me/reservations` — `ActiveCard` (lines 93-231) shows `StatusBadge status="waitlisted"` (line 139) and `候補中 — Position #{r.queue_position} in line` (lines 152-159), sourced directly from the API response field, never computed client-side. This is the **only currently-live surface for a real waitlist position**.

**Real API data path** (available, not yet wired to `/waitlist`): `frontend/src/api/memberReservations.js:23-35` `listMemberReservations(token, { status: 'waitlisted' })` → `GET /me/reservations?status=waitlisted`; guest equivalent is `frontend/src/api/reservations.js:165-185` `lookupReservationByToken()` → `GET /reservation-lookup/{token}` (returns the caller's **own** reservation only, including `queue_position` per `app/schemas/reservation.py:31`).

**Queue-position source (backend, repository evidence)**: computed at query time, not a stored column. `app/services/reservation.py:117-142` `_compute_queue_position()` counts preceding `waitlisted` rows ordered by `(created_at ASC, id ASC)`; `app/services/reservation.py:145-172` `_attach_queue_positions()` batch-computes this for a list of reservations and assigns it as a Python attribute (not persisted). Confirmed by `tests/test_be_wait_03.py:370` `test_queue_position_no_column_in_db`. `Reservation` model (`app/models/reservation.py:15-50`) has no `queue_position` column.

**Promotion representation**: `promoted_from_waitlist_at` (nullable timestamp) distinguishes a promoted-from-waitlist pending row from a direct-create pending row. Model: `app/models/reservation.py:31`. Set server-side in `_promote_one_waitlisted` (`app/services/reservation.py:60`). Surfaced in `MemberReservationRead.promoted_from_waitlist_at` (`app/schemas/me_reservation.py:22`) and rendered by `MemberReservations.jsx:95,124-135` ("候補名額已釋出，請在期限內完成確認"). The mock `/waitlist` page has **no** equivalent UI state for "you were promoted."

**Created-at support**: `created_at` exists on the `Reservation` model (`app/models/reservation.py:33`) and both read schemas (`app/schemas/reservation.py:29`, `app/schemas/me_reservation.py:27`); used for FIFO ordering server-side and for client-side secondary sort in `MemberReservations.jsx:33-49`. Not present anywhere in the mock waitlist data (`mockWaitlistQueue.js` uses a display-only `queuedAtLabel` string, e.g. `'9:14 AM'`, not a real timestamp).

**Cancellation support**: real waitlist cancellation exists via `POST /me/reservations/{id}/cancel` (member, `MemberReservations.jsx:322-356`, button label "Cancel waitlist" at line 98) and `POST /reservation-lookup/{token}/cancel` (guest, `PendingConfirmationView.jsx:185-216`, only reachable when the guest is viewing `/confirmation`, not from `/waitlist`). The mock `/waitlist` page's "Remove my entry" button (`WaitlistQueue.jsx:161-163`) only resets local React state.

**Confirmation-link support**: real promoted rows link to `/confirmation?id=` from `MemberReservations.jsx:170-187`; the mock `/waitlist` page has no such link since it has no real reservation ID to link to.

**Privacy analysis — never exposing another customer's name/email**: Repository evidence shows the **only** backend endpoints that return waitlist data are scoped to the requester's own reservation(s): `GET /me/reservations` (owner-filtered by `current_user.id`, `app/services/reservation.py` query + `app/api/routers/me_reservations.py:51-61`) and `GET /reservation-lookup/{token}` (single row by opaque token, `app/api/routers/reservation_lookup.py:14-26`). **There is no backend endpoint that lists all waitlisted customers for a slot** (no `GET /slots/{id}/waitlist` or similar). This means: (a) the current mock `/waitlist` page's display of other people's names ("Jordan M.", "Sam T.", etc.) is 100% fabricated demo content, not derived from any real customer data — no privacy leak today; but (b) a naive future implementation that tries to show "who else is waiting" by calling a new list-all endpoint would need an explicit backend decision (out of scope for a frontend-only Window A per `.claude/CLAUDE.md` "不要自行改動 DB schema" / waitlist promotion rule ownership) and a privacy-safe display shape (no real names/emails). This is flagged as an **assumption/design question**, not something to implement.

**Missing fields for a "live" waitlist page**: none on the backend — `queue_position`, `promoted_from_waitlist_at`, `expires_at`, `created_at`, `status` are all already present in `MemberReservationRead`/`ReservationRead`. The gap is entirely on the frontend (no live branch in `Waitlist.jsx`) and on the product-decision level (no multi-customer list endpoint exists nor is one specified).

**Existing tests touching waitlist**: `frontend/tests/e2e/flow_member_waitlist_queue_position.spec.js` (asserts real `queue_position` via `/account/reservations`, **not** `/waitlist`); backend `tests/test_be_wait_02.py`, `tests/test_be_wait_03.py`, `tests/test_reservation_waitlist.py`, `tests/test_reservation_waitlist_concurrency.py`, `tests/test_be_exp_01.py` (promotion/expiry), `tests/test_me_reservations.py:355,389` (`test_own_waitlisted_cancel`, `test_cancel_confirmed_promotes_waitlisted`). No test exists that exercises the `/waitlist` route itself.

**Exact future files** (if Window A decides to wire `/waitlist` to real data for the *current user's own* entry): `frontend/src/routes/Waitlist.jsx`, `frontend/src/components/waitlist/WaitlistQueue.jsx`, `frontend/src/components/waitlist/WaitlistForm.jsx`, `frontend/src/api/reservations.js` (already has `listWaitlistQueue`/mock helpers to replace or gate), `frontend/src/data/mockWaitlistQueue.js` (keep for demo/fallback), `frontend/src/components/layout/Header.jsx` (add nav link).

---

## 6. Confirmation Audit

**Route**: `frontend/src/routes/Confirmation.jsx` (168 lines). Branches on `API_MODE` (line 51): live mode vs. "Mock / demo experience" (lines 102-168, uses `SCENARIO_DETAIL` from `frontend/src/data/mockConfirmation.js`).

**Data source / reservation selection** (live mode, `Confirmation.jsx:51-100`):
1. **Guest via `?token=`** (line 54-65, highest priority, no auth required) → renders `PendingConfirmationView mode="guest" token={token}`.
2. **Member via `?id=`** (line 68-93) → waits for `isInitializing`, redirects to `/login` if unauthenticated (line 71), otherwise renders `PendingConfirmationView mode="member" reservationId={idParam}`, optionally bootstrapped from `location.state` (`reservationId`/`reservation`/`serverNow` set by `Reservation.jsx:112-118`) **only if the state's `reservationId` matches the URL `id` param** (lines 74-77 — avoids stale data on refresh).
3. **No token/id** (lines 95-99) → redirect to `/account/reservations` (authenticated) or `/reservation` (guest).

**How the actual reservation data is fetched**: `PendingConfirmationView.jsx:92-131` `fetchData()` — guest mode calls `lookupReservationByToken(token)` (`GET /reservation-lookup/{token}`); member mode calls `listMemberReservations(authToken, { status: 'pending_confirmation' })` (`GET /me/reservations?status=pending_confirmation`) and finds the matching row by ID (there is **no single-reservation GET endpoint** — documented in the file's own header comment, lines 16-17). Re-fetches on mount, window `focus`, and `visibilitychange` → visible (lines 134-150), to recalibrate server time.

**Countdown component/hook**: `frontend/src/components/confirmation/CountdownTimer.jsx` (82 lines). Pure presentational/hook component — takes `serverNow`, `expiresAt`, `onExpire` as props; computes `serverOffsetMs = Date.parse(serverNow) - Date.now()` once (line 3-5, 36) and `remainingMs = Date.parse(expiresAt) - (Date.now() + offsetMs)` every second (lines 7-9, 45-52). **Does not generate its own deadline** — both `serverNow` and `expiresAt` are passed in from the API response.

**Where `expires_at` comes from**: backend field, never frontend-computed. `PendingConfirmationView.jsx:299` passes `r.expires_at` (from the fetched reservation) directly to `<CountdownTimer expiresAt={r.expires_at} .../>`. Backend source: `Reservation.expires_at` column (`app/models/reservation.py:29`), set server-side in `_promote_one_waitlisted` (`+180 min`, `app/services/reservation.py:59`) and at initial pending-creation (`+30 min`, `app/services/reservation.py:281`, confirmed by `tests/test_be_state_01c_pending_creation.py`).

**Server time usage**: yes — every envelope response includes `server_now` (`ReservationEnvelopeResponse`/`MemberReservationEnvelopeResponse`/`MemberReservationListResponse`, all built with `datetime.now(timezone.utc)` at request time in the routers, e.g. `app/api/routers/reservation_lookup.py:24`, `app/api/routers/me_reservations.py:59`). Frontend threads this through as `serverNow` and never uses raw `Date.now()` as the deadline reference (only as a monotonic tick source combined with the calibrated offset).

**Empty state (no pending reservation, live mode)**:
- **Member, `?id=` doesn't match any pending row**: `PendingConfirmationView.jsx:119-121` → `navigate('/account/reservations', { replace: true })`. This is an **auto-redirect**, not an in-place "目前沒有待確認訂位" message — **gap vs. required future behavior** (§ Required future behavior: "Member no pending: show 目前沒有待確認訂位").
- **Member, no `?id=` and no `?token=` at all**: `Confirmation.jsx:97-98` → redirects to `/account/reservations` (authenticated) — again a redirect, not an in-place empty state.
- **Guest, `?token=` not found** (`loadState === 'not_found'`): `PendingConfirmationView.jsx:230-244` → renders an **in-place** English message "Reservation not found... It may have expired or the link may be incorrect." with a "Back to home" link — no redirect. This matches the *shape* of the required guest empty-state behavior ("no redirect to My Reservations") but the copy is English, not the specified 目前沒有待確認訂位-equivalent Chinese string, and there is no explicit "guest with **no token at all** visits `/confirmation`" case — that case falls into `Confirmation.jsx:95-99`'s guest branch → **redirect to `/reservation`**, which also does not match "guest no token: equivalent empty state, no redirect."

**Expired state (live mode)**: `PendingConfirmationView.jsx:271-273,305-310,365-387` — on `CountdownTimer`'s `onExpire` callback, `isExpired` is set true (line 300); the UI **stays on the page**, shows `等候逾時，請再次建立訂單。` (line 308, matches the required Chinese string exactly), and `showConfirmActions` becomes false so the Confirm/Cancel buttons are hidden entirely (lines 273, 366) rather than shown-but-disabled. **No auto-redirect on expiry** — this matches "stay on page... no auto-redirect," but the required behavior is "disable Confirm" (implying the button stays visible but disabled); the current implementation instead **removes** the button. This is a minor gap: functionally equivalent (user cannot confirm) but not literally "disabled button."

The `_confirmErrorMsg()` helper (lines 48-52) also handles the server-side `RESERVATION_EXPIRED` error code returned from a confirm attempt made in the final moments before client-side expiry detection, showing the same `等候逾時，請再次建立訂單。` string — this path is a server-truth fallback, independent of the client timer.

**Confirm behavior**: `handleConfirm()` (`PendingConfirmationView.jsx:152-183`) — guards against double-submit and expired state (line 153), calls `confirmGuestReservation(token)` or `confirmMemberReservation(authToken, reservationId)`, treats an already-confirmed replay (HTTP 200 idempotent replay) as success, navigates to `/account/reservations` (member) or `/thanks?token=` (guest) on success, otherwise shows `confirmError`.

**Gaps vs. required future behavior (repository evidence, not implemented in this audit)**:
1. Member "no pending" case currently **auto-redirects** to `/account/reservations` instead of showing an in-place `目前沒有待確認訂位` message.
2. Guest "no token" case currently **redirects** to `/reservation` (from `Confirmation.jsx:99`) rather than showing an in-place empty state with no redirect.
3. Expiry currently **hides** the Confirm button rather than showing it **disabled** (functionally similar, not literally matching spec wording).
4. Countdown-source parity between the Reservation result panel and the Confirmation page's countdown was not fully traced in this audit — `ReservationResultPanel.jsx` was not read in detail; flagged as an unknown (see §11).

**Tests**: `frontend/tests/e2e/flow_member_reservation_pending.spec.js` (asserts `expires_at`/"Confirm before" text is visible after live reservation creation, lines 99-103); `frontend/tests/e2e/flow_guest_confirmation.spec.js` (SKIPPED — no safe fixture token, documented in-file lines 1-30). Backend: `tests/test_be_state_01d_confirm.py` (`test_member_confirm_preserves_promoted_from_waitlist_at`, `test_member_confirm_waitlisted_returns_409`, `test_guest_token_confirm_waitlisted_returns_409`), `tests/test_be_exp_01.py` (expiry + promotion combinations), `tests/test_reservation_lookup_token.py` (guest token cancel/promotion).

**Exact future files**: `frontend/src/routes/Confirmation.jsx` (redirect-vs-empty-state logic), `frontend/src/components/confirmation/PendingConfirmationView.jsx` (not-found/empty copy, disabled-vs-hidden Confirm button), possibly a new shared empty-state component if Window A wants exact parity between guest/member Chinese copy.

---

## 7. Password Audit

**Frontend input type**: `type="password"` confirmed at `frontend/src/routes/Register.jsx:129,140` (password + confirm-password fields) and `frontend/src/routes/Login.jsx:127`. No frontend password hashing, encoding, or client-side crypto found anywhere in `frontend/src/` (no `crypto.subtle`, no hash library imports outside the unrelated `crypto.randomUUID()` idempotency-key usage in `reservations.js:92` / `Reservation.jsx:94`).

**Frontend validation**: presence + confirm-match only (`Register.jsx:46-52`: required, and `password !== confirmPassword` check), `Login.jsx:46-47`: required only. No password-strength rule, no hashing.

**Request payload shape**: `{ email, password }` plaintext-over-HTTPS-assumed JSON body, sent via `frontend/src/api/auth.js:17-29` (`apiRegister`, `apiLogin`) → `apiFetch('/auth/register' | '/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) })`.

**Auth API client function**: `frontend/src/api/auth.js` — `apiRegister`, `apiLogin`, `apiGetMe`, plus token storage helpers (`getStoredToken`/`storeToken`/`clearStoredToken`, using `sessionStorage` key `seatpulse_access_token_v1`, line 3).

**Backend registration schema**: `app/schemas/user.py:7-9` `UserCreate(BaseModel)`: `email: EmailStr`, `password: str = Field(min_length=8, max_length=128)`.

**Register route/service**: `app/api/routers/auth.py:20-34` `POST /auth/register` → `auth_svc.register_user(db, body.email, body.password)`; raises 409 on `DuplicateEmailError`. Service: `app/services/auth.py:95-114` `register_user()` — normalizes email (`.strip().casefold()`), does a friendly duplicate pre-check, then `User(email=normalized, password_hash=hash_password(password), is_active=True)`, commits, catches `IntegrityError` → `DuplicateEmailError` (race-safe via the DB unique index).

**Password hashing utility**: `pwdlib` (`app/services/auth.py:6,15`: `from pwdlib import PasswordHash`; `_password_hash = PasswordHash.recommended()`). `hash_password()`/`verify_password()` at lines 35-40 wrap `_password_hash.hash()`/`.verify()`. `PasswordHash.recommended()` in `pwdlib` defaults to Argon2 with a bcrypt fallback verifier — this is a maintained, modern password-hashing library, not a raw digest.

**DB model field storing the hash**: `app/models/user.py:14` — `password_hash = Column(String(255), nullable=False)`. Column name makes clear it stores a hash, not plaintext.

**Login password verification logic**: `app/services/auth.py:117-123` `login_user()` — looks up user by normalized email, calls `verify_password(password, user.password_hash)`; returns a generic `InvalidCredentialsError` on either "user not found" or "wrong password" (no user-enumeration signal), and a separate `InactiveUserError` if `is_active` is false. Router (`app/api/routers/auth.py:37-49`) maps **both** `InvalidCredentialsError` and `InactiveUserError` to the same generic 401 "Invalid email or password" (`_401_credentials`, lines 13-17) — deliberately avoids leaking account-active-status via error message.

**API response exposure check**: `UserRead` (`app/schemas/user.py:12-18`) — fields are `id, email, is_active, created_at` only; **no `password` or `password_hash` field**. Used as the `response_model` for both `POST /auth/register` (line 22) and `GET /auth/me` (line 52), so FastAPI/Pydantic strips any extra attributes even if the ORM object carried the hash. `TokenResponse` (`app/schemas/user.py:21-24`) carries only `access_token`, `token_type`, `expires_in` — no password/hash.

**Logging exposure check**: `Grep` for `password` (case-insensitive) across `app/` found no logging statement that includes a password or hash value. The only adjacent hit is a comment in `app/rate_limit/service.py:8`: "Raw email, JWT, IP, password, and lookup tokens must never appear in Redis keys or logs" — an explicit design guard, not a violation. `app/services/auth.py` has a module-level `logger = logging.getLogger(__name__)` (line 13) but it is never called with `password` or `password_hash` in this file.

**Frontend logging exposure**: no `console.log`/`console.error` of `password`/`formData` found in `Register.jsx`/`Login.jsx`/`AuthContext.jsx` in the files read; errors are surfaced via generic `serverError` strings, not by echoing the payload.

**Backend tests directly covering this path** (`tests/test_auth.py`): `test_hash_is_not_plaintext` (61), `test_correct_password_verifies` (67), `test_wrong_password_fails` (72), `test_register_returns_201` (82), `test_register_does_not_expose_password_hash` (96), `test_register_stores_hash_not_plaintext` (157), `test_login_valid_credentials_returns_token` (213), `test_login_wrong_password_returns_generic_401` (228), `test_login_unknown_email_returns_same_401` (240), `test_login_response_does_not_expose_password` (261), `test_me_does_not_expose_password_hash` (449), plus JWT-specific tests (293-502) covering claim presence, expiry, signature/issuer/audience/type validation, and JWT-secret strength guards.

**Classification**: **Correct — ordinary password accepted and backend hashes before storage.**

Basis: the frontend sends the password the user typed (masked only by the HTML `type="password"` UI convention — dots are cosmetic input masking, not client-side hashing); the backend is the sole place hashing occurs (`pwdlib`/Argon2 via `hash_password()`); the DB column is explicitly named `password_hash` and typed as a string long enough for a modern hash; no schema, router, or log statement in the files read exposes the raw password or the hash back to the client; and this is independently corroborated by 8+ dedicated backend pytest cases asserting non-plaintext storage and non-exposure in API responses.

---

## 8. Test Coverage Map

**Frontend — no unit/component test runner is configured.** `frontend/package.json:6-11` scripts are `dev`, `build`, `preview`, `test:e2e` only; `devDependencies` (lines 17-24) include `@playwright/test` but no Vitest/Jest/Testing-Library. **Conclusion: zero frontend unit/integration tests exist in this repository** — only Playwright e2e.

**Playwright e2e tests** (`frontend/tests/e2e/`, config `frontend/playwright.config.js` — `baseURL: http://localhost:5173`, projects `desktop` 1440×900 and `mobile` 390×844):
- `flow_guest_confirmation.spec.js` — **`test.skip`**, documented reason: no safe fixture `public_lookup_token` can be committed to the repo (lines 1-30). Not executed.
- `flow_member_reservation_pending.spec.js` — `test('shows pending confirmation page with expires_at deadline', ...)` (line 62). Registers a member and restaurant/slot via API in `beforeAll` (lines 32-60, hits `http://localhost:8001` directly), then drives the UI: login → select restaurant/slot → "Reserve my spot" → asserts URL is `/confirmation` and `/Confirm before/` text is visible (lines 62-104). Also asserts the Login button text is exactly `'Sign in'` (line 71) — **any header/login-label rename must update this test**.
- `flow_member_waitlist_queue_position.spec.js` — `test('waitlist queue position matches API value', ...)` (line 94). Sets up two members via API (one fills a capacity-1 slot, one joins the waitlist), fetches `GET /me/reservations` directly to get the authoritative `queue_position` (lines 98-104), injects the waitlisted member's token via `sessionStorage` (bypassing the login UI), navigates to `/account/reservations`, and asserts the UI text `Position #{N} in line` matches the API value (lines 120-131), plus asserts a "Cancel waitlist" button is visible. **This test targets `/account/reservations`, not `/waitlist`** — no test exercises the `/waitlist` route.

**Backend pytest** (`tests/`, 23 files):
- **Auth**: `tests/test_auth.py` — see §7 for the full list of relevant test names (register/login/hash/JWT/exposure, ~35 tests).
- **Waitlist / promotion / queue position**: `tests/test_be_wait_02.py` (FIFO promotion on cancel, `promoted_from_waitlist_at`, waitlist-capacity limits, double-cancel idempotency, oversell invariants — ~25 tests), `tests/test_be_wait_03.py` (`queue_position` computation, FIFO order, null-for-non-waitlisted, per-slot independence, no DB column — 12 tests), `tests/test_reservation_waitlist.py` (creation/capacity/idempotency-replay on waitlisted rows — 9 tests), `tests/test_reservation_waitlist_concurrency.py` (`test_concurrent_cancel_confirmed_and_waitlisted_reservations`), `tests/test_be_exp_01.py` (expiry-driven promotion, batch expiry, concurrent-confirm-vs-expiry races — 9 tests).
- **Member reservations / confirmation**: `tests/test_me_reservations.py` (`test_own_waitlisted_cancel`, `test_cancel_confirmed_promotes_waitlisted`, plus general member CRUD not enumerated here), `tests/test_be_state_01c_pending_creation.py` (pending creation, capacity occupation semantics — 7+ tests), `tests/test_be_state_01d_confirm.py` (`test_member_confirm_preserves_promoted_from_waitlist_at`, `test_member_confirm_waitlisted_returns_409`, `test_guest_token_confirm_waitlisted_returns_409`), `tests/test_be_state_01b_envelopes.py` (`test_status_filter_waitlisted` and envelope shape tests), `tests/test_reservation_lookup_token.py` (guest token cancel/promotion), `tests/test_pending_confirmation_schema.py`, `tests/test_reservation_cancellation.py`, `tests/test_reservation_concurrency.py`, `tests/test_reservation_idempotency.py`.
- **No test in `tests/` targets the header/nav or any frontend rendering** — backend tests are pure API-level pytest, as expected.

**Grep results for `header`/`nav`** across `frontend/tests` and `tests/`: **no matches**. There is currently no automated test — frontend or backend — that asserts on header nav link presence, labels, or guest/member nav differences. Any future header change is currently **untested** except incidentally via the `'Sign in'` button-text assertion in `flow_member_reservation_pending.spec.js:71`.

---

## 9. Exact Future Change File List

**Window A owned files** (frontend-only, no backend contract change required):
- `frontend/src/components/layout/Header.jsx` — add WAITLIST/CONFIRMATION links, reconcile label text (LOGIN/LOGOUT vs. current "Sign in"/"Sign out"), reconsider unconditional THANKS link for guests.
- `frontend/src/routes/Waitlist.jsx` — add `API_MODE` live branch (own-entry display only, per the privacy analysis in §5).
- `frontend/src/components/waitlist/WaitlistForm.jsx`, `frontend/src/components/waitlist/WaitlistQueue.jsx` — adapt for live/mock duality analogous to `ReservationForm.jsx`/`ReservationResultPanel.jsx`.
- `frontend/src/routes/Confirmation.jsx` — replace hard redirects with in-place empty states for "member no pending" and "guest no token" cases.
- `frontend/src/components/confirmation/PendingConfirmationView.jsx` — align not-found/empty copy with locked Chinese strings; reconsider disabled-vs-hidden Confirm button on expiry.
- `frontend/src/data/mockWaitlistQueue.js` — retained as demo fallback, not deleted (per FE-UI-02 precedent of keeping mock scenarios for demo mode).

**Backend additive read-only files if required**: **None identified as strictly required** for the gaps found — `MemberReservationRead`/`ReservationRead` already expose everything the frontend gaps need (`queue_position`, `promoted_from_waitlist_at`, `expires_at`, `created_at`, `status`). The **only** scenario requiring a new backend file/endpoint is if a future decision is made to show *other customers'* waitlist entries on `/waitlist` (a new `GET /slots/{id}/waitlist`-style endpoint with privacy-safe fields) — this is explicitly **not** decided here and is called out as an open product question in §11, not a required change.

**Shared files requiring integration ownership** (touch both intent and evidence, coordinate before changing): `frontend/src/api/reservations.js` (already dual-mode; adding waitlist-list live support touches both mock and live paths), `frontend/src/api/client.js` (`API_MODE`/`apiFetch` — foundational, any change here affects every route).

**Files Window B (or any future window) must not modify** (per `.claude/CLAUDE.md` and `docs/specs/FE-UI-02.md` "Forbidden" list, both already in force in this repo): `app/services/reservation.py` (`_promote_one_waitlisted`, `_expire_if_overdue`, `_compute_queue_position` — reservation-core transaction/promotion logic is explicitly reserved to the human maintainer per `.claude/CLAUDE.md`), `app/models/reservation.py`, `alembic/` migrations, any DB schema, `app/api/routers/*` request/response contracts, `jmeter/` and load-test scripts, `docs/api/openapi.json`.

---

## 10. Recommended Implementation Slice

**Task 1 — Navigation and Confirmation shell (45–60 min)**
- Acceptance criteria: `Header.jsx` renders WAITLIST and CONFIRMATION links for both guest and member; LOGIN/LOGOUT vs. current "Sign in"/"Sign out" label decision is made explicit (either rename, matching the locked spec text, or document as an intentional deviation); guest header no longer shows THANKS (or the deviation is explicitly accepted and documented); `Confirmation.jsx` shows an in-place empty state (目前沒有待確認訂位-equivalent) instead of redirecting for "member no pending" and "guest no token."
- Tests: update `frontend/tests/e2e/flow_member_reservation_pending.spec.js:71` if the "Sign in" button text changes; no new automated header test exists today, so manual/Playwright verification is the only check unless a new test is added.
- Evidence: route/label table in §3 of this report; `Header.jsx:5-11,46-108`; `Confirmation.jsx:95-99`; `PendingConfirmationView.jsx:119-121,230-244`.
- Risks: breaking the existing Playwright login-button assertion; changing THANKS visibility could affect any manual demo script that currently relies on it being globally visible (check `docs/demo-script.md`/`docs/demo/SEATPULSE_DEMO_SCRIPT.md` before removing).

**Task 2 — Live Waitlist (own-entry only) (60–90 min)**
- Acceptance criteria: `/waitlist` in live mode shows the current user's own real waitlist entry (guest via token from a just-created reservation, or member via `GET /me/reservations?status=waitlisted`) with real `queue_position`; mock mode is preserved unchanged as a fallback/demo; no other customer's name/email is fetched or displayed (no new "list all" endpoint is called).
- Tests: new Playwright spec (e.g. `flow_waitlist_live_display.spec.js`) analogous to `flow_member_waitlist_queue_position.spec.js` but targeting `/waitlist` instead of `/account/reservations`.
- Evidence: §5 (Waitlist Audit), `app/schemas/me_reservation.py:29`, `app/schemas/reservation.py:31`.
- Risks: scope creep toward a multi-customer list endpoint (explicitly out of prior scope per `docs/specs/FE-UI-02.md:47`); must not add a backend endpoint without a separate spec/approval per `.claude/CLAUDE.md`.

**Task 3 — Promotion and cancellation surfacing on `/waitlist` (30–60 min)**
- Acceptance criteria: if a member's waitlisted entry is live and gets promoted, `/waitlist` (or a link from it) surfaces the same "候補名額已釋出" state already implemented in `MemberReservations.jsx:124-135`; cancellation from `/waitlist` calls the real cancel endpoint instead of only resetting local state.
- Tests: extend the Task 2 Playwright spec to cover promotion detection (poll `GET /me/reservations` after an API-driven cancel of the occupying reservation, similar to the "optional" note in `docs/specs/FE-UI-02.md:192-193`).
- Evidence: `app/services/reservation.py:45-65`; `MemberReservations.jsx:93-135`.
- Risks: promotion timing is server-driven (lazy, on next mutating/read call per `_expire_if_overdue`/`_promote_one_waitlisted`) — UI must poll or refetch-on-focus like `PendingConfirmationView.jsx:139-150`, not assume real-time push (no WebSocket per scope guard).

**Task 4 — Regression tests (30–45 min)**
- Acceptance criteria: full `npx playwright test` run (desktop + mobile) passes for all non-skipped specs; `npm run build` succeeds; backend `pytest` suite (already existing, untouched) still passes to confirm no accidental backend contract change.
- Tests: run existing suite as-is; add any new specs from Tasks 1-3.
- Evidence: `docs/specs/FE-UI-02.md:261-279` (Acceptance Criteria list, still a useful checklist even though that spec is closed).
- Risks: low if Tasks 1-3 stayed frontend-only.

---

## 11. Unknowns and Blockers

- **`ReservationResultPanel.jsx` and `ReservationForm.jsx` were not read in full during this audit** (only referenced via imports in `Reservation.jsx`). Whether the Reservation-page's own countdown/expiry display (mentioned in the required-behavior spec as needing to "match Confirmation's countdown") is implemented identically, or at all, in the result panel is **unconfirmed** — flagged for follow-up reading before Task 1/4 sign-off.
- **Whether a multi-customer "who else is waiting" list is actually wanted** for `/waitlist` is a product decision, not something resolvable from repository evidence alone. `docs/specs/FE-MEMBER-01B.md` (referenced by FE-UI-02 as the origin of "guest waitlist display... out of scope") was not read in this audit; its exact current scope boundary should be re-confirmed before Task 2.
- **Demo-script dependency on the current Header/THANKS behavior**: `docs/demo-script.md` and `docs/demo/SEATPULSE_DEMO_SCRIPT.md` were listed but not read; if the live demo relies on THANKS being visible to guests, removing it per the locked spec could break the demo walkthrough. Needs confirmation before Task 1.
- **No frontend unit-test runner exists** — if future component-level tests are wanted for the Header/Waitlist/Confirmation changes, a test runner (Vitest, etc.) would need to be added; this itself is a scope decision, not assumed here.

---

## 12. Scope Guard

The following are explicitly **prohibited** for the future Window A implementation, regardless of any finding in this audit:
- New reservation lifecycle states or transitions.
- New authentication architecture (session model, OAuth, SSO, refresh-token redesign, etc.).
- Email or SMS notifications.
- WebSocket or SSE real-time updates.
- A new admin system or admin-facing UI.
- Any new database schema or migration.
- Any change to reservation transaction/locking logic (`SELECT ... FOR UPDATE`, confirmed-count computation, full/waitlist branching, promotion ordering, concurrency assertions — all reserved per `.claude/CLAUDE.md`).
- Any change to the waitlist promotion rule itself (`_promote_one_waitlisted` ordering/semantics).
- Animation framework additions.
- Microservices decomposition.
- Kafka, Kubernetes, or any infrastructure/orchestration change.
- Jira or other project-management automation.
- MCP server or Claude Code plugin work.

---

## 13. Conclusion

- **Can Window A implementation proceed?** Yes, for the two concrete frontend-only gaps identified (header nav completeness/labels, `/waitlist` live-data wiring, and the Confirmation empty/expiry-state refinements) — all are additive, frontend-scoped changes with no backend contract change required.
- **Are backend additive read-only fields required?** **No** for the gaps found in this audit — `queue_position`, `promoted_from_waitlist_at`, `expires_at`, `created_at`, and `status` are already exposed by `MemberReservationRead`/`ReservationRead`. A backend change (new list-by-slot endpoint) would only become necessary if a future product decision explicitly wants to show *other customers'* waitlist entries on `/waitlist` — flagged as **uncertain/deferred**, not required today.
- **Password classification**: **Correct — ordinary password accepted and backend hashes before storage** (§7), corroborated by dedicated backend pytest coverage.
- **Highest-risk modification**: wiring `/waitlist` to live data. The risk is not technical (all needed fields exist) but scope/privacy — any attempt to reproduce the current mock UI's "see other guests in line" experience with real data would require a new backend endpoint and a explicit decision about what customer data is safe to expose, which is outside this audit's and Window A's frontend-only mandate.
- **Remaining user clarifications needed**: (1) confirm whether `/waitlist` should show only the current user's own entry (no backend change) or a fuller queue view (requires a new backend spec); (2) confirm whether the Header's "Sign in"/"Sign out" labels should be literally renamed to LOGIN/LOGOUT or the locked spec's label casing is illustrative only; (3) confirm whether guests should retain the THANKS nav link (current behavior) or lose it to match the locked guest-header spec exactly; (4) confirm demo-script compatibility before changing Header/THANKS visibility.
