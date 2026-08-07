/**
 * Flow 8 (Round 3B): visual/functional consistency polish for the
 * Confirmation, My Reservations, Login, Register, and Thanks pages.
 *
 * These tests verify the NEW Round 3B additions (restaurant name on
 * Confirmation/Thanks, Chinese status/guidance text, overflow safety) and
 * that all Round 1/2/3A protected behavior (data sources, countdown
 * semantics, cancellation endpoints, locked strings) still holds. They do
 * not replace or weaken any existing regression spec.
 */

import { test, expect } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { mkdirSync } from 'node:fs'

import { API } from './support/apiTarget.js'
const TOKEN_KEY = 'seatpulse_access_token_v1'
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const SS_DIR = path.resolve(__dirname, '../../e2e/screenshots')

const uid = Date.now()
const password = 'E2eTest1234!'

test.beforeAll(async () => {
  mkdirSync(SS_DIR, { recursive: true })
})

async function registerAndLogin(request, email) {
  await request.post(`${API}/auth/register`, {
    data: { email, password, name: 'E2E Flow8' },
  })
  const loginResp = await request.post(`${API}/auth/login`, {
    data: { email, password },
  })
  return (await loginResp.json()).access_token
}

async function createRestaurantAndSlot(request, name, capacity, waitlistCapacity = 4) {
  const rResp = await request.post(`${API}/restaurants`, { data: { name } })
  expect(rResp.ok()).toBeTruthy()
  const restaurant = await rResp.json()

  const sResp = await request.post(`${API}/restaurants/${restaurant.id}/slots`, {
    data: {
      starts_at: '2028-12-15T18:00:00Z',
      ends_at:   '2028-12-15T20:00:00Z',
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

async function hasNoHorizontalOverflow(page) {
  return page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)
}

test.describe('Confirmation (Round 3B)', () => {
  test('pending state is readable, then expires with Confirm visible-but-disabled, no overflow', async ({ page, request, viewport }) => {
    const suffix = viewport && viewport.width <= 400 ? 'mobile' : 'desktop'
    const restaurantName = `E2E-F8-CONF-${uid}-${suffix}`
    const email = `e2e-f8conf-${uid}-${suffix}@example.com`

    const { slot } = await createRestaurantAndSlot(request, restaurantName, 4)
    const token = await registerAndLogin(request, email)

    await page.goto('/login')
    await page.getByLabel('Email address').fill(email)
    await page.getByLabel('Password').fill(password)
    await page.getByRole('button', { name: 'Sign in' }).click()
    await page.waitForURL((url) => !url.href.includes('/login'), { timeout: 10_000 })

    await page.goto('/reservation')
    await page.waitForSelector('h3')
    await page.getByRole('heading', { name: restaurantName }).click()
    await expect(page.getByText('Select a time slot')).toBeVisible()
    const slotSection = page.locator('section').filter({ has: page.getByText('Select a time slot') })
    const slotCard = slotSection.locator('[role="button"]').first()
    await slotCard.click()
    await page.getByRole('button', { name: 'Reserve my spot' }).click()
    await page.waitForURL(/\/confirmation/, { timeout: 10_000 })

    // Requirement 1: pending state readable — restaurant, deadline, actions.
    await expect(page.getByText(restaurantName, { exact: true })).toBeVisible()
    await expect(page.getByText(/Confirm before/)).toBeVisible({ timeout: 10_000 })
    const confirmButton = page.getByRole('button', { name: 'Confirm reservation' })
    const cancelButton = page.getByRole('button', { name: /取消訂位|Cancel/ })
    await expect(confirmButton).toBeVisible()
    await expect(confirmButton).toBeEnabled()
    await expect(cancelButton).toBeVisible()

    // Requirement 4: no horizontal overflow while pending.
    expect(await hasNoHorizontalOverflow(page)).toBe(true)

    await page.screenshot({ path: path.join(SS_DIR, `flow8-confirmation-${suffix}-pending.png`), fullPage: true })

    // Requirement 3: expire (via slot id lookup unaffected — real countdown,
    // clock-mocked forward past the real deadline, same technique already
    // used by flow_header_and_confirmation_states.spec.js).
    await page.clock.install({ time: new Date(Date.now() + 31 * 60 * 1000) })
    await expect(page.getByText('等候逾時，請再次建立訂單')).toBeVisible({ timeout: 10_000 })
    await expect(confirmButton).toBeVisible()
    await expect(confirmButton).toBeDisabled()
    expect(await hasNoHorizontalOverflow(page)).toBe(true)

    await page.screenshot({ path: path.join(SS_DIR, `flow8-confirmation-${suffix}-expired.png`), fullPage: true })
  })

  test('empty state stays on the route with no horizontal overflow', async ({ page, viewport }) => {
    const suffix = viewport && viewport.width <= 400 ? 'mobile' : 'desktop'
    await page.goto('/confirmation')
    await expect(page).toHaveURL(/\/confirmation$/)
    await expect(page.getByText('目前沒有待確認訂位', { exact: true })).toBeVisible()
    expect(await hasNoHorizontalOverflow(page)).toBe(true)
    await page.screenshot({ path: path.join(SS_DIR, `flow8-confirmation-${suffix}-empty.png`), fullPage: true })
  })
})

test.describe('My Reservations (Round 3B)', () => {
  test('active waitlisted card renders restaurant/date/status/queue position, no overflow', async ({ page, request, viewport }) => {
    const suffix = viewport && viewport.width <= 400 ? 'mobile' : 'desktop'
    const restaurantName = `E2E-F8-MR-${uid}-${suffix}`
    const emailFill = `e2e-f8mrfill-${uid}-${suffix}@example.com`
    const emailSelf = `e2e-f8mrself-${uid}-${suffix}@example.com`

    const { slot } = await createRestaurantAndSlot(request, restaurantName, 1)
    const tokenFill = await registerAndLogin(request, emailFill)
    await request.post(`${API}/me/reservations`, {
      data: { slot_id: slot.id, idempotency_key: `f8mrfill-${uid}-${suffix}` },
      headers: { Authorization: `Bearer ${tokenFill}` },
    })
    const tokenSelf = await registerAndLogin(request, emailSelf)
    const selfResp = await request.post(`${API}/me/reservations`, {
      data: { slot_id: slot.id, idempotency_key: `f8mrself-${uid}-${suffix}`, allow_waitlist: true },
      headers: { Authorization: `Bearer ${tokenSelf}` },
    })
    expect((await selfResp.json()).reservation?.status).toBe('waitlisted')

    await injectToken(page, tokenSelf)
    await page.goto('/account/reservations')

    await expect(page.getByText(restaurantName, { exact: true })).toBeVisible()
    await expect(page.getByText('Waitlisted')).toBeVisible()
    await expect(page.getByText(/Position #1 in line/)).toBeVisible()
    expect(await hasNoHorizontalOverflow(page)).toBe(true)

    await page.screenshot({ path: path.join(SS_DIR, `flow8-my-reservations-${suffix}-active.png`), fullPage: true })
  })

  test('promoted pending_confirmation card shows action-required guidance and links to Confirmation', async ({ page, request, viewport }) => {
    const suffix = viewport && viewport.width <= 400 ? 'mobile' : 'desktop'
    const restaurantName = `E2E-F8-PROMO-${uid}-${suffix}`
    const emailHolder = `e2e-f8mrholder-${uid}-${suffix}@example.com`
    const emailPromoted = `e2e-f8mrpromo-${uid}-${suffix}@example.com`

    const { slot } = await createRestaurantAndSlot(request, restaurantName, 1)
    const tokenHolder = await registerAndLogin(request, emailHolder)
    const holderResp = await request.post(`${API}/me/reservations`, {
      data: { slot_id: slot.id, idempotency_key: `f8mrholder-${uid}-${suffix}` },
      headers: { Authorization: `Bearer ${tokenHolder}` },
    })
    const holderId = (await holderResp.json()).reservation.id

    const tokenPromoted = await registerAndLogin(request, emailPromoted)
    const promotedResp = await request.post(`${API}/me/reservations`, {
      data: { slot_id: slot.id, idempotency_key: `f8mrpromo-${uid}-${suffix}`, allow_waitlist: true },
      headers: { Authorization: `Bearer ${tokenPromoted}` },
    })
    const promotedId = (await promotedResp.json()).reservation.id

    const cancelResp = await request.post(`${API}/me/reservations/${holderId}/cancel`, {
      headers: { Authorization: `Bearer ${tokenHolder}` },
    })
    expect(cancelResp.ok()).toBeTruthy()

    await injectToken(page, tokenPromoted)
    await page.goto('/account/reservations')

    await expect(page.getByText('⚠ 需要您確認', { exact: true })).toBeVisible({ timeout: 10_000 })
    await expect(page.getByText('候補名額已釋出，請在期限內完成確認', { exact: true })).toBeVisible()
    const confirmLink = page.getByRole('link', { name: '查看確認頁面' })
    await expect(confirmLink).toBeVisible()
    await expect(confirmLink).toHaveAttribute('href', `/confirmation?id=${promotedId}`)
    expect(await hasNoHorizontalOverflow(page)).toBe(true)

    await page.screenshot({ path: path.join(SS_DIR, `flow8-my-reservations-${suffix}-promoted.png`), fullPage: true })
  })

  test('empty state and history toggle remain usable', async ({ page, request, viewport }) => {
    const suffix = viewport && viewport.width <= 400 ? 'mobile' : 'desktop'
    const email = `e2e-f8mrempty-${uid}-${suffix}@example.com`
    const token = await registerAndLogin(request, email)

    await injectToken(page, token)
    await page.goto('/account/reservations')

    await expect(page.getByText('No active reservations', { exact: true })).toBeVisible()
    await expect(page.getByText('您目前沒有待確認、已確認或候位中的訂位。', { exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: '立即預約' })).toBeVisible()

    await page.getByRole('button', { name: '顯示歷史紀錄' }).click()
    await expect(page.getByText('目前沒有已取消的訂位紀錄。', { exact: true })).toBeVisible()
    expect(await hasNoHorizontalOverflow(page)).toBe(true)

    await page.screenshot({ path: path.join(SS_DIR, `flow8-my-reservations-${suffix}-empty.png`), fullPage: true })
  })
})

test.describe('Login (Round 3B)', () => {
  test('accepts ordinary password input and shows Chinese failure guidance', async ({ page, request, viewport }) => {
    const suffix = viewport && viewport.width <= 400 ? 'mobile' : 'desktop'
    const email = `e2e-f8login-${uid}-${suffix}@example.com`
    await registerAndLogin(request, email) // ensures the account exists

    await page.goto('/login')
    const passwordInput = page.getByLabel('Password')
    await expect(passwordInput).toHaveAttribute('type', 'password')

    // Ordinary password input round-trips as typed text (never hashed client-side).
    const ordinaryPassword = 'MyOrdinaryPassword123!'
    await page.getByLabel('Email address').fill(email)
    await passwordInput.fill(ordinaryPassword)
    await expect(passwordInput).toHaveValue(ordinaryPassword)

    // Wrong password → Chinese, user-facing guidance (not a raw backend error).
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect(page.getByText('電子郵件或密碼不正確，請再試一次。', { exact: true })).toBeVisible({ timeout: 10_000 })
    expect(await hasNoHorizontalOverflow(page)).toBe(true)

    await page.screenshot({ path: path.join(SS_DIR, `flow8-login-${suffix}-error.png`), fullPage: true })
  })
})

test.describe('Register (Round 3B)', () => {
  test('accepts ordinary password input and shows a usable Chinese validation area', async ({ page, viewport }) => {
    const suffix = viewport && viewport.width <= 400 ? 'mobile' : 'desktop'
    const email = `e2e-f8register-${uid}-${suffix}@example.com`

    await page.goto('/register')
    await page.getByLabel('Email address').fill(email)
    const pwField = page.getByLabel('Password', { exact: true })
    await expect(pwField).toHaveAttribute('type', 'password')
    await pwField.fill('MyOrdinaryPassword123!')
    await page.getByLabel('Confirm password').fill('DifferentPassword456!')
    await page.getByRole('button', { name: '建立帳號' }).click()

    await expect(page.getByText('兩次輸入的密碼不一致。', { exact: true })).toBeVisible()
    expect(await hasNoHorizontalOverflow(page)).toBe(true)
    await page.screenshot({ path: path.join(SS_DIR, `flow8-register-${suffix}-validation.png`), fullPage: true })

    // Fix and submit for real — proves the ordinary payload still registers successfully.
    await page.getByLabel('Confirm password').fill('MyOrdinaryPassword123!')
    await page.getByRole('button', { name: '建立帳號' }).click()
    await page.waitForURL(/\/login/, { timeout: 10_000 })
  })
})

test.describe('Thanks (Round 3B)', () => {
  test('member success state is readable with restaurant summary, no overflow', async ({ page, request, viewport }) => {
    const suffix = viewport && viewport.width <= 400 ? 'mobile' : 'desktop'
    const restaurantName = `E2E-F8-THANKS-${uid}-${suffix}`
    const email = `e2e-f8thanks-${uid}-${suffix}@example.com`

    const { slot } = await createRestaurantAndSlot(request, restaurantName, 4)
    const token = await registerAndLogin(request, email)
    const createResp = await request.post(`${API}/me/reservations`, {
      data: { slot_id: slot.id, idempotency_key: `f8thanks-${uid}-${suffix}` },
      headers: { Authorization: `Bearer ${token}` },
    })
    const reservationId = (await createResp.json()).reservation.id
    const confirmResp = await request.post(`${API}/me/reservations/${reservationId}/confirm`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    expect(confirmResp.ok()).toBeTruthy()

    // Navigate via My Reservations → "前往感謝頁面" link, not a bare page.goto,
    // since Thanks only receives restaurantLabel through router location.state
    // set by MemberReservations (a direct /thanks visit has no state — a known,
    // unchanged "member refresh" limitation, not something this round alters).
    await injectToken(page, token)
    await page.goto('/account/reservations')
    await page.getByRole('link', { name: '前往感謝頁面' }).click()

    await expect(page.getByText('Thank you for your reservation', { exact: true })).toBeVisible({ timeout: 10_000 })
    await expect(page.getByText('感謝您的預約，期待您的光臨。', { exact: true })).toBeVisible()
    await expect(page.getByText(restaurantName, { exact: true })).toBeVisible()
    expect(await hasNoHorizontalOverflow(page)).toBe(true)

    await page.screenshot({ path: path.join(SS_DIR, `flow8-thanks-${suffix}-success.png`), fullPage: true })
  })

  test('missing-result state does not crash and stays intentional', async ({ page, request, viewport }) => {
    const suffix = viewport && viewport.width <= 400 ? 'mobile' : 'desktop'
    const email = `e2e-f8thanksempty-${uid}-${suffix}@example.com`
    const token = await registerAndLogin(request, email)

    await injectToken(page, token)
    await page.goto('/thanks')

    await expect(page.getByText('No confirmed reservations yet', { exact: true })).toBeVisible({ timeout: 10_000 })
    await expect(page.getByText('訂位確認完成後，將會顯示在這裡。', { exact: true })).toBeVisible()
    await expect(page.getByRole('link', { name: '查看我的訂位' })).toBeVisible()
    expect(await hasNoHorizontalOverflow(page)).toBe(true)

    await page.screenshot({ path: path.join(SS_DIR, `flow8-thanks-${suffix}-empty.png`), fullPage: true })
  })
})
