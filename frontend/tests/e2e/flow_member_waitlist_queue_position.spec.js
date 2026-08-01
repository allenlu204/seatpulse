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

const API = 'http://localhost:8001'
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
