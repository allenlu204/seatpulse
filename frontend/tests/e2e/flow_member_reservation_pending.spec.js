/**
 * Flow 1: Member reservation → pending confirmation view
 *
 * Pre-conditions set up via API:
 *   - A fresh restaurant + slot (capacity=4, future date) — each project run gets its own.
 *   - A new test member registered.
 *
 * Steps (matches FE-UI-02 Flow 1):
 *   1. Navigate to /login; authenticate via UI form.
 *   2. Navigate to /reservation; select restaurant and slot via UI.
 *   3. Submit "Reserve my spot".
 *   4. Assert: route is /confirmation.
 *   5. Assert: expires_at deadline ("Confirm before") is visible.
 *   6. Capture screenshots at Desktop 1440×900 and Mobile 390×844.
 */

import { test, expect } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { mkdirSync } from 'node:fs'

// Overridable so this spec's direct API calls (restaurant/slot fixture setup)
// can be pointed at the same backend instance the browser/frontend is
// configured against during single-backend validation — defaults to the
// original target so normal/CI runs are unaffected.
const API = process.env.PLAYWRIGHT_API_BASE_URL || 'http://localhost:8001'
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const SS_DIR = path.resolve(__dirname, '../../e2e/screenshots')

// Module-level state — reset per Playwright worker (one per project).
let restaurantName = ''
const uid = Date.now()
const email = `e2e-f1-${uid}@example.com`
const password = 'E2eTest1234!'

test.beforeAll(async ({ request }) => {
  mkdirSync(SS_DIR, { recursive: true })

  // Create isolated restaurant
  const rResp = await request.post(`${API}/restaurants`, {
    data: { name: `E2E-F1-${uid}` },
  })
  expect(rResp.ok()).toBeTruthy()
  const restaurant = await rResp.json()
  restaurantName = restaurant.name

  // Create slot with capacity=4 (future date, ensures availability)
  const sResp = await request.post(`${API}/restaurants/${restaurant.id}/slots`, {
    data: {
      starts_at: '2028-09-01T12:00:00Z',
      ends_at:   '2028-09-01T14:00:00Z',
      capacity:  4,
      waitlist_capacity: 4,
    },
  })
  expect(sResp.ok()).toBeTruthy()

  // Register test member
  const regResp = await request.post(`${API}/auth/register`, {
    data: { email, password, name: 'E2E F1' },
  })
  // 201 = created, 409 = already exists (re-run scenario)
  expect([201, 409]).toContain(regResp.status())
})

test('shows pending confirmation page with expires_at deadline', async ({ page, viewport }) => {
  const suffix = viewport && viewport.width <= 400 ? 'mobile' : 'desktop'

  // Step 1–2: Login via UI form
  await page.goto('/login')
  await expect(page.getByLabel('Email address')).toBeVisible()
  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password').fill(password)
  await page.screenshot({ path: path.join(SS_DIR, `flow1-${suffix}-login.png`) })
  await page.getByRole('button', { name: 'Sign in' }).click()
  // Login redirects to /account/reservations (authenticated landing); accept any non-login URL
  await page.waitForURL(url => !url.href.includes('/login'), { timeout: 10_000 })

  // Step 3: Navigate to /reservation
  await page.goto('/reservation')
  await page.waitForSelector('h3')

  // Select the test restaurant by heading text
  await page.getByRole('heading', { name: restaurantName }).click()

  // Wait for slot selector and select the slot.
  // API-SLOT-02: live slots now render a real three-state availability UI
  // instead of the generic "Availability checked at booking" placeholder, so
  // the fixture's single fresh slot (capacity=4, zero reservations) is
  // located structurally (first slot card in the time-slot section) rather
  // than by that now-removed placeholder text. The slot is State A (directly
  // reservable), so it is the only card in the section regardless.
  await expect(page.getByText('Select a time slot')).toBeVisible()
  const slotSection = page.locator('section').filter({ has: page.getByText('Select a time slot') })
  const slotCard = slotSection.locator('[role="button"]').first()
  await expect(slotCard).toBeVisible()
  await slotCard.click()

  // Step 3 continued: confirm the member form appeared and submit
  await expect(page.getByRole('button', { name: 'Reserve my spot' })).toBeVisible()
  await page.screenshot({ path: path.join(SS_DIR, `flow1-${suffix}-reservation-step3.png`) })
  await page.getByRole('button', { name: 'Reserve my spot' }).click()

  // Step 4: assert /confirmation route
  await page.waitForURL(/\/confirmation/, { timeout: 10_000 })

  // Step 5: assert expires_at deadline is visible
  await expect(page.getByText(/Confirm before/)).toBeVisible({ timeout: 10_000 })

  // Step 6: capture confirmation screenshot
  await page.screenshot({ path: path.join(SS_DIR, `flow1-${suffix}-confirmation.png`) })
})
