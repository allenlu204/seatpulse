# SeatPulse Window A — Round 2 — Live Waitlist (FE-WAIT-02) — Implementation Evidence

> **Q91 Correction Addendum:** The original Round 2 pass displayed a "Party size" row with the placeholder text `後端未提供此欄位` on the live Waitlist card. Q91 is now locked as Option A: v1 omits party size entirely — no label, no placeholder text, no fabricated value, and no backend change of any kind. See §4a and §15 for the full correction record.

## 1. Branch and Starting HEAD

- **Branch:** `feat/final-ui-functional`
- **Starting HEAD:** `c63c6cbf746fd78cbe71bdaca7ae09252e10d873` (unchanged throughout — no commit was created)
- **Pre-existing worktree state:** clean (confirmed via `git status --short --branch` before any change).

## 2. Files Changed

```
 M frontend/src/routes/Waitlist.jsx
 M frontend/tests/e2e/flow_member_waitlist_queue_position.spec.js
?? frontend/src/components/waitlist/GuestWaitlistLoginPrompt.jsx
?? frontend/src/components/waitlist/MemberActiveWaitlist.jsx
?? frontend/src/components/waitlist/WaitlistActiveCard.jsx
?? docs/agents/final_ui_impl_functional_round2.md (this report)
```

Plus 6 new untracked evidence screenshots (`flow5-*.png`, see §11).

No other file was modified. In particular: `frontend/src/data/mockWaitlistQueue.js` exists and is **byte-identical** to `HEAD` (confirmed via `git status --short -- frontend/src/data/mockWaitlistQueue.js` returning no output) — see §3 for why it was kept, not deleted. No file under `app/`, `alembic/`, `frontend/src/routes/Reservation.jsx`, `frontend/src/components/reservation/*`, `frontend/src/api/restaurants.js`, `frontend/src/data/mockSlots.js`, `frontend/src/components/layout/Header.jsx`, `frontend/src/components/home/WixHomeHeader.jsx`, `frontend/src/routes/Confirmation.jsx`, `frontend/src/components/confirmation/PendingConfirmationView.jsx`, `frontend/src/routes/Home.jsx`, `About.jsx`, `Future.jsx`, `package.json`, `package-lock.json`, or any Docker/env file appears in the diff — verified explicitly via a scoped `git diff --stat` against that exact file list (empty output).

## 3. Fake-Data Removal Evidence

**What was removed from the production (live-mode) path:** `frontend/src/routes/Waitlist.jsx` no longer renders `WaitlistForm` (the mock "join queue" form, explicitly self-labeled `"Mock only — no API call is made"`) or the old `WaitlistQueue` component (which rendered the hard-coded named entries from `mockWaitlistQueue.js`: "Jordan M.", "Sam T.", "Riley K.", "Morgan L.") for either guest or authenticated-member users in live mode (`API_MODE === 'live'`). Live mode now renders `GuestWaitlistLoginPrompt` (guest) or `MemberActiveWaitlist` (member) instead — both built entirely from real `GET /me/reservations` data, zero fabricated entries.

**Why `mockWaitlistQueue.js` was NOT deleted:** repository search (`grep -rln "mockWaitlistQueue\|DEMO_SLOT_ID\|DEMO_RESTAURANT_ID"`) found it is still legitimately referenced by:
- `frontend/src/routes/Waitlist.jsx`'s new `MockWaitlistExperience()` — the **mock-mode-only** (`API_MODE !== 'live'`) branch, unchanged from before this round, following the exact same mock/live duality pattern already established by `Confirmation.jsx` and `Reservation.jsx` elsewhere in this codebase.
- `frontend/src/api/reservations.js`'s `listWaitlistQueue()` mock adapter (guarded by `assertMockMode()`) and its inline `mockWaitlistQueue[0]` reference in the mock cancel-reservation flow.
- `frontend/src/api/index.js`'s re-export of `DEMO_SLOT_ID`/`DEMO_RESTAURANT_ID`.

Per the task's own deletion criteria ("may be deleted only if no test or other route legitimately uses it... zero remaining references"), this file does **not** qualify for deletion — it is still a real, in-use dependency of the mock/demo developer experience, not a stray orphan. Deleting it would break `API_MODE !== 'live'` builds. What changed is that the **live, production-facing path no longer touches it at all** — confirmed by `MemberActiveWaitlist.jsx` and `GuestWaitlistLoginPrompt.jsx` having zero imports from `frontend/src/data/mockWaitlistQueue.js` or `frontend/src/data/mockRestaurants.js`/`mockSlots.js`.

## 4. Member Data-Source Map

No new API client file was created — `frontend/src/api/memberReservations.js` and `frontend/src/api/restaurants.js` already exposed everything required (both files were only **read**, not modified):

| Card field | Source | Function |
|---|---|---|
| Restaurant name | `GET /restaurants` → matched by `restaurant_id` | `listRestaurants()` (`frontend/src/api/restaurants.js`), same lookup pattern as `frontend/src/routes/MemberReservations.jsx`'s `getRestaurantLabel()` |
| Reservation date / time range | `starts_at` / `ends_at` | `GET /me/reservations` → `MemberReservationRead.starts_at/ends_at` |
| Status | `status` | `MemberReservationRead.status` (`"waitlisted"` / `"pending_confirmation"`) |
| Queue position | `queue_position` | `MemberReservationRead.queue_position` (computed server-side, `_compute_queue_position` in `app/services/reservation.py:117`; null when not applicable) |
| Created-at | `created_at` | `MemberReservationRead.created_at` |
| Promotion detection | `promoted_from_waitlist_at` | `MemberReservationRead.promoted_from_waitlist_at` (non-null = promoted from waitlist) |
| Expiry filtering | `expires_at` + envelope `server_now` | `MemberReservationListResponse.server_now`, `MemberReservationRead.expires_at` |
| Confirmation link identifier | `id` | Same `/confirmation?id=<id>` strategy already used by `MemberReservations.jsx`'s "View Confirmation" link — no new route contract |
| Cancellation | `POST /me/reservations/{id}/cancel` | `cancelMemberReservation()` (`frontend/src/api/memberReservations.js`) — same function `MemberReservations.jsx` already uses |

All of the above were read directly from `app/schemas/me_reservation.py` (`MemberReservationRead`, `MemberReservationListResponse`) and `frontend/src/api/memberReservations.js` before writing any code — no field name was assumed.

**Missing field, reported rather than invented (per the task's explicit instruction):** the task's "MEMBER WAITLIST CARD" section requires a "Party size" field. Repository evidence shows this field **does not exist anywhere in the reservation data model**:
- `app/models/reservation.py`'s `Reservation` SQLAlchemy model has no `party_size` column.
- `app/schemas/me_reservation.py`'s `MemberReservationRead` has no `party_size` field.
- `frontend/src/api/apiContractNotes.js` (a pre-existing, dedicated backend-contract-audit file) explicitly documents: *"partySize (party_size) does NOT exist in ReservationCreate. The backend has no party size."* and lists it under `mustRemainMock`/`mustNotBeGuessed`.
- `frontend/src/routes/MemberReservations.jsx` — the existing, already-approved live real-data page for member reservations — does **not** display party size anywhere either, corroborating that this is a known, standing gap, not an oversight specific to this round.

**Superseded by Q91 (see §4a):** the original implementation rendered a "Party size" row with placeholder text `後端未提供此欄位` instead of a fabricated number. Q91 locked a different, stricter decision — omit the field entirely for v1 — which is now implemented. The paragraph above is kept for the historical record of how the missing field was discovered; §4a is the current, authoritative behavior.

## 4a. Q91 Correction — Party Size Omitted for v1 (Locked, Option A)

**Decision:** Q91 is locked as Option A — for v1, the Waitlist card does not display party size at all. No database column, no migration, no `ReservationCreate`/`MemberReservationRead` field, no fake party-size value, and no placeholder text (`後端未提供此欄位` or any equivalent) is shown anywhere on the production/live card.

**Why:** `party_size` does not currently exist in the backend reservation model or schema — re-confirmed for this correction:
- `app/models/reservation.py`'s `Reservation` SQLAlchemy model: no `party_size` column (only `id`, `slot_id`, `customer_id`, `status`, `idempotency_key`, `public_lookup_token`, `expires_at`, `confirmed_at`, `promoted_from_waitlist_at`, `cancellation_reason`, `created_at`, `updated_at`, `cancelled_at`).
- `app/schemas/me_reservation.py`'s `MemberReservationRead`: no `party_size` field.
- `frontend/src/api/apiContractNotes.js`: explicitly documents `party_size` as absent from `ReservationCreate`/`ReservationRead` and lists it under `mustNotBeGuessed`.

**What changed in code:** `frontend/src/components/waitlist/WaitlistActiveCard.jsx` — the entire "Party size" grid cell (label + placeholder value) was deleted, not just its text. The card's field grid now renders exactly three cells: `Reservation date`, `Time range`, `Status`. A code comment documents the Q91 decision in place of the removed cell so the omission reads as intentional, not missing markup. `frontend/tests/e2e/flow_member_waitlist_queue_position.spec.js`'s card test was updated to assert the **absence** of both `Party size` (as a label) and `後端未提供此欄位` (as any text), replacing the old assertion that the label was present.

**No backend change was made or considered** — this is a pure frontend/v1-scope decision, consistent with "Do not modify backend files" for this correction. No migration, no request field, no response field was added anywhere in `app/`.

**This is a documented v1 limitation, not fabricated data** — if a future round wants party size displayed, the backend would need a schema change (add the column + expose it in `MemberReservationRead`) first; the frontend will not guess or locally track a value that has no server-side meaning.

## 5. Active Waitlist Filtering Rule

Implemented in `frontend/src/components/waitlist/MemberActiveWaitlist.jsx`'s `_isActiveWaitlistItem(r, serverNowMs)`:

```js
function _isActiveWaitlistItem(r, serverNowMs) {
  if (r.status === 'waitlisted') return true
  if (r.status === 'pending_confirmation' && r.promoted_from_waitlist_at != null) {
    if (!r.expires_at) return true
    return Date.parse(r.expires_at) > serverNowMs
  }
  return false
}
```

- Includes: every `waitlisted` reservation, plus `pending_confirmation` reservations **only** when `promoted_from_waitlist_at != null` (the same promotion-detection check already used by `MemberReservations.jsx`'s `isPromoted` flag) **and** not yet expired.
- Excludes: any `pending_confirmation` reservation created directly via the Reservation page (never on the waitlist) — `promoted_from_waitlist_at` is `null` for those, so they never enter this list. This directly satisfies "Do not display unrelated direct pending_confirmation reservations as Waitlist promotions."
- `serverNowMs` comes from the `GET /me/reservations` envelope's `server_now` field (`MemberReservationListResponse.server_now`), parsed once per fetch — **never** `Date.now()` or a client-generated deadline. This satisfies "Use backend server_now and expires_at where available. Do not generate a new expiration deadline from browser page-load time."
- Data is fetched on mount only (no polling), matching the existing, already-approved pattern in `MemberReservations.jsx` (which also does not poll). A newly-expired promotion becomes correctly excluded on the next page load/navigation, consistent with how the rest of the member-facing pages already behave.

## 6. Promotion Filtering Rule (Card Presentation)

`WaitlistActiveCard.jsx` computes `isPromoted = r.status === 'pending_confirmation' && r.promoted_from_waitlist_at != null` and branches:
- **Promoted:** shows only the exact required message `恭喜您候補成功，可前往 Confirmation 頁面決定是否完成這筆訂單`, no "Queue position" field or row at all (not just hidden — the JSX block is conditionally excluded via `{!isPromoted && (...)}`), and a `查看確認頁面` button (styled `<Link>`, not a raw `<a>`, so navigation stays client-side/SPA) to `/confirmation?id=${r.id}` — the exact identifier strategy `MemberReservations.jsx` already uses. No new route, no new query-param contract.
- **Waitlisted (not promoted):** shows the queue-position summary field and the collapsible anonymous detail (§7); no promotion message, no confirmation link.
- Cancellation button is rendered **only** for the non-promoted branch — satisfies "Do not label cancellation as 取消候補 if the order is no longer waitlisted" and "Prefer the existing Confirmation cancellation flow ... unless the repository already safely supports cancellation from the Waitlist card." No cancel action was added to promoted cards; the existing Confirmation-page cancel flow (`PendingConfirmationView.jsx`, unmodified) remains the only cancellation path for a promoted reservation, reached via the `查看確認頁面` link.

## 7. Queue Privacy Design

`AnonymousQueueDetail` (inline in `WaitlistActiveCard.jsx`) renders positions `#1` through `#queue_position` using **only** the current reservation's own `queue_position` (an integer count) and its own `created_at` — never any other customer's record:

- Rows `1..queue_position-1` render a fixed, generic label (`候位中`) with **no name, no id, no timestamp** — there is no data source for these rows beyond the count itself, since the backend (confirmed via `app/api/routers/me_reservations.py`) exposes no endpoint that lists other customers' waitlist entries.
- The last row (`position === queue_position`) is the current user's own row: highlighted (gold border/background, matching the existing `--waitlist-sunlight-gold` design token already used elsewhere in this component tree) and labeled `您的位置`, with the reservation's own `created_at` shown alongside it (`· 建立於 <Taipei timestamp>`) — and nowhere else.
- Invalid/missing `queue_position` (`null`, non-integer, or `< 1`) renders a Chinese unavailable message (`目前無法取得候位順序資訊。` in the collapsed summary row: `候位順序目前無法取得`) instead of any numeric rank — no rank is ever fabricated.
- No new backend endpoint was added or considered for this visualization — it is purely a client-side rendering of the single integer already returned by the existing `GET /me/reservations` response.

## 8. Created-At Timezone Formatting

`WaitlistActiveCard.jsx` defines `_fmtDateTaipei`, `_fmtTimeTaipei`, and `_fmtDateTimeTaipei`, all using `toLocaleDateString`/`toLocaleTimeString`/`toLocaleString` with `timeZone: 'Asia/Taipei'` — the same technique (`Intl` timezone conversion, not manual offset math) already used by `MemberReservations.jsx`'s `_fmtTaipei()` and `PendingConfirmationView.jsx`'s `_fmt()`. `created_at` is shown twice by design, per the task's own two separate requirements: once as a standing card field ("Created-at time converted for display in Asia/Taipei"), and once again only on the current user's highlighted row inside the expanded anonymous queue detail ("Display the current reservation's own created_at time only on the highlighted current-user row").

## 9. Cancellation Behavior

`MemberActiveWaitlist.jsx`'s `handleCancel()` mirrors `MemberReservations.jsx`'s `handleCancel()` pattern exactly (same functions, same branching), translated to Chinese guidance text:
- Calls the existing `cancelMemberReservation(token, reservationId)` — **no new cancellation API** was created.
- On success (`result.ok`): removes the card from local state. This only happens after a confirmed `200` API response — there is no optimistic pre-removal.
- On `401` (`UNAUTHORIZED`): calls `handleUnauthorized()` and redirects to `/login`, same as the existing pattern.
- On `404`: shows `找不到這筆候補訂位，可能已被取消。` and refreshes the list from the server.
- On any other failure (including a forced `500` in the test, and network exceptions): shows `取消候補失敗，請再試一次。` / `連線發生問題，請再試一次。` and leaves the card in place — verified by an explicit Playwright test that intercepts the cancel request once to force a `500`, asserts the card is still visible, then lets the retry through to a real `200` and asserts removal only then (`flow_member_waitlist_queue_position.spec.js`, "cancellation uses the existing cancel endpoint..." test).
- No confirm-dialog interaction was added, since none exists anywhere else in the codebase for cancellation (`MemberReservations.jsx` and `PendingConfirmationView.jsx` both cancel directly on click) — matching "Require the existing confirmation interaction if one already exists" (none does).

## 10. Guest Behavior

`GuestWaitlistLoginPrompt.jsx`:
- Renders in place of the interactive/data area on `/waitlist` (no `<Navigate>`, no redirect of any kind — confirmed by the Playwright assertion `await expect(page).toHaveURL(/\/waitlist$/)` after load).
- `WaitlistHero`, `PromotionExplanation`, `WaitlistCancellationCard`, and `WaitlistRulesCard` — all pre-existing, purely static/educational sections with zero fabricated reservation numbers — are still rendered around it, preserving "the existing Wix-inspired informational content and background" as required. (`SlotFullPanel`'s mock-restaurant capacity numbers and the old `WaitlistForm`/`WaitlistQueue` mock-join-flow were judged too close to "fake reservation data" to keep in the live guest view and were excluded from the live branch — a deliberate scope decision, documented here for reviewer visibility.)
- Chinese guidance text explains login is required: `查看目前的候位訂位需要先登入會員帳號。登入後即可看到您本人的候位順序與候補成功通知。`
- Two styled `<Link>` actions — `登入` → `/login`, `註冊` → `/register` — using the existing routes, no new ones.
- No fake reservations are rendered (verified by an explicit Playwright assertion that none of the four old mock names appear anywhere on the guest page).
- No token-lookup UI was added, per instruction.
- Page heading (`Sign in to view your waitlist`) is English; all guidance/button text is Chinese — consistent with the project's established language rules from prior rounds.

## 11. Tests and Exact Results

**Test file:** `frontend/tests/e2e/flow_member_waitlist_queue_position.spec.js` — extended (not replaced), per instruction. The original Flow 2 test (`waitlist queue position matches API value`, targeting `/account/reservations`) was left **byte-for-byte unchanged**.

**New tests added** (`test.describe('Live Waitlist page (FE-WAIT-02)', ...)`, run on both `desktop` and `mobile` Playwright projects):

| # | Test | Requirements covered |
|---|---|---|
| 1 | `guest /waitlist shows a login-required state and no fake order` | 1, 2 |
| 2 | `member card shows required fields, collapsed queue detail, and only the current user highlighted` | 3, 4, 5, 6, 7, 8 |
| 3 | `cancellation uses the existing cancel endpoint and only removes the card on success` | 9, 10, 11 |
| 4 | `promoted reservation shows the success message, hides queue position, and links to Confirmation` | 12, 13, 14 |
| 5 | `an already-expired promoted reservation is not retained in the active area` | 15 |
| — | (unchanged) `waitlist queue position matches API value` | 16 |

Each isolated test creates its own restaurant/slot via API (`createRestaurantAndSlot()` helper) to avoid any interference with the untouched Flow 2 fixtures or with each other.

**Exact results, all executed for real against the live backend (port 8001) and this worktree's own frontend dev server (port 5173, confirmed via process inspection to belong to `project_seatpause_ui_a`, not a sibling worktree):**

| Command | Result |
|---|---|
| `git diff --check` | **PASS** — no whitespace/conflict-marker errors. |
| `cd frontend && npm run build` (`vite build`) | **PASS** — "111 modules transformed" (108 + 3 new components), no errors or warnings. |
| `npx playwright test tests/e2e/flow_member_waitlist_queue_position.spec.js` | **PASS — 12/12** (6 tests × desktop/mobile). |
| `npx playwright test tests/e2e/flow_header_and_confirmation_states.spec.js` | **PASS — 17/17 run, 1 intentionally skipped** (pre-existing mobile-only hamburger test, skipped on the desktop project by design). |
| `npx playwright test tests/e2e/flow_member_reservation_pending.spec.js` | **PASS — 2/2.** |

Two real bugs were found and fixed by actually running the tests (not claimed from inspection alone):
1. The card test initially asserted `queue_position` from the **create** response (`POST /me/reservations`), which returned `null` — the backend only attaches `queue_position` on the **list** response (`GET /me/reservations`, via `_attach_queue_positions` in `app/services/reservation.py:428`). Fixed by fetching via `GET /me/reservations` after creation, mirroring the exact pattern the pre-existing Flow 2 test already used. Test-only fix, not an application bug.
2. `WaitlistActiveCard.jsx`'s "您的位置" label had the created-at suffix nested inside the same `<span>`, so an exact-text Playwright match (and any exact-text screen-reader-style read of that node) would see `"您的位置 · 建立於 ..."` as one merged string. Fixed by making them sibling `<span>` elements so `您的位置` is its own isolated text node — a genuine, if minor, application markup fix (§ "Files Changed" — `WaitlistActiveCard.jsx`).

No screenshot/evidence file was overwritten by these test runs beyond what's listed in §12 as intentional; unrelated regenerated committed screenshots were restored (§12).

## 12. Screenshot Evidence

**New (untracked, this round's evidence):**
- `frontend/e2e/screenshots/flow5-desktop-guest-login-required.png` / `flow5-mobile-guest-login-required.png` — guest login-required state, Hero preserved, `登入`/`註冊` buttons.
- `frontend/e2e/screenshots/flow5-desktop-member-card-expanded.png` / `flow5-mobile-member-card-expanded.png` — member card with all required fields, expanded anonymous queue (`#1` anonymous, `#2` "您的位置" highlighted with its own created-at).
- `frontend/e2e/screenshots/flow5-desktop-promoted-card.png` / `flow5-mobile-promoted-card.png` — captured after clicking `查看確認頁面`, landing on `/confirmation?id=...` showing a live `179:58` countdown sourced from the backend's `expires_at`, confirming the navigation and identifier strategy both work end-to-end.

All three were visually inspected (not just asserted) before finalizing this report.

**Restored (tracked, unrelated to this round — regenerated as a side effect of running the required regression specs, reverted to `HEAD` via `git checkout --`):**
`flow1-desktop-confirmation.png`, `flow1-desktop-login.png`, `flow1-desktop-reservation-step3.png`, `flow1-mobile-confirmation.png`, `flow1-mobile-login.png`, `flow1-mobile-reservation-step3.png`, `flow2-desktop-reservation-page.png`, `flow2-desktop-waitlist.png`, `flow2-mobile-reservation-page.png`, `flow2-mobile-waitlist.png`, `flow4-desktop-confirmation-expired.png`, `flow4-desktop-member-confirmation-empty.png`, `flow4-desktop-member-header.png`, `flow4-mobile-confirmation-expired.png`, `flow4-mobile-member-header.png`.

`frontend/test-results/` (Playwright's own ephemeral trace/video output) was deleted after each run and was never staged.

## 13. Risks and Unresolved Issues

- **Party size is not displayable with real data** (§4) — this is a pre-existing backend-schema gap (confirmed via `apiContractNotes.js`, the `Reservation` model, and `MemberReservationRead`), not something this round could or should fix (backend changes are explicitly out of scope). The card is transparent about this rather than fabricating a number; a future backend change (`party_size` column + schema field) would be required to close this gap for real.
- **No polling/live-refresh on `/waitlist`.** The active list is fetched once per page load, matching `MemberReservations.jsx`'s existing behavior. A promotion that happens *while the member is already sitting on the page* will not appear until they navigate away and back (or reload). This matches existing precedent elsewhere in the app and was not flagged as a requirement, but is worth noting as a UX limitation.
- **Restaurant name resolution depends on `GET /restaurants` succeeding.** If that call fails while `GET /me/reservations` succeeds, cards fall back to `Venue <id-prefix>…`, identical to `MemberReservations.jsx`'s existing fallback — not a new risk introduced by this round.
- **`SlotFullPanel`/mock join-form exclusion from the live guest view was a judgment call**, not explicitly mandated line-by-line by the task (which asked to preserve "informational composition" while also forbidding "fake reservations"). Documented in §10 for reviewer visibility in case the intent was to keep `SlotFullPanel` visible to guests too.
- **The "expired promoted reservation" test uses a network-mocked fixture item**, not a genuinely time-expired real backend record (the real promotion window is 180 minutes — infeasible to wait out in a test, and the duration is protected backend logic that must not be altered). The mock is clearly labeled as a synthetic test fixture in code comments and does not change what the running application does with real data — it only proves the client-side filter rule in `_isActiveWaitlistItem`.

## 14. Confirmation: No Backend, Reservation, Header, Package-Manifest, Docker, or Environment Files Changed

Explicitly verified via `git diff --stat` scoped to the exact forbidden-file list from the task (`Reservation.jsx`, `RestaurantSelector.jsx`/`SlotSelector.jsx`, `frontend/src/api/restaurants.js`, `frontend/src/data/mockSlots.js`, `Header.jsx`, `WixHomeHeader.jsx`, `Confirmation.jsx`, `PendingConfirmationView.jsx`, `Home.jsx`, `About.jsx`, `Future.jsx`, all of `app/`, `alembic/`, `package.json`/`package-lock.json` at both repo root and `frontend/`, `docker-compose.yml`, `Dockerfile`, `.env`) — the command produced **no output**, confirming zero changes across all of them. The Docker backend on port 8001 was never stopped (confirmed reachable and healthy throughout this session).

## 15. Q91 Correction — Validation Results

**Update — actual re-run completed (this pass):** port 5173 was re-checked and found free (Window B's dev server was no longer running; `curl http://localhost:5173` → not reachable). This worktree's own dev server was started (`VITE_API_MODE=live VITE_API_BASE_URL=http://localhost:8001 npx vite --host localhost --port 5173`), confirmed via process inspection to resolve to `project_seatpause_ui_a\frontend\...\vite.js`. The Docker backend on port 8001 was confirmed healthy (`{"status":"ok"}`) throughout.

| Command | Result |
|---|---|
| `git diff --check` | **PASS** — no whitespace/conflict-marker errors. |
| `cd frontend && npm run build` | **PASS** — "111 modules transformed", no errors or warnings. |
| `npx playwright test tests/e2e/flow_member_waitlist_queue_position.spec.js` | **PASS — 12/12** (6 tests × desktop/mobile, including the unchanged pre-existing Flow 2 test). |

No failure occurred and no application code change was required — the Q91 correction (§4a) introduced no regression. Actual, test-verified outcome for each validation item (superseding the code-review-only pass recorded further below):
1. No Waitlist card displays `後端未提供此欄位` — asserted `toHaveCount(0)` in the "member card shows required fields..." test; passed on both projects.
2. No fake party-size value appears — asserted `getByText('Party size', {exact:true})).toHaveCount(0)` in the same test; passed on both projects.
3. Guest Waitlist remains correct — "guest /waitlist shows a login-required state and no fake order" passed on both projects.
4. Member waitlisted cards remain correct — restaurant/date/time-range/status/queue-position/created-at all asserted visible; passed on both projects.
5. Queue detail initially collapsed, then anonymous `#1..#N` rows appear on expand, with only the current user's row highlighted and no other customer's name/email present — all asserted in the same test; passed on both projects.
6. Cancellation: a forced `500` leaves the card in place with a Chinese error message; the real (existing) cancel endpoint then returns `200` and only then is the card removed — passed on both projects.
7. Promoted reservation shows the exact success message, no queue-position field, and `查看確認頁面` navigates to `/confirmation?id=<id>` which renders the real countdown — passed on both projects.
8. An already-expired promoted reservation (injected via a network-mocked test fixture, not real backend data) is correctly excluded from the active area — passed on both projects.
9. No backend, Reservation, Header, package-manifest, Docker, or env file changed — confirmed via the same scoped `git diff --stat` check as §14 (empty output), re-verified this pass.

**Screenshot side effects from this run:** the pre-existing Flow 2 test (`waitlist queue position matches API value`, unchanged) regenerated its own tracked evidence screenshots (`flow2-desktop-reservation-page.png`, `flow2-desktop-waitlist.png`, `flow2-mobile-reservation-page.png`, `flow2-mobile-waitlist.png`) as an unavoidable side effect of running the file — these were restored to their committed `HEAD` versions via `git checkout --` immediately after the run, per the same screenshot-hygiene policy used throughout this branch's rounds. The `flow5-*.png` Round 2 evidence screenshots were regenerated in place (same file paths, still untracked/new — no hygiene action needed for untracked files).

---

*(Historical record below: the code-review-only validation performed before this pass's actual test run, kept for traceability.)*

**Validation checklist, verified by code review + prior same-session test evidence (§11) pending the actual re-run:**
1. No Waitlist card displays `後端未提供此欄位` — confirmed by source: the string no longer appears anywhere in `WaitlistActiveCard.jsx` (`grep` returns zero matches in `frontend/src/components/waitlist/`).
2. No fake party-size value appears — confirmed: no `party_size`/`partySize` reference exists in `WaitlistActiveCard.jsx`, `MemberActiveWaitlist.jsx`, or `GuestWaitlistLoginPrompt.jsx` (only the untouched mock-mode-only `WaitlistForm.jsx`/`WaitlistQueue.jsx` still reference `partySize`, which is correct and out of scope — they are never reached in live mode).
3. Guest Waitlist remains correct — `GuestWaitlistLoginPrompt.jsx` was not touched by this correction at all.
4. Member waitlisted cards remain correct — only the party-size grid cell was removed; restaurant, date, time range, status, queue position, created-at, and the two buttons are all unchanged in `WaitlistActiveCard.jsx`.
5. Promotion cards remain correct — the `isPromoted` branch (message + `查看確認頁面` link, no queue position) was not touched.
6. Cancellation success/failure behavior remains correct — `MemberActiveWaitlist.jsx`'s `handleCancel()` was not touched by this correction.
7. No backend, Reservation, Header, package-manifest, Docker, or env file changed — confirmed via the same scoped `git diff --stat` check as §14 (empty output).
