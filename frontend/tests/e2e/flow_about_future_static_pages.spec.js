/**
 * Round 3B: About and Future static-page visual completion + factual-claims
 * correction (final-integration accuracy pass).
 *
 * Bounded smoke/visual spec for two content-only routes — no backend
 * involvement, no fixtures, no live API calls. Proves:
 *   1/2. /about and /future load successfully.
 *   3.   Both retain the global Header (SeatPulse wordmark + nav links).
 *   4.   Both use English page headings (h1).
 *   5.   About content stays SeatPulse-specific (no generic Wix placeholder).
 *   6/7. Future clearly separates "already built" from roadmap items, and no
 *        roadmap item is presented as already implemented.
 *   8.   No horizontal overflow on desktop or mobile.
 *   9.   The About hero image preserves its aspect ratio (object-fit: cover
 *        on a fixed-height band — intentional crop, not distortion — verified
 *        via computed style + natural-size sanity check).
 *   10.  Long text (roadmap card body copy) wraps safely, no overflow.
 *   11.  Mobile content stacks (grids collapse to a single column).
 *   12.  No placeholder Wix address/contact text appears on either page.
 *
 * Factual-claims correction assertions (final portfolio claim sweep):
 *   13.  No `19 passed` / `30 passed` / any other numeric "N passed" claim
 *        remains anywhere on either page — checked page-wide now that every
 *        file that used to contain one (AboutHero.jsx,
 *        ArchitectureEvidenceBlock.jsx, futureRoadmap.js, aboutEvidence.js,
 *        EvidenceOverview.jsx) has been corrected.
 *   14.  No blanket mock-only Waitlist claim remains — checked page-wide
 *        (word "mock" no longer renders anywhere in About/Future content;
 *        the only remaining source occurrences are internal, non-rendered
 *        `mockRestaurants`/`mockSlots` import identifiers).
 *   15.  Live Waitlist is presented as delivered in the integrated v1 (the
 *        "Live waitlist flow" foundation item, backed by commit
 *        ab1af37b5dc644e2ac106a858193e6396dc5c4e0 — see evidence report).
 *   16.  Cross-customer queue detail and notification delivery are
 *        explicitly stated as NOT included, right alongside the delivered
 *        claim — never silently implied as done.
 *   17.  Slot availability is presented as delivered (not listed inside
 *        "what is not implemented yet"), described as an advisory read
 *        model, and the POST /reservations transaction is named as what
 *        remains authoritative under concurrency.
 *   18.  Hooks/skills/subagents/MCP/plugins/Unsloth remain labelled
 *        future/not-implemented — never presented as shipped.
 *
 * Screenshots use the `flow9-` prefix — new, non-overwriting evidence.
 */

import { test, expect } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { mkdirSync } from 'node:fs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const SS_DIR = path.resolve(__dirname, '../../e2e/screenshots')

const FORBIDDEN_PLACEHOLDER_STRINGS = [
  'Find us',
  'Get in touch',
  'SeatPause',
  '盡力提供最適合的座位',
]

async function assertNoHorizontalOverflow(page) {
  const overflowing = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1
  )
  expect(overflowing).toBe(false)
}

test.beforeAll(() => {
  mkdirSync(SS_DIR, { recursive: true })
})

test('Round 3B: About page loads, is SeatPulse-specific, no overflow (desktop + mobile)', async ({ page, viewport }) => {
  const suffix = viewport && viewport.width <= 400 ? 'mobile' : 'desktop'

  await page.goto('/about')

  // ── 3. Global Header retained ──
  await expect(page.locator('header').getByRole('link', { name: 'SeatPulse', exact: true })).toBeVisible()

  // ── 4. English page heading ──
  const heading = page.getByRole('heading', { level: 1, name: 'About SeatPulse' })
  await expect(heading).toBeVisible()

  // ── 5. SeatPulse-specific content, not generic/placeholder ──
  await expect(page.getByText('FastAPI +', { exact: false }).first()).toBeVisible()
  await expect(page.getByText('SELECT … FOR UPDATE anti-oversell', { exact: false })).toBeVisible()
  const bodyText = await page.evaluate(() => document.body.innerText)
  for (const forbidden of FORBIDDEN_PLACEHOLDER_STRINGS) {
    expect(bodyText).not.toContain(forbidden)
  }

  // ── 9. Hero image preserves aspect ratio (deliberate cover-crop band, not stretch) ──
  const heroImg = page.locator('img[alt*="SeatPulse reservation demo"]')
  await expect(heroImg).toBeVisible()
  await expect(heroImg).toHaveCSS('object-fit', 'cover')
  await heroImg.evaluate((img) => img.complete ? Promise.resolve() : new Promise((resolve) => { img.onload = resolve }))
  const naturalRatio = await heroImg.evaluate((img) => img.naturalWidth / img.naturalHeight)
  expect(naturalRatio).toBeGreaterThan(1) // sanity: source photo is landscape, not zero/broken

  // ── 11. Mobile: evidence-card grid stacks to one column ──
  if (suffix === 'mobile') {
    const firstCard = page.locator('h3', { hasText: 'SELECT … FOR UPDATE anti-oversell' }).locator('xpath=ancestor::div[contains(@style,"display: flex")][1]')
    const box = await firstCard.boundingBox()
    expect(box?.width).toBeLessThanOrEqual(390)
  }

  // ── 13. No numeric "N passed" claim anywhere on the page (page-wide — every
  //       source of one has been corrected: AboutHero, ArchitectureEvidenceBlock,
  //       EvidenceOverview/aboutEvidence.js) ──
  await expect(page.getByText('Automated pytest regression suite')).toBeVisible()
  await expect(page.getByText('Automated regression suite · real PostgreSQL in Docker')).toBeVisible()
  expect(bodyText).not.toMatch(/\b\d+\s+passed\b/i)
  expect(bodyText).not.toContain('19 passed')
  expect(bodyText).not.toContain('30 passed')

  // ── 14. No blanket mock-only claim anywhere on the page ──
  expect(bodyText.toLowerCase()).not.toContain('mock')
  await expect(page.getByText('live reservation, waitlist, and confirmation flows')).toBeVisible()

  await assertNoHorizontalOverflow(page)
  await page.screenshot({ path: path.join(SS_DIR, `flow9-about-${suffix}.png`), fullPage: true })
})

test('Round 3B: Future page loads, separates current vs planned, no overflow (desktop + mobile)', async ({ page, viewport }) => {
  const suffix = viewport && viewport.width <= 400 ? 'mobile' : 'desktop'

  await page.goto('/future')

  // ── 3. Global Header retained ──
  await expect(page.locator('header').getByRole('link', { name: 'SeatPulse', exact: true })).toBeVisible()

  // ── 4. English page heading ──
  await expect(page.getByRole('heading', { level: 1, name: /Future/ })).toBeVisible()

  // ── 6/7. Current vs future clearly separated; no roadmap item claims completion ──
  await expect(page.getByText('What is already built.')).toBeVisible()
  await expect(page.getByText('Possible next steps.')).toBeVisible()
  await expect(page.getByText('Roadmap only').first()).toBeVisible()
  await expect(page.getByText('Not implemented yet').first()).toBeVisible()
  const roadmapStatuses = page.locator('span', { hasText: /^(Proposed|Planned|Not started)$/ })
  expect(await roadmapStatuses.count()).toBeGreaterThan(0)

  // No forbidden technology claimed as implemented (only as future/never)
  const bodyText = await page.evaluate(() => document.body.innerText)
  for (const forbidden of FORBIDDEN_PLACEHOLDER_STRINGS) {
    expect(bodyText).not.toContain(forbidden)
  }
  expect(bodyText).toContain('not implemented in this project')

  // ── 13. No numeric "N passed" claim remains anywhere on the page ──
  expect(bodyText).toContain('Automated integration coverage across concurrency')
  expect(bodyText).not.toMatch(/\b\d+\s+passed\b/i)
  expect(bodyText).not.toContain('19 passed')
  expect(bodyText).not.toContain('30 passed')

  // ── 14. No blanket mock-only claim remains anywhere on the page ──
  expect(bodyText.toLowerCase()).not.toContain('mock')

  // ── 15. Live waitlist is never described as mock-only / not-live; is
  //        presented as delivered in the integrated v1 ──
  expect(bodyText).not.toContain('not live waitlist management')
  await expect(page.getByText('Live waitlist flow')).toBeVisible()
  expect(bodyText).toContain('are wired to the live backend, with cancellation supported')

  // ── 16. Cross-customer details and notification delivery are explicitly
  //        NOT claimed, stated right alongside the delivered capability ──
  expect(bodyText).toContain('Cross-customer queue detail')
  expect(bodyText).toContain('email/SMS')
  expect(bodyText).toContain('are not included')

  // ── 17. Slot availability is presented as delivered, advisory, and
  //        transaction-authoritative (not listed as unimplemented) ──
  await expect(page.getByText('Slot availability read model')).toBeVisible()
  expect(bodyText).toContain('advisory read-model')
  expect(bodyText).toContain('POST /reservations transaction')
  const notImplementedSection = page.locator('section').filter({ has: page.getByText('What is not implemented yet.') })
  await expect(notImplementedSection).not.toContainText('slot', { ignoreCase: true })
  await expect(notImplementedSection).not.toContainText('waitlist', { ignoreCase: true })

  // ── 18. AI workflow concepts (hooks/skills/subagents/MCP/plugins) stay
  //        future-labelled — never presented as shipped ──
  await expect(page.getByText('Possible future: hooks / skills / subagents')).toBeVisible()
  expect(bodyText).toContain('are future explorations — not implemented in this project')
  expect(bodyText).toContain('not implemented in this project')

  // ── 10. Long roadmap body copy wraps safely (no overflow from long strings) ──
  await assertNoHorizontalOverflow(page)

  // ── 11. Mobile: roadmap card grid stacks to one column ──
  if (suffix === 'mobile') {
    const card = page.getByText('Visual evidence dashboard').locator('xpath=ancestor::div[contains(@style,"display: flex")][1]')
    const box = await card.boundingBox()
    expect(box?.width).toBeLessThanOrEqual(390)
  }

  await page.screenshot({ path: path.join(SS_DIR, `flow9-future-${suffix}.png`), fullPage: true })
})
