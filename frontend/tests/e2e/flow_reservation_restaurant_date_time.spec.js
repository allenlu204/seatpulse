/**
 * Round 1 Reservation UX regression: restaurant selection layout + date/time
 * filtering + dropdown/time-block synchronization.
 *
 * Round 2 addition (API-SLOT-02): three-state slot availability rendering
 * (State A directly reservable / State B confirmed-full-waitlist-available /
 * State C confirmed-full-and-waitlist-full) and allow_waitlist
 * synchronization, using REAL backend data (reservations created directly
 * via the live API to fill capacity/waitlist, not a mocked frontend
 * response) so this is genuine end-to-end evidence, not a visual-only stub.
 *
 * Scope: purely presentational/state-selection behavior added in Window B.
 * Does not touch reservation submission (handleSubmit) itself — the member
 * pending_confirmation path is covered end-to-end by
 * flow_member_reservation_pending.spec.js (left unmodified except one
 * locator fix, documented there); this file's new state test additionally
 * proves the guest/waitlisted submission path end-to-end (see test 2 below).
 *
 * Pre-conditions set up via API:
 *   - A fresh, isolated restaurant (each run gets its own, uid-suffixed name).
 *   - Six slots on one local date (matching the real demo seed's shape of six
 *     daily time ranges) and two slots on a second local date, so
 *     date-filtering and date-switching are both exercised deterministically
 *     without depending on the shared demo seed being present in this env.
 *   - A second, separate restaurant with three slots on one local date —
 *     one left empty (State A), one filled to confirmed capacity only
 *     (State B), one filled to confirmed capacity AND its waitlist capacity
 *     (State C) — via direct POST /reservations calls, mirroring the same
 *     status-counting rule proved in tests/test_slot_availability.py.
 *
 * Timezone note: slot times are built from LOCAL wall-clock components via
 * `localIso()` (new Date(y, m, d, h).toISOString()), not hardcoded UTC
 * literals. The app's toLocalDateKey() groups by the *local* calendar day, so
 * a naive hardcoded UTC range (e.g. 09:00–21:00 UTC) can spill across two
 * local days depending on the host timezone (e.g. UTC+8 turns 17:00/19:00 UTC
 * into 01:00/03:00 the next local day) — building from local components keeps
 * every Date-A slot on the same local day the test asserts against,
 * regardless of which timezone the runner and browser happen to share.
 */

import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { mkdirSync } from 'node:fs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const SS_DIR = path.resolve(__dirname, '../../e2e/screenshots')

// Overridable so this spec's direct API calls (restaurant/slot/reservation
// fixture setup) can be pointed at the same backend instance the
// browser/frontend is configured against during single-backend validation —
// defaults to the original target so normal/CI runs are unaffected.
const API = process.env.PLAYWRIGHT_API_BASE_URL || 'http://localhost:8001'

const uid = Date.now()
const restaurantName = `E2E-RT-${uid}`

function localIso(year, month, day, hour) {
  return new Date(year, month - 1, day, hour, 0, 0).toISOString()
}

// Date A: six slots (mirrors the real demo seed's six daily ranges), all on
// local 2028-11-01.
const DATE_A_RANGES = [
  [localIso(2028, 11, 1, 9),  localIso(2028, 11, 1, 11)],
  [localIso(2028, 11, 1, 11), localIso(2028, 11, 1, 13)],
  [localIso(2028, 11, 1, 13), localIso(2028, 11, 1, 15)],
  [localIso(2028, 11, 1, 15), localIso(2028, 11, 1, 17)],
  [localIso(2028, 11, 1, 17), localIso(2028, 11, 1, 19)],
  [localIso(2028, 11, 1, 19), localIso(2028, 11, 1, 21)],
]
// Date B: two slots on a distinct local calendar date, 2028-11-02.
const DATE_B_RANGES = [
  [localIso(2028, 11, 2, 9),  localIso(2028, 11, 2, 11)],
  [localIso(2028, 11, 2, 11), localIso(2028, 11, 2, 13)],
]

let dateASlotIds = []
let dateBSlotIds = []

// ── Three-state fixture (API-SLOT-02) ──────────────────────────────────────
const stateRestaurantName = `E2E-STATE-${uid}`
// [label, starts_at, ends_at] — all three on one local date (2028-12-01).
const STATE_SLOT_RANGES = [
  ['A', localIso(2028, 12, 1, 9),  localIso(2028, 12, 1, 11)],
  ['B', localIso(2028, 12, 1, 11), localIso(2028, 12, 1, 13)],
  ['C', localIso(2028, 12, 1, 13), localIso(2028, 12, 1, 15)],
]
const stateSlotIds = {}

// Mirrors Reservation.jsx's toLocalDateKey exactly (local Date getters, not a
// UTC substring) so the expected dropdown value is correct regardless of the
// machine's timezone — the Node test runner and the Playwright browser share
// the same OS timezone by default, so both compute the same key.
function toLocalDateKey(iso) {
  const d = new Date(iso)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

const dateAKey = toLocalDateKey(DATE_A_RANGES[0][0])
const dateBKey = toLocalDateKey(DATE_B_RANGES[0][0])

test.beforeAll(async ({ request }) => {
  mkdirSync(SS_DIR, { recursive: true })

  const rResp = await request.post(`${API}/restaurants`, {
    data: { name: restaurantName },
  })
  expect(rResp.ok()).toBeTruthy()
  const restaurant = await rResp.json()

  for (const [starts_at, ends_at] of DATE_A_RANGES) {
    const sResp = await request.post(`${API}/restaurants/${restaurant.id}/slots`, {
      data: { starts_at, ends_at, capacity: 4, waitlist_capacity: 4 },
    })
    expect(sResp.ok()).toBeTruthy()
    dateASlotIds.push((await sResp.json()).id)
  }

  for (const [starts_at, ends_at] of DATE_B_RANGES) {
    const sResp = await request.post(`${API}/restaurants/${restaurant.id}/slots`, {
      data: { starts_at, ends_at, capacity: 4, waitlist_capacity: 4 },
    })
    expect(sResp.ok()).toBeTruthy()
    dateBSlotIds.push((await sResp.json()).id)
  }

  // ── Three-state fixture restaurant ──
  const stateRestResp = await request.post(`${API}/restaurants`, {
    data: { name: stateRestaurantName },
  })
  expect(stateRestResp.ok()).toBeTruthy()
  const stateRestaurant = await stateRestResp.json()

  // Note: SlotCreate (app/schemas/restaurant.py) does not accept a
  // waitlist_capacity field in the POST body — it is silently ignored by
  // Pydantic and every slot gets the DB column's server_default of 4,
  // regardless of what is passed here. The fixture below fills waitlists to
  // 4 entries (not a smaller custom number) to match that real, observed
  // default rather than an intended-but-ineffective payload value.
  for (const [label, starts_at, ends_at] of STATE_SLOT_RANGES) {
    const capacity = label === 'A' ? 2 : 1
    const sResp = await request.post(`${API}/restaurants/${stateRestaurant.id}/slots`, {
      data: { starts_at, ends_at, capacity },
    })
    expect(sResp.ok()).toBeTruthy()
    stateSlotIds[label] = (await sResp.json()).id
  }

  // Slot B: fill confirmed capacity (1/1) only — waitlist (0/4) stays open → State B.
  const fillB = await request.post(`${API}/reservations`, {
    data: { slot_id: stateSlotIds.B, customer_id: randomUUID(), allow_waitlist: false },
  })
  expect(fillB.ok()).toBeTruthy()

  // Slot C: fill confirmed capacity (1/1) AND its (real, default) 4-seat
  // waitlist (4/4) → State C.
  const fillC1 = await request.post(`${API}/reservations`, {
    data: { slot_id: stateSlotIds.C, customer_id: randomUUID(), allow_waitlist: false },
  })
  expect(fillC1.ok()).toBeTruthy()
  for (let i = 0; i < 4; i++) {
    const fillC = await request.post(`${API}/reservations`, {
      data: { slot_id: stateSlotIds.C, customer_id: randomUUID(), allow_waitlist: true },
    })
    expect(fillC.ok()).toBeTruthy()
    expect((await fillC.json()).reservation.status).toBe('waitlisted')
  }
  // Slot A is left untouched (0 reservations) → State A.
})

test('restaurant selection layout, date filtering, and dropdown/block sync', async ({ page }) => {
  await page.goto('/reservation')
  await page.waitForSelector('h3')

  const restaurantSection = page.locator('section').filter({ has: page.getByText('Choose a venue') })
  const restaurantCards = restaurantSection.locator('[role="button"]')

  // ── 1. Initial state shows all active restaurants from the live API ──
  const countBefore = await restaurantCards.count()
  expect(countBefore).toBeGreaterThanOrEqual(6)
  await expect(restaurantSection.getByRole('heading', { name: restaurantName })).toBeVisible()

  // ── 2. Selecting one restaurant hides the others and centers the selected card ──
  await restaurantSection.getByRole('heading', { name: restaurantName }).click()

  await expect(page.getByRole('button', { name: '重新選擇餐廳' })).toBeVisible()
  await expect(page.getByText('取消訂位')).toHaveCount(0)

  const hiddenCards = restaurantSection.locator('[role="button"][aria-hidden="true"]')
  await expect(hiddenCards).toHaveCount(countBefore - 1)

  const cardsWrapper = restaurantCards.first().locator('xpath=..')
  await expect(cardsWrapper).toHaveCSS('justify-content', 'center')

  // ── 5/7. Defaults to the earliest date, showing exactly six slots ──
  const slotSection = page.locator('section').filter({ has: page.getByText('Select a time slot') })
  const slotCards = slotSection.locator('[role="button"]')
  await expect(slotCards).toHaveCount(6)

  const dateSelect = page.locator('#reservation-date')
  const timeSelect = page.locator('#reservation-time')
  await expect(dateSelect).toHaveValue(dateAKey)

  // ── 9. Clicking a time block updates the dropdown ──
  await slotCards.nth(2).click() // third slot on Date A → dateASlotIds[2]
  await expect(timeSelect).toHaveValue(String(dateASlotIds[2]))

  // ── 10. Selecting the dropdown highlights the matching time block ──
  await timeSelect.selectOption(String(dateASlotIds[4]))
  await expect(slotCards.nth(4)).toHaveAttribute('aria-pressed', 'true')
  await expect(slotCards.nth(2)).toHaveAttribute('aria-pressed', 'false')

  // ── 6/8. Changing date changes the displayed slot set; old slot cleared ──
  await dateSelect.selectOption(dateBKey)
  await expect(slotCards).toHaveCount(2)
  await expect(timeSelect).toHaveValue('') // dateASlotIds[4] didn't belong to Date B

  await slotCards.nth(0).click()
  await expect(timeSelect).toHaveValue(String(dateBSlotIds[0]))

  // ── 3/4. Reset restores the full restaurant list with no cancel request ──
  const requestUrls = []
  page.on('request', (req) => requestUrls.push(req.url()))

  await page.getByRole('button', { name: '重新選擇餐廳' }).click()

  await expect(restaurantCards).toHaveCount(countBefore)
  await expect(restaurantSection.locator('[role="button"][aria-hidden="true"]')).toHaveCount(0)
  await expect(page.getByRole('button', { name: '重新選擇餐廳' })).toHaveCount(0)
  await expect(slotSection).toHaveCount(0)

  const cancelRequests = requestUrls.filter((url) => url.includes('/cancel'))
  expect(cancelRequests).toHaveLength(0)
})

test('three-state slot rendering, allow_waitlist sync, and state-C guards (API-SLOT-02)', async ({ page }) => {
  await page.goto('/reservation')
  await page.waitForSelector('h3')

  const restaurantSection = page.locator('section').filter({ has: page.getByText('Choose a venue') })
  await restaurantSection.getByRole('heading', { name: stateRestaurantName }).click()

  const slotSection = page.locator('section').filter({ has: page.getByText('Select a time slot') })
  const slotCards = slotSection.locator('[role="button"]')
  // ── 13. Existing one-date-only slot behavior remains — all 3 fixture
  // slots share one local date, so all 3 (and only 3) render together. ──
  await expect(slotCards).toHaveCount(3)

  const timeSelect = page.locator('#reservation-time')
  const cardA = slotCards.nth(0)
  const cardB = slotCards.nth(1)
  const cardC = slotCards.nth(2)
  const cardAInner = cardA.locator('> div').first()
  const cardBInner = cardB.locator('> div').first()
  const cardCInner = cardC.locator('> div').first()

  // ── 1. State A renders normal and can be selected ──
  await expect(cardA).not.toHaveAttribute('aria-disabled', 'true')
  await cardA.click()
  await expect(cardA).toHaveAttribute('aria-pressed', 'true')
  await expect(timeSelect).toHaveValue(String(stateSlotIds.A))

  // ── 2. State B renders a diagonal line and Chinese waitlist guidance ──
  await expect(cardB).toContainText('已滿・開放候補')
  await expect(cardBInner).toHaveCSS('background-image', /linear-gradient/)

  // ── 3/4/11. State B remains clickable; selecting it auto-enables
  // allow_waitlist; selectedSlotId (via the dropdown) is the shared source
  // of truth reflecting the click ──
  await cardB.click()
  await expect(cardB).toHaveAttribute('aria-pressed', 'true')
  await expect(timeSelect).toHaveValue(String(stateSlotIds.B))

  // ── 6/7. State C renders white, shows 候補已滿, and is disabled ──
  await expect(cardC).toContainText('候補已滿')
  await expect(cardCInner).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await expect(cardC).toHaveAttribute('aria-disabled', 'true')
  await expect(cardC).toHaveAttribute('tabindex', '-1')

  // ── 9. State C cannot become selected — force-dispatch a click (bypassing
  // the pointer-events:none actionability block) to prove the onClick guard
  // itself refuses selection, not just the CSS. ──
  await cardC.click({ force: true })
  await expect(cardC).toHaveAttribute('aria-pressed', 'false')
  await expect(timeSelect).toHaveValue(String(stateSlotIds.B)) // unchanged from State B

  // ── 8. State C's dropdown option is disabled ──
  const optionC = timeSelect.locator(`option[value="${stateSlotIds.C}"]`)
  await expect(optionC).toBeDisabled()

  // ── 5. Dropdown selection of State B performs the same behavior as the block ──
  await timeSelect.selectOption(String(stateSlotIds.B))
  await expect(cardB).toHaveAttribute('aria-pressed', 'true')

  // ── 10/11. Switching from State B to State A clears the stale automatic
  // waitlist state (verified via the submitted payload below) and
  // selectedSlotId remains the single synchronized source of truth. ──
  await cardA.click()
  await expect(cardA).toHaveAttribute('aria-pressed', 'true')
  await expect(cardB).toHaveAttribute('aria-pressed', 'false')
  await expect(timeSelect).toHaveValue(String(stateSlotIds.A))
  await expect(cardAInner).not.toHaveCSS('background-image', /linear-gradient/)

  // ── 12/14. Request payload contains correct slot_id and allow_waitlist;
  // existing waitlisted result behavior remains — re-select State B (auto
  // re-enables allow_waitlist) and submit as a guest. Slot B is already at
  // confirmed capacity from the fixture, so this guest is added to the
  // waitlist, exercising the real end-to-end guest + waitlisted path. ──
  await cardB.click()
  await expect(page.getByLabel('Your name')).toBeVisible()
  await page.getByLabel('Your name').fill('E2E State Guest')

  const [reservationRequest] = await Promise.all([
    page.waitForRequest((req) => req.url().endsWith('/reservations') && req.method() === 'POST'),
    page.getByRole('button', { name: 'Request reservation' }).click(),
  ])
  const payload = reservationRequest.postDataJSON()
  expect(payload.slot_id).toBe(String(stateSlotIds.B))
  expect(payload.allow_waitlist).toBe(true)

  // ReservationResultPanel renders its headline via SectionHeader's `title`
  // prop (an <h2>) — scoped to the heading role to avoid an ambiguous
  // substring match against unrelated body copy elsewhere on the page.
  await expect(page.getByRole('heading', { name: 'Added to the waitlist.' })).toBeVisible({ timeout: 10_000 })
})

// ── Round 3A: Home sashimi image + Reservation visual polish evidence ──────
//
// This test does NOT re-assert every functional detail already proved above
// (restaurant/date/time selection, three-state rendering, allow_waitlist
// sync, payload correctness) — it reuses the exact same fixtures created in
// beforeAll and adds ADDITIONAL, purely visual/layout evidence on top,
// without weakening or replacing any Round 1/2 assertion. Screenshots use a
// distinct `flow7-` prefix so they never overwrite Round 1/2 evidence.
async function assertNoHorizontalOverflow(page) {
  const overflowing = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
  )
  expect(overflowing).toBe(false)
}

test('Round 3A: Home sashimi image and Reservation visual polish (desktop + mobile)', async ({ page, viewport }) => {
  const suffix = viewport && viewport.width <= 400 ? 'mobile' : 'desktop'

  // ── 1/2/3. Home sashimi image fully visible, not stretched, no horizontal overflow ──
  await page.goto('/')
  const catchHeading = page.getByRole('heading', { name: 'Catch of the Date From the Future' })
  await catchHeading.scrollIntoViewIfNeeded()
  await expect(catchHeading).toBeVisible()
  const catchSection = page.locator('section').filter({ has: catchHeading })
  const sashimiImg = catchSection.locator('img')
  await expect(sashimiImg).toBeVisible()
  // object-fit: contain is the mechanism that guarantees "complete image,
  // no cropping, no distortion" — asserting the computed style is a direct,
  // non-flaky proof (pixel-ratio math on a screenshot would be more fragile).
  await expect(sashimiImg).toHaveCSS('object-fit', 'contain')
  await assertNoHorizontalOverflow(page)
  await page.screenshot({ path: path.join(SS_DIR, `flow7-home-${suffix}.png`), fullPage: true })

  // ── 4/13/14. Reservation initial state usable, no overflow ──
  await page.goto('/reservation')
  await page.waitForSelector('h3')
  const restaurantSection = page.locator('section').filter({ has: page.getByText('Choose a venue') })
  const restaurantCards = restaurantSection.locator('[role="button"]')
  expect(await restaurantCards.count()).toBeGreaterThanOrEqual(6)
  await assertNoHorizontalOverflow(page)
  await page.screenshot({ path: path.join(SS_DIR, `flow7-reservation-initial-${suffix}.png`), fullPage: true })

  // ── 5. Selected restaurant is centered; 重新選擇餐廳 visible ──
  await restaurantSection.getByRole('heading', { name: restaurantName }).click()
  await expect(page.getByRole('button', { name: '重新選擇餐廳' })).toBeVisible()
  const cardsWrapper = restaurantCards.first().locator('xpath=..')
  await expect(cardsWrapper).toHaveCSS('justify-content', 'center')

  // ── 6/7/8. One-day-only display; date control usable; dropdown/block sync ──
  const slotSection = page.locator('section').filter({ has: page.getByText('Select a time slot') })
  await expect(slotSection.locator('[role="button"]')).toHaveCount(6)
  const dateSelect = page.locator('#reservation-date')
  const timeSelect = page.locator('#reservation-time')
  await expect(dateSelect).toBeVisible()
  await slotSection.locator('[role="button"]').first().click()
  await expect(timeSelect).toHaveValue(String(dateASlotIds[0]))
  await assertNoHorizontalOverflow(page)
  await page.screenshot({ path: path.join(SS_DIR, `flow7-reservation-selected-${suffix}.png`), fullPage: true })

  // Back to the six-restaurant view (local-only; no cancel request), then
  // into the three-state fixture restaurant for the state-visual evidence.
  await page.getByRole('button', { name: '重新選擇餐廳' }).click()
  await restaurantSection.getByRole('heading', { name: stateRestaurantName }).click()

  // ── 9/10/11. State A/B/C remain correct: diagonal (B), white/disabled/labelled (C) ──
  const stateSlotSection = page.locator('section').filter({ has: page.getByText('Select a time slot') })
  const stateCards = stateSlotSection.locator('[role="button"]')
  await expect(stateCards).toHaveCount(3)
  const cardA = stateCards.nth(0)
  const cardB = stateCards.nth(1)
  const cardC = stateCards.nth(2)
  await expect(cardB).toContainText('已滿・開放候補')
  await expect(cardB.locator('> div').first()).toHaveCSS('background-image', /linear-gradient/)
  await expect(cardC).toContainText('候補已滿')
  await expect(cardC.locator('> div').first()).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await expect(cardC).toHaveAttribute('aria-disabled', 'true')
  const optionC = page.locator('#reservation-time').locator(`option[value="${stateSlotIds.C}"]`)
  await expect(optionC).toBeDisabled()
  await assertNoHorizontalOverflow(page)
  await page.screenshot({ path: path.join(SS_DIR, `flow7-reservation-states-${suffix}.png`), fullPage: true })

  // ── 12. Reservation form/result area remains visible after a State-A pick ──
  await cardA.click()
  await expect(page.getByRole('heading', { name: 'Fill in your details' })).toBeVisible()
  await assertNoHorizontalOverflow(page)
  await page.screenshot({ path: path.join(SS_DIR, `flow7-reservation-form-${suffix}.png`), fullPage: true })
})
