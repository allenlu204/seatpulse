/**
 * Mock data for the Confirmation page demo.
 *
 * Each scenario maps to a real slot from mockSlots.js and explains
 * what the backend would return for that slot's displayState.
 *
 * This is mock-only. No API calls are made. No real reservation is created.
 * This is a reservation confirmation page, NOT a payment page.
 * No pricing, totals, invoices, or payment UI is involved.
 */

export const SCENARIO_OPTIONS = [
  { value: 'confirmed',      label: 'Confirmed — seat available, reservation accepted' },
  { value: 'waitlisted',    label: 'Waitlisted — slot full, added to waitlist' },
  { value: 'slot_full',     label: 'Slot Full — no availability, waitlist not enabled' },
  { value: 'waitlist_full', label: 'Waitlist Full — slot and waitlist both at capacity' },
]

/**
 * Maps each demo scenario to:
 *  - the natural slot/restaurant from mockSlots.js + mockRestaurants.js
 *  - backend semantics (what HTTP status + detail the backend would return)
 *  - UI copy for the result panel
 */
export const SCENARIO_DETAIL = {
  confirmed: {
    restaurantId: 'glasshouse-bistro',
    slotId:       'gb-dinner-sat',
    partySize:    2,
    badgeStatus:  'confirmed',
    statusStripBg:    'var(--color-success-bg)',
    statusStripColor: 'var(--color-success)',
    statusLabel:  'Reservation confirmed',
    eyebrow:      'Reservation accepted',
    headline:     'Your reservation is confirmed.',
    description:
      'A seat was available and your reservation has been accepted. Your confirmed booking is now on record for the selected slot.',
    httpResult:   'HTTP 201 — new reservation record created',
    idempotencyNote:
      'Submitting the same request a second time returns your existing reservation unchanged — no duplicate is created.',
  },

  waitlisted: {
    restaurantId: 'courtyard-table',
    slotId:       'ct-lunch-sat',
    partySize:    2,
    badgeStatus:  'waitlisted',
    statusStripBg:    'var(--color-warning-bg)',
    statusStripColor: 'var(--color-warning)',
    statusLabel:  'Added to waitlist',
    eyebrow:      'Waitlisted',
    headline:     "You're on the waitlist.",
    description:
      "This slot is currently full. Your request has been added to the waitlist. You'll be moved up automatically when a confirmed guest cancels.",
    httpResult:   'HTTP 201 — reservation created with status: waitlisted',
    idempotencyNote:
      'Submitting the same request a second time returns your existing waitlist entry unchanged.',
  },

  slot_full: {
    restaurantId: 'courtyard-table',
    slotId:       'ct-dinner-sat',
    partySize:    2,
    badgeStatus:  'slot_full',
    statusStripBg:    'var(--color-danger-bg)',
    statusStripColor: 'var(--color-danger)',
    statusLabel:  'Slot at capacity',
    eyebrow:      'No availability',
    headline:     'This slot is full.',
    description:
      'This slot has no seats remaining, and the waitlist is not available for this slot. No reservation was created.',
    httpResult:   'HTTP 409 — detail: slot_full (no reservation created)',
    idempotencyNote: null,
  },

  waitlist_full: {
    restaurantId: 'courtyard-table',
    slotId:       'ct-lunch-sun',
    partySize:    2,
    badgeStatus:  'waitlist_full',
    statusStripBg:    'var(--color-danger-bg)',
    statusStripColor: 'var(--color-danger)',
    statusLabel:  'Slot and waitlist at capacity',
    eyebrow:      'No availability',
    headline:     'The slot and waitlist are both full.',
    description:
      'This slot has reached both its seat capacity and its waitlist limit. No further reservations or waitlist entries are available at this time.',
    httpResult:   'HTTP 409 — detail: waitlist_full (no reservation created)',
    idempotencyNote: null,
  },
}
