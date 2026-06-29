# SeatPulse Frontend Visual QA Checklist

SPS-12 — quality gates for every SeatPulse frontend page before marking a page complete.
Use this checklist after implementing each page. A page is not done until every applicable
item passes. Check off items as you verify them.

---

## How to use this checklist

1. Complete implementation of a page.
2. Open the page in a browser at desktop (1280px), tablet (768px), and mobile (375px).
3. Work through each section of this checklist.
4. An item fails if any instance of the violation exists — not just the majority.
5. Fix all failures before calling the page done.

---

## 1. Alignment Checklist

Verify that all elements are anchored to the grid and aligned to each other.

- [ ] All page content lives inside the max-width container (`1280px`).
- [ ] Every card snaps to a grid column span — no card is positioned with arbitrary pixel offsets.
- [ ] All text is left-aligned (or center-aligned intentionally) — no unintentional ragged alignment.
- [ ] Cards in a row share the same top edge (no staggered card tops).
- [ ] Cards in a row share the same bottom edge when content lengths are similar — or use a CSS grid/flex stretch.
- [ ] Form fields are left-edge aligned to each other.
- [ ] Navigation links are vertically centered in the navbar.
- [ ] Navbar height is exactly `64px`.
- [ ] Icons within buttons or badges are vertically centered with their label text.
- [ ] Status badges are vertically centered in their containing row or card cell.
- [ ] No element uses `position: absolute` to escape the layout grid except for: sticky nav, fixed mobile CTA, overlay patterns.

---

## 2. Spacing Checklist

Verify that spacing is consistent and token-based throughout.

- [ ] Section top/bottom padding matches a spacing token (`--section-gap-sm/md/lg`) — no arbitrary `py-37px` style values.
- [ ] Card padding is `--card-padding` (24px) on all four sides.
- [ ] Gap between cards in a grid is `--space-6` (24px).
- [ ] Vertical gap between form fields is `--space-4` (16px).
- [ ] Horizontal page padding matches `--page-padding-sm/md/lg` at each breakpoint.
- [ ] Section-to-section spacing is consistent — no section pair has a noticeably different gap than others.
- [ ] Hero sections have generous negative space — the content does not feel crowded against the hero edge.
- [ ] There is breathing room between section title and first content element (minimum `--space-8` = 32px).
- [ ] Footer padding is consistent with page padding.

---

## 3. Typography Checklist

Verify that all text uses the defined type scale and font roles.

- [ ] H1 uses Playfair Display or Inter at 48–64px, weight 700–800.
- [ ] H2 uses Inter at 32px, weight 700.
- [ ] H3 uses Inter at 24px, weight 600.
- [ ] Body text uses Inter at 16px, weight 400, line-height 1.6.
- [ ] Small text uses Inter at 14px, weight 400, line-height 1.5.
- [ ] Caption / metadata text uses Inter at 12px, weight 400, line-height 1.5.
- [ ] Monospace content (Booking IDs, Customer IDs, Idempotency Keys, terminal output) uses `--font-mono`.
- [ ] No arbitrary font sizes outside the defined type scale (12/14/16/20/24/32/48/64px).
- [ ] No more than two typefaces appear anywhere on the page.
- [ ] Playfair Display is used for emotional display headlines only — not for UI labels or data.
- [ ] Font weight is consistent with the type scale: labels are 600, body is 400, headings are 700.
- [ ] No text is set in ALL CAPS for long passages (short labels and section tags are acceptable).

---

## 4. Color Harmony Checklist

Verify that all colors are expressed as design tokens and the palette is harmonious.

- [ ] No raw hex values in component styles — all colors reference CSS custom properties.
- [ ] Page background uses `--color-bg` (#FAFAF8) or an approved page-theme variant.
- [ ] Card surfaces use `--color-surface` (#FFFFFF).
- [ ] Primary CTA button uses `--color-primary` (#E07B39).
- [ ] Primary CTA button text uses `--color-primary-fg` (#FFFFFF).
- [ ] Only one primary CTA button appears on the page.
- [ ] Status colors use semantic tokens: `--color-success`, `--color-warning`, `--color-danger`, `--color-neutral`.
- [ ] Badge colors use the five badge token sets — no custom badge colors.
- [ ] The dark Reservation hero uses `--reservation-hero-bg` (#1E2330) — no other dark pages.
- [ ] The warm Waitlist section uses `--waitlist-cream` and `--waitlist-sunlight-gold` — terracotta only as a narrow accent strip.
- [ ] The Future Vision page uses sunlight gold and cream only — orange does not dominate as a heavy overlay.
- [ ] No blue-to-purple gradient, no rainbow, no decorative gradient for aesthetic effect.
- [ ] A dark-to-transparent gradient is only used over an image when text legibility requires it.
- [ ] The About page uses cream/ivory background — not white or dark.

---

## 5. Icon Size Checklist

Verify that all icons are functional-sized and none are oversized as decoration.

- [ ] All functional icons (checkmarks, close buttons, arrows, nav icons, status indicators) are **16–24px**.
- [ ] No icon exceeds 32px unless it is an approved full-bleed decorative illustration (and there are none in this spec).
- [ ] The confirmation checkmark icon is 20px — not 64px, 96px, or "celebration-sized."
- [ ] Icons within StatusBadge components are 12–16px, aligned to badge height (24px).
- [ ] "View →" arrow links use a 16px arrow icon or a text-only arrow character.
- [ ] Navigation icons (if any) are 20px.
- [ ] No icon is used as a section anchor or hero visual — imagery fulfills that role, not icons.
- [ ] No icon font is used (prefer SVG or a contained icon library).

---

## 6. Card Consistency Checklist

Verify that all card instances share the base card system.

- [ ] All cards use `--card-radius` (12px) border-radius.
- [ ] All cards use `--card-padding` (24px) internal padding.
- [ ] All cards use `--color-border` (1px solid #E5E0D8) as their border.
- [ ] All cards use `--shadow-md` or `--shadow-sm` — no cards have no shadow and no cards have overly dramatic shadows.
- [ ] Card titles are H3 weight (24px, Inter, weight 600) or smaller.
- [ ] Cards in a grid row share the same width (grid column span) — no card is wider than its column.
- [ ] RestaurantCard image area is 200px height, `object-cover`.
- [ ] ReservationSummary card max-width is 560px, centered.
- [ ] RoadmapCard always has a visible status tag ("Planned" / "Proposed" / "Not Started").
- [ ] ImageFeatureGrid cards use the correct aspect ratios (16:5 full-width lead, 4:3 half-width).
- [ ] No card is "floating" — all cards are part of a defined grid or flex container.

---

## 7. Responsive Checklist

Verify the layout at all three breakpoints: mobile (375px), tablet (768px), desktop (1280px).

- [ ] **Mobile (375px):** Content does not overflow the viewport horizontally.
- [ ] **Mobile:** All cards stack to single column.
- [ ] **Mobile:** Page padding is `--page-padding-sm` (24px) on left and right.
- [ ] **Mobile:** Navigation collapses to a hamburger or stacked menu.
- [ ] **Mobile:** Buttons are full-width.
- [ ] **Mobile:** SlotSelector shows 1-column grid.
- [ ] **Mobile:** Hero text is readable — no text smaller than 14px.
- [ ] **Tablet (768px):** Cards use 2-column layout where applicable.
- [ ] **Tablet:** SlotSelector shows 2-column grid.
- [ ] **Tablet:** Page padding is `--page-padding-md` (48px).
- [ ] **Desktop (1280px):** Content is constrained to `--max-width` (1280px) container — no content stretches to the edge of a wide monitor.
- [ ] **Desktop:** Cards use 3-column layout where specified (RestaurantCard, RoadmapCard).
- [ ] **Desktop:** Page padding is `--page-padding-lg` (80px).
- [ ] **All breakpoints:** Navbar height stays 64px.
- [ ] **All breakpoints:** Status badges are fully visible (no truncation).
- [ ] **All breakpoints:** Form max-width does not exceed 640px.

---

## 8. Status Badge Consistency Checklist

Verify that all five badge variants are implemented correctly and consistently.

- [ ] `confirmed` badge: background `#EAF4EF`, text `#2E7D52`, border `#A8D5B8`, label "Confirmed".
- [ ] `waitlisted` badge: background `#FBF3E3`, text `#B07D2A`, border `#E8CFA0`, label "Waitlisted".
- [ ] `cancelled` badge: background `#F5F5F5`, text `#6B6B6B`, border `#D4D4D4`, label "Cancelled".
- [ ] `slot_full` badge: background `#FDECEA`, text `#C0392B`, border `#F0C0BB`, label "Slot Full".
- [ ] `waitlist_full` badge: background `#FDECEA`, text `#C0392B`, border `#F0C0BB`, label "Waitlist Full".
- [ ] All badges are `24px` height, `--radius-pill` border-radius, `12px` font size, weight 600.
- [ ] No badge uses a raw hex color — all use the badge token set.
- [ ] `waitlisted` and `confirmed` badges are visually distinct — amber vs. green, not same color.
- [ ] `slot_full` and `waitlist_full` badges share the same visual style but have different label text.
- [ ] On the Confirmation page, `waitlisted` badge triggers a different layout (WaitlistQueue shown) than `confirmed`.
- [ ] CapacityMeter fill is never shown as "full" (red) unless the actual confirmed count equals capacity.
- [ ] A waitlisted reservation count is never added to the CapacityMeter fill.

---

## 9. Backend Semantic Accuracy Checklist

Verify that the UI correctly represents the backend model and does not misrepresent correctness concepts.

- [ ] CapacityMeter counts confirmed reservations only — waitlisted reservations are excluded.
- [ ] SlotSelector renders `full_waitlist_available` slots as **selectable** (not disabled) — the user can still click them to join the waitlist; the CTA changes to "Join Waitlist".
- [ ] SlotSelector renders `full_no_waitlist` and `waitlist_full` slots as **disabled** (opacity 0.6, pointer-events none).
- [ ] No slot card is disabled solely because `confirmed_count >= capacity` when `allow_waitlist` is available — that state is `full_waitlist_available` and must remain interactive.
- [ ] The Waitlist page explains that "Waitlisted reservations do not count toward slot capacity."
- [ ] The FIFO rule is stated correctly: "The earliest-created waitlist entry is promoted first when a confirmed reservation is cancelled."
- [ ] No page implies that two users can be "confirmed" simultaneously in the same capacity=1 slot.
- [ ] The Confirmation page shows HTTP status: 201 for a new reservation, 200 for an idempotency replay.
- [ ] Idempotency replay (HTTP 200) displays the existing reservation — not a new one.
- [ ] The Reservation page shows `allow_waitlist` as a user option (checkbox), not a hidden server decision.
- [ ] The "slot_full" error state is only shown when the API returns HTTP 409 with `detail == 'slot_full'`.
- [ ] The "waitlist_full" error state is only shown when the API returns HTTP 409 with `detail == 'waitlist_full'`.
- [ ] Cancelling a waitlisted reservation: the page does not imply that a promotion occurs.
- [ ] Cancelling a confirmed reservation: the page may note that "the oldest waitlisted entry will be promoted."
- [ ] The About/Evidence stats strip shows the **current** pytest passed count from the latest evidence run — not a hardcoded value. If the count has changed since this spec was written (last known: 19 passed), update the displayed number.
- [ ] The DB invariant query is shown on About or Evidence: `confirmed_count ≤ capacity`, result `(0 rows)`.
- [ ] `DEFAULT_WAITLIST_CAPACITY = 20` is referenced in the Waitlist page explanation, not as a schema column.
- [ ] No frontend file modifies or re-implements any backend logic.
- [ ] The Reservation Confirmation page does not contain any pricing, payment, or financial UI element.

---

## 10. Anti-AI-Generic-Output Checklist

Verify that the page feels like the SeatPulse product — not a generic AI-generated restaurant template.

- [ ] The page title and headline reference "SeatPulse" or a reservation-correctness concept — not "BookTable", "DineReserve", or any other generic restaurant brand.
- [ ] The nav links are: Home / Reserve / Waitlist / About — not "Restaurants", "Menu", "Locations", "Reviews".
- [ ] There is no "Our Story" or "Meet the Chef" section anywhere.
- [ ] There is no "Browse Restaurants by Cuisine" or "Nearby Restaurants" feature.
- [ ] There are no star ratings, user review widgets, or social proof sections.
- [ ] The footer does not include "© 2024 DineReserve. All rights reserved." — branding is SeatPulse.
- [ ] The Future Vision page does not claim any planned feature is implemented.
- [ ] There is no login button, sign-up form, or auth state indicator in the navbar.
- [ ] There is no "Cart" icon, "Checkout" button, or e-commerce nav element.
- [ ] The Confirmation page does not look like an Amazon order confirmation or Stripe checkout receipt.
- [ ] The color palette matches the design token system — not a random blue/white/gray default theme.
- [ ] Image placeholders or real images match the visual direction from `docs/frontend-visual-reference.md` — not generic restaurant stock photos from a UI template library.
- [ ] The tone of all copy references backend correctness concepts — not restaurant marketing copy ("fresh", "local", "crafted", "curated").
- [ ] The About page describes what SeatPulse is and how it works — not a generic "About Us" company page.
- [ ] The system diagram on the About page shows: `Client → FastAPI → PostgreSQL` with `SELECT ... FOR UPDATE` — not a generic "user → server → database" diagram.
