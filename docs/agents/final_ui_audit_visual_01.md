# SeatPulse Final Reservation and Visual Audit

## 1. Audit Metadata

- **Branch:** `feat/final-ui-reservation-visual` (confirmed via `git branch --show-current`)
- **HEAD:** `1ddc4392796e38ded7148952dba878282606de73` (`chore(release): assemble SeatPulse demo candidate`)
- **Worktree status:** clean — `git status --short --branch` returned only `## feat/final-ui-reservation-visual` (no modified/untracked files); `git diff --stat` returned empty.
- **Commands executed:**
  - `git branch --show-current`
  - `git rev-parse HEAD`
  - `git status --short --branch`
  - `git diff --stat`
  - `git log -5 --oneline`
  - Directory listings (`ls`, `find`) across `frontend/`, `app/`, `scripts/`, `tests/`, `docs/`
  - `Read` on ~30 frontend/backend source files (see citations throughout)
  - `grep -n "^def test_"` on `tests/test_restaurant_cache.py`
- **Files modified by this audit:** None (this report file is the only file created; no application source, test, CSS, asset, schema, migration, Docker/env, or screenshot file was touched).

## 2. Executive Summary

This is a **frontend-only** adjustment scope. The reservation transaction/capacity/idempotency/waitlist-promotion logic in `app/services/reservation.py` is correct, well-tested (`tests/test_reservation_*.py`), and must not change. The **backend read-only API gap** is real but narrow: `GET /restaurants/{id}/slots` (`app/schemas/restaurant.py::SlotRead`) exposes only `id, restaurant_id, starts_at, ends_at, capacity, created_at, updated_at` — no confirmed count, no waitlist count, no waitlist capacity. The frontend currently cannot compute any of the three required visual availability states from this endpoint in live mode; it falls back to a generic "Availability checked at booking" label (`frontend/src/api/restaurants.js:97-109`, `displayState: 'live_unknown'`).

**Highest visual risks:**
1. The Reservation page renders **all slots for a restaurant across a rolling 7-day window with no date filter** (6 restaurants × 7 days × 6 time ranges = 252 total slots seeded; ~42 per restaurant) — this is the root cause of "too many time choices."
2. The restaurant selector is a plain responsive grid with no centering/hide-others/reset (`重新選擇餐廳`) behavior at all — this is new UX, not a tweak.
3. The Home "Catch of the Date From the Future" sashimi image is a shared full-bleed CSS `background-image` (`background-size: cover`) behind a 50%-width text overlay, not a dedicated right-side `<img>` — restructuring is needed to satisfy `object-fit: contain` without visually breaking the overlay panel.

**Protected lifecycle behavior confirmed untouched by this audit:** reservation creation transaction (`create_reservation`, slot row lock via `with_for_update()`), idempotency pre/post-lock checks, duplicate-active detection, slot-full / waitlist-full 409 responses, FIFO waitlist promotion (`_promote_one_waitlisted`), and confirmation expiry (`_expire_if_overdue`, `expire_pending_for_slot`) — all in `app/services/reservation.py`, none read or modified beyond citation.

## 3. Reservation Component Map

| Component | File | Evidence |
|---|---|---|
| Page | `frontend/src/routes/Reservation.jsx` | Orchestrates restaurant/slot/form/result state (lines 22-35); loads restaurants on mount (38-46) and slots on restaurant change (49-61) |
| Restaurant selector | `frontend/src/components/reservation/RestaurantSelector.jsx` | Grid of cards, `role="button"`, click → `onSelect(r.id)` (lines 25-47) |
| Date selector | **Does not exist.** No date component found anywhere under `frontend/src/components/reservation/` or `frontend/src/routes/`. Confirmed via `find frontend/src/components -type f` and `find frontend/src/routes -type f`. |
| Time dropdown | **Does not exist.** `frontend/src/components/ui/Select.jsx` is a generic reusable `<select>` component (used only for party-size in `ReservationForm.jsx:106-114`), not wired to time-slot selection. |
| Time grid | `frontend/src/components/reservation/SlotSelector.jsx` | Grid of slot cards (lines 42-48); `isSelected` gets `border: '2px solid var(--color-primary)'` (orange, lines 71-73) |
| Join Waitlist control | `frontend/src/components/reservation/ReservationForm.jsx` (guest, lines 128-143) and inline in `Reservation.jsx` (member path, lines 310-325) | Native checkbox, disabled when `slot.displayState` is `full_no_waitlist` or `waitlist_full` |
| Confirmation summary | `frontend/src/components/reservation/ReservationResultPanel.jsx` | Renders result config, summary rows, cancel action (lines 113-444); actual Confirmation route is out of scope (`frontend/src/routes/Confirmation.jsx`) |
| API client | `frontend/src/api/client.js` (`apiFetch`, mode switch), `frontend/src/api/restaurants.js` (`listRestaurants`, `listSlotsByRestaurant`, normalizers), `frontend/src/api/reservations.js` (`createReservation`, `confirmGuestReservation`, `cancelReservation*`) | |
| Styles | Inline style objects using CSS custom properties from `frontend/src/index.css` (design tokens); no dedicated reservation stylesheet file exists — `frontend/src/styles/` contains only `wix-home.css` |
| Tests | `frontend/tests/e2e/flow_guest_confirmation.spec.js`, `flow_member_reservation_pending.spec.js`, `flow_member_waitlist_queue_position.spec.js` (Playwright only) | No unit/component test framework configured — `frontend/package.json` scripts are `dev`, `build`, `preview`, `test:e2e` only; no vitest/jest present |

## 4. Current Reservation State Flow

1. **Restaurant selection** — `handleSelectRestaurant(id)` (`Reservation.jsx:66-71`) sets `selectedRestaurantId`, resets `selectedSlotId`, `result`, `liveData`. No backend call is made on selection itself (slots are fetched reactively via the `useEffect` on `selectedRestaurantId`, lines 49-61).
2. **Date selection** — N/A; no date state exists in `Reservation.jsx`'s state (lines 22-35 list all state hooks; there is no `selectedDate`).
3. **Slot loading** — `listSlotsByRestaurant(selectedRestaurantId)` (`frontend/src/api/restaurants.js:131-139`) calls `GET /restaurants/{restaurantId}/slots` with **no query parameters**; backend `list_slots` (`app/api/routers/restaurants.py:93-97`) returns **all** slots for the restaurant unfiltered by date (`app/services/restaurant.py:38-39`, `get_slots_by_restaurant`).
4. **Time selection** — `handleSelectSlot(id)` (`Reservation.jsx:73-77`) sets `selectedSlotId`, clears `result`/`liveData`.
5. **Join Waitlist selection** — `formData.allowWaitlist` checkbox, disabled based on `slot.displayState` (mock mode only meaningfully distinguishes states; live mode always shows `live_unknown` so the checkbox is effectively always enabled in live mode, per the comment at `Reservation.jsx:191-195`).
6. **Submit payload** — Authenticated: `createMemberReservation(token, { slotId, idempotencyKey: crypto.randomUUID(), allowWaitlist })` → `POST /me/reservations`. Guest: `createReservation({ slot, slotId, allowWaitlist })` → builds `{ slot_id, customer_id (guest UUID from sessionStorage), idempotency_key, allow_waitlist }` → `POST /reservations` (`frontend/src/api/reservations.js:89-107`).
7. **Response handling** — Status 201/200 with `reservation.status === 'pending_confirmation'` → navigate to `/confirmation?...`; `'waitlisted'` → inline result panel; 401 → `handleUnauthorized()` + navigate `/login`; 409 business errors mapped to `slot_full` / `waitlist_full` / duplicate/idempotency messages (`Reservation.jsx:106-156`).
8. **Route transition** — Only on `pending_confirmation` outcome (both guest and member paths navigate to `/confirmation`); `waitlisted`/`slot_full`/`waitlist_full`/`error` stay on `/reservation` and render `ReservationResultPanel` inline.

**Risk of accidental lifecycle change:** Any future work touching `handleSubmit` in `Reservation.jsx`, `createReservation`/`createMemberReservation` in the API adapters, or anything under `app/services/reservation.py` risks altering the locked flow. The restaurant/date/time selection work described in this audit's future spec (centering, hiding, reset, date filtering) is purely presentational state in `Reservation.jsx`/`RestaurantSelector.jsx`/`SlotSelector.jsx` and does not need to touch `handleSubmit`, but implementers must be careful not to change `selectedSlotId`/`selectedRestaurantId` semantics in a way that alters the request payload construction at lines 92-96 and 160-164.

## 5. Time Option Problem Analysis

**Why too many time choices appear:** The seed data generator `scripts/demo_spec.py::all_slot_specs()` (lines 160-194) produces, for each of the 6 demo restaurants, slots across **7 rolling days** (`slot_dates`, lines 147-152) × **6 fixed daily time ranges** (`_SLOT_RANGES`, lines 82-89: 09:00-11:00, 11:00-13:00, 13:00-15:00, 15:00-17:00, 17:00-19:00, 19:00-21:00) = 42 slots per restaurant (252 total, confirmed by `aggregate_counts`, lines 215-227: `"occurrences": len(slot_dates) * len(_SLOT_RANGES)` = 7×6 = 42).

`GET /restaurants/{id}/slots` returns **all 42 slots for the selected restaurant in one response**, with no `date` query parameter defined anywhere in `app/api/routers/restaurants.py:93-97` or `app/services/restaurant.py:38-39`. The frontend `SlotSelector.jsx` (lines 30-31, 42-48) renders every slot in `slots` in a single grid with no client-side date grouping or filtering — confirmed by reading the full component (no `Date`/`date`/`groupBy` logic present).

**Whether slots across multiple dates are rendered together:** Yes, confirmed — no filtering exists at any layer (backend query, API contract, or frontend render).

**Whether filtering exists:** No filtering exists anywhere in the current codebase — no date picker, no date state, no backend query parameter.

**Where the smallest frontend fix would occur:**
- Add a date-selection UI state (e.g., `selectedDate`) in `Reservation.jsx`.
- Client-side filter the already-fetched `slots` array by `starts_at`'s local date before passing to `SlotSelector`, **or** add an optional `?date=YYYY-MM-DD` query parameter to `GET /restaurants/{id}/slots` (backend additive, non-breaking — see Section 7) and filter server-side via `get_slots_by_restaurant`.
- ASSUMPTION: given the read-only backend constraint set for this audit round, the safer minimal-risk path is a **client-side filter** over the existing unfiltered response, since it requires no backend change at all. A backend `?date=` filter is a reasonable but not required follow-up.

**Required tests (future):** A frontend test (unit or Playwright) asserting that selecting a date narrows the rendered slot count to only that date's 6 ranges; a regression test asserting the existing six time ranges (from backend data, not hard-coded) are preserved.

## 6. Three-State Availability Matrix

| Visual state | Required facts | Current API fields | Reliably derivable? | Missing field | Proposed additive field | Backend source/query | Required test |
|---|---|---|---|---|---|---|---|
| A — Direct reservation available | `occupied_count < capacity` (occupied = pending_confirmation + confirmed) | `capacity` only (`SlotRead`, `app/schemas/restaurant.py:32-41`) | **No** — frontend has no visibility into current occupied count; live slots are normalized to `displayState: 'live_unknown'` (`frontend/src/api/restaurants.js:97-109`) specifically because `confirmedCount`/`waitlistedCount` are not returned | `confirmed_remaining` or `occupied_count` | `confirmed_remaining: int` (or `can_reserve: bool`) | Same count query already used in `create_reservation` step 4: `db.query(Reservation).filter(slot_id=..., status.in_(["pending_confirmation","confirmed"])).count()` (`app/services/reservation.py:269-276`) | Backend: assert slot-list response `confirmed_remaining` decreases after a reservation is created and increases after a cancellation, matching the create endpoint's own capacity decision (no drift). Frontend: assert State-A visual (orange outline, clickable) renders only when `confirmed_remaining > 0`. |
| B — Confirmed full, waitlist available | `occupied_count >= capacity` AND `waitlist_count < waitlist_capacity` | None of these — `waitlist_capacity` exists as a DB column (`RestaurantSlot.waitlist_capacity`, `app/models/restaurant.py:30`, server default `4`) but is **not exposed** in `SlotRead` | **No** | `waitlist_capacity`, `waitlist_remaining`, `can_join_waitlist` | `waitlist_capacity: int`, `waitlist_remaining: int` (or `can_join_waitlist: bool`) | `slot.waitlist_capacity` (already loaded on the ORM row) minus the waitlist count query used in `create_reservation` step 4-else-branch: `db.query(Reservation).filter(slot_id=..., status=="waitlisted").count()` (`app/services/reservation.py:284-291`) | Backend: assert response flags State B correctly when `occupied_count == capacity` and `waitlist_count < waitlist_capacity`. Frontend: assert diagonal-stripe visual renders, cell remains clickable, and clicking auto-checks "Join waitlist." |
| C — Confirmed full, waitlist full | `occupied_count >= capacity` AND `waitlist_count >= waitlist_capacity` | None | **No** | `is_waitlist_full` (or `waitlist_remaining == 0`) | `is_waitlist_full: bool` | Same two queries as State B, combined: `waitlist_count >= slot.waitlist_capacity` (mirrors the exact check at `app/services/reservation.py:292` used to raise `WAITLIST_FULL`) | Backend: assert `is_waitlist_full=true` once waitlist count reaches `waitlist_capacity`, and that this matches the live `WAITLIST_FULL` 409 the create endpoint would return for the same slot. Frontend: assert cell renders solid white, disabled, "候補已滿" text, not clickable. |

**Whether count data could be stale/ambiguous:** Yes — any additive field on the slot-list endpoint is a point-in-time snapshot read without the row lock used by `create_reservation`. The authoritative decision must remain the create endpoint's own locked count (unchanged). The additive fields are advisory-only for rendering; a race between "list shows available" and "create returns slot_full" must still be handled by the existing 409 error paths in `Reservation.jsx:139-156`, which already exist and must not be weakened.

## 7. Slot API Gap Analysis

- **Endpoint:** `GET /restaurants/{restaurant_id}/slots` — router: `app/api/routers/restaurants.py:93-97` (`list_slots`).
- **Current schema fields (`SlotRead`, `app/schemas/restaurant.py:32-41`):** `id, restaurant_id, starts_at, ends_at, capacity, created_at, updated_at`.
- **Query/service files:** `app/services/restaurant.py:38-39` (`get_slots_by_restaurant` — plain `SELECT * FROM restaurant_slots WHERE restaurant_id = ?`, no joins, no counts).
- **Capacity calculations:** Not performed by this endpoint at all. The only place `occupied_count` is computed is inline in `create_reservation` (`app/services/reservation.py:269-276`), under the slot row lock.
- **Waitlist capacity calculations:** `RestaurantSlot.waitlist_capacity` (`app/models/restaurant.py:30`, default `4` in schema/seed — note `scripts/seed_demo.py:43` uses `_SEED_WAITLIST_CAPACITY = 4`) is stored but never read by the slots endpoint; waitlist count is only computed inline in `create_reservation` (`app/services/reservation.py:284-291`).
- **Smallest allowed additive extension:** Add a read-only computed response model (e.g., `SlotAvailabilityRead` extending `SlotRead`) with `confirmed_remaining`, `waitlist_capacity`, `waitlist_remaining`, `can_reserve`, `can_join_waitlist`, `is_waitlist_full`, all computed by **adding two `COUNT()` queries** (reusing the exact same filter predicates already in `create_reservation`) to `list_slots`/`get_slots_by_restaurant`, with **no lock acquired** (read-only, advisory) and **no schema/model/migration change** (only a new Pydantic response field set). ASSUMPTION: this is additive-only and does not require an Alembic migration since `waitlist_capacity` already exists as a column — only the response projection changes.
- **Backend tests required (new, not yet implemented — do not implement per this audit's scope):** slot-list response reflects `confirmed_remaining` correctly at 0/partial/full occupancy; reflects `waitlist_remaining`/`is_waitlist_full` correctly at 0/partial/full waitlist; response for a slot with `waitlist_capacity == 0` yields `can_join_waitlist=false` even when not full (mirrors `full_no_waitlist` mock state in `frontend/src/data/mockSlots.js:7`); confirms values match what `create_reservation` would independently decide for the same slot at the same instant in a single-threaded test.
- **No-change guarantees for transaction and invariants:** The proposed extension reads via plain `SELECT COUNT(...)` with no `with_for_update()`, does not touch `create_reservation`, `cancel_reservation`, `confirm_reservation`, `_promote_one_waitlisted`, or any Alembic migration under `alembic/`. It does not alter the DB invariant query documented in `frontend/src/data/aboutEvidence.js:30-38` (`confirmed_count <= capacity`, 0 rows).

## 8. Restaurant Selection UX Audit

- **Six-card initial state:** `RestaurantSelector.jsx:25-31` renders `restaurants.map(...)` in a CSS grid (`repeat(auto-fit, minmax(min(280px, 100%), 1fr))`). Mock data (`frontend/src/data/mockRestaurants.js`) has only **3** entries; the live six-restaurant set comes from the backend seed (`scripts/demo_spec.py:71-78`, 松/竹/梅/雪/月/花) via `is_active = true` filter (`app/services/restaurant.py:17-18`). **ASSUMPTION:** mock mode does not currently reflect six restaurants — this is a mock-data/live-data parity gap worth flagging, not a bug to fix here.
- **Selected-card state:** `isSelected` toggles border to `2px solid var(--color-primary)` (orange, `#E07B39`) and shows a "Selected ✓" label (lines 33, 52-56, 117-129). No layout change occurs — the card stays in its grid position.
- **Centering feasibility:** Not implemented. The grid has no concept of "move selected item to center, hide others." Achievable with existing CSS (flex/grid re-layout + CSS transition on `transform`/`opacity`) without an animation framework, since `transition: border-color 0.15s` pattern is already used (line 55) — the same technique (native CSS `transition`) can extend to `transform`/`opacity`/`flex-basis`.
- **Hiding other cards:** Not implemented — no conditional render or `display: none` logic keyed on `selectedId` exists in the component.
- **Reset selection:** `handleSelectRestaurant` in `Reservation.jsx:66-71` only ever *sets* a restaurant (no code path unsets `selectedRestaurantId`); there is no "重新選擇餐廳" button or any reset control anywhere in `RestaurantSelector.jsx` or `Reservation.jsx`. **Important correctness note:** resetting the restaurant selection must only clear `selectedRestaurantId`/`selectedSlotId` local state — it must never call `cancelReservation`/`cancelReservationByToken` or otherwise touch the backend, per the locked spec ("must not cancel any backend reservation").
- **Existing styles:** All inline style objects using tokens from `frontend/src/index.css`; no dedicated CSS file for the reservation page exists yet (see Section 13 for the "shared global stylesheet" question).
- **Required future files:** `frontend/src/components/reservation/RestaurantSelector.jsx` (add centering/hide/reset state and the reset button), `frontend/src/routes/Reservation.jsx` (wire reset handler, ensure it does not call any cancel/reservation API), possibly a new small CSS transition block if inline `style` objects become unwieldy for `@keyframes`-free transitions (native CSS transitions can still be done via inline `style` + React state, as already demonstrated at line 55).
- **Tests:** None exist today for restaurant-selector centering/reset. Future: unit or Playwright test asserting (a) selecting a restaurant hides the other five, (b) the selected card visually centers, (c) clicking "重新選擇餐廳" restores all six without any network call to a cancel endpoint (can be asserted via Playwright network-request assertions), (d) the button label is never "取消訂位".

## 9. Date and Time Synchronization Audit

- **Calendar/dropdown feasibility:** No date component exists (Section 3/5). A Wix-style dropdown/calendar would be new UI, feasible using the existing `frontend/src/components/ui/Select.jsx` pattern (already used for party size) as a lightweight base, or a small custom popover — no calendar library is present in `frontend/package.json` dependencies (only `react`, `react-dom`, `react-router-dom`), so a new date-picker widget must be hand-rolled from native `<select>`/`<input type="date">` primitives to avoid adding a package (constitution in `.claude/CLAUDE.md` also discourages unnecessary additions).
- **Time dropdown state:** Does not exist. No `<select>` bound to slot time is present in `ReservationForm.jsx` or `SlotSelector.jsx`.
- **Time block state:** `SlotSelector.jsx`'s `selectedSlotId` (lifted state from `Reservation.jsx:27`) is the only source of truth for which time is selected; it drives the orange border (`SlotSelector.jsx:71-73`).
- **Existing source of truth:** `selectedSlotId` in `Reservation.jsx` is already the single source of truth that both a future time-dropdown and the existing time-grid would need to share — this makes bidirectional sync straightforward: both controls read/write the same `selectedSlotId` state, no new state duplication needed.
- **Bidirectional synchronization plan (future, not implemented):** A time dropdown listing the current date's slots (post date-filter, Section 5) would call the same `handleSelectSlot(id)` used by `SlotSelector`'s card `onClick` (`SlotSelector.jsx:59`); the dropdown's `value` would be derived from `selectedSlotId` on every render — since both already share one piece of lifted state in `Reservation.jsx`, no event bus or extra sync logic is required beyond passing `selectedSlotId`/`onSelect` to both components identically.
- **Join Waitlist auto-selection behavior (State B click):** Not implemented. Currently, clicking any slot card just sets `selectedSlotId` (`SlotSelector.jsx:59`); the "Join waitlist" checkbox default (`formData.allowWaitlist`, initial `false`, `Reservation.jsx:31`) is never auto-set based on slot state. Future work must set `formData.allowWaitlist = true` when a State-B slot is clicked, without changing the checkbox's disabled logic for State C (already correctly disabled today via `waitlistDisabled`, `Reservation.jsx:193-195` and `ReservationForm.jsx:12-13`).
- **Disabled waitlist-full behavior (State C):** Partially implemented in mock mode only — `waitlistDisabled` correctly checks `displayState === 'full_no_waitlist' || displayState === 'waitlist_full'` (`Reservation.jsx:193-195`, `ReservationForm.jsx:12-13`), and the mock label already shows differentiated helper text (`ReservationForm.jsx:15-19`). The literal "候補已滿" Chinese text and whole-cell-disabled-white visual do not exist yet anywhere in the codebase (current UI is English-only per Section "Language Rules" findings below) and the live API cannot currently drive this state at all (no `is_waitlist_full` field, Section 6/7).
- **Required tests (future):** Frontend test asserting clicking a time block updates a mock dropdown's selected value and vice versa; test asserting clicking a State-B block auto-checks "Join waitlist"; test asserting State-C blocks are unclickable and cannot toggle `selectedSlotId`.

## 10. Home Sashimi Image Audit

- **Component:** Inline in `frontend/src/routes/Home.jsx:55-72` (section 5, "Catch of the Date From the Future").
- **Asset:** `frontend/public/wix-home/home-image-02.avif` (confirmed present via `find frontend/public -type f`).
- **Current image element or background-image usage:** **CSS `background-image`**, not an `<img>` tag — `style={{ backgroundImage: "url('/wix-home/home-image-02.avif')" }}` applied to the whole `<section className="wix-home-catch-section">` (`Home.jsx:56-59`).
- **Container width/height/aspect ratio:** `.wix-home-catch-section` (`frontend/src/styles/wix-home.css:556-563`): `display: flex; min-height: 580px;` — full section width, image spans the entire section.
- **object-fit / object-position / background-size / background-position:** `background-size: cover; background-position: center;` (`wix-home.css:557-558`) — **cover**, not contain, so the image is cropped to fill the section on both axes.
- **Overflow behavior:** Not explicitly set on the section; `cover` background clips outside the section bounds by definition, no visible overflow but content of the image is cropped.
- **How "right side" currently forms:** `.wix-home-catch-section__overlay` (`wix-home.css:565-577`) is `flex: 0 0 50%` with `background-color: rgba(255, 246, 235, 0.90)` — a translucent cream panel holding the heading/paragraph/button, occupying the **left** 50% of the flex row (it's the only DOM child, so it's positioned first). The "right side image" is simply the **uncovered right half of the same full-bleed cropped background** — there is no dedicated right-side image container or `<img>` element at all.
- **Desktop behavior:** Full-bleed cover crop, min-height 580px (`wix-home.css:561`).
- **Mobile/tablet behavior (`@media max-width:1024px`, `wix-home.css:901-909`):** `.wix-home-catch-section { min-height: unset; }`, `.wix-home-catch-section__overlay { flex: 0 0 100%; min-height: 380px; }` — on tablet/mobile the overlay panel expands to full width, so the sashimi image becomes **entirely hidden behind the opaque-ish overlay** (only visible as a blurred backdrop through `backdrop-filter: blur(2px)` and 90% opacity cream tint) — i.e., mobile does not show a visible "right side image" at all today.
- **Smallest future CSS change:** Replace the shared full-bleed background approach with a two-column structure (mirroring the existing `WixHomeSection.jsx`/`.wix-home-section__grid` pattern already used elsewhere on the page, e.g. `Home.jsx:33-53`): left/right split where the right column holds a real `<img src="/wix-home/home-image-02.avif" style={{ objectFit: 'contain' }}>` inside a fixed-height container, and the left column keeps the existing cream overlay text panel. This reuses an existing pattern (`.wix-home-section__image-col img { object-fit: contain; }` already defined at `wix-home.css:398-406`) rather than inventing new CSS. **Asset itself does not need to change** — this is purely a container/CSS restructure.
- **Risk of whitespace or layout shift:** Switching from `cover` (crops, fills 100% of its half) to `contain` (letterboxes, may leave visible background-color padding) will introduce visible empty space around the image unless a background color matching `--wh-cream`/`--wh-teal` is set behind it — acceptable per spec ("whitespace acceptable"), but implementers should pick a token-consistent fill color to avoid a jarring white/transparent gap. Also flagged: this section currently has **no visible boundary between "the image" and "the overlay"** — restructuring to a real two-column layout will change the section's visual proportions (currently overlay is exactly 50%; a redesigned grid may use different column ratios), which is a legitimate design decision for Window B, not a mechanical CSS-value swap.

## 11. About and Future Visual Map

- **About route/component:** `frontend/src/routes/About.jsx` → composes `AboutHero`, `EvidenceOverview`, `CorrectnessPrincipleGrid`, `ArchitectureEvidenceBlock`, `DemoRestaurantStory`, `DemoFlowMap`, `ProjectScopeCard` (all under `frontend/src/components/about/`).
- **Future route/component:** `frontend/src/routes/Future.jsx` → composes `FutureHero`, `FoundationComplete`, `RoadmapTimeline`, `AIWorkflowCard`, `FutureScopeGuard`, `FutureCTA` (all under `frontend/src/components/future/`).
- **Local content/data files:** `frontend/src/data/aboutEvidence.js` (`PYTEST_SUMMARY`, `DB_INVARIANT` — sourced from actual verified test runs, dated 2026-07-02, explicitly documented as "Do not invent or update numbers without re-running the test suite"), `frontend/src/data/futureRoadmap.js` (`FOUNDATION_ITEMS`, and presumably `ROADMAP_ITEMS` further in the file, all labeled Proposed/Planned/Not started).
- **Local image assets:** Both About and Future currently appear to be **CSS-block-only** (no `<img>` tags found in `AboutHero.jsx` or `FutureHero.jsx` — they use styled `<div>` blocks as a "CSS-only editorial model", e.g. `AboutHero.jsx:110-157`). No dedicated About/Future image assets exist under `frontend/public/` beyond the shared `wix-home/` set. **ASSUMPTION:** if Wix-page visual inspiration calls for photography, no matching local asset currently exists and one would need sourcing — flag as an unknown (Section 15), not to be resolved here.
- **Shared section/layout components:** `frontend/src/components/ui/*` (`Card`, `SectionHeader`, `StatusBadge`, `Button`, etc.) are reused by both About/Future implicitly via consistent inline-style patterns, though `AboutHero.jsx`/`FutureHero.jsx` mostly hand-roll their own layout rather than reusing `WixHomeSection.jsx` (which is Home-specific, in `frontend/src/components/home/`).
- **Typography definitions:** `--font-display` (Playfair Display), `--font-ui` (Inter), `--font-mono` (JetBrains Mono) — global tokens in `frontend/src/index.css:120-122`, used consistently by both About and Future headers.
- **Color tokens:** About uses general tokens (`--color-bg`, `--color-primary`, etc.); Future uses a dedicated theme block `--future-section-bg`, `--future-sunlight-gold`, `--future-sky-blue`, `--future-card-border` (`index.css:82-86`).
- **Desktop breakpoints:** `AboutHero.jsx` uses a 2-column CSS grid (`gridTemplateColumns: 'minmax(min(480px, 100%), 1fr) minmax(min(280px, 100%), auto)'`, lines 16-20) with an inline `<style>` media query collapsing to 1 column and hiding the model block below 767px (lines 161-166).
- **Mobile breakpoints:** Same file, `@media (max-width: 767px)` (lines 162-165). Future's hero (`FutureHero.jsx`) is single-column throughout with no explicit breakpoint override observed in the file itself (relies on `clamp()` for font sizing, lines 47, 60).
- **Existing tests:** None found for About or Future — no Playwright spec under `frontend/tests/e2e/` references `/about` or `/future`, and no unit tests exist.
- **Exact future files (Window B, visual polish only):** `frontend/src/routes/About.jsx`, `frontend/src/routes/Future.jsx`, all files under `frontend/src/components/about/*.jsx` and `frontend/src/components/future/*.jsx`, `frontend/src/data/aboutEvidence.js` and `frontend/src/data/futureRoadmap.js` (content/copy only — do not alter the verified pytest/DB-invariant numbers), plus any new local image assets added under `frontend/public/`.

## 12. Test Coverage Map

| Area | Test file(s) | Notes |
|---|---|---|
| Reservation frontend (unit/component) | **None exist.** No vitest/jest config in `frontend/package.json`. | Gap — Window B has no unit-test safety net for restaurant selector/date/time work; must rely on Playwright and manual QA, or introduce a unit runner (flag as a decision for the user, not to be added silently). |
| Slot-loading | **None exist** at the frontend level. Backend: `tests/test_restaurant_cache.py` covers only Redis cache hit/miss/invalidation behavior for `GET /restaurants` and `GET /restaurants/{id}` (functions: `test_list_cache_miss_stores_result`, `test_list_cache_hit_bypasses_db`, `test_detail_cache_miss_stores_result`, `test_detail_cache_hit_bypasses_db`, `test_detail_404_not_cached`, `test_post_restaurant_invalidates_list_cache`, `test_db_create_failure_skips_invalidation`, `test_redis_get_failure_falls_back_to_db`, `test_redis_set_failure_still_returns_db_result`, `test_redis_del_failure_does_not_fail_create`, `test_list_malformed_json_treated_as_miss`, `test_cache_disabled_bypasses_redis`) — **none test `/restaurants/{id}/slots` content or the proposed availability fields.** |
| Join Waitlist | **None exist** at the frontend level. Backend waitlist logic is covered by `tests/test_reservation_waitlist.py` (9 tests per `aboutEvidence.js:22`) and `tests/test_reservation_waitlist_concurrency.py` (2 tests) and `tests/test_be_wait_02.py`, `tests/test_be_wait_03.py` — these test the transaction, not the UI. |
| Playwright reservation tests | `frontend/tests/e2e/flow_guest_confirmation.spec.js`, `flow_member_reservation_pending.spec.js`, `flow_member_waitlist_queue_position.spec.js` | `flow_member_reservation_pending.spec.js` selects a restaurant by heading text and a slot by the live-mode "Availability checked at booking" label (lines 79-89) — **this selector text will break** if State A/B/C visual labels replace the generic live-mode label, so this spec is a required regression check for any future SlotSelector change. |
| Backend slot API tests | None beyond `test_restaurant_cache.py` (cache layer only) | A new test file (e.g. `tests/test_slot_availability_fields.py`) would be needed for any additive response fields — not created here per audit scope. |
| Home/About/Future tests | None exist | No Playwright or unit coverage for `/`, `/about`, `/future` routes at all. |
| Missing tests (summary) | Restaurant-selector centering/hide/reset; date-filter narrowing; time-dropdown/time-block bidirectional sync; three-state visual rendering; Home image containment/no-crop; About/Future responsive layout | All net-new — none exist today. |

## 13. Exact Future Change File List

**Window B owned files (Reservation page, restaurant/date/time selectors, Home sashimi section, About, Future, related tests):**
- `frontend/src/routes/Reservation.jsx`
- `frontend/src/components/reservation/RestaurantSelector.jsx`
- `frontend/src/components/reservation/SlotSelector.jsx`
- `frontend/src/components/reservation/ReservationForm.jsx` (waitlist auto-check logic only; do not change payload fields)
- `frontend/src/components/reservation/ReservationHero.jsx` (copy/visual only)
- `frontend/src/components/reservation/ReservationResultPanel.jsx` (visual only — do not change cancel semantics)
- `frontend/src/routes/Home.jsx` (sashimi section only, lines 55-72)
- `frontend/src/styles/wix-home.css` (`.wix-home-catch-section*` rules only)
- `frontend/src/routes/About.jsx` and all `frontend/src/components/about/*.jsx`
- `frontend/src/routes/Future.jsx` and all `frontend/src/components/future/*.jsx`
- `frontend/src/data/aboutEvidence.js`, `frontend/src/data/futureRoadmap.js` (copy/content only)
- `frontend/src/data/mockRestaurants.js`, `frontend/src/data/mockSlots.js` (if six-restaurant mock parity or new displayState mock data is needed)
- New test files under `frontend/tests/e2e/` for the above flows

**Backend additive read-only files (only if the user/owner explicitly authorizes the slot API extension — not authorized by this audit):**
- `app/schemas/restaurant.py` (new response model, e.g. `SlotAvailabilityRead`)
- `app/services/restaurant.py` (`get_slots_by_restaurant` — add read-only count queries)
- `app/api/routers/restaurants.py` (`list_slots` — switch response_model if fields are added)
- New test file, e.g. `tests/test_slot_availability_fields.py`

**Shared files requiring integration ownership (not owned by Window B alone):**
- `frontend/src/index.css` — if any new design tokens (e.g., a diagonal-stripe pattern color, or "候補已滿" badge tokens) are needed beyond what already exists (`--color-primary`, `--color-danger`, `--badge-*`), they must be added here, which is the single global stylesheet shared by every route — flagged per instructions, not owned by Window B.
- `frontend/src/components/ui/*` (`Select.jsx`, `Card.jsx`, `StatusBadge.jsx`) — reusable primitives; extending them (e.g., a new `StatusBadge` status for "候補已滿") affects every consumer app-wide.
- `frontend/src/api/restaurants.js` and `frontend/src/api/reservations.js` — normalizer changes to consume new backend fields affect the shared API contract layer; must be coordinated with the backend-extension owner.

**Files Window B must not modify:**
- `frontend/src/App.jsx` (router/route config)
- `frontend/src/components/layout/Header.jsx`, `frontend/src/components/layout/AppShell.jsx`, `frontend/src/components/layout/Footer.jsx`
- `frontend/src/routes/Waitlist.jsx`, `frontend/src/routes/Confirmation.jsx`, `frontend/src/routes/MemberReservations.jsx`
- `frontend/src/context/AuthContext.jsx`, `frontend/src/routes/Login.jsx`, `frontend/src/routes/Register.jsx`
- `frontend/src/api/client.js`, `frontend/src/api/auth.js`, `frontend/src/api/memberReservations.js`
- `frontend/package.json`, `frontend/package-lock.json`, `frontend/vite.config.js`, `frontend/tailwind.config.js`, `frontend/postcss.config.js`
- Any file under `app/` other than the explicitly listed additive backend files above
- `alembic/`, `docker-compose.yml`, `Dockerfile`, `.env.example`, `render.yaml`

## 14. Recommended Implementation Tasks

1. **Task: Client-side date filter for the time grid (45-60 min)**
   - Add `selectedDate` state to `Reservation.jsx`; derive available dates from the fetched `slots` array (group by local date from `starts_at`); filter `slots` passed to `SlotSelector` by `selectedDate`.
   - Acceptance criteria: selecting a restaurant shows a date selector defaulting to the earliest available date; only that date's (up to 6) slots render in the grid.
   - Tests: extend `frontend/tests/e2e/flow_member_reservation_pending.spec.js` (already selects a restaurant/slot) to assert slot count ≤ 6 after date selection.
   - Evidence: `scripts/demo_spec.py:82-89` (six fixed ranges), `Reservation.jsx:49-61` (slot fetch), `SlotSelector.jsx:42-48` (render).
   - Risk: must not filter out slots needed by existing Playwright specs which currently select the first "Availability checked at booking" card — verify the default date includes that slot.

2. **Task: Restaurant centering + hide-others + reset button (60-90 min)**
   - Add `selectedRestaurantId != null` conditional layout in `RestaurantSelector.jsx`: center selected card, hide others via CSS (opacity/display transition using the existing `transition` pattern at line 55), add a "重新選擇餐廳" button that calls a new `onReset` prop wired to clear `selectedRestaurantId`/`selectedSlotId` in `Reservation.jsx` only.
   - Acceptance criteria: clicking reset restores all six cards with no network request fired (verify via Playwright route interception); button text is never "取消訂位".
   - Tests: new Playwright spec asserting visual state + zero cancel-endpoint calls on reset.
   - Evidence: `RestaurantSelector.jsx:32-47` (current grid/click), `Reservation.jsx:66-71` (current select-only handler).
   - Risk: must not accidentally reuse `handleReset` (`Reservation.jsx:183-186`), which currently clears `result`/`liveData` only — a new, separate handler is needed to avoid conflating "reset result panel" with "reset restaurant selection."

3. **Task: Three-state slot visual (State A/B/C rendering) using existing `displayState` (60-90 min)**
   - In `SlotSelector.jsx`, add CSS for a diagonal-stripe background (State B) and a fully white disabled cell with "候補已滿" text (State C), keyed off `slot.displayState` (already computed in mock mode; live mode currently always `live_unknown` until Section 7's backend extension lands).
   - Acceptance criteria: mock-mode slots (`frontend/src/data/mockSlots.js`) covering all four `displayState` values render the three required visuals correctly; State C cells are non-interactive (`pointer-events: none` or disabled `tabIndex`).
   - Tests: component-level or Playwright assertions per state.
   - Evidence: `SlotSelector.jsx:9-28` (`INLINE_LABEL` map already distinguishes `available`/`full_waitlist_available`/`live_unknown`), `mockSlots.js:1-12` (displayState doc comment).
   - Risk: live mode cannot exercise this without the backend extension (Section 7) — task should explicitly scope to mock-mode-correct rendering first, with live-mode enablement as a follow-up once/if the additive API fields are authorized.

4. **Task: Home sashimi image restructure to two-column contain layout (30-45 min)**
   - Restructure `.wix-home-catch-section` in `Home.jsx`/`wix-home.css` from single full-bleed background + 50% overlay into an explicit two-column grid (right column = real `<img object-fit: contain>`), reusing the existing `.wix-home-section__image-col img { object-fit: contain }` pattern (`wix-home.css:398-406`).
   - Acceptance criteria: full sashimi image visible without cropping on desktop; image remains on the right; mobile still shows the image (currently fully hidden behind the overlay on mobile, Section 10) or an explicit mobile-acceptable fallback.
   - Tests: visual/manual QA (screenshot diff) — no automated test currently covers this section.
   - Evidence: `Home.jsx:55-72`, `wix-home.css:556-587`, `wix-home.css:901-909` (mobile).
   - Risk: changes the section's visual proportions; must preserve the WAITLIST link CTA and heading text exactly (English heading "Catch of the Date From the Future" must remain per Header/page-heading language rule).

5. **Task: Regression pass across existing Playwright specs (30 min)**
   - Re-run `frontend/tests/e2e/*.spec.js` against every task above to catch selector breakage (e.g., the "Availability checked at booking" text dependency noted in Section 12).
   - Acceptance criteria: all three existing specs pass unmodified, or are updated with justification tied to a visual change, not a lifecycle change.
   - Tests: the specs themselves.
   - Evidence: `frontend/tests/e2e/flow_member_reservation_pending.spec.js:84-89`.
   - Risk: silent selector drift is the most likely source of regressions from purely visual work.

## 15. Unknowns and Blockers

- Whether the backend additive slot-availability extension (Section 7) is actually authorized for this milestone, or whether Window B must ship purely mock-mode-correct visuals with live mode remaining `live_unknown` — not specified by the task prompt beyond "allowed... if required."
- Whether a frontend unit-test runner (vitest) should be introduced, given none exists today (Section 12) — no test framework decision was specified.
- Whether About/Future require new photographic assets beyond the existing `wix-home/` set (Section 11) — no asset directory for About/Future-specific images exists to inspect.
- Whether the six-restaurant **mock-mode** data (`mockRestaurants.js` has only 3 entries) needs to be expanded to match the live six-restaurant seed, or whether mock mode is intentionally a reduced demo subset — not stated in the spec.
- Exact Wix source pages for About/Future visual inspiration were not provided/found in-repo (only `docs/frontend-design-spec.md` and `docs/frontend-visual-reference.md` exist as design docs) — could not verify what specific Wix layout is being referenced.

## 16. Scope Guard

The following are explicitly out of scope for any Window B implementation and were not proposed anywhere in this audit: new reservation lifecycle states or transitions; new transaction logic or additional row locks; new database schema or Alembic migrations; client-side guessed/derived capacity state (all availability must originate from backend-computed additive fields, never frontend arithmetic on stale data); any animation framework (Framer Motion, GSAP, etc. — all proposed transitions use native CSS `transition`, matching the existing pattern at `RestaurantSelector.jsx:55` and `SlotSelector.jsx:74`); any new admin system; email/SMS integration; WebSocket/real-time channels; microservices split; Kafka/Kubernetes; Jira automation; MCP/plugin work.

## 17. Conclusion

Window B implementation can proceed on the frontend-only items (restaurant selector centering/reset, date-based time filtering, mock-mode three-state visuals, Home image restructure, About/Future visual polish) without any backend dependency. **Additive slot API fields are required** only to make the three-state visual (Section 6/9) function correctly in **live mode** — mock mode can be fully implemented today using the existing `displayState` field already present in `frontend/src/data/mockSlots.js`. The **highest-risk component** is the Reservation page's restaurant/slot selection state machine (`frontend/src/routes/Reservation.jsx`), because it is the single file most likely to be touched by all four major UX changes (restaurant reset, date filter, time-dropdown sync, waitlist auto-check) simultaneously, and it is also the file that constructs the locked reservation request payload — any edit here needs isolation testing against `handleSubmit` (lines 83-181) to avoid altering `slot_id`/`allow_waitlist`/`idempotency_key` semantics. **Remaining user clarifications needed:** whether the backend additive extension is authorized this round; whether a frontend unit-test framework should be added; and confirmation of which Wix reference pages to use for About/Future visual inspiration.
