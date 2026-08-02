/**
 * Round 1 Reservation UX regression: restaurant selection layout + date/time
 * filtering + dropdown/time-block synchronization.
 *
 * Scope: purely presentational/state-selection behavior added in Window B
 * Round 1. Does not touch reservation submission (handleSubmit) — that path
 * is already covered end-to-end by flow_member_reservation_pending.spec.js,
 * which is left unmodified and continues to be the regression check for the
 * reservation creation payload / pending_confirmation transition.
 *
 * Pre-conditions set up via API:
 *   - A fresh, isolated restaurant (each run gets its own, uid-suffixed name).
 *   - Six slots on one local date (matching the real demo seed's shape of six
 *     daily time ranges) and two slots on a second local date, so
 *     date-filtering and date-switching are both exercised deterministically
 *     without depending on the shared demo seed being present in this env.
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

const API = 'http://localhost:8001'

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
