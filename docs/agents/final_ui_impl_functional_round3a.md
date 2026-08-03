# SeatPulse Window A — Round 3A — Waitlist Visual Integration — Implementation Evidence

## 1. Branch and Starting HEAD

- **Branch:** `feat/final-ui-functional`
- **Starting HEAD:** `ab1af37b5dc644e2ac106a858193e6396dc5c4e0` (unchanged throughout — no commit was created)
- **Pre-existing worktree state:** clean (confirmed via `git status --short --branch` before any change).

## 2. Wix Reference Availability

The user-owned Wix site (`https://allenlu204.wixsite.com/my-site`) **was reachable**. Its nav (`HOME, RESERVATION, WAITLIST, CONFIRMATION, ABOUT, FUTURE, LOG IN`) matches SeatPulse's own locked header exactly, confirming this is the real reference site the local "Wix-inspired" design language was built from.

Navigated through the site's own menu rather than assuming a route, per instruction:
- The `WAITLIST` nav link resolves to `https://allenlu204.wixsite.com/my-site/private-events` — a generic Wix "private events" placeholder page (three photo cards: "Private Dining," "Catering Service," "Bar Services"), not a real waitlist/queue-specific layout. This appears to be a Wix template routing quirk (the nav label doesn't match its own linked page's content), not a deliberate waitlist design to draw from.
- The `FUTURE` link (`/experiences`) is also a placeholder ("We're not offering any experiences at the moment").

**What was usable as general tone confirmation** (composition, not copied content): hero-to-content vertical rhythm, generous whitespace between sections, warm cream/off-white neutral backgrounds, card blocks with consistent internal padding, bold pill-style CTA buttons — all already present in SeatPulse's existing local `wix-home.css` / `--waitlist-*` design tokens and the pre-existing `WaitlistHero.jsx`/`WaitlistRulesCard.jsx`/`PromotionExplanation.jsx` components.

**No specific waitlist/queue visual pattern could be drawn from the live site** since its actual WAITLIST-labeled page is unrelated placeholder content. Per instruction ("If the Wix page cannot be accessed, do not invent its details. Use the existing local Wix-inspired Waitlist composition and document the limitation"), this round used the **existing local Wix-inspired Waitlist composition** (`WaitlistHero.jsx`, `--waitlist-cream`/`--waitlist-sunlight-gold`/`--waitlist-terracotta-accent` tokens, the existing card/section rhythm) as the authoritative visual reference, repositioning it rather than redesigning it. No Wix asset was downloaded, no Wix text was copied, and no SeatPulse content was replaced with Wix placeholder content.

## 3. Files Changed

```
 M frontend/src/routes/Waitlist.jsx
 M frontend/src/components/waitlist/GuestWaitlistLoginPrompt.jsx
 M frontend/src/components/waitlist/MemberActiveWaitlist.jsx
 M frontend/src/components/waitlist/WaitlistActiveCard.jsx
 M frontend/tests/e2e/flow_member_waitlist_queue_position.spec.js
?? frontend/src/styles/waitlist.css (new — Waitlist-specific stylesheet)
?? docs/agents/final_ui_impl_functional_round3a.md (this report)
```

Plus 8 new untracked evidence screenshots (`flow6-*.png`, see §11).

**No global CSS file was modified.** `frontend/src/index.css` and `frontend/src/styles/wix-home.css` (Window B territory) do not appear in the diff. A dedicated `frontend/src/styles/waitlist.css` was created instead, imported only by `frontend/src/routes/Waitlist.jsx`, containing three small rules (card-list max-width, restaurant-name word-wrap, focus-visible ring for plain `<Link>` action buttons) — no new color values, only references to existing tokens. No case arose this round where editing global CSS was "absolutely necessary," so none was touched.

No backend, `Reservation.jsx`, `RestaurantSelector.jsx`/`SlotSelector.jsx`, `Header.jsx`, `WixHomeHeader.jsx`, `Confirmation.jsx`, `PendingConfirmationView.jsx`, `AuthContext.jsx`, `package.json`/`package-lock.json`, or Docker/env file was touched — verified via a scoped `git diff --stat` against that exact file list (empty output, see §14).

## 4. Before/After Layout Description

**Before (Round 2):**
```
WaitlistHero                              ← informational
[live functional area: guest/member]      ← functional
PromotionExplanation                      ← informational
WaitlistCancellationCard                  ← informational
WaitlistRulesCard                         ← informational
```
The live functional area sat **between** two pieces of the informational composition (Hero above it, the other three sections below it) — not clearly "above" the informational composition as a whole.

**After (Round 3A):**
```
[live functional area: guest/member]      ← AREA 1, now first
WaitlistHero                              ← AREA 2 starts here
PromotionExplanation
WaitlistCancellationCard
WaitlistRulesCard
```
`frontend/src/routes/Waitlist.jsx`'s live-mode branch now renders the functional area (`MemberActiveWaitlist` / `GuestWaitlistLoginPrompt` / the brief loading state) **first**, then `WaitlistHero` followed by the three pre-existing informational sections, unchanged and unreordered relative to each other. Only `WaitlistHero`'s position moved (from before the functional area to after it) — `PromotionExplanation`, `WaitlistCancellationCard`, and `WaitlistRulesCard` keep their original relative order.

**Mock-mode (`API_MODE !== 'live'`) was not touched at all** — `MockWaitlistExperience()` in `Waitlist.jsx` is byte-identical to before this round, preserving mock-mode isolation from the production live path (locked behavior item 13).

## 5. Live Functionality Position

Confirmed both by code (functional JSX block is the first child returned in the live-mode branch) and by Playwright assertions comparing DOM bounding-box Y coordinates: the functional area's heading (`Sign in to view your waitlist` for guest, or the first live card's restaurant name for member) renders at a strictly smaller `y` than `WaitlistHero`'s `<h1>` (`Join the waitlist...`), on both desktop and mobile, for both guest and member. See §12 tests 1-2.

## 6. Informational Section Preservation

`WaitlistHero.jsx`, `PromotionExplanation.jsx`, `WaitlistCancellationCard.jsx`, and `WaitlistRulesCard.jsx` were **not edited** — zero diff in any of those four files. All SeatPulse-specific wording ("Join the waitlist," "How promotion works," "Cancelling a waitlist entry," "How the waitlist works," and all body copy) is unchanged. They were only **reordered** at the `Waitlist.jsx` call-site level. Playwright tests assert their presence and visibility after the functional area, on both desktop and mobile (§12 tests 1-2), and full-page screenshots (§11) show the complete composition intact below the live area.

## 7. Background-Extension Strategy

`GuestWaitlistLoginPrompt.jsx` and `MemberActiveWaitlist.jsx`'s outer `<section>` background changed from `var(--color-bg)` (#FAFAF8, generic near-white) to `var(--waitlist-cream)` (#F2ECE0) — the exact same token `WaitlistHero.jsx` already uses. Because both the functional area and the Hero section immediately below it now share the identical computed background color, there is no seam or gap regardless of how tall the functional area grows (e.g., with more active cards) — the cream tone simply extends naturally with the section's own height, no fixed-height hack or background-image involved. `WaitlistHero`'s pre-existing `borderTop: 3px solid var(--waitlist-sunlight-gold)` now doubles as the visual divider marking where the informational section begins, without needing a new element. Verified both visually (§11 screenshots) and programmatically — a Playwright test asserts `getComputedStyle` background-color equality between the two sections (§12 test 1).

The loading-state section (shown briefly while `isInitializing`) was updated to the same cream tone for consistency, so there's no flash of a different tone during the brief auth-check window.

## 8. Desktop Result (1440×900)

All four `flow6-desktop-*.png` screenshots (full-page captures) were visually inspected:
- **Guest** (`flow6-desktop-guest-full-page.png`): login-required card sits directly under the header; Hero begins immediately below with an identical cream background — no visible seam, only the gold divider line; all three informational sections follow with their existing alternating neutral tones intact; footer unchanged.
- **Member** (`flow6-desktop-member-full-page.png`): the real waitlist card (with restaurant name, date, time range, Chinese status, created-at, queue position — no party-size row per Q91) sits at the very top, well above Hero; card list is visibly constrained to a readable width, not stretched across the full container.
- **Long name** (`flow6-desktop-long-name-and-queue.png`): an intentionally very long, unbroken restaurant name wraps cleanly across three lines inside the card with no horizontal scrollbar; the expanded anonymous queue (`#1` anonymous, `#2` "您的位置" highlighted) renders fully inside the card with no overflow.
- **Promoted** (`flow6-desktop-promoted-integration.png`): the promoted card's gold left-border accent is clearly visible in addition to its unique message text and solid-filled `查看確認頁面` button — distinguishable without relying on color alone.

## 9. Mobile Result (390×844)

All four `flow6-mobile-*.png` screenshots were visually inspected and confirm the same structure and background continuity as desktop, with content stacking naturally in a single column: card fields stack vertically, the anonymous queue rows remain full-width and readable, the long restaurant name wraps across four short lines instead of three (narrower viewport, same safe wrapping), and the promoted card's gold left border and button remain fully visible without any horizontal scroll.

## 10. Responsive Risks

- **Card-list `max-width: 640px`** is a fixed value, not derived from the Wix reference (which had no real waitlist page to measure). It reads well at both 1440px and 390px in the captured screenshots, but a future design pass might want a different value — flagged as a judgment call, not a hard requirement from any source.
- **The gold left-border accent (4px) on promoted cards** is a new, small visual addition beyond pure repositioning — technically a minor styling change to `WaitlistActiveCard.jsx`, added specifically to satisfy visual requirement 8 ("distinguishable without relying only on color"), which the Round 2 implementation had not explicitly addressed with a non-color cue beyond differing text/buttons. Documented here for reviewer visibility since it's a (small) design decision, not purely a reorder.
- **Full-page screenshots are the primary visual evidence this round** (rather than viewport-clipped ones) specifically to demonstrate background continuity across the full page height — this means the images are tall; reviewers should scroll/zoom rather than expect a single-viewport capture.

## 11. Tests and Exact Results

**Test file:** `frontend/tests/e2e/flow_member_waitlist_queue_position.spec.js` — extended with a new `test.describe('Waitlist visual integration (Round 3A)', ...)` block. All Round 2 tests (both the original Flow 2 test and the `Live Waitlist page (FE-WAIT-02)` describe block) were left **byte-for-byte unchanged**.

**New tests** (4 tests × desktop/mobile = 8 total), reusing the existing `registerAndLogin`/`createRestaurantAndSlot`/`injectToken` helpers:

| # | Test | Visual/Test requirements covered |
|---|---|---|
| 1 | `guest: functional area appears above informational content, full page has no horizontal overflow` | 1, 4, 8, 9 |
| 2 | `member: live cards appear above informational content, no fake orders, background continuous` | 2, 8, 9, 10, 11 |
| 3 | `long restaurant name wraps, expanded queue stays readable, and cancel button stays usable` | 3, 4, 5, 6, 7 |
| 4 | `promoted card message and button stay visible and distinguishable within the integrated layout` | 5 (visual req. 8 non-color distinguishability, verified via `borderLeftWidth` computed style) |

**Exact results, executed for real against the live backend (port 8001) and this worktree's own frontend dev server (port 5173, confirmed via process inspection to belong to `project_seatpause_ui_a`):**

| Command | Result |
|---|---|
| `git diff --check` | **PASS** — no whitespace/conflict-marker errors. |
| `cd frontend && npm run build` | **PASS** — "112 modules transformed" (111 + 1 new CSS file), no errors or warnings. |
| `npx playwright test tests/e2e/flow_member_waitlist_queue_position.spec.js` | **PASS — 20/20** (12 Round 2 tests unchanged + 8 new Round 3A tests, desktop + mobile). |
| Header/Confirmation regression | **Not run — not required.** `git diff --name-only` confirms zero changes to `Header.jsx`, `WixHomeHeader.jsx`, `Confirmation.jsx`, `PendingConfirmationView.jsx`, or any shared global CSS file; shared layout behavior was not affected by this round's changes. |

One transient failure was observed and is recorded for completeness: on the very first full-suite run, the **original, unmodified** Flow 2 `beforeAll`/test (lines untouched by this round) failed with an unexpected `pending_confirmation` status and a non-OK API response on the mobile worker — re-running that exact test in isolation immediately passed, and a full re-run of the entire file (20/20) passed cleanly afterward. This was judged a transient backend/timing blip from heavy parallel test setup, not a regression caused by this round's code (verified: zero lines in the `beforeAll` block or that test were changed by this round).

## 12. Screenshot Evidence

**New (untracked, this round's Round 3A evidence, prefix `flow6-`, distinct from Round 2's `flow5-` prefix — no Round 2 evidence was overwritten):**
- `frontend/e2e/screenshots/flow6-desktop-guest-full-page.png` / `flow6-mobile-guest-full-page.png`
- `frontend/e2e/screenshots/flow6-desktop-member-full-page.png` / `flow6-mobile-member-full-page.png`
- `frontend/e2e/screenshots/flow6-desktop-long-name-and-queue.png` / `flow6-mobile-long-name-and-queue.png`
- `frontend/e2e/screenshots/flow6-desktop-promoted-integration.png` / `flow6-mobile-promoted-integration.png`

All eight were visually inspected (not just asserted) before finalizing this report — see §8/§9 for what each one shows.

**Restored (tracked, unrelated to this round — regenerated as a side effect of running the full spec file, which includes the unchanged pre-existing tests; reverted to `HEAD` via `git checkout --`):**
`flow2-desktop-reservation-page.png`, `flow2-desktop-waitlist.png`, `flow2-mobile-reservation-page.png`, `flow2-mobile-waitlist.png`, `flow5-desktop-guest-login-required.png`, `flow5-desktop-member-card-expanded.png`, `flow5-desktop-promoted-card.png`, `flow5-mobile-guest-login-required.png`, `flow5-mobile-member-card-expanded.png`, `flow5-mobile-promoted-card.png`.

`frontend/test-results/` (Playwright's own ephemeral trace/video output) was deleted after each run and was never staged.

## 13. Confirmation: Round 2 Behavior Unchanged

- **Guest/member branching:** unchanged — same `isInitializing`/`isAuthenticated` dispatch in `Waitlist.jsx`, only its position in the returned JSX tree moved.
- **`listMemberReservations` data source:** unchanged — `MemberActiveWaitlist.jsx`'s data-fetching logic (`loadData`, `_isActiveWaitlistItem`, `_sortActive`) was not touched, only its outer `<section>`'s `className`/`background` and the card-list `<div>`'s `className`.
- **Anonymous `#1...#N` queue visualization, `queue_position` semantics, `created_at` display:** unchanged — `AnonymousQueueDetail` and the card's field rendering logic in `WaitlistActiveCard.jsx` were not touched, only the outer card `<div>`'s `border`/`borderLeft`/`className` and the restaurant-name `<p>`'s `className`.
- **Q91 (party size omission):** unchanged and re-verified this round — no `party_size`/`Party size`/`後端未提供此欄位` reference exists anywhere in the diff; a new Round 3A test explicitly re-asserts their absence (§12 test 2).
- **Cancellation endpoint and success/failure behavior:** unchanged — `handleCancel()` in `MemberActiveWaitlist.jsx` was not touched.
- **`promoted_from_waitlist_at` filtering, `expires_at`/`server_now` filtering:** unchanged — `_isActiveWaitlistItem()` was not touched.
- **Confirmation route and identifier (`/confirmation?id=`):** unchanged — only a `className="wl-link-button"` was added to the existing `<Link>` for focus styling; its `to` prop is untouched.
- **Chinese status/buttons:** unchanged — all Chinese strings are byte-identical to Round 2/the Q91 correction.
- **Mock-mode isolation:** unchanged — `MockWaitlistExperience()` has zero diff.

## 14. Confirmation: No Backend, Reservation, Header, Confirmation, Auth, Package-Manifest, Docker, or Environment Files Changed

Explicitly verified via `git diff --stat` scoped to the exact forbidden-file list (`app/`, `alembic/`, `frontend/src/routes/Reservation.jsx`, `frontend/src/components/reservation/*`, `frontend/src/components/layout/Header.jsx`, `frontend/src/components/home/WixHomeHeader.jsx`, `frontend/src/routes/Confirmation.jsx`, `frontend/src/components/confirmation/PendingConfirmationView.jsx`, `frontend/src/context/AuthContext.jsx`, `package.json`/`package-lock.json` at both repo root and `frontend/`, `docker-compose.yml`, `Dockerfile`, `.env`) — the command produced **no output**, confirming zero changes across all of them. The Docker backend on port 8001 was never stopped (confirmed reachable and healthy throughout this session).
