# SeatPulse Window B — Round 3A: Home Image and Reservation Visual Polish

## 1. Branch and Starting HEAD

- **Branch:** `feat/final-ui-reservation-visual`
- **Starting HEAD:** `9846e9be033facfa301b54c70c63482dc3b04822` (confirmed clean worktree at start)
- **Scope:** Home sashimi image correction + Reservation visual polish only. No About/Future work (Round 3B, out of scope). No backend files touched.

## 2. Wix Reference Availability

The reference site (`https://allenlu204.wixsite.com/my-site/experiences`, navigated via its own menu) **is reachable**, and the menu (`HOME, RESERVATION, WAITLIST, CONFIRMATION, ABOUT, FUTURE`) was confirmed by fetching the site directly. However, `WebFetch` converts the page to **text/markdown only** — it does not render CSS, colors, exact spacing, or visual composition. Fetching the reservation-flow page (`/reservation`) confirmed structural content (a booking form with guest-count, date, and time fields) but explicitly could not return "background colors or mood... typography specifications... spacing and layout proportions... date/time selector visual presentation" — the tool itself states these require rendered screenshots, which are not available through it.

**Limitation documented, not invented around:** per the task's own fallback instruction, this round used the repository's **existing local Wix-inspired design reference** (`docs/frontend-visual-reference.md`, §5 "Unified Visual Principles" — warm-neutral palette, generous spacing, clear typographic hierarchy, "calm confidence" mood) and the already-implemented token system (`frontend/src/index.css`) as the visual source of truth, rather than guessing at colors/spacing that could not be verified from the live site. No Wix asset was downloaded; no Wix text was copied; no SeatPulse content was replaced.

## 3. Files Changed

```
 M frontend/src/components/reservation/RestaurantSelector.jsx
 M frontend/src/components/reservation/SlotSelector.jsx
 M frontend/src/routes/Home.jsx
 M frontend/src/routes/Reservation.jsx
 M frontend/src/styles/wix-home.css
 M frontend/tests/e2e/flow_reservation_restaurant_date_time.spec.js
?? frontend/e2e/screenshots/flow7-home-desktop.png
?? frontend/e2e/screenshots/flow7-home-mobile.png
?? frontend/e2e/screenshots/flow7-reservation-form-desktop.png
?? frontend/e2e/screenshots/flow7-reservation-form-mobile.png
?? frontend/e2e/screenshots/flow7-reservation-initial-desktop.png
?? frontend/e2e/screenshots/flow7-reservation-initial-mobile.png
?? frontend/e2e/screenshots/flow7-reservation-selected-desktop.png
?? frontend/e2e/screenshots/flow7-reservation-selected-mobile.png
?? frontend/e2e/screenshots/flow7-reservation-states-desktop.png
?? frontend/e2e/screenshots/flow7-reservation-states-mobile.png
?? docs/agents/final_ui_impl_visual_round3a.md (this report)
```

`frontend/src/styles/wix-home.css` is Home's own local stylesheet (imported only by `Home.jsx`), not a shared/global stylesheet — it is explicitly listed under "Home: ... its local stylesheet" in the task's file-ownership section, so editing it required no separate stop-and-report step. No shared global stylesheet (`frontend/src/index.css`) was touched.

## 4. Home Image — Root Cause and Final Strategy

**Root cause (unchanged from the Round 1 audit's original finding):** the "Catch of the Date From the Future" section rendered the sashimi image as a CSS `background-image` with `background-size: cover` on the whole section (`Home.jsx` previously; rules in `wix-home.css`), which crops the image to fill the section rather than showing it completely.

**Final strategy:** reused the **already-existing, already-correct** `WixHomeSection` component (`frontend/src/components/home/WixHomeSection.jsx`), which every other image+text section on the Home page (sections 4 and 6) already uses. That component renders a real `<img>` inside `.wix-home-section__image-col`, and `wix-home.css` already had (unchanged by this round):
```css
.wix-home-section__image-col img {
  position: absolute; inset: 0;
  width: 100%; height: 100%;
  object-fit: contain;
  object-position: center;
}
```
So switching the "Catch of the Date" section to `<WixHomeSection imageSrc="/wix-home/home-image-02.avif" dark={false}>` gets `object-fit: contain` / centered positioning "for free," using a pattern already proven correct elsewhere on the same page, with **zero new CSS rules needed for the image mechanism itself**. The asset (`home-image-02.avif`) was **not replaced** — it was not technically broken, only mis-treated by the surrounding CSS. The section keeps the image on the right (default, non-`imageLeft` order) and the cream text panel on the left, preserving the original composition. The now-dead custom `.wix-home-catch-section` / `.wix-home-catch-section__overlay` rules (3 blocks, including 2 responsive-breakpoint overrides) were removed from `wix-home.css` since nothing references them anymore (verified via `grep` before and after).

**Confirmation the complete source image is visible:** verified two ways —
1. **Automated:** `expect(sashimiImg).toHaveCSS('object-fit', 'contain')` in the new Playwright test (§8) — `object-fit: contain` is defined by the CSS spec to always preserve the complete image and its aspect ratio, so asserting the computed property is a direct, non-flaky proof (more reliable than pixel-ratio math on a screenshot, which is sensitive to font/scrollbar rendering differences).
2. **Visual:** `flow7-home-desktop.png` / `flow7-home-mobile.png` screenshots (§9) were read and visually reviewed — the full sashimi board (including its edges) renders intact with clean letterboxed whitespace above/below on desktop, and stacks below the text on mobile with the complete image visible and no distortion.

Home navigation and Home wording were **not modified** — only the "Catch of the Date" section's image-rendering mechanism changed; its heading, body copy, and WAITLIST link text are byte-identical to before.

## 5. Reservation Visual Changes

All changes are presentational; **zero lines changed** in any state-management logic, handler, or the properties Round 1/2 Playwright tests assert on (`aria-pressed`, `aria-disabled`, `tabindex`, `background-image`/`background-color` for States B/C, `justify-content`, `selectedSlotId` flow, request payload construction). Specifically:

1. **Integrated "Date & Time" panel** (`Reservation.jsx`): the date and time `<Select>` controls (unchanged components, unchanged IDs `#reservation-date`/`#reservation-time`, unchanged options/handlers) are now wrapped in a card (`var(--color-surface)` background, `1px solid var(--color-border)`, `var(--card-radius)`, generous padding) with a small "DATE & TIME" label above them — so the date control reads as one integrated control group rather than two loose fields floating in whitespace.
2. **One heading per step, not two** (`Reservation.jsx` + `SlotSelector.jsx`): previously, `SlotSelector.jsx` rendered its own separate "Step 2 of 3 / Select a time slot" heading *below* the date/time pickers, making the date picker look like an orphaned control ahead of "Step 2." The heading now lives once in `Reservation.jsx`, covering the date picker, time dropdown, and slot grid as a single cohesive step; `SlotSelector.jsx` now renders only the time-cell grid. The exact heading text ("Select a time slot") that Round 1/2 tests locate the section by (`page.locator('section').filter({ has: page.getByText('Select a time slot') })`) is preserved — it simply moved one level up within the *same* `<section>`, so the existing locator still matches correctly (verified: both existing tests still pass, §8).
3. **Long restaurant-name wrap safety** (`RestaurantSelector.jsx`): added `minWidth: 0`, `overflowWrap: 'break-word'`, `wordBreak: 'break-word'` to the venue name heading, and changed the header row's `alignItems` from `center` to `flex-start` so a wrapped two-line name doesn't visually collide with the "Selected ✓" badge.
4. **Real bug found and fixed via visual QA** (`RestaurantSelector.jsx`): after selecting a restaurant, the five *hidden* cards (`maxWidth: 0`, `opacity: 0`) still reported their **full natural height** (their `Card`'s fixed-height media block plus text), because only `max-width` was constrained, not `max-height` — and the flex row's default `align-items: stretch` sized the *entire row* to the tallest child, leaving a large blank gap (confirmed empirically: the "selected" screenshot's full page height dropped from **8304px to 2790px** — roughly 3× shorter — after adding `maxHeight: isHidden ? 0 : 'none'` alongside the existing `maxWidth: isHidden ? 0 : ...`). This directly serves the task's explicit "layout does not feel cramped or excessively tall" requirement and was verified with a re-run of all Playwright specs (unchanged pass rate) plus a re-captured, visually-reviewed screenshot.

`ReservationForm.jsx` was **not modified** — its existing labels/inputs/Chinese guidance/summary strip already aligned consistently and needed no change for this round's scope.

## 6. Round 2 Behavior-Preservation Map

| Behavior | Preserved how |
|---|---|
| Live restaurant data | `listRestaurants()` call and `restaurants` state — untouched |
| All restaurants initially visible | `RestaurantSelector`'s initial grid mode (`hasSelection === false`) — untouched |
| Selected restaurant centered | `justify-content: 'center'` on the flex wrapper — untouched; re-verified via `toHaveCSS` assertion, still passing |
| Other restaurants hidden | `isHidden` logic untouched (only `maxHeight` *added* alongside existing `maxWidth`/`opacity`/`pointerEvents`) |
| `重新選擇餐廳` | `handleResetRestaurant`, `resettable` prop, button text/variant — untouched |
| Selected date derived from backend slot timestamps | `toLocalDateKey`/`dateGroups`/`effectiveDate` — untouched |
| One selected date's slots only | `slotsForDate` filter — untouched |
| Dropdown/time-block synchronization | `selectedSlotId` single source of truth, `handleSelectSlot` — untouched |
| State A/B/C rendering | `SlotSelector.jsx`'s `isStateB`/`isStateC`/`isSelected` logic, `DIAGONAL_LINE_BACKGROUND`, State-C `background`/`aria-disabled`/`tabIndex`/`pointerEvents` — **byte-for-byte untouched** (only the wrapping `SectionHeader` was removed; the grid and all state-rendering `<div>`s below it are unchanged) |
| `allow_waitlist` auto-enable/clear | `handleSelectSlot`'s `setFormData` call — untouched |
| `selectedSlotId` source of truth | untouched |
| Existing request payload | `handleSubmit` — **zero lines changed** (`git diff` shows no hunks inside it) |
| Existing `pending_confirmation`/`waitlisted` flow | untouched; re-proven live via `flow_member_reservation_pending.spec.js` (§8) |
| POST remains authoritative | no client-side capacity logic added; read-model fields still only drive rendering, per Round 2 |

## 7. Desktop and Mobile Results

**Desktop (1440×900):** All flows render cleanly with no clipping. The restaurant-selector height bug (§5.4) was found and fixed at this viewport; after the fix, the "selected restaurant" full-page screenshot height dropped from 8304px to 2790px. Reviewed visually: hero, Step 1 (centered card + reset button), Step 2 (integrated Date & Time panel + orderly 6-slot grid, one slot with orange outline), Step 3 (form) all read as one cohesive flow. Three-state screenshot confirms State A (plain), State B (diagonal + orange "已滿・開放候補" pill), State C ("候補已滿" pill, disabled) rendered side by side correctly.

**Mobile (390×844):** Single-column stacking throughout, no horizontal overflow (asserted programmatically via `document.documentElement.scrollWidth` vs `clientWidth`, and visually confirmed in screenshots). Home's sashimi image stacks below the text with the complete image visible, matching the "existing responsive structure" requirement — no excessive blank block (image column height is content-driven via the pre-existing `.wix-home-section__image-col` mobile rule, `min-height: 360px`, unchanged by this round).

## 8. Playwright Results

**Environment:** per Round 2's established pattern, Reservation/API-SLOT-02 three-state behavior was validated against **this branch's own backend** (built from the unmodified `Dockerfile`, run as `seatpulse-ui-b-api` on `localhost:8002`, connected to the same shared Postgres/Redis) — **not** the release backend on port 8001, which does not yet contain the Round 2 read-model. The frontend dev server was started with `VITE_API_MODE=live VITE_API_BASE_URL=http://localhost:8002`. Both were temporary, session-local processes, stopped at the end of validation; the release backend on port 8001 was never touched (confirmed healthy, `HTTP 200`, both before and after).

**`flow_reservation_restaurant_date_time.spec.js` (6 tests, desktop + mobile):**
```
✓ restaurant selection layout, date filtering, and dropdown/block sync (desktop, mobile)
✓ three-state slot rendering, allow_waitlist sync, and state-C guards (API-SLOT-02) (desktop, mobile)
✓ Round 3A: Home sashimi image and Reservation visual polish (desktop, mobile)
6 passed
```
Run twice (before and after the §5.4 height-bug fix) — both runs green; the fix did not change any existing assertion's outcome, only the new test's screenshot content.

The new third test (added this round, **not replacing or weakening** the first two) covers, without re-duplicating every Round 1/2 assertion:
- Home sashimi image visible + `object-fit: contain` + no horizontal overflow.
- Reservation initial state (≥6 restaurant cards) + no horizontal overflow.
- Selected restaurant centered (`justify-content: center`) + reset button visible.
- One-date-only slot display (6 cards) + date control visible + dropdown/block sync (click a block → dropdown value matches).
- State B diagonal (`background-image` matches `/linear-gradient/`) + Chinese label; State C white (`background-color: rgb(255, 255, 255)`) + `aria-disabled="true"` + disabled dropdown `<option>`.
- Reservation form ("Fill in your details") becomes visible after a State-A pick.
- No horizontal overflow re-checked at each major step.

**`flow_member_reservation_pending.spec.js` (regression, 2 tests):**
```
✓ shows pending confirmation page with expires_at deadline (desktop, mobile)
2 passed
```
Confirms the member submit path, `pending_confirmation` → `/confirmation` navigation, and `expires_at` deadline rendering are unaffected — re-run after the §5.4 fix too.

## 9. Screenshot Paths (New, Round 3A — `flow7-` prefix, no earlier evidence overwritten)

```
frontend/e2e/screenshots/flow7-home-desktop.png
frontend/e2e/screenshots/flow7-home-mobile.png
frontend/e2e/screenshots/flow7-reservation-initial-desktop.png
frontend/e2e/screenshots/flow7-reservation-initial-mobile.png
frontend/e2e/screenshots/flow7-reservation-selected-desktop.png
frontend/e2e/screenshots/flow7-reservation-selected-mobile.png
frontend/e2e/screenshots/flow7-reservation-states-desktop.png
frontend/e2e/screenshots/flow7-reservation-states-mobile.png
frontend/e2e/screenshots/flow7-reservation-form-desktop.png
frontend/e2e/screenshots/flow7-reservation-form-mobile.png
```
All ten were visually reviewed (not just asserted) as part of this evidence pass; the two `flow7-home-*` and one `flow7-reservation-selected-desktop.png` (before/after the height fix) are specifically called out in §4/§5.4/§7 above.

## 10. Build Result

Ran three times across the change/fix cycle (after initial polish, and again after the RestaurantSelector height fix) — **PASS** every time, final run:
```
npm run build
✓ 108 modules transformed
✓ built in 1.87s
```

## 11. Accessibility Review

- **Not color alone:** State B/C labels remain Chinese text (`已滿・開放候補`, `候補已滿`), unchanged from Round 2 — not touched this round.
- **Keyboard focus:** no `tabIndex`/`onKeyDown` logic was touched anywhere; State A/B remain `tabIndex=0` with Enter/Space handling, State C remains `tabIndex=-1`.
- **Disabled semantics:** `aria-disabled="true"` on State C cells and the `disabled` attribute on the matching dropdown `<option>` are unchanged and re-verified passing.
- **State C cannot receive selection:** unchanged guard logic in `Reservation.jsx`'s `handleSelectSlot` (`if (target?.isWaitlistFull) return`) and `SlotSelector.jsx`'s click/keydown handlers — not touched.
- **Mobile tap size:** the `重新選擇餐廳` button (`Button` component, `size="sm"`) and all Select/input controls are unchanged from Round 1/2, already sized for mobile use.
- **Text wrapping:** long restaurant names now wrap safely (§5.3) instead of relying on truncation or overflow.
- **No fixed heights clipping messages:** the new Date & Time panel and Step-2 heading use `padding`/auto height, no fixed pixel heights; the `EmptyState`/`ReservationResultPanel` areas were not touched and remain auto-height.
- **Reduced motion:** no new transitions were added beyond extending the existing `transition` property list on `RestaurantSelector.jsx`'s hidden-card style (added `max-height 0.25s ease` alongside the pre-existing `opacity`/`transform`/`max-width` transitions) — same native-CSS-only approach as Round 1, no animation library.

## 12. Remaining About/Future (Round 3B) Scope

Not started. `frontend/src/routes/About.jsx`, `frontend/src/routes/Future.jsx`, and everything under `frontend/src/components/about/` and `frontend/src/components/future/` were not read for editing, and do not appear anywhere in this round's diff.

## 13. Confirmation: No Backend, Waitlist, Header, Confirmation, Auth, Package-Manifest, Docker, or Environment Files Changed

- `git diff --name-only` lists exactly the 6 files in §3 — no file under `app/` (backend), no `alembic/`, no `Waitlist.jsx`/Waitlist API client, no `Header.jsx`/`WixHomeHeader.jsx`, no `Confirmation.jsx`/`PendingConfirmationView.jsx`, no auth file, no `About.jsx`/`Future.jsx`, `package.json`/`package-lock.json`, `docker-compose.yml`/`Dockerfile`/`.env*`.
- `tests/test_slot_availability.py` was not touched (confirmed absent from the diff).
- No `.env` file was created or modified; the temporary Window B backend (`seatpulse-ui-b-api`) and dev server used only command-line/env-var configuration, exactly as established in Round 2, and were both stopped at the end of this validation pass.
- The release backend on port 8001 was left running and healthy throughout (`HTTP 200` at both the start and end of this round's validation).
