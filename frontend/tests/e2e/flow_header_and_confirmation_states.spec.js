/**
 * Flow 4: Header navigation + Confirmation empty/expired states
 *
 * Covers the Window A Round 1 requirements from
 * docs/agents/final_ui_audit_functional_01.md / final_ui_impl_functional_round1.md:
 *
 *   1. Guest header shows exactly the locked guest nav set.
 *   2. Member header shows exactly the locked member nav set.
 *   3. Guest direct /confirmation (no token) stays on the page and shows the
 *      empty state — no redirect to /reservation.
 *   4. Member direct /confirmation (no pending reservation) stays on the page
 *      and shows the empty state — no redirect to /account/reservations.
 *   5. Expired Confirmation shows the timeout message and a disabled
 *      (not hidden) Confirm button — no auto-redirect.
 *
 * Test 5 uses Playwright's clock API (page.clock) to fast-forward the
 * browser's Date beyond the real 30-minute pending_confirmation deadline,
 * rather than modifying the protected backend expiry duration or waiting
 * 30 real minutes.
 *
 * Q90 addendum — Home header (WixHomeHeader.jsx):
 * AppShell.jsx renders a separate component (WixHomeHeader) on '/' only;
 * every other route renders the shared Header.jsx above. The 'Home header'
 * describe block below covers that component's nav content/auth-state
 * alignment with the locked spec, without touching its Wix visual layout.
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

const GUEST_NAV = ['Home', 'Reservation', 'Waitlist', 'Confirmation', 'About', 'Future', 'Register', 'LOGIN']
const MEMBER_NAV = ['Home', 'Reservation', 'Waitlist', 'Confirmation', 'My Reservations', 'Thanks', 'About', 'Future']
const MEMBER_MUST_NOT_SHOW = ['Register', 'LOGIN']
const GUEST_MUST_NOT_SHOW = ['My Reservations', 'Thanks', 'LOGOUT']

// WixHomeHeader (Home route only) renders every label in literal uppercase.
const HOME_GUEST_NAV = ['HOME', 'RESERVATION', 'WAITLIST', 'CONFIRMATION', 'ABOUT', 'FUTURE', 'REGISTER', 'LOGIN']
const HOME_MEMBER_NAV = ['HOME', 'RESERVATION', 'WAITLIST', 'CONFIRMATION', 'MY RESERVATIONS', 'THANKS', 'ABOUT', 'FUTURE']
const HOME_MEMBER_MUST_NOT_SHOW = ['REGISTER', 'LOGIN']
const HOME_GUEST_MUST_NOT_SHOW = ['MY RESERVATIONS', 'THANKS', 'LOGOUT']

test.beforeAll(async () => {
  mkdirSync(SS_DIR, { recursive: true })
})

async function openVisibleNav(page, viewport) {
  const isMobile = Boolean(viewport && viewport.width <= 767)
  if (isMobile) {
    await page.getByRole('button', { name: 'Open navigation' }).click()
    return page.locator('nav.sp-mobile-nav')
  }
  return page.locator('nav.sp-desktop-nav')
}

// WixHomeHeader uses its own class names / mobile toggle aria-label — it is a
// visually distinct component from the shared Header.jsx (see the Q90 note
// at the top of this file). Desktop renders nav links and auth links (LOGIN/
// REGISTER/LOGOUT) as SIBLINGS inside <header>, not nested inside <nav> — so
// this returns the whole <header> on desktop (nav + auth links together) and
// the mobile dialog (which already nests everything, including auth) on
// mobile, giving a single consistent scope to assert against either way.
async function openVisibleHomeHeaderScope(page, viewport) {
  const isMobile = Boolean(viewport && viewport.width <= 767)
  if (isMobile) {
    await page.getByRole('button', { name: 'Open navigation menu' }).click()
    return page.locator('.wix-home-header__mobile-nav')
  }
  return page.locator('header.wix-home-header')
}

test.describe('Header navigation', () => {
  test('guest header shows exactly the locked guest nav set', async ({ page, viewport }) => {
    const suffix = viewport && viewport.width <= 400 ? 'mobile' : 'desktop'
    // Deliberately NOT '/' — AppShell.jsx renders a separate WixHomeHeader
    // component on the Home route only; every other route renders the
    // shared Header.jsx this round modified. See the evidence report §11b.
    await page.goto('/about')
    const nav = await openVisibleNav(page, viewport)
    await expect(nav).toBeVisible()

    for (const label of GUEST_NAV) {
      await expect(nav.getByText(label, { exact: true })).toBeVisible()
    }
    for (const label of GUEST_MUST_NOT_SHOW) {
      await expect(nav.getByText(label, { exact: true })).toHaveCount(0)
    }

    await page.screenshot({ path: path.join(SS_DIR, `flow4-${suffix}-guest-header.png`) })
  })

  test('member header shows exactly the locked member nav set', async ({ page, request, viewport }) => {
    const suffix = viewport && viewport.width <= 400 ? 'mobile' : 'desktop'
    const email = `e2e-f4h-${uid}-${suffix}@example.com`

    await request.post(`${API}/auth/register`, {
      data: { email, password, name: 'E2E F4 Header' },
    })
    const loginResp = await request.post(`${API}/auth/login`, {
      data: { email, password },
    })
    const token = (await loginResp.json()).access_token

    await page.addInitScript(([key, t]) => {
      window.sessionStorage.setItem(key, t)
    }, [TOKEN_KEY, token])

    // Deliberately NOT '/' — see the guest test above for why.
    await page.goto('/about')
    const nav = await openVisibleNav(page, viewport)
    await expect(nav).toBeVisible()

    for (const label of MEMBER_NAV) {
      await expect(nav.getByText(label, { exact: true })).toBeVisible()
    }
    for (const label of MEMBER_MUST_NOT_SHOW) {
      await expect(nav.getByText(label, { exact: true })).toHaveCount(0)
    }
    // "My Reservations" must render exactly once (no duplicate from auth-links block).
    await expect(nav.getByText('My Reservations', { exact: true })).toHaveCount(1)

    await expect(nav.getByRole('button', { name: 'LOGOUT' })).toBeVisible()

    await page.screenshot({ path: path.join(SS_DIR, `flow4-${suffix}-member-header.png`) })
  })
})

test.describe('Home header (WixHomeHeader)', () => {
  test('guest Home header shows exactly the locked guest nav set, with working Waitlist/Confirmation links', async ({ page, viewport }) => {
    const suffix = viewport && viewport.width <= 400 ? 'mobile' : 'desktop'
    await page.goto('/')
    const scope = await openVisibleHomeHeaderScope(page, viewport)
    await expect(scope).toBeVisible()

    for (const label of HOME_GUEST_NAV) {
      await expect(scope.getByText(label, { exact: true })).toBeVisible()
    }
    for (const label of HOME_GUEST_MUST_NOT_SHOW) {
      await expect(scope.getByText(label, { exact: true })).toHaveCount(0)
    }

    // Requirements 5/6: WAITLIST and CONFIRMATION link to the existing routes.
    await expect(scope.getByText('WAITLIST', { exact: true })).toHaveAttribute('href', '/waitlist')
    await expect(scope.getByText('CONFIRMATION', { exact: true })).toHaveAttribute('href', '/confirmation')

    await page.screenshot({ path: path.join(SS_DIR, `flow4-${suffix}-home-guest-header.png`) })
  })

  test('member Home header shows exactly the locked member nav set and no Register/Login', async ({ page, request, viewport }) => {
    const suffix = viewport && viewport.width <= 400 ? 'mobile' : 'desktop'
    const email = `e2e-f4hh-${uid}-${suffix}@example.com`

    await request.post(`${API}/auth/register`, {
      data: { email, password, name: 'E2E F4 Home Header' },
    })
    const loginResp = await request.post(`${API}/auth/login`, {
      data: { email, password },
    })
    const token = (await loginResp.json()).access_token

    await page.addInitScript(([key, t]) => {
      window.sessionStorage.setItem(key, t)
    }, [TOKEN_KEY, token])

    await page.goto('/')
    const scope = await openVisibleHomeHeaderScope(page, viewport)
    await expect(scope).toBeVisible()

    for (const label of HOME_MEMBER_NAV) {
      await expect(scope.getByText(label, { exact: true })).toBeVisible()
    }
    for (const label of HOME_MEMBER_MUST_NOT_SHOW) {
      await expect(scope.getByText(label, { exact: true })).toHaveCount(0)
    }
    // "MY RESERVATIONS" must render exactly once (no duplicate auth-block copy).
    await expect(scope.getByText('MY RESERVATIONS', { exact: true })).toHaveCount(1)

    await page.screenshot({ path: path.join(SS_DIR, `flow4-${suffix}-home-member-header.png`) })
  })

  test('LOGOUT on the Home header preserves existing logout behavior', async ({ page, request, viewport }) => {
    const email = `e2e-f4hlo-${uid}-${viewport && viewport.width <= 400 ? 'mobile' : 'desktop'}@example.com`

    await request.post(`${API}/auth/register`, {
      data: { email, password, name: 'E2E F4 Home Logout' },
    })
    const loginResp = await request.post(`${API}/auth/login`, {
      data: { email, password },
    })
    const token = (await loginResp.json()).access_token

    await page.addInitScript(([key, t]) => {
      window.sessionStorage.setItem(key, t)
    }, [TOKEN_KEY, token])

    const isMobile = Boolean(viewport && viewport.width <= 767)
    await page.goto('/')
    await openVisibleHomeHeaderScope(page, viewport)

    // LOGOUT lives in the auth block (desktop) or the mobile-nav auth block
    // (mobile), not inside the primary <nav> itself — locate directly.
    const logoutControl = isMobile
      ? page.locator('.wix-home-header__mobile-auth').getByRole('button', { name: 'LOGOUT' })
      : page.locator('.wix-home-header__auth').getByRole('button', { name: 'LOGOUT' })
    await expect(logoutControl).toBeVisible()
    await logoutControl.click()

    // Same logout() call as before this round — no new auth state, no new
    // redirect; clears the session token. On mobile the existing behavior
    // also auto-closes the menu (closeMobile()) after logout — unchanged
    // pre-existing behavior, not asserted against here.
    const storedToken = await page.evaluate((key) => window.sessionStorage.getItem(key), TOKEN_KEY)
    expect(storedToken).toBeNull()
    await expect(page).toHaveURL(/\/$/)

    if (isMobile) {
      // Re-open the menu (it auto-closed on logout) to confirm the header
      // now reflects guest state.
      await page.getByRole('button', { name: 'Open navigation menu' }).click()
      await expect(page.locator('.wix-home-header__mobile-nav').getByText('LOGIN', { exact: true })).toBeVisible()
    } else {
      await expect(page.locator('.wix-home-header__auth').getByText('LOGIN', { exact: true })).toBeVisible()
    }
  })

  test('mobile Home header menu opens and closes via the hamburger toggle', async ({ page, viewport }) => {
    test.skip(!viewport || viewport.width > 767, 'Desktop nav is directly visible — no toggle to test.')
    await page.goto('/')

    const mobileNav = page.locator('.wix-home-header__mobile-nav')
    await expect(mobileNav).toBeHidden()

    await page.getByRole('button', { name: 'Open navigation menu' }).click()
    await expect(mobileNav).toBeVisible()
    await expect(mobileNav.getByText('HOME', { exact: true })).toBeVisible()

    await page.getByRole('button', { name: 'Close navigation menu' }).click()
    await expect(mobileNav).toBeHidden()
  })
})

test.describe('Confirmation empty states', () => {
  test('guest direct /confirmation with no token stays on the page and shows the empty state', async ({ page, viewport }) => {
    const suffix = viewport && viewport.width <= 400 ? 'mobile' : 'desktop'
    await page.goto('/confirmation')
    await expect(page).toHaveURL(/\/confirmation$/)
    await expect(page.getByText('目前沒有待確認訂位', { exact: true })).toBeVisible()
    await page.screenshot({ path: path.join(SS_DIR, `flow4-${suffix}-guest-confirmation-empty.png`) })
  })

  test('member direct /confirmation with no pending reservation stays on the page and shows the empty state', async ({ page, request, viewport }) => {
    const suffix = viewport && viewport.width <= 400 ? 'mobile' : 'desktop'
    const email = `e2e-f4m-${uid}-${suffix}@example.com`

    await request.post(`${API}/auth/register`, {
      data: { email, password, name: 'E2E F4 Member Empty' },
    })
    const loginResp = await request.post(`${API}/auth/login`, {
      data: { email, password },
    })
    const token = (await loginResp.json()).access_token

    await page.addInitScript(([key, t]) => {
      window.sessionStorage.setItem(key, t)
    }, [TOKEN_KEY, token])

    await page.goto('/confirmation')
    await expect(page).toHaveURL(/\/confirmation$/)
    await expect(page.getByText('目前沒有待確認訂位', { exact: true })).toBeVisible()
    await page.screenshot({ path: path.join(SS_DIR, `flow4-${suffix}-member-confirmation-empty.png`) })
  })
})

test('expired Confirmation shows the timeout message and a disabled Confirm button', async ({ page, request, viewport }) => {
  const suffix = viewport && viewport.width <= 400 ? 'mobile' : 'desktop'
  const email = `e2e-f4x-${uid}-${suffix}@example.com`

  const rResp = await request.post(`${API}/restaurants`, {
    data: { name: `E2E-F4X-${uid}-${suffix}` },
  })
  expect(rResp.ok()).toBeTruthy()
  const restaurant = await rResp.json()

  const sResp = await request.post(`${API}/restaurants/${restaurant.id}/slots`, {
    data: {
      starts_at: '2028-11-01T12:00:00Z',
      ends_at:   '2028-11-01T14:00:00Z',
      capacity:  4,
      waitlist_capacity: 4,
    },
  })
  expect(sResp.ok()).toBeTruthy()

  await request.post(`${API}/auth/register`, {
    data: { email, password, name: 'E2E F4 Expire' },
  })

  // Do NOT install the fake clock yet — installing it before login/reservation
  // network calls broke fetch() in this environment (reproduced in isolation:
  // login failed with "Connection error" every time the clock was installed
  // pre-login). Real time is used for the entire login + reservation flow.
  await page.goto('/login')

  await page.getByLabel('Email address').fill(email)
  await page.getByLabel('Password').fill(password)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.waitForURL(url => !url.href.includes('/login'), { timeout: 10_000 })

  await page.goto('/reservation')
  await page.waitForSelector('h3')
  await page.getByRole('heading', { name: restaurant.name }).click()

  await expect(page.getByText('Select a time slot')).toBeVisible()
  const slotSection = page.locator('section').filter({ has: page.getByText('Select a time slot') })
  const slotCard = slotSection.locator('[role="button"]').first()
  await expect(slotCard).toBeVisible()
  await slotCard.click()

  await expect(page.getByRole('button', { name: 'Reserve my spot' })).toBeVisible()
  await page.getByRole('button', { name: 'Reserve my spot' }).click()
  await page.waitForURL(/\/confirmation/, { timeout: 10_000 })

  // Confirm the countdown is showing (CountdownTimer's setInterval is now
  // running as a REAL timer, created before the clock is installed).
  await expect(page.getByText(/Confirm before/)).toBeVisible({ timeout: 10_000 })
  const confirmButton = page.getByRole('button', { name: 'Confirm reservation' })
  await expect(confirmButton).toBeEnabled()

  // Install the clock now, with time jumped 31 minutes past the real
  // 30-minute pending_confirmation deadline. The pre-existing REAL interval
  // keeps ticking on its normal 1s cadence, but the *next* tick reads the
  // now-patched Date.now() and observes remainingMs <= 0 — no fastForward()
  // (full fake-timer mode) is needed, so no further page code depends on
  // fake setTimeout/setInterval scheduling.
  await page.clock.install({ time: new Date(Date.now() + 31 * 60 * 1000) })

  await expect(page.getByText('等候逾時，請再次建立訂單')).toBeVisible({ timeout: 10_000 })
  await expect(confirmButton).toBeVisible()
  await expect(confirmButton).toBeDisabled()
  await expect(page).toHaveURL(/\/confirmation/)

  await page.screenshot({ path: path.join(SS_DIR, `flow4-${suffix}-confirmation-expired.png`) })
})
