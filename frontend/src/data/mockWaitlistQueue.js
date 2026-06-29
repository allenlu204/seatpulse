/**
 * Mock waitlist queue for the Waitlist page demo.
 *
 * Pinned to: Courtyard Table · ct-lunch-sat
 *   capacity: 16, confirmedCount: 16, waitlistedCount: 4, waitlistCapacity: 20
 *   displayState: full_waitlist_available
 *
 * Queue rules:
 *   - FIFO: oldest entry is position 1 (promoted first on confirmed cancel).
 *   - Current user is appended at position mockWaitlistQueue.length + 1 after mock submit.
 *   - These entries exist only in this demo; no API call is made.
 *   - waitlistedCount on the slot (4) must match the number of entries here.
 */
export const DEMO_SLOT_ID         = 'ct-lunch-sat'
export const DEMO_RESTAURANT_ID   = 'courtyard-table'

export const mockWaitlistQueue = [
  {
    id: 'wq-1',
    displayName: 'Jordan M.',
    partySize: 2,
    position: 1,
    status: 'waitlisted',
    queuedAtLabel: '9:14 AM',
  },
  {
    id: 'wq-2',
    displayName: 'Sam T.',
    partySize: 4,
    position: 2,
    status: 'waitlisted',
    queuedAtLabel: '9:22 AM',
  },
  {
    id: 'wq-3',
    displayName: 'Riley K.',
    partySize: 2,
    position: 3,
    status: 'waitlisted',
    queuedAtLabel: '9:35 AM',
  },
  {
    id: 'wq-4',
    displayName: 'Morgan L.',
    partySize: 3,
    position: 4,
    status: 'waitlisted',
    queuedAtLabel: '9:51 AM',
  },
]
