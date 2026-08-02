# SeatPulse Final UI — Window B Round 1 Implementation Evidence

## 1. Branch and Starting HEAD

- **Branch:** `feat/final-ui-reservation-visual` (confirmed via `git branch --show-current`)
- **Starting HEAD:** `1ddc4392796e38ded7148952dba878282606de73`
- **Pre-existing worktree state:** clean except the untracked audit report `docs/agents/final_ui_audit_visual_01.md` (not modified by this round).

## 2. Files Changed

```
 M frontend/src/api/restaurants.js
 M frontend/src/components/reservation/RestaurantSelector.jsx
 M frontend/src/data/mockSlots.js
 M frontend/src/routes/Reservation.jsx
?? docs/agents/final_ui_impl_visual_round1.md (this report)
?? frontend/tests/e2e/flow_reservation_restaurant_date_time.spec.js
```

No new CSS file was created. All new UI (date/time `<select>` controls, restaurant centering/hiding, reset button) uses the same inline `style={{ ... }}` + CSS custom-property convention already used throughout `RestaurantSelector.jsx`, `SlotSelector.jsx`, and `Reservation.jsx` — the codebase has no dedicated reservation stylesheet today, so introducing one would have been a net-new pattern rather than the smallest change. `frontend/src/index.css` was **not** touched.

Two files outside the "expected files" list in the task brief were touched, both additive-only and required for the date feature to work honestly (not guessed):

- **`frontend/src/api/restaurants.js`** — added a `startsAt` field (raw `starts_at` ISO string) to `_normalizeSlot()`. Without this, there is no machine-readable timestamp on live-mode slot objects to group by date; `timeLabel`/`serviceLabel` are pre-formatted display strings only. This is a pure addition — no existing field was renamed, removed, or changed in meaning.
- **`frontend/src/data/mockSlots.js`** — added a matching `startsAt` ISO field to each of the 9 existing mock slot entries (dates `2028-09-02` = Saturday, `2028-09-03` = Sunday, verified against the existing `serviceLabel` weekday text) so mock/dev mode exercises the same date-grouping code path as live mode. No mock restaurant count was expanded and no existing mock field (`timeLabel`, `displayState`, capacity counts) was changed.

## 3. Restaurant Selection State Flow

- `Reservation.jsx` still owns `selectedRestaurantId` as the single source of truth; `RestaurantSelector` receives `selectedId` (unchanged prop name) plus a new `onReset` prop.
- **Initial state:** `RestaurantSelector` renders `restaurants.map(...)` in the original `display:grid; gridTemplateColumns: repeat(auto-fit, minmax(min(280px,100%),1fr))` layout, pixel-identical to before selection — no restructuring happens until a card is clicked.
- **After selection:** the container switches to `display:flex; justifyContent:'center'` (an instant layout-mode change — CSS cannot transition `display` itself) and each non-selected card gets `opacity:0, transform:'scale(0.85)', maxWidth:0, overflow:'hidden', pointerEvents:'none'` with `transition: 'opacity 0.25s ease, transform 0.25s ease, max-width 0.25s ease'` — a native CSS transition, no animation package added (`RestaurantSelector.jsx:34-73`).
- Hidden cards also get `aria-hidden="true"` and `tabIndex={-1}`, and their `onClick`/`onKeyDown` handlers are guarded to no-op (`RestaurantSelector.jsx:45-58`) — belt-and-suspenders alongside `pointerEvents:none`.
- **Reset button:** `重新選擇餐廳` (`RestaurantSelector.jsx:175-181`), rendered only when `hasSelection` is true, wired to a **new, separate** handler `handleResetRestaurant` in `Reservation.jsx:138-144`:
  ```js
  function handleResetRestaurant() {
    setSelectedRestaurantId(null)
    setSelectedSlotId(null)
    setSelectedDate(null)
    setResult(null)
    setLiveData(null)
  }
  ```
  This is local `setState` only — it does not call `cancelReservation`, `cancelReservationByToken`, or `apiFetch` in any form, and is intentionally **not** a reuse of the pre-existing `handleReset` (`Reservation.jsx:270-273`, which only clears the result panel and is still used unmodified by `ReservationResultPanel`'s `onReset` prop). The label `取消訂位` does not appear anywhere in the diff.

## 4. Date Derivation and Timezone Strategy

Documented in code at `Reservation.jsx:20-44`. Single strategy, used everywhere dates are grouped or compared:

```js
function toLocalDateKey(isoString) {
  const d = new Date(isoString)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}
```

This uses the browser's **local** `Date` getters (`getFullYear`/`getMonth`/`getDate`), never `getUTC*` and never a substring of the raw ISO string (`toISOString().slice(0,10)` would read the UTC calendar day, which can be off by one from the viewer's local day near midnight boundaries). `toLocalDateLabel` (`Reservation.jsx:38-44`) formats the same `Date` object with `toLocaleDateString('en-US', { weekday:'short', month:'short', day:'numeric' })` for the dropdown option text.

`dateGroups` (`Reservation.jsx:103-111`) is a `useMemo` over `slots` that buckets by `toLocalDateKey(s.startsAt)`, sorted lexicographically (safe because the key format `YYYY-MM-DD` sorts chronologically as a string).

`effectiveDate` (`Reservation.jsx:118-120`) is **derived, not stored**: it's `selectedDate` if that key still exists in the current `dateGroups`, otherwise the earliest group's key. `selectedDate` itself is reset to `null` on every restaurant selection (`handleSelectRestaurant`, `Reservation.jsx:127-133`) and on reset, so the "default to earliest date after restaurant selection" requirement falls out of the derivation with no extra `useEffect` and no one-render flash of an unfiltered list.

## 5. Slot Filtering Behavior

`slotsForDate` (`Reservation.jsx:122-125`) filters the full `slots` array (unchanged — still the complete, unfiltered response from `listSlotsByRestaurant`) down to `toLocalDateKey(s.startsAt) === effectiveDate`. This is passed to `<SlotSelector slots={slotsForDate} .../>` instead of the raw `slots`; `SlotSelector.jsx` itself is **unchanged** — it has no knowledge of dates and simply renders whatever array it's given.

Root cause confirmed unchanged from the audit: the backend still returns all ~42 slots per restaurant (7 days × 6 ranges) from `GET /restaurants/{id}/slots` with no date parameter — filtering is 100% client-side over already-fetched data, per the task's constraint against new backend calls this round.

`handleSelectDate` (`Reservation.jsx:146-158`) sets the override and clears `selectedSlotId` **only if** the currently selected slot doesn't belong to the newly chosen date — verified against the full `slots` array, not the (already-stale-by-then) `slotsForDate`.

Empty state: when a restaurant has zero slots at all (`dateGroups.length === 0`, the only reachable empty case — see reasoning in code comments), a Chinese `EmptyState` renders: "沒有可預約的時段 / 請選擇其他日期，或稍後再試。" (`Reservation.jsx:356-360`). Previously this case rendered nothing at all (`SlotSelector` returned `null` silently).

## 6. Dropdown / Time-Block Synchronization Source of Truth

Single source of truth: **`selectedSlotId`** (pre-existing state, not duplicated). No new `selectedTime` state was introduced.

- Time-block click → `SlotSelector`'s existing `onClick={() => onSelect(slot.id)}` (unchanged, `SlotSelector.jsx:59`) → `handleSelectSlot(id)` → `setSelectedSlotId(id)`.
- Dropdown → `<Select id="reservation-time" value={selectedSlotId ?? ''} onChange={(e) => handleSelectSlot(e.target.value)} .../>` (`Reservation.jsx:334-346`) — **the same `handleSelectSlot` function**, not a parallel handler.
- Because both controls read `selectedSlotId` and write through the same function, synchronization is automatic and bidirectional by construction rather than by an explicit sync effect: clicking a block re-renders the dropdown's `value`; picking a dropdown option re-renders `SlotSelector`'s `isSelected`/orange-border/`aria-pressed` state (`SlotSelector.jsx:50,71-73`, unchanged).

## 7. `handleSubmit` Payload Semantics — Preserved

`handleSubmit` (`Reservation.jsx:170-268`) was **not modified**. `selectedSlot` is still derived as `slots.find((s) => s.id === selectedSlotId)` (`Reservation.jsx:95`) — i.e. looked up against the full, unfiltered `slots` array, not `slotsForDate` — so it resolves correctly regardless of which date is currently displayed. `slot_id`, `allow_waitlist`, `idempotency_key`, the guest `customer_id` flow, the member auth path, the `pending_confirmation` → `/confirmation` navigation, the `waitlisted` inline-result path, and the 409 business-error mapping are byte-for-byte identical to the pre-round file. `git diff frontend/src/routes/Reservation.jsx` was reviewed line-by-line to confirm no lines inside `handleSubmit` changed.

## 8. Tests Changed

- **Added:** `frontend/tests/e2e/flow_reservation_restaurant_date_time.spec.js` — one Playwright test covering, in sequence: (1) initial restaurant count ≥ 6 from the live API, (2) selecting a restaurant hides the others (`aria-hidden="true"` count) and centers the selected card (`justify-content: center` on the flex wrapper, asserted via `toHaveCSS`), confirms `取消訂位` never appears, (3)/(7) defaults to the earliest date showing exactly the six seeded slots, (9) clicking a time block updates the dropdown's value to that slot's real backend id, (10) selecting the dropdown sets `aria-pressed="true"` on the matching block and `"false"` on the previous one, (6)/(8) switching to a second date changes the rendered slot count to 2 and clears the now-invalid `selectedSlotId`, (3)/(4) clicking `重新選擇餐廳` restores the full restaurant list and the test asserts **zero** requests containing `/cancel` fired during that click.
- **Not modified:** `flow_guest_confirmation.spec.js` (still `test.skip`), `flow_member_reservation_pending.spec.js`, `flow_member_waitlist_queue_position.spec.js`. These remain the regression coverage for item 11 (reservation creation payload / `pending_confirmation` transition) — `flow_member_reservation_pending.spec.js` exercises the full member submit flow against a single-slot fixture (one date, one slot), which is unaffected by the new date-defaulting logic since a restaurant with exactly one slot has exactly one date group.
- Verified by re-reading `flow_member_reservation_pending.spec.js` and `flow_member_waitlist_queue_position.spec.js` line-by-line: neither depends on restaurant-grid layout, card count, or any text this round's changes touch. The `"Availability checked at booking"` selector (`flow_member_reservation_pending.spec.js:84-89`) is untouched — `SlotSelector.jsx` was not modified, so `live_unknown` labeling is unchanged.
- No Vitest/Jest or other test package was introduced; `frontend/package.json` was not modified.

## 9. Commands and Exact Results

| Command | Result |
|---|---|
| `pwd` | `/c/Users/User/OneDrive/桌面/project_seatpause_ui_b` |
| `git branch --show-current` | `feat/final-ui-reservation-visual` |
| `git rev-parse HEAD` | `1ddc4392796e38ded7148952dba878282606de73` (unchanged throughout — no commit made) |
| `git status --short --branch` (start) | `## feat/final-ui-reservation-visual` + `?? docs/agents/final_ui_audit_visual_01.md` |
| `git diff --stat` (start) | empty |
| `git diff --check` | exit 0, no output — no whitespace errors |
| `git status --short --branch` (end) | `## feat/final-ui-reservation-visual` + 4 modified files + 2 untracked files (this report and the new spec) — see §2 |
| `git diff --stat` (end) | `4 files changed, 199 insertions(+), 17 deletions(-)` |
| `npm run build` (in `frontend/`) | **Failed to run**: `'vite' 不是內部或外部命令` — `frontend/node_modules` does not exist in this checkout (confirmed via `Test-Path` → `False`). Installing packages is explicitly prohibited for this round, so this was not remedied. **Build was not validated.** |
| Playwright (`npx playwright test tests/e2e/flow_reservation_restaurant_date_time.spec.js`) | **Not executed.** Same `node_modules` blocker as the build (Playwright itself is a dependency in the same missing `node_modules`). Additionally, port `8001` (backend, `com.docker.backend.exe`) and `5173` are both already listening — `5173` traces to a **different** checkout, `C:\Users\User\OneDrive\桌面\project_seatpause_release\frontend`, actively serving via `vite.js` (confirmed via `Get-CimInstance Win32_Process`), with 11 active `chrome.exe` processes at the time of inspection. The backend on `8001` is shared infrastructure regardless of which frontend checkout is running, so even once `node_modules` exists, running this round's Playwright spec should wait until that other session is confirmed idle, per the task's own caution about shared-backend Playwright runs. |

## 10. Pending Tests

- `frontend/tests/e2e/flow_reservation_restaurant_date_time.spec.js` (new, this round) — pending execution.
- Full existing suite (`flow_guest_confirmation.spec.js` [already skipped], `flow_member_reservation_pending.spec.js`, `flow_member_waitlist_queue_position.spec.js`) — pending a regression re-run against these changes.
- Exact commands for whoever runs these next:
  ```
  cd frontend
  npm install                 # not run this round — prohibited by task scope
  npm run build                # production build sanity check
  npx playwright test          # full suite, once backend/frontend availability is confirmed idle
  npx playwright test tests/e2e/flow_reservation_restaurant_date_time.spec.js   # this round's targeted spec
  ```

## 11. Risks

1. **`npm run build` and Playwright were never actually executed against this code.** Everything above is based on careful line-by-line code review, not a green build or test run. There is real residual risk of a typo, a missing import, or a JSX structural error that only a build/lint pass would catch. This should be run at the very next opportunity (see §10).
2. **Shared backend (`localhost:8001`) is currently live and in use by a different frontend checkout** (`project_seatpause_release`) with an active browser session. Even though this round's new spec only creates uniquely uid-named restaurants/slots (no collision risk with existing data), running it concurrently with unrelated activity on the same backend was judged unsafe timing, not a data-safety guarantee — the recommendation is to run it only once that session is idle.
3. **Timezone assumption:** date-key correctness (`toLocalDateKey`) depends on the browser's local timezone matching the intent of "local date" — this is correct by construction for any single user in a single timezone, but the new Playwright spec's expected date keys are computed with the *same* function in the Node test runner, which shares the OS timezone with the Playwright-launched browser by default. If a future CI environment pins `TZ` differently between the Node runner and the browser (not the case in this repo currently — no `timezoneId` is configured in `playwright.config.js`), the date-key assertions would need revisiting.
4. **`restaurants.js` and `mockSlots.js` were touched outside the task's literal "expected files" list.** This was a deliberate, minimal, additive-only choice (see §2) because the date feature has no honest way to work without a real timestamp on slot objects — the alternative would have been to hard-code or guess dates, which the task explicitly prohibits. Flagged here for reviewer visibility rather than silently done.
5. **No dedicated reservation CSS file was created.** All new styling is inline, matching 100% of the existing reservation UI's convention. This is a judgment call, not a required outcome — the task allowed but did not require a new stylesheet.

## 12. Confirmation: Backend Availability Fields Were Not Guessed

No backend file under `app/` was read for editing purposes, modified, or introspected for new fields, in this round. `slot.confirmedCount` and `slot.waitlistedCount` remain `null` for live-mode slots (`restaurants.js:104-105`, unchanged), and `displayState` remains hard-coded to `'live_unknown'` for every live slot (`restaurants.js:107`, unchanged). The three-state visual boundary from the task brief was respected: no diagonal-stripe or white-disabled `候補已滿` rendering was added, no client-side capacity arithmetic was introduced, and the existing 409 (`slot_full`/`waitlist_full`) fallback handling in `handleSubmit` is untouched. This round is scoped entirely to restaurant/date/time **selection UI**, not availability **state** rendering.

## 13. Confirmation: Home/About/Future Were Not Modified

`git diff --stat` (§2/§9) lists exactly four modified files, all under `frontend/src/{routes/Reservation.jsx, components/reservation/, api/, data/}`. `frontend/src/routes/Home.jsx`, `frontend/src/routes/About.jsx`, `frontend/src/routes/Future.jsx`, and every file under `frontend/src/components/about/` and `frontend/src/components/future/` do not appear in the diff. `frontend/src/styles/wix-home.css` was not touched. No backend file, `App.jsx`, `Header.jsx`, `Waitlist.jsx`, `Confirmation.jsx`, `MemberReservations.jsx`, `AuthContext.jsx`, `Login.jsx`, `Register.jsx`, `package.json`, or `package-lock.json` was modified.

## 14. Validation Pass (Round 1b) — npm ci, build, Playwright, item-6 correction

This section records a follow-up validation pass over the Round 1 implementation above. It does not begin Round 2 scope (no slot availability states, no backend files touched).

### 14.1 npm ci

Ran from `frontend/`:
```
npm ci
```
Result: **succeeded** — `added 136 packages, and audited 137 packages in 15s` (5 pre-existing vulnerabilities reported by npm's advisory database in transitive dependencies; not addressed, as `npm audit fix` would modify the lockfile and is out of scope).

Verified afterward:
```
git status --short --branch
git diff -- frontend/package.json frontend/package-lock.json
```
`frontend/node_modules/` is untracked (not `.git`-visible) and both manifest files show **zero diff** — `package.json` and `package-lock.json` are byte-identical to before `npm ci`. `npm ci` installs strictly from the existing lockfile by design and did not write to either manifest.

### 14.2 Build

Ran from `frontend/`:
```
npm run build
```
Result: **PASS**.
```
vite v5.4.21 building for production...
✓ 108 modules transformed.
dist/index.html                  0.74 kB │ gzip:  0.41 kB
dist/assets/index-DwCgVLS5.css   27.15 kB │ gzip:  6.01 kB
dist/assets/index-DdDQVPK_.js   333.86 kB │ gzip: 87.67 kB
✓ built in 3.60s
```
This resolves Round 1 Risk #1 (build was previously unverified) for the code as it stood at the start of this pass, and remains valid after the item-6 correction in §14.4 (build re-verified after that change — see below).

### 14.3 Targeted Playwright — blocked, not a false pass

Before running, checked the required precondition: **"Verify port 5173 is not serving another worktree."**
```
netstat -ano | grep :5173
```
→ `[::1]:5173 LISTENING <pid>`. Identified via `Get-CimInstance Win32_Process`:
```
CommandLine: "node" ".../project_seatpause_ui_a/frontend/node_modules/.bin/../vite/bin/vite.js" --host localhost --port 5173
```
Port 5173 is being served by **`project_seatpause_ui_a`** — a different worktree/checkout, not this repository (`project_seatpause_ui_b`). Playwright's `baseURL` in `playwright.config.js` is hardcoded to `http://localhost:5173`; running the suite now would silently test **Window A's build**, not this round's changes, which would be a false pass/fail either way — worse than not running it.

Per instruction, this must not be worked around by: starting a second server on 5173 (port already bound — would simply fail to bind), killing the other worktree's process (destructive to another active session, not authorized), or editing `playwright.config.js` to point elsewhere (shared/global config, not owned by this round, and risks breaking Window A's in-progress run).

The Docker backend on `localhost:8001` (`com.docker.backend.exe`, same PID `21240` as the prior audit round) was left untouched and running, per instruction to keep it as-is.

**Result: not executed — blocked by a real precondition failure, not skipped by convenience.** Both:
```
npx playwright test tests/e2e/flow_reservation_restaurant_date_time.spec.js
npx playwright test tests/e2e/flow_member_reservation_pending.spec.js
npx playwright test tests/e2e/flow_member_waitlist_queue_position.spec.js
```
remain pending. They should be run, in that order, as soon as port 5173 is confirmed free of any other worktree's dev server (e.g. once `project_seatpause_ui_a`'s session has moved on) — start `npm run dev` in this repo's `frontend/` first, then run the three commands above.

### 14.4 Required Behavior Review

Reviewed against current source (line references below); items 3–6 (the reset-safety cluster) are marked with the correction applied this pass. Live-browser confirmation for items requiring interaction (2, 3, 7, 8, 9) is still pending the Playwright run in §14.3 — the review below is code-level verification, clearly labeled as such, not a substitute for it.

| # | Requirement | Status | Evidence |
|---|---|---|---|
| 1 | Initial state shows all live restaurants | Code-verified | `RestaurantSelector.jsx:41` maps the full `restaurants` prop with no slicing/pagination; `Reservation.jsx` passes the unfiltered `listRestaurants()` result. Live-browser count assertion pending §14.3. |
| 2 | Selecting one restaurant hides the others and centers the selected card | Code-verified | `RestaurantSelector.jsx:34-73` — unchanged since Round 1 (see report §3). Pending visual/Playwright confirmation. |
| 3 | `重新選擇餐廳` restores the restaurant list | Code-verified, **unchanged behavior when no result is active** | `handleResetRestaurant` (`Reservation.jsx:146-153`) still clears `selectedRestaurantId`/`selectedSlotId`/`selectedDate` when `result` is falsy (the normal case — no reservation created yet). |
| 4 | Sends no cancel request | Code-verified | `handleResetRestaurant` is a pure local `setState` sequence — no call to `cancelReservation`, `cancelReservationByToken`, or `apiFetch` in any code path, before or after this pass's change. Playwright's network-listener assertion in the new spec (§8 of the original report) is pending §14.3. |
| 5 | Does not imply an already-created backend reservation was cancelled | **Corrected this pass** | Previously `handleResetRestaurant` unconditionally cleared `result`/`liveData` even when `result === 'waitlisted'` (a real, backend-persisted outcome) — this would silently remove the "Added to the waitlist" panel with no other indication the reservation still exists, which reads as "the reset cancelled it." Fixed — see §14.5. |
| 6 | Reset must not silently hide/discard an active pending/waitlisted result in a misleading way | **Corrected this pass** | Same fix as item 5. `handleResetRestaurant` now no-ops while `result` is truthy (`Reservation.jsx:146-153`), and `RestaurantSelector` no longer renders the `重新選擇餐廳` button at all while `resettable === false` (`RestaurantSelector.jsx:175`, wired from `Reservation.jsx:300` as `resettable={!result}`). See §14.5 for full reasoning. Note: `pending_confirmation` outcomes never reach this state at all — that path calls `navigate('/confirmation')` and unmounts the Reservation page entirely before `result` would ever be set, so no guard was needed for that outcome specifically. |
| 7 | One selected date displays only that date's slots | Code-verified | `slotsForDate` (`Reservation.jsx:122-125`), unchanged since Round 1 — see report §5. Pending Playwright confirmation (spec assertions already written, §8 of original report). |
| 8 | Date control is usable and visually clear | Code-verified | Uses the existing, already-styled `Select` component (`Reservation.jsx:326-333`) with a visible `label="Date"` — same visual treatment as every other form control on the page (party size, etc.). No new/bespoke styling was invented. Subjective "visually clear" claim should still get a human look once Playwright/browser access is available. |
| 9 | Time dropdown and blocks remain synchronized | Code-verified | Single `selectedSlotId` source of truth shared by both controls — unchanged since Round 1, see report §6. Pending Playwright confirmation (spec assertions already written). |
| 10 | Reservation payload, `pending_confirmation` navigation, and `waitlisted` behavior unchanged | Code-verified | `handleSubmit` (`Reservation.jsx` — line numbers shifted by +10 from the item-6 edit but content unchanged) was not touched by either Round 1 or this pass. Re-diffed to confirm: `git diff frontend/src/routes/Reservation.jsx` shows changes only in the state/handler block above `handleSubmit` and the `RestaurantSelector` JSX props — zero lines inside `handleSubmit` itself. |
| 11 | No live capacity or waitlist-full state is guessed | Code-verified | `restaurants.js` `_normalizeSlot` still hard-codes `confirmedCount: null`, `waitlistedCount: null`, `displayState: 'live_unknown'` for every live slot — unchanged. No new arithmetic on these values was added anywhere in this pass. |
| 12 | Package manifests and backend files unchanged | **Verified** | §14.1 confirms `package.json`/`package-lock.json` are unchanged after `npm ci`. `git diff --stat` (full repo) lists only the four `frontend/src/**` files already named in §2 — no file under `app/`, `alembic/`, `docker-compose.yml`, or any `Dockerfile` appears anywhere in the diff. |

### 14.5 Correction Made — Reset Safety While a Result Is Active

**Files touched:** `frontend/src/routes/Reservation.jsx`, `frontend/src/components/reservation/RestaurantSelector.jsx` (both already in the Round 1 diff — this pass adds further changes to the same two files, no new files touched for the fix itself).

**Before:** `handleResetRestaurant` unconditionally called `setResult(null)` and `setLiveData(null)`, and the `重新選擇餐廳` button was always rendered whenever a restaurant was selected, regardless of whether a submission had already produced a result.

**Scenario this fixes:** A guest or member selects a restaurant/date/slot, submits, and the slot is full with waitlist availability — the backend creates a real `waitlisted` reservation and the inline `ReservationResultPanel` shows "Added to the waitlist." (`ReservationResultPanel.jsx:17-24`). The Step 1 restaurant section (with its own, separate `重新選擇餐廳` button) is still rendered above this panel. Previously, clicking that button would clear `result`/`liveData`, making the waitlisted confirmation vanish with no other place to see it again (guests have no account view; the guest confirmation route requires a `public_lookup_token` the user would have to have copied themselves). The backend reservation is untouched — only the UI evidence disappears, which is misleading.

**After (smallest frontend-only change):**
```js
// Reservation.jsx
function handleResetRestaurant() {
  if (result) return   // guard: do not discard an active result
  setSelectedRestaurantId(null)
  setSelectedSlotId(null)
  setSelectedDate(null)
  setResult(null)
  setLiveData(null)
}
```
```jsx
<RestaurantSelector
  ...
  onReset={handleResetRestaurant}
  resettable={!result}
/>
```
```js
// RestaurantSelector.jsx
export default function RestaurantSelector({ restaurants, selectedId, onSelect, onReset, resettable = true }) {
  ...
  {hasSelection && resettable && (
    <Button ...>重新選擇餐廳</Button>
  )}
```
Two layers, deliberately redundant: the button is not rendered at all while a result is showing (`resettable={!result}` — the primary, visible guard), and the handler itself also no-ops in that state (defense in depth, in case the button were ever reachable through another path). Neither layer calls any reservation/cancel endpoint, mutates backend state, or touches `handleSubmit`. The user must dismiss the result via its own existing, unrelated control (`ReservationResultPanel`'s `onReset={handleReset}`, pre-existing and unmodified) before the restaurant-reset control reappears — this is the smallest change that closes the misleading-UI gap without inventing new navigation or new state.

**Verified no regression:** re-ran `npm run build` after this change — same **PASS** result as §14.2 (`✓ 108 modules transformed`, `✓ built in` ~3.6s). `git diff --check` re-run: exit 0, no whitespace errors.

### 14.6 Updated Diff Stat (End of This Pass)

```
 frontend/src/api/restaurants.js                    |   1 +
 frontend/src/components/reservation/RestaurantSelector.jsx |  55 +++++--
 frontend/src/data/mockSlots.js                     |  16 +++
 frontend/src/routes/Reservation.jsx                 | 155 +++++++++++++++++++-
 4 files changed, 209 insertions(+), 17 deletions(-)
```
(Same four files as Round 1 — the item-6 fix extended two of them; no new files were created for this correction.)

### 14.7 Confirmation: Backend Files Unchanged (Re-verified This Pass)

`git status --short --branch` and `git diff --stat` (full repo, re-run at the end of this pass) list only the same four `frontend/src/**` files plus the two untracked docs/test files from Round 1. No file under `app/`, `alembic/`, `docker-compose.yml`, any `Dockerfile`, `.env*`, `frontend/package.json`, or `frontend/package-lock.json` appears in either output.

## Stop Condition (Round 1b)

`npm ci` and `npm run build` both executed and passed. Playwright (targeted spec + two regressions) was correctly **not** run in that pass because port 5173 was bound to a different worktree (`project_seatpause_ui_a`) — reported as a blocked precondition, not claimed as a pass. The item-6 reset-safety gap was found and corrected with the smallest possible frontend-only change, and the build was re-verified afterward. No commit was created in that pass.

## 15. Validation Pass (Round 1c) — Playwright Actually Executed

Follow-up pass, once port 5173 was confirmed free and the backend health check passed. Still sequential validation only — no Round 2 scope, no backend files touched, no commit.

### 15.1 Preconditions

```
pwd            → C:\Users\User\OneDrive\桌面\project_seatpause_ui_b
git branch --show-current → feat/final-ui-reservation-visual
git status --short --branch → clean except the same 4 modified + 3 untracked files carried from Round 1/1b
netstat check on :5173      → free
curl http://localhost:8001/health → HTTP 200, {"status":"ok"}
```
Started this repo's own dev server (`npm run dev -- --port 5173`) so Playwright's `baseURL: 'http://localhost:5173'` would hit *this* checkout. **First attempt used plain `npm run dev` with no env vars — this defaulted to `API_MODE='mock'`** (no `.env`/`.env.local` exists in `frontend/`; `client.js` defaults `VITE_API_MODE` to `'mock'` when unset), which is why the first run below failed on a restaurant-count assertion (3 mock restaurants, not the live backend's set). Restarted with `VITE_API_MODE=live VITE_API_BASE_URL=http://localhost:8001 npm run dev -- --port 5173` to match what the existing Flow 1/Flow 2 specs already assume (they seed fixtures directly against `http://localhost:8001` and expect the rendered page to reflect that same data). This was a test-execution setup correction, not a source-code change.

### 15.2 Targeted Playwright — first run: failed, root-caused, corrected, re-run: passed

**First run** (`npx playwright test tests/e2e/flow_reservation_restaurant_date_time.spec.js`), after switching to live mode:
```
Error: expect(locator).toHaveCount(expected) failed
Locator:  locator('section').filter({ has: getByText('Select a time slot') }).locator('[role="button"]')
Expected: 6
Received: 4
  at flow_reservation_restaurant_date_time.spec.js:110
```
(Both `desktop` and `mobile` projects failed identically.)

**Root-cause determination:** Confirmed the host timezone is `Asia/Taipei` (UTC+8) via `Intl.DateTimeFormat().resolvedOptions().timeZone`. The spec's Date-A fixture hardcoded six UTC literals spanning `09:00Z`–`21:00Z` on `2028-11-01`. Verified directly: `new Date('2028-11-01T17:00:00Z')` → `Thu Nov 02 2028 01:00:00 GMT+0800`. So the last two of the six "Date A" slots (17:00Z, 19:00Z) actually land on **local** `2028-11-02`, not `2028-11-01` — leaving only 4 slots in the local bucket the test expected 6 in.

**Not a Window B application bug.** `toLocalDateKey()` in `Reservation.jsx` is behaving exactly as designed and documented (§4 of this report): it groups by the *local* calendar day, not UTC. The fixture itself was wrong — it assumed hardcoded UTC literals would land on one local day without accounting for the host's offset, which is precisely the class of bug the app's own local-getter strategy was written to avoid. The application code was not changed for this issue.

**Correction made (smallest, inside a Window B-owned test file):** `frontend/tests/e2e/flow_reservation_restaurant_date_time.spec.js` — replaced the hardcoded UTC ISO literals with a `localIso(year, month, day, hour)` helper (`new Date(y, m-1, d, h, 0, 0).toISOString()`) that builds each fixture timestamp from local wall-clock components. This guarantees every "Date A" slot lands on local `2028-11-01` and every "Date B" slot on local `2028-11-02` **regardless of which timezone the test runner/browser pair happens to share** — a general fix, not a Taipei-specific patch. `dateAKey`/`dateBKey` (already computed via the same `toLocalDateKey` mirror function) required no further change. No assertion was weakened — the expectation stayed `toHaveCount(6)`; only the fixture's timestamp construction was corrected.

**Re-run after correction:**
```
npx playwright test tests/e2e/flow_reservation_restaurant_date_time.spec.js
  ok [desktop] restaurant selection layout, date filtering, and dropdown/block sync (2.9s)
  ok [mobile]  restaurant selection layout, date filtering, and dropdown/block sync (2.9s)
2 passed (5.1s)
```
**Result: PASS** (both projects).

### 15.3 Regression: `flow_member_reservation_pending.spec.js`

```
npx playwright test tests/e2e/flow_member_reservation_pending.spec.js
  ok [desktop] shows pending confirmation page with expires_at deadline (4.9s)
  ok [mobile]  shows pending confirmation page with expires_at deadline (5.0s)
2 passed (8.0s)
```
**Result: PASS** (both projects, unmodified). Confirms `handleSubmit`'s member path, the `pending_confirmation` → `/confirmation` navigation, and the `expires_at` deadline rendering are unaffected by this round's restaurant/date/time UI changes — this is the live, executed confirmation of report §7's static code-review claim and of required-behavior item 10.

### 15.4 Regression: `flow_member_waitlist_queue_position.spec.js`

```
npx playwright test tests/e2e/flow_member_waitlist_queue_position.spec.js
  ok [mobile]  waitlist queue position matches API value (2.3s)
  ok [desktop] waitlist queue position matches API value (2.4s)
2 passed (4.7s)
```
**Result: PASS** (both projects, unmodified). This spec only screenshots `/reservation` (`page.waitForSelector('h3')`, no restaurant/slot selection) and then asserts waitlist queue-position text on `/account/reservations` — confirms the Reservation page still renders correctly on load and that the restaurant-selector/date/time changes don't break the page for a route that doesn't exercise them.

### 15.5 Reset-After-Submission Safety — Live Evidence

The new spec's own assertions (§8 of this report, executed live in §15.2) directly exercise the reset-safety-relevant paths: restaurant selection → hide-others/center → date default → slot click/dropdown sync → date switch → `重新選擇餐廳` click → full list restored + zero `/cancel` requests. All passed. The specific item-5/6 scenario (reset attempted *while* a `waitlisted` result panel is showing) is not covered by an automated assertion in this spec — that would require deliberately filling a slot to capacity first, which risks polluting the shared backend's demo data beyond this round's isolated-restaurant pattern. The fix's correctness for that scenario rests on the code-level guarantee in §14.5/14.4 (item 6): `resettable={!result}` unmounts the button and `if (result) return` no-ops the handler, both directly gated on the same `result` state that `ReservationResultPanel` uses to render the "Added to the waitlist" panel — there is no code path where the panel is showing and the reset control is simultaneously clickable. Flagged here as a residual manual-verification item rather than overclaiming automated coverage.

### 15.6 Post-Test Validation Commands

| Command | Result |
|---|---|
| `git diff --check` | exit 0, no output — no whitespace errors |
| `npm run build` | **PASS** — `✓ 108 modules transformed`, `✓ built in 2.14s` |
| `git diff -- frontend/package.json frontend/package-lock.json` | empty — manifests unchanged |
| `git status --short --branch` (immediately after the 3 Playwright runs, before cleanup) | showed 10 modified files under `frontend/e2e/screenshots/*.png` in addition to the expected 4 — see §15.7 |
| `git status --short --branch` (final) | `## feat/final-ui-reservation-visual` + the same 4 modified source files + 3 untracked files (`docs/agents/final_ui_audit_visual_01.md`, `docs/agents/final_ui_impl_visual_round1.md`, `frontend/tests/e2e/flow_reservation_restaurant_date_time.spec.js`) |
| `git diff --stat` (final) | `4 files changed, 209 insertions(+), 17 deletions(-)` |

### 15.7 Housekeeping: Screenshot Artifacts Restored, Test Output Removed

Running the pre-existing `flow_member_reservation_pending.spec.js` and `flow_member_waitlist_queue_position.spec.js` specs regenerates the exact tracked PNG files they write to (`frontend/e2e/screenshots/flow1-*.png`, `flow2-*.png`) as a side effect of their own `page.screenshot({ path: ... })` calls — this is pre-existing spec behavior, not something introduced this round. Since prior audit guidance was explicit about not overwriting Playwright screenshots, and these are tracked files, `git checkout -- frontend/e2e/screenshots/` was run immediately after the regression runs to restore them to their committed content. Verified via `git status` before/after that this fully reverted the 10 modified `.png` entries with no trace left in the diff. Additionally, `frontend/test-results/` (an untracked Playwright trace/report directory generated by this session's runs) was deleted (`rm -rf`) since it was pure generated output from this validation pass, not a deliverable. Neither action touched any Window B-owned source file.

### 15.8 Confirmation: Package Manifests and Backend Files Unchanged (This Pass)

- `frontend/package.json` / `frontend/package-lock.json`: zero diff, confirmed in §15.6.
- No file under `app/`, `alembic/`, `docker-compose.yml`, any `Dockerfile`, or `.env*` appears anywhere in `git status --short --branch` or `git diff --stat` at any point in this pass.
- `frontend/playwright.config.js` was read but not modified.
- Dev server env vars (`VITE_API_MODE`, `VITE_API_BASE_URL`) were passed as shell-level process env for the `npm run dev` invocation only — no `.env` file was created or committed, and no file was written to configure them persistently.
- The dev server started for this pass (PID confirmed via `Get-CimInstance` to be this repo's own `frontend/node_modules/.bin/vite`, not another worktree's) was stopped at the end of the pass, restoring port 5173 to the free state it was found in at precondition-check time.

## Stop Condition (Round 1c)

All three specs (1 new + 2 regressions) executed and **passed**, across both `desktop` and `mobile` Playwright projects, after correcting a timezone-construction bug in the new spec's own fixture data (not application code). `npm run build` re-verified **PASS**. Package manifests confirmed unchanged. No backend file touched. Tracked screenshot artifacts restored to their committed state; generated test-results output removed. Dev server stopped, port 5173 left free. **No commit was created** — HEAD remains `1ddc4392796e38ded7148952dba878282606de73` throughout.
