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
  { value: 'confirmed',      label: 'Confirmed — slot available, request accepted' },
  { value: 'waitlisted',    label: 'Waitlisted — slot full, FIFO queue entry created' },
  { value: 'slot_full',     label: 'Slot Full — no availability, waitlist off' },
  { value: 'waitlist_full', label: 'Waitlist Full — slot and queue both at capacity' },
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
      'The backend acquired a slot-level SELECT … FOR UPDATE lock, verified confirmed_count < capacity, and inserted the reservation atomically. The anti-oversell transaction completed without contention. Confirmed reservations count toward slot capacity.',
    httpResult:   'HTTP 201 — new reservation record created',
    idempotencyNote:
      'Mock note: a duplicate submission with the same request ID would replay and return this same confirmed reservation (HTTP 200) rather than inserting a second record.',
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
      'The slot is at confirmed capacity (16 / 16). With allow_waitlist=true, the backend added your request to the FIFO queue. Position is determined by created_at ASC, id ASC. Waitlisted reservations do not count toward confirmed capacity — the DB invariant confirmed_count ≤ capacity is preserved. The oldest entry is promoted when a confirmed reservation is cancelled.',
    httpResult:   'HTTP 201 — reservation created with status: waitlisted',
    idempotencyNote:
      'Mock note: a duplicate submission with the same request ID would replay and return this same waitlisted reservation unchanged.',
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
      'The slot reached confirmed capacity (16 / 16) and waitlist is disabled for this slot. The backend returned HTTP 409 with detail: slot_full. No reservation was created. The DB invariant confirmed_count ≤ capacity is maintained.',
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
      'The slot is at confirmed capacity (16 / 16) and the waitlist has reached its maximum of 20 entries (DEFAULT_WAITLIST_CAPACITY = 20, a service-level constant). The backend returned HTTP 409 with detail: waitlist_full. No reservation was created.',
    httpResult:   'HTTP 409 — detail: waitlist_full (no reservation created)',
    idempotencyNote: null,
  },
}
