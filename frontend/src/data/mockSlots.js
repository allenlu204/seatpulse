/**
 * Mock slot data for the Reservation page.
 *
 * DEVELOPMENT FIXTURE — these are hand-authored demo numbers, not live data.
 * They exist so Reservation/SlotSelector can be exercised in mock mode
 * (VITE_API_MODE unset or 'mock'). They must never be presented as if they
 * came from the backend.
 *
 * displayState values (ground truth this fixture is hand-authored against):
 *   available              — confirmedCount < capacity
 *   full_waitlist_available — confirmedCount >= capacity AND waitlistCapacity > 0 AND waitlistedCount < waitlistCapacity
 *   full_no_waitlist       — confirmedCount >= capacity AND waitlistCapacity === 0
 *   waitlist_full          — confirmedCount >= capacity AND waitlistedCount >= waitlistCapacity
 *
 * CapacityMeter must use confirmedCount / capacity only.
 * waitlistedCount is displayed separately and never counted toward confirmed capacity.
 *
 * startsAt mirrors the live API's `starts_at` field (ISO timestamp) so the
 * Reservation page's date-grouping logic behaves identically in mock and live
 * mode. The calendar date matches the "Saturday"/"Sunday" text already in
 * serviceLabel (2028-09-02 = Saturday, 2028-09-03 = Sunday); the wall-clock
 * time portion is illustrative only — timeLabel remains the source of truth
 * for the displayed time text.
 *
 * API-SLOT-02: canReserve/canJoinWaitlist/isWaitlistFull/confirmedRemaining/
 * waitlistRemaining are added below (derived from each entry's own
 * confirmedCount/capacity/waitlistedCount/waitlistCapacity, using the exact
 * same three-way rule the backend applies) so SlotSelector.jsx can read the
 * identical field names in mock and live mode — one component, one contract,
 * no mode-specific branching. This is fixture-authoring convenience for this
 * hand-written mock array only; it does not run against, or stand in for,
 * live backend data, and it does not change the backend's own status-counting
 * rule (app/services/restaurant.py::get_slots_with_availability), which is
 * the sole authority for real data.
 */
const _rawMockSlots = [
  // ── Glasshouse Bistro — balanced capacity demo ──────────────────────────────
  {
    id: 'gb-lunch-sat',
    restaurantId: 'glasshouse-bistro',
    startsAt: '2028-09-02T12:00:00Z',
    timeLabel: '12:00 – 14:00',
    serviceLabel: 'Lunch · Saturday',
    capacity: 16,
    confirmedCount: 10,
    waitlistedCount: 0,
    waitlistCapacity: 20,
    displayState: 'available',
  },
  {
    id: 'gb-dinner-sat',
    restaurantId: 'glasshouse-bistro',
    startsAt: '2028-09-02T18:30:00Z',
    timeLabel: '18:30 – 21:00',
    serviceLabel: 'Dinner · Saturday',
    capacity: 20,
    confirmedCount: 14,
    waitlistedCount: 0,
    waitlistCapacity: 20,
    displayState: 'available',
  },
  {
    id: 'gb-dinner-sun',
    restaurantId: 'glasshouse-bistro',
    startsAt: '2028-09-03T19:00:00Z',
    timeLabel: '19:00 – 21:30',
    serviceLabel: 'Dinner · Sunday',
    capacity: 20,
    confirmedCount: 20,
    waitlistedCount: 3,
    waitlistCapacity: 20,
    displayState: 'full_waitlist_available',
  },

  // ── Courtyard Table — full slot · waitlist demo ──────────────────────────────
  {
    id: 'ct-lunch-sat',
    restaurantId: 'courtyard-table',
    startsAt: '2028-09-02T12:00:00Z',
    timeLabel: '12:00 – 14:00',
    serviceLabel: 'Lunch · Saturday',
    capacity: 16,
    confirmedCount: 16,
    waitlistedCount: 4,
    waitlistCapacity: 20,
    displayState: 'full_waitlist_available',
  },
  {
    id: 'ct-lunch-sun',
    restaurantId: 'courtyard-table',
    startsAt: '2028-09-03T12:30:00Z',
    timeLabel: '12:30 – 14:30',
    serviceLabel: 'Lunch · Sunday',
    capacity: 16,
    confirmedCount: 16,
    waitlistedCount: 20,
    waitlistCapacity: 20,
    displayState: 'waitlist_full',
  },
  {
    id: 'ct-dinner-sat',
    restaurantId: 'courtyard-table',
    startsAt: '2028-09-02T18:00:00Z',
    timeLabel: '18:00 – 20:30',
    serviceLabel: 'Dinner · Saturday',
    capacity: 16,
    confirmedCount: 16,
    waitlistedCount: 0,
    waitlistCapacity: 0,
    displayState: 'full_no_waitlist',
  },

  // ── Terrace Room — near-full slot demo ───────────────────────────────────────
  {
    id: 'tr-lunch-sat',
    restaurantId: 'terrace-room',
    startsAt: '2028-09-02T12:00:00Z',
    timeLabel: '12:00 – 14:00',
    serviceLabel: 'Lunch · Saturday',
    capacity: 12,
    confirmedCount: 7,
    waitlistedCount: 0,
    waitlistCapacity: 20,
    displayState: 'available',
  },
  {
    id: 'tr-dinner-sat',
    restaurantId: 'terrace-room',
    startsAt: '2028-09-02T18:00:00Z',
    timeLabel: '18:00 – 20:30',
    serviceLabel: 'Dinner · Saturday',
    capacity: 12,
    confirmedCount: 9,
    waitlistedCount: 0,
    waitlistCapacity: 20,
    displayState: 'available',
  },
  {
    id: 'tr-dinner-sun',
    restaurantId: 'terrace-room',
    startsAt: '2028-09-03T19:00:00Z',
    timeLabel: '19:00 – 21:30',
    serviceLabel: 'Dinner · Sunday',
    capacity: 12,
    confirmedCount: 12,
    waitlistedCount: 5,
    waitlistCapacity: 20,
    displayState: 'full_waitlist_available',
  },
]

export const mockSlots = _rawMockSlots.map((s) => {
  const canReserve = s.confirmedCount < s.capacity
  const canJoinWaitlist = !canReserve && s.waitlistedCount < s.waitlistCapacity
  const isWaitlistFull = !canReserve && !canJoinWaitlist
  return {
    ...s,
    confirmedRemaining: Math.max(s.capacity - s.confirmedCount, 0),
    waitlistRemaining: Math.max(s.waitlistCapacity - s.waitlistedCount, 0),
    canReserve,
    canJoinWaitlist,
    isWaitlistFull,
  }
})
