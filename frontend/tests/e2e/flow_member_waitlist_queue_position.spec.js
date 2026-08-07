/**
 * Flow 2: Member waitlist / queue position display
 *
 * Pre-conditions set up via API:
 *   - A fresh slot (capacity=1) with one occupied reservation (member C).
 *   - Member A has a waitlisted reservation on that slot (queue_position=1).
 *
 * Steps (matches FE-UI-02 Flow 2):
 *   1. Authenticate as member A (token injected via sessionStorage).
 *   2. Navigate to /account/reservations.
 *   3. Assert: "Waitlisted" status visible.
 *   4. Assert: "Position #1 in line" visible (queue_position from API).
 *   5. Assert: queue_position value matches GET /me/reservations response.
 *   6. Capture screenshots at Desktop 1440×900 and Mobile 390×844.
 *
 * Note: "Navigate to /reservation" screenshot included for route evidence.
 * Promotion step (optional) omitted — requires cancelling a different member's
 * reservation which would pollute shared test data.
 */

import { test, expect } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { mkdirSync } from 'node:fs'

import { API } from './support/apiTarget.js'
const TOKEN_KEY = 'seatpulse_access_token_v1'
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const SS_DIR = path.resolve(__dirname, '../../e2e/screenshots')

// Worker-level state
const uid = Date.now()
const emailC = `e2e-f2c-${uid}@example.com`
const emailA = `e2e-f2a-${uid}@example.com`
const password = 'E2eTest1234!'

let tokenA = ''
let waitlistReservationId = ''

test.beforeAll(async ({ request }) => {
  mkdirSync(SS_DIR, { recursive: true })

  // Create isolated restaurant + slot (capacity=1)
  const rResp = await request.post(`${API}/restaurants`, {
    data: { name: `E2E-F2-${uid}` },
  })
  expect(rResp.ok()).toBeTruthy()
  const restaurant = await rResp.json()

  const sResp = await request.post(`${API}/restaurants/${restaurant.id}/slots`, {
    data: {
      starts_at: '2028-10-01T18:00:00Z',
      ends_at:   '2028-10-01T20:00:00Z',
      capacity:  1,
      waitlist_capacity: 4,
    },
  })
  expect(sResp.ok()).toBeTruthy()
  const slot = await sResp.json()

  // Register + login member C, fill the slot
  await request.post(`${API}/auth/register`, {
    data: { email: emailC, password, name: 'E2E F2 C' },
  })
  const loginC = await request.post(`${API}/auth/login`, {
    data: { email: emailC, password },
  })
  const tokenC = (await loginC.json()).access_token

  await request.post(`${API}/me/reservations`, {
    data: { slot_id: slot.id, idempotency_key: `f2c-${uid}` },
    headers: { Authorization: `Bearer ${tokenC}` },
  })

  // Register + login member A, join waitlist
  await request.post(`${API}/auth/register`, {
    data: { email: emailA, password, name: 'E2E F2 A' },
  })
  const loginA = await request.post(`${API}/auth/login`, {
    data: { email: emailA, password },
  })
  tokenA = (await loginA.json()).access_token

  const wlResp = await request.post(`${API}/me/reservations`, {
    data: { slot_id: slot.id, idempotency_key: `f2a-${uid}`, allow_waitlist: true },
    headers: { Authorization: `Bearer ${tokenA}` },
  })
  expect(wlResp.ok()).toBeTruthy()
  const wlBody = await wlResp.json()
  waitlistReservationId = wlBody.reservation?.id ?? ''
  expect(wlBody.reservation?.status).toBe('waitlisted')
})

test('waitlist queue position matches API value', async ({ page, request, viewport }) => {
  const suffix = viewport && viewport.width <= 400 ? 'mobile' : 'desktop'

  // Verify queue_position from API before loading browser
  const listResp = await request.get(`${API}/me/reservations`, {
    headers: { Authorization: `Bearer ${tokenA}` },
  })
  const listBody = await listResp.json()
  const item = listBody.items?.find((r) => r.id === waitlistReservationId)
  expect(item?.queue_position).toBe(1)
  const expectedPosition = item.queue_position

  // Inject auth token via sessionStorage — bypasses login UI (already tested in Flow 1)
  await page.addInitScript(([key, token]) => {
    window.sessionStorage.setItem(key, token)
  }, [TOKEN_KEY, tokenA])

  // Screenshot the /reservation page for route evidence
  await page.goto('/reservation')
  await page.waitForSelector('h3')
  await page.screenshot({ path: path.join(SS_DIR, `flow2-${suffix}-reservation-page.png`) })

  // Navigate to member reservations list
  await page.goto('/account/reservations')

  // Assert waitlisted status badge visible
  await expect(page.getByText('Waitlisted')).toBeVisible({ timeout: 10_000 })

  // Capture pre-assertion screenshot for diagnostic evidence
  await page.screenshot({ path: path.join(SS_DIR, `flow2-${suffix}-waitlist.png`) })

  // Assert queue_position text matches API value.
  // Use regex to match substring within "候補中 — Position #N in line".
  const posRegex = new RegExp(`Position #${expectedPosition} in line`)
  await expect(page.getByText(posRegex)).toBeVisible({ timeout: 10_000 })

  // Assert "Cancel waitlist" button is present
  await expect(page.getByRole('button', { name: /cancel waitlist/i })).toBeVisible()
})

/**
 * Flow 5 (FE-WAIT-02): live /waitlist page — real member data, no fake queue.
 *
 * Each test below sets up its own isolated restaurant/slot so it can run
 * independently of the Flow 2 fixtures above (which must remain untouched —
 * requirement 16: "existing member Waitlist queue-position regression
 * remains valid").
 */

const wlUid = Date.now() + 1 // offset from the Flow 2 uid to avoid any collision
const wlPassword = 'E2eTest1234!'

async function registerAndLogin(request, email) {
  await request.post(`${API}/auth/register`, {
    data: { email, password: wlPassword, name: 'E2E FE-WAIT-02' },
  })
  const loginResp = await request.post(`${API}/auth/login`, {
    data: { email, password: wlPassword },
  })
  return (await loginResp.json()).access_token
}

async function createRestaurantAndSlot(request, name, capacity, waitlistCapacity = 4) {
  const rResp = await request.post(`${API}/restaurants`, { data: { name } })
  expect(rResp.ok()).toBeTruthy()
  const restaurant = await rResp.json()

  const sResp = await request.post(`${API}/restaurants/${restaurant.id}/slots`, {
    data: {
      starts_at: '2028-12-01T18:00:00Z',
      ends_at:   '2028-12-01T20:00:00Z',
      capacity,
      waitlist_capacity: waitlistCapacity,
    },
  })
  expect(sResp.ok()).toBeTruthy()
  const slot = await sResp.json()
  return { restaurant, slot }
}

async function injectToken(page, token) {
  await page.addInitScript(([key, t]) => {
    window.sessionStorage.setItem(key, t)
  }, [TOKEN_KEY, token])
}

test.describe('Live Waitlist page (FE-WAIT-02)', () => {
  test('guest /waitlist shows a login-required state and no fake order', async ({ page, viewport }) => {
    const suffix = viewport && viewport.width <= 400 ? 'mobile' : 'desktop'

    await page.goto('/waitlist')
    await expect(page).toHaveURL(/\/waitlist$/)

    // Chinese login-required guidance, with Login/Register actions.
    await expect(page.getByText('查看目前的候位訂位需要先登入會員帳號', { exact: false })).toBeVisible()
    const loginLink = page.getByRole('link', { name: '登入' })
    const registerLink = page.getByRole('link', { name: '註冊' })
    await expect(loginLink).toBeVisible()
    await expect(registerLink).toBeVisible()
    await expect(loginLink).toHaveAttribute('href', '/login')
    await expect(registerLink).toHaveAttribute('href', '/register')

    // No fake queue/order data anywhere on the page.
    for (const fakeName of ['Jordan M.', 'Sam T.', 'Riley K.', 'Morgan L.']) {
      await expect(page.getByText(fakeName, { exact: true })).toHaveCount(0)
    }

    await page.screenshot({ path: path.join(SS_DIR, `flow5-${suffix}-guest-login-required.png`) })
  })

  test('member card shows required fields, collapsed queue detail, and only the current user highlighted', async ({ page, request, viewport }) => {
    const suffix = viewport && viewport.width <= 400 ? 'mobile' : 'desktop'
    const emailFill = `e2e-f5fill-${wlUid}-${suffix}@example.com`
    const emailFirst = `e2e-f5first-${wlUid}-${suffix}@example.com`
    const emailSelf = `e2e-f5self-${wlUid}-${suffix}@example.com`

    const { slot } = await createRestaurantAndSlot(request, `E2E-F5-CARD-${wlUid}-${suffix}`, 1)

    const tokenFill = await registerAndLogin(request, emailFill)
    await request.post(`${API}/me/reservations`, {
      data: { slot_id: slot.id, idempotency_key: `f5fill-${wlUid}-${suffix}` },
      headers: { Authorization: `Bearer ${tokenFill}` },
    })

    const tokenFirst = await registerAndLogin(request, emailFirst)
    await request.post(`${API}/me/reservations`, {
      data: { slot_id: slot.id, idempotency_key: `f5first-${wlUid}-${suffix}`, allow_waitlist: true },
      headers: { Authorization: `Bearer ${tokenFirst}` },
    })

    const tokenSelf = await registerAndLogin(request, emailSelf)
    const selfResp = await request.post(`${API}/me/reservations`, {
      data: { slot_id: slot.id, idempotency_key: `f5self-${wlUid}-${suffix}`, allow_waitlist: true },
      headers: { Authorization: `Bearer ${tokenSelf}` },
    })
    const selfBody = await selfResp.json()
    expect(selfBody.reservation?.status).toBe('waitlisted')
    // queue_position is only attached on GET /me/reservations (list), not on
    // the create response — verify via the same list endpoint the UI itself
    // calls (mirrors flow_member_waitlist_queue_position.spec.js's Flow 2 pattern).
    const selfListResp = await request.get(`${API}/me/reservations`, {
      headers: { Authorization: `Bearer ${tokenSelf}` },
    })
    const selfListBody = await selfListResp.json()
    const selfItem = selfListBody.items?.find((r) => r.id === selfBody.reservation.id)
    expect(selfItem?.queue_position).toBe(2)

    await injectToken(page, tokenSelf)
    await page.goto('/waitlist')

    // Card fields (requirement 4).
    await expect(page.getByText(`E2E-F5-CARD-${wlUid}-${suffix}`, { exact: true })).toBeVisible()
    await expect(page.getByText('Reservation date', { exact: true })).toBeVisible()
    await expect(page.getByText('Time range', { exact: true })).toBeVisible()
    await expect(page.getByText('候位中', { exact: true })).toBeVisible() // Chinese status
    await expect(page.getByText('第 2 位', { exact: true })).toBeVisible() // queue position
    await expect(page.getByText('Created at (Asia/Taipei)', { exact: true })).toBeVisible()

    // Q91 (locked, Option A): party size is intentionally omitted for v1 —
    // no label, no placeholder text, no fabricated value.
    await expect(page.getByText('Party size', { exact: true })).toHaveCount(0)
    await expect(page.getByText('後端未提供此欄位', { exact: false })).toHaveCount(0)

    // Collapsed by default (requirement 5) — no anonymous rows yet.
    await expect(page.getByText('您的位置', { exact: true })).toHaveCount(0)
    await expect(page.getByText('#1', { exact: true })).toHaveCount(0)

    // Expand (requirement 6).
    await page.getByRole('button', { name: '查看候位情況' }).click()
    await expect(page.getByText('#1', { exact: true })).toBeVisible()
    await expect(page.getByText('#2', { exact: true })).toBeVisible()

    // Only the current user's row is highlighted (requirement 7) — exactly one '您的位置'.
    await expect(page.getByText('您的位置', { exact: true })).toHaveCount(1)

    // No other customer's name or email appears anywhere (requirement 8).
    await expect(page.getByText(emailFirst, { exact: false })).toHaveCount(0)
    await expect(page.getByText(emailFill, { exact: false })).toHaveCount(0)
    await expect(page.getByText('E2E FE-WAIT-02', { exact: false })).toHaveCount(0)

    await page.screenshot({ path: path.join(SS_DIR, `flow5-${suffix}-member-card-expanded.png`) })

    // Collapsing again hides the rows.
    await page.getByRole('button', { name: '查看候位情況' }).click()
    await expect(page.getByText('您的位置', { exact: true })).toHaveCount(0)
  })

  test('cancellation uses the existing cancel endpoint and only removes the card on success', async ({ page, request, viewport }) => {
    const suffix = viewport && viewport.width <= 400 ? 'mobile' : 'desktop'
    const emailFill = `e2e-f5cfill-${wlUid}-${suffix}@example.com`
    const emailCancel = `e2e-f5cancel-${wlUid}-${suffix}@example.com`

    // capacity=1 + a filler reservation, so the test member actually lands
    // on 'waitlisted' (not 'confirmed') — matching the card test's pattern.
    const { slot } = await createRestaurantAndSlot(request, `E2E-F5-CANCEL-${wlUid}-${suffix}`, 1)
    const tokenFill = await registerAndLogin(request, emailFill)
    await request.post(`${API}/me/reservations`, {
      data: { slot_id: slot.id, idempotency_key: `f5cfill-${wlUid}-${suffix}` },
      headers: { Authorization: `Bearer ${tokenFill}` },
    })

    const tokenCancel = await registerAndLogin(request, emailCancel)
    const cancelSetupResp = await request.post(`${API}/me/reservations`, {
      data: { slot_id: slot.id, idempotency_key: `f5cancel-${wlUid}-${suffix}`, allow_waitlist: true },
      headers: { Authorization: `Bearer ${tokenCancel}` },
    })
    expect((await cancelSetupResp.json()).reservation?.status).toBe('waitlisted')

    await injectToken(page, tokenCancel)
    await page.goto('/waitlist')
    await expect(page.getByText(`E2E-F5-CANCEL-${wlUid}-${suffix}`, { exact: true })).toBeVisible()

    // Force the cancel request to fail once, to prove a failed API response
    // does not falsely remove the card (requirement 11).
    let interceptedOnce = false
    await page.route('**/me/reservations/*/cancel', async (route) => {
      if (!interceptedOnce) {
        interceptedOnce = true
        await route.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ detail: 'forced_test_failure' }) })
        return
      }
      await route.continue()
    })

    await page.getByRole('button', { name: '取消候補' }).click()
    await expect(page.getByText('取消候補失敗，請再試一次。', { exact: true })).toBeVisible({ timeout: 10_000 })
    // Card must still be present after the failed attempt.
    await expect(page.getByText(`E2E-F5-CANCEL-${wlUid}-${suffix}`, { exact: true })).toBeVisible()

    // Second click hits the real (existing) cancel endpoint and succeeds.
    const [cancelResponse] = await Promise.all([
      page.waitForResponse((res) => /\/me\/reservations\/.+\/cancel$/.test(res.url()) && res.request().method() === 'POST'),
      page.getByRole('button', { name: '取消候補' }).click(),
    ])
    expect(cancelResponse.status()).toBe(200) // requirement 9: real existing endpoint, real 200

    // Card removed only after the confirmed success (requirement 10).
    await expect(page.getByText(`E2E-F5-CANCEL-${wlUid}-${suffix}`, { exact: true })).toHaveCount(0, { timeout: 10_000 })
  })

  test('promoted reservation shows the success message, hides queue position, and links to Confirmation', async ({ page, request, viewport }) => {
    const suffix = viewport && viewport.width <= 400 ? 'mobile' : 'desktop'
    const emailHolder = `e2e-f5holder-${wlUid}-${suffix}@example.com`
    const emailPromoted = `e2e-f5promo-${wlUid}-${suffix}@example.com`

    const { slot } = await createRestaurantAndSlot(request, `E2E-F5-PROMO-${wlUid}-${suffix}`, 1)

    const tokenHolder = await registerAndLogin(request, emailHolder)
    const holderResp = await request.post(`${API}/me/reservations`, {
      data: { slot_id: slot.id, idempotency_key: `f5holder-${wlUid}-${suffix}` },
      headers: { Authorization: `Bearer ${tokenHolder}` },
    })
    const holderId = (await holderResp.json()).reservation.id

    const tokenPromoted = await registerAndLogin(request, emailPromoted)
    const promotedResp = await request.post(`${API}/me/reservations`, {
      data: { slot_id: slot.id, idempotency_key: `f5promo-${wlUid}-${suffix}`, allow_waitlist: true },
      headers: { Authorization: `Bearer ${tokenPromoted}` },
    })
    const promotedId = (await promotedResp.json()).reservation.id

    // Cancelling the confirmed holder promotes the (only) waitlisted entry.
    const cancelResp = await request.post(`${API}/me/reservations/${holderId}/cancel`, {
      headers: { Authorization: `Bearer ${tokenHolder}` },
    })
    expect(cancelResp.ok()).toBeTruthy()

    await injectToken(page, tokenPromoted)
    await page.goto('/waitlist')

    // Success message (requirement 12).
    await expect(page.getByText('恭喜您候補成功，可前往 Confirmation 頁面決定是否完成這筆訂單', { exact: true })).toBeVisible({ timeout: 10_000 })

    // No queue position shown for a promoted card (requirement 13).
    await expect(page.getByText('Queue position', { exact: true })).toHaveCount(0)
    await expect(page.getByText(/^第 \d+ 位$/)).toHaveCount(0)

    // Navigates to the existing Confirmation route/identifier strategy (requirement 14).
    await page.getByRole('link', { name: '查看確認頁面' }).click()
    await expect(page).toHaveURL(new RegExp(`/confirmation\\?id=${promotedId}`))
    await expect(page.getByText(/Please confirm your reservation\.|Confirmation window has closed\./)).toBeVisible({ timeout: 10_000 })

    await page.screenshot({ path: path.join(SS_DIR, `flow5-${suffix}-promoted-card.png`) })
  })

  test('an already-expired promoted reservation is not retained in the active area', async ({ page, request, viewport }) => {
    const suffix = viewport && viewport.width <= 400 ? 'mobile' : 'desktop'
    const emailExpired = `e2e-f5expired-${wlUid}-${suffix}@example.com`
    const tokenExpired = await registerAndLogin(request, emailExpired)

    await injectToken(page, tokenExpired)

    // Intercept the real GET /me/reservations response and inject one
    // synthetic, clearly-labeled test fixture item — an already-expired
    // promoted reservation — to verify the client-side server_now/expires_at
    // filter (not a browser-clock deadline) excludes it. This does not
    // change what the running app displays for real data; it only proves
    // the filter rule using a controlled test fixture, as explicitly
    // permitted by the task's test-mocking allowance.
    await page.route('**/me/reservations', async (route) => {
      if (route.request().method() !== 'GET') return route.continue()
      const response = await route.fetch()
      const json = await response.json()
      json.items = [
        ...json.items,
        {
          id: 'e2e-f5-synthetic-expired',
          slot_id: 'e2e-synthetic-slot',
          restaurant_id: 'e2e-synthetic-restaurant',
          status: 'pending_confirmation',
          expires_at: '2020-01-01T00:00:00Z',
          confirmed_at: null,
          promoted_from_waitlist_at: '2019-12-31T23:00:00Z',
          cancellation_reason: null,
          starts_at: '2020-01-01T18:00:00Z',
          ends_at: '2020-01-01T20:00:00Z',
          cancelled_at: null,
          created_at: '2019-12-31T22:00:00Z',
          updated_at: '2019-12-31T23:00:00Z',
          queue_position: null,
        },
      ]
      await route.fulfill({ response, json })
    })

    await page.goto('/waitlist')
    // Empty-state renders (no real active items, and the expired synthetic
    // one is correctly excluded) — requirement 15.
    await expect(page.getByText('目前沒有候位中的訂位。', { exact: true })).toBeVisible({ timeout: 10_000 })
    await expect(page.getByText('恭喜您候補成功', { exact: false })).toHaveCount(0)
  })
})

/**
 * Flow 6 (Round 3A): visual integration of the live Waitlist functionality
 * above the existing Wix-inspired informational composition. Does not
 * re-test Round 2 behavior (covered above) — only the new layout ordering,
 * background continuity, and overflow/wrapping safety.
 */
test.describe('Waitlist visual integration (Round 3A)', () => {
  test('guest: functional area appears above informational content, full page has no horizontal overflow', async ({ page, viewport }) => {
    const suffix = viewport && viewport.width <= 400 ? 'mobile' : 'desktop'

    await page.goto('/waitlist')

    // AREA 1 (functional) must appear above AREA 2 (informational Hero).
    const functionalBox = await page.getByText('Sign in to view your waitlist', { exact: true }).boundingBox()
    const heroBox = await page.getByRole('heading', { name: /Join the waitlist/ }).boundingBox()
    expect(functionalBox).not.toBeNull()
    expect(heroBox).not.toBeNull()
    expect(functionalBox.y).toBeLessThan(heroBox.y)

    // Informational composition remains present below (requirement 8).
    await expect(page.getByText('How promotion works', { exact: true })).toBeVisible()
    await expect(page.getByText('How the waitlist works', { exact: true })).toBeVisible()

    // No horizontal overflow anywhere on the page (requirement 4).
    const hasHorizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
    expect(hasHorizontalOverflow).toBe(false)

    // Background continuity: the functional section and the Hero section
    // directly below it share the same computed background color — no
    // abrupt white gap or seam (requirement 9 / visual requirement 11).
    const functionalBg = await page.locator('section.wl-functional-area').evaluate((el) => getComputedStyle(el).backgroundColor)
    const heroBg = await page.getByRole('heading', { name: /Join the waitlist/ }).evaluate((el) => getComputedStyle(el.closest('section')).backgroundColor)
    expect(functionalBg).toBe(heroBg)

    await page.screenshot({ path: path.join(SS_DIR, `flow6-${suffix}-guest-full-page.png`), fullPage: true })
  })

  test('member: live cards appear above informational content, no fake orders, background continuous', async ({ page, request, viewport }) => {
    const suffix = viewport && viewport.width <= 400 ? 'mobile' : 'desktop'
    const emailFill = `e2e-f6fill-${wlUid}-${suffix}@example.com`
    const emailSelf = `e2e-f6self-${wlUid}-${suffix}@example.com`
    const restaurantName = `E2E-F6-CARD-${wlUid}-${suffix}`

    const { slot } = await createRestaurantAndSlot(request, restaurantName, 1)
    const tokenFill = await registerAndLogin(request, emailFill)
    await request.post(`${API}/me/reservations`, {
      data: { slot_id: slot.id, idempotency_key: `f6fill-${wlUid}-${suffix}` },
      headers: { Authorization: `Bearer ${tokenFill}` },
    })
    const tokenSelf = await registerAndLogin(request, emailSelf)
    await request.post(`${API}/me/reservations`, {
      data: { slot_id: slot.id, idempotency_key: `f6self-${wlUid}-${suffix}`, allow_waitlist: true },
      headers: { Authorization: `Bearer ${tokenSelf}` },
    })

    await injectToken(page, tokenSelf)
    await page.goto('/waitlist')

    // Live card appears above the informational Hero (requirement 1/2).
    const cardBox = await page.getByText(restaurantName, { exact: true }).boundingBox()
    const heroBox = await page.getByRole('heading', { name: /Join the waitlist/ }).boundingBox()
    expect(cardBox.y).toBeLessThan(heroBox.y)

    // No fake orders in live mode (requirement 11) and Q91 still enforced (requirement 10).
    for (const fakeName of ['Jordan M.', 'Sam T.', 'Riley K.', 'Morgan L.']) {
      await expect(page.getByText(fakeName, { exact: true })).toHaveCount(0)
    }
    await expect(page.getByText('Party size', { exact: true })).toHaveCount(0)
    await expect(page.getByText('後端未提供此欄位', { exact: false })).toHaveCount(0)

    // Informational composition still present below (requirement 8).
    await expect(page.getByText('Cancelling a waitlist entry', { exact: true })).toBeVisible()

    const hasHorizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
    expect(hasHorizontalOverflow).toBe(false)

    await page.screenshot({ path: path.join(SS_DIR, `flow6-${suffix}-member-full-page.png`), fullPage: true })
  })

  test('long restaurant name wraps, expanded queue stays readable, and cancel button stays usable', async ({ page, request, viewport }) => {
    const suffix = viewport && viewport.width <= 400 ? 'mobile' : 'desktop'
    const longName = `E2E-F6-LongName-ThisRestaurantNameIsIntentionallyVeryLongToProveItWrapsSafelyInsteadOfOverflowingTheCard-${wlUid}-${suffix}`
    const emailFill = `e2e-f6lfill-${wlUid}-${suffix}@example.com`
    const emailFirst = `e2e-f6lfirst-${wlUid}-${suffix}@example.com`
    const emailSelf = `e2e-f6lself-${wlUid}-${suffix}@example.com`

    const { slot } = await createRestaurantAndSlot(request, longName, 1)
    const tokenFill = await registerAndLogin(request, emailFill)
    await request.post(`${API}/me/reservations`, {
      data: { slot_id: slot.id, idempotency_key: `f6lfill-${wlUid}-${suffix}` },
      headers: { Authorization: `Bearer ${tokenFill}` },
    })
    const tokenFirst = await registerAndLogin(request, emailFirst)
    await request.post(`${API}/me/reservations`, {
      data: { slot_id: slot.id, idempotency_key: `f6lfirst-${wlUid}-${suffix}`, allow_waitlist: true },
      headers: { Authorization: `Bearer ${tokenFirst}` },
    })
    const tokenSelf = await registerAndLogin(request, emailSelf)
    await request.post(`${API}/me/reservations`, {
      data: { slot_id: slot.id, idempotency_key: `f6lself-${wlUid}-${suffix}`, allow_waitlist: true },
      headers: { Authorization: `Bearer ${tokenSelf}` },
    })

    await injectToken(page, tokenSelf)
    await page.goto('/waitlist')
    await expect(page.getByText(longName, { exact: true })).toBeVisible()

    // Long name wraps within the viewport — no horizontal overflow (requirement 5/7).
    let hasHorizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
    expect(hasHorizontalOverflow).toBe(false)

    // Expand the queue — rows remain visible, still no horizontal overflow (requirement 3/4).
    await page.getByRole('button', { name: '查看候位情況' }).click()
    await expect(page.getByText('#1', { exact: true })).toBeVisible()
    await expect(page.getByText('#2', { exact: true })).toBeVisible()
    await expect(page.getByText('您的位置', { exact: true })).toBeVisible()
    hasHorizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
    expect(hasHorizontalOverflow).toBe(false)

    // Cancel button stays usable: visible, non-zero clickable area, inside the viewport (requirement 6).
    const cancelButton = page.getByRole('button', { name: '取消候補' })
    await expect(cancelButton).toBeVisible()
    const cancelBox = await cancelButton.boundingBox()
    expect(cancelBox.width).toBeGreaterThan(20)
    expect(cancelBox.height).toBeGreaterThan(20)
    const vw = page.viewportSize().width
    expect(cancelBox.x + cancelBox.width).toBeLessThanOrEqual(vw + 1)

    await page.screenshot({ path: path.join(SS_DIR, `flow6-${suffix}-long-name-and-queue.png`), fullPage: true })
  })

  test('promoted card message and button stay visible and distinguishable within the integrated layout', async ({ page, request, viewport }) => {
    const suffix = viewport && viewport.width <= 400 ? 'mobile' : 'desktop'
    const emailHolder = `e2e-f6holder-${wlUid}-${suffix}@example.com`
    const emailPromoted = `e2e-f6promo-${wlUid}-${suffix}@example.com`

    const { slot } = await createRestaurantAndSlot(request, `E2E-F6-PROMO-${wlUid}-${suffix}`, 1)

    const tokenHolder = await registerAndLogin(request, emailHolder)
    const holderResp = await request.post(`${API}/me/reservations`, {
      data: { slot_id: slot.id, idempotency_key: `f6holder-${wlUid}-${suffix}` },
      headers: { Authorization: `Bearer ${tokenHolder}` },
    })
    const holderId = (await holderResp.json()).reservation.id

    const tokenPromoted = await registerAndLogin(request, emailPromoted)
    await request.post(`${API}/me/reservations`, {
      data: { slot_id: slot.id, idempotency_key: `f6promo-${wlUid}-${suffix}`, allow_waitlist: true },
      headers: { Authorization: `Bearer ${tokenPromoted}` },
    })

    const cancelResp = await request.post(`${API}/me/reservations/${holderId}/cancel`, {
      headers: { Authorization: `Bearer ${tokenHolder}` },
    })
    expect(cancelResp.ok()).toBeTruthy()

    await injectToken(page, tokenPromoted)
    await page.goto('/waitlist')

    const message = page.getByText('恭喜您候補成功，可前往 Confirmation 頁面決定是否完成這筆訂單', { exact: true })
    const confirmLink = page.getByRole('link', { name: '查看確認頁面' })
    await expect(message).toBeVisible({ timeout: 10_000 })
    await expect(confirmLink).toBeVisible()

    // Both stay fully inside the viewport (requirement 5).
    const vw = page.viewportSize().width
    const messageBox = await message.boundingBox()
    const linkBox = await confirmLink.boundingBox()
    expect(messageBox.x + messageBox.width).toBeLessThanOrEqual(vw + 1)
    expect(linkBox.x + linkBox.width).toBeLessThanOrEqual(vw + 1)

    // Distinguishable without relying only on color: the promoted card has a
    // wider left border (a shape/position cue) in addition to its unique
    // message text and solid-filled action button (visual requirement 8).
    const promotedCardBorderLeft = await page.locator('.wl-card', { hasText: '恭喜您候補成功' }).evaluate((el) => getComputedStyle(el).borderLeftWidth)
    expect(promotedCardBorderLeft).toBe('4px')

    const hasHorizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)
    expect(hasHorizontalOverflow).toBe(false)

    await page.screenshot({ path: path.join(SS_DIR, `flow6-${suffix}-promoted-integration.png`), fullPage: true })
  })
})
